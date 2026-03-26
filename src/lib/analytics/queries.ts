import type { SupabaseClient } from "@supabase/supabase-js";

export type LiveSessionRow = {
  id: string;
  session_date: string | null;
  session_start: string | null;
  brand_name: string | null;
  obs: string | null;
  duration_hours: number | null;
  total_viewers: number | null;
  watch_pv: number | null;
  comment_rate: number | null;
  new_followers: number | null;
  share_count: number | null;
  created_orders: number | null;
  paid_orders: number | null;
  average_price: number | null;
  ctr_pct: number | null;
  co_rate_pct: number | null;
  ttr_pct: number | null;
  gmv: number | null;
  gmv_per_hour: number | null;
  views: number | null;
};

export type ProductSkuRow = {
  id: string;
  product_id: string;
  product_info: string | null;
  live_direct_gmv: number | null;
  live_orders: number | null;
  live_products_sold: number | null;
  level1_category: string | null;
  level2_category: string | null;
};

export async function fetchLiveSessions(
  supabase: SupabaseClient,
  userId: string,
  from: string,
  to: string,
): Promise<LiveSessionRow[]> {
  const { data, error } = await supabase
    .from("live_sessions")
    .select(
      "id, session_date, session_start, brand_name, obs, duration_hours, total_viewers, watch_pv, comment_rate, new_followers, share_count, created_orders, paid_orders, average_price, ctr_pct, co_rate_pct, ttr_pct, gmv, gmv_per_hour, views",
    )
    .eq("user_id", userId)
    .gte("session_date", from)
    .lte("session_date", to)
    .order("session_date", { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []) as LiveSessionRow[];
}

export async function fetchProductSkus(
  supabase: SupabaseClient,
  userId: string,
  limit = 100,
): Promise<ProductSkuRow[]> {
  const { data, error } = await supabase
    .from("product_skus")
    .select(
      "id, product_id, product_info, live_direct_gmv, live_orders, live_products_sold, level1_category, level2_category",
    )
    .eq("user_id", userId)
    .order("live_direct_gmv", { ascending: false, nullsFirst: false })
    .limit(limit);

  if (error) throw new Error(error.message);
  return (data ?? []) as ProductSkuRow[];
}

export function previousRange(
  from: string,
  to: string,
): { prevFrom: string; prevTo: string } {
  const a = new Date(from + "T12:00:00Z");
  const b = new Date(to + "T12:00:00Z");
  const ms = b.getTime() - a.getTime();
  const prevTo = new Date(a.getTime() - 86400000);
  const prevFrom = new Date(prevTo.getTime() - ms);
  return {
    prevFrom: prevFrom.toISOString().slice(0, 10),
    prevTo: prevTo.toISOString().slice(0, 10),
  };
}
