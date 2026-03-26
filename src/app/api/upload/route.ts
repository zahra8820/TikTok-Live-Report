import { createClient } from "@/lib/supabase/server";
import type { LiveSessionPayload, ProductSkuPayload } from "@/types/analytics";
import { NextResponse } from "next/server";
import { z } from "zod";

const liveRowSchema = z.object({
  brand_name: z.string().nullable().optional(),
  obs: z.string().nullable().optional(),
  duration_hours: z.number().nullable().optional(),
  session_date: z.string().nullable().optional(),
  session_start: z.string().nullable().optional(),
  total_viewers: z.number().nullable().optional(),
  watch_pv: z.number().nullable().optional(),
  avg_duration: z.number().nullable().optional(),
  comment_rate: z.number().nullable().optional(),
  new_followers: z.number().nullable().optional(),
  share_count: z.number().nullable().optional(),
  created_orders: z.number().nullable().optional(),
  paid_orders: z.number().nullable().optional(),
  average_price: z.number().nullable().optional(),
  ctr_pct: z.number().nullable().optional(),
  co_rate_pct: z.number().nullable().optional(),
  ttr_pct: z.number().nullable().optional(),
  gmv: z.number().nullable().optional(),
  gmv_per_hour: z.number().nullable().optional(),
  views: z.number().nullable().optional(),
  ads_spending: z.number().nullable().optional(),
  extra: z.record(z.string(), z.unknown()).optional(),
});

const productRowSchema = z.object({
  creator_username: z.string().nullable().optional(),
  creator_nickname: z.string().nullable().optional(),
  product_id: z.string().min(1),
  product_info: z.string().nullable().optional(),
  shop_name: z.string().nullable().optional(),
  level1_category: z.string().nullable().optional(),
  level2_category: z.string().nullable().optional(),
  live_direct_gmv: z.number().nullable().optional(),
  live_orders: z.number().nullable().optional(),
  live_products_sold: z.number().nullable().optional(),
});

const bodySchema = z.object({
  type: z.enum(["live", "product"]),
  sourceFilename: z.string().min(1),
  reportStart: z.string().nullable().optional(),
  reportEnd: z.string().nullable().optional(),
  liveRows: z.array(liveRowSchema).optional(),
  productRows: z.array(productRowSchema).optional(),
});

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

function mapLiveToDb(
  userId: string,
  batchId: string,
  r: LiveSessionPayload,
) {
  return {
    user_id: userId,
    batch_id: batchId,
    brand_name: r.brand_name ?? null,
    obs: r.obs ?? null,
    duration_hours: r.duration_hours ?? null,
    session_date: r.session_date ?? null,
    session_start: r.session_start ?? null,
    total_viewers: r.total_viewers ?? null,
    watch_pv: r.watch_pv ?? null,
    avg_duration: r.avg_duration ?? null,
    comment_rate: r.comment_rate ?? null,
    new_followers: r.new_followers ?? null,
    share_count: r.share_count ?? null,
    created_orders: r.created_orders ?? null,
    paid_orders: r.paid_orders ?? null,
    average_price: r.average_price ?? null,
    ctr_pct: r.ctr_pct ?? null,
    co_rate_pct: r.co_rate_pct ?? null,
    ttr_pct: r.ttr_pct ?? null,
    gmv: r.gmv ?? null,
    gmv_per_hour: r.gmv_per_hour ?? null,
    views: r.views ?? null,
    ads_spending: r.ads_spending ?? null,
    extra: r.extra ?? {},
  };
}

function mapProductToDb(
  userId: string,
  batchId: string,
  r: ProductSkuPayload,
) {
  return {
    user_id: userId,
    batch_id: batchId,
    creator_username: r.creator_username ?? null,
    creator_nickname: r.creator_nickname ?? null,
    product_id: r.product_id,
    product_info: r.product_info ?? null,
    shop_name: r.shop_name ?? null,
    level1_category: r.level1_category ?? null,
    level2_category: r.level2_category ?? null,
    live_direct_gmv: r.live_direct_gmv ?? null,
    live_orders: r.live_orders ?? null,
    live_products_sold: r.live_products_sold ?? null,
  };
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation error", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { type, sourceFilename, reportStart, reportEnd, liveRows, productRows } =
    parsed.data;

  const { data: batch, error: batchErr } = await supabase
    .from("upload_batches")
    .insert({
      user_id: user.id,
      type,
      source_filename: sourceFilename,
      report_start: reportStart ?? null,
      report_end: reportEnd ?? null,
      status: "completed",
    })
    .select("id")
    .single();

  if (batchErr || !batch)
    return NextResponse.json(
      { error: batchErr?.message ?? "Gagal membuat batch" },
      { status: 500 },
    );

  const batchId = batch.id as string;

  if (type === "live") {
    const rows = (liveRows ?? []) as LiveSessionPayload[];
    if (!rows.length) {
      await supabase.from("upload_batches").delete().eq("id", batchId);
      return NextResponse.json(
        { error: "liveRows kosong" },
        { status: 400 },
      );
    }
    const dbRows = rows.map((r) => mapLiveToDb(user.id, batchId, r));
    for (const part of chunk(dbRows, 300)) {
      const { error } = await supabase.from("live_sessions").insert(part);
      if (error) {
        await supabase.from("upload_batches").delete().eq("id", batchId);
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    }
  } else {
    const rows = (productRows ?? []) as ProductSkuPayload[];
    if (!rows.length) {
      await supabase.from("upload_batches").delete().eq("id", batchId);
      return NextResponse.json(
        { error: "productRows kosong" },
        { status: 400 },
      );
    }
    const dbRows = rows.map((r) => mapProductToDb(user.id, batchId, r));
    for (const part of chunk(dbRows, 300)) {
      const { error } = await supabase.from("product_skus").insert(part);
      if (error) {
        await supabase.from("upload_batches").delete().eq("id", batchId);
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    }
  }

  return NextResponse.json({ ok: true, batchId });
}
