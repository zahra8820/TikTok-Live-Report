import * as XLSX from "xlsx";
import type { ProductSkuPayload } from "@/types/analytics";

function norm(h: unknown): string {
  if (h == null) return "";
  return String(h).trim();
}

function parseNumber(v: unknown): number | null {
  if (v == null || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  let s = String(v).replace(/\s/g, "");
  s = s.replace(/Rp/gi, "");
  if (/^\d{1,3}(\.\d{3})+([.,]\d+)?$/.test(s)) {
    s = s.replace(/\./g, "").replace(",", ".");
  } else {
    s = s.replace(/,/g, "");
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function parseIntMaybe(v: unknown): number | null {
  const n = parseNumber(v);
  if (n == null) return null;
  return Math.round(n);
}

/** e.g. nivea_id_ProductAnalysis_20260101_20260131.xlsx */
export function inferProductDateRange(filename: string): {
  start: string | null;
  end: string | null;
} {
  const m = filename.match(/(\d{8})_(\d{8})/);
  if (!m) return { start: null, end: null };
  const toIso = (s: string) =>
    `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
  return { start: toIso(m[1]), end: toIso(m[2]) };
}

export type ParseProductResult = {
  rows: ProductSkuPayload[];
  errors: { rowIndex: number; message: string }[];
  sheetUsed: string;
};

export function parseProductWorkbook(wb: XLSX.WorkBook): ParseProductResult {
  const preferred =
    wb.SheetNames.find((n) => n.toLowerCase().includes("product")) ??
    wb.SheetNames[0];
  const sheet = wb.Sheets[preferred];
  const matrix = XLSX.utils.sheet_to_json<(string | number | null)[]>(sheet, {
    header: 1,
    defval: null,
    raw: true,
  }) as unknown[][];

  const headerRowIdx = matrix.findIndex(
    (row) =>
      norm(row[2]).toLowerCase().includes("product id") ||
      norm(row[2]) === "Product ID",
  );

  if (headerRowIdx === -1) {
    return {
      rows: [],
      errors: [
        { rowIndex: -1, message: "Header Product ID tidak ditemukan." },
      ],
      sheetUsed: preferred,
    };
  }

  const headers = (matrix[headerRowIdx] as unknown[]).map((c) => norm(c));
  const col = (name: string) => headers.findIndex((h) => h === name);

  const idxProductId = col("Product ID");
  if (idxProductId === -1) {
    return {
      rows: [],
      errors: [{ rowIndex: -1, message: "Kolom Product ID tidak ada." }],
      sheetUsed: preferred,
    };
  }

  const idx = {
    creator_username: col("Creator username"),
    creator_nickname: col("Creator nickname"),
    product_info: col("Product info"),
    shop: col("Shop name"),
    l1: col("Level 1 category"),
    l2: col("Level 2 category"),
    gmv: col("LIVE direct GMV"),
    orders: col("LIVE orders"),
    sold: col("LIVE products sold"),
  };

  const errors: ParseProductResult["errors"] = [];
  const rows: ProductSkuPayload[] = [];

  for (let i = headerRowIdx + 1; i < matrix.length; i++) {
    const line = matrix[i] as unknown[];
    if (!line || line.every((c) => c == null || c === "")) continue;

    const rawId = line[idxProductId];
    const product_id =
      rawId != null ? String(rawId).replace(/\s/g, "").trim() : "";
    if (!product_id) continue;

    rows.push({
      creator_username:
        idx.creator_username >= 0 && line[idx.creator_username] != null
          ? String(line[idx.creator_username])
          : null,
      creator_nickname:
        idx.creator_nickname >= 0 && line[idx.creator_nickname] != null
          ? String(line[idx.creator_nickname])
          : null,
      product_id,
      product_info:
        idx.product_info >= 0 && line[idx.product_info] != null
          ? String(line[idx.product_info])
          : null,
      shop_name:
        idx.shop >= 0 && line[idx.shop] != null ? String(line[idx.shop]) : null,
      level1_category:
        idx.l1 >= 0 && line[idx.l1] != null ? String(line[idx.l1]) : null,
      level2_category:
        idx.l2 >= 0 && line[idx.l2] != null ? String(line[idx.l2]) : null,
      live_direct_gmv: idx.gmv >= 0 ? parseNumber(line[idx.gmv]) : null,
      live_orders: idx.orders >= 0 ? parseIntMaybe(line[idx.orders]) : null,
      live_products_sold:
        idx.sold >= 0 ? parseIntMaybe(line[idx.sold]) : null,
    });
  }

  if (!rows.length) {
    errors.push({ rowIndex: -1, message: "Tidak ada baris produk valid." });
  }

  return { rows, errors, sheetUsed: preferred };
}

export function parseProductArrayBuffer(buf: ArrayBuffer): ParseProductResult {
  const wb = XLSX.read(buf, { type: "array", cellDates: true });
  return parseProductWorkbook(wb);
}
