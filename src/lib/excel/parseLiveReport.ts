import * as XLSX from "xlsx";
import type { LiveSessionPayload } from "@/types/analytics";

function norm(h: unknown): string {
  if (h == null) return "";
  return String(h).trim();
}

function parsePercent(v: unknown): number | null {
  if (v == null || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const s = String(v).replace("%", "").replace(",", ".").trim();
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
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

/** Excel serial date → YYYY-MM-DD */
function excelSerialToDateStr(serial: unknown): string | null {
  const n = typeof serial === "number" ? serial : parseNumber(serial);
  if (n == null || n < 20000) return null;
  const ms = (n - 25569) * 86400 * 1000;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

const KNOWN = new Set([
  "Brand name",
  "OBS",
  "Duration",
  "Date",
  "Session start",
  "Total Viewers",
  "Watch PV",
  "Avg duration",
  "Comment rate",
  "New followers",
  "Share",
  "Created orders",
  "Paid orders",
  "Average Price",
  "CTR",
  "C_O",
  "TTR",
  "GMV",
  "GMV Per/Hour",
  "Views",
  "Ads Spending",
]);

function rowToRecord(
  headers: string[],
  row: unknown[],
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  headers.forEach((h, i) => {
    if (!h) return;
    out[h] = row[i];
  });
  return out;
}

function mapRecord(r: Record<string, unknown>): LiveSessionPayload {
  const extra: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(r)) {
    if (!KNOWN.has(k) && v != null && v !== "") {
      extra[k] = v;
    }
  }

  const session_start_raw = r["Session start"] ?? r["Jam mulai"];
  let session_start: string | null = null;
  if (session_start_raw != null && session_start_raw !== "") {
    if (typeof session_start_raw === "number") {
      const parse =
        (XLSX as { SSF?: { parse_date_code?: (n: number) => unknown } }).SSF
          ?.parse_date_code?.(session_start_raw);
      const d = parse as
        | { y: number; m: number; d: number; H?: number; M?: number; S?: number }
        | null
        | undefined;
      if (d)
        session_start = new Date(
          Date.UTC(d.y, d.m - 1, d.d, d.H || 0, d.M || 0, d.S || 0),
        ).toISOString();
    } else {
      const d = new Date(String(session_start_raw));
      if (!Number.isNaN(d.getTime())) session_start = d.toISOString();
    }
  }

  return {
    brand_name: r["Brand name"] != null ? String(r["Brand name"]) : null,
    obs: r["OBS"] != null ? String(r["OBS"]) : null,
    duration_hours: parseNumber(r["Duration"]),
    session_date:
      excelSerialToDateStr(r["Date"]) ??
      (r["Date"] ? String(r["Date"]).slice(0, 10) : null),
    session_start,
    total_viewers: parseIntMaybe(r["Total Viewers"]),
    watch_pv: parseIntMaybe(r["Watch PV"]),
    avg_duration: parseNumber(r["Avg duration"]),
    comment_rate: parseIntMaybe(r["Comment rate"]),
    new_followers: parseIntMaybe(r["New followers"]),
    share_count: parseIntMaybe(r["Share"]),
    created_orders: parseIntMaybe(r["Created orders"]),
    paid_orders: parseIntMaybe(r["Paid orders"]),
    average_price: parseNumber(r["Average Price"]),
    ctr_pct: parsePercent(r["CTR"]),
    co_rate_pct: parsePercent(r["C_O"]),
    ttr_pct: parsePercent(r["TTR"]),
    gmv: parseNumber(r["GMV"]),
    gmv_per_hour: parseNumber(r["GMV Per/Hour"]),
    views: parseIntMaybe(r["Views"]),
    ads_spending: parseNumber(r["Ads Spending"]),
    extra: Object.keys(extra).length ? extra : undefined,
  };
}

export type ParseLiveResult = {
  rows: LiveSessionPayload[];
  errors: { rowIndex: number; message: string }[];
};

export function parseLiveWorkbook(wb: XLSX.WorkBook): ParseLiveResult {
  const sheetName = wb.SheetNames[0];
  const sheet = wb.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json<(string | number | null)[]>(sheet, {
    header: 1,
    defval: null,
    raw: true,
  }) as unknown[][];

  let headerRowIdx = matrix.findIndex(
    (row) =>
      norm(row[0]) === "Brand name" ||
      norm(row[1]) === "OBS" ||
      norm(row[0]).toLowerCase() === "brand name",
  );

  if (headerRowIdx === -1) {
    return {
      rows: [],
      errors: [{ rowIndex: -1, message: "Baris header (Brand name) tidak ditemukan." }],
    };
  }

  const headers = (matrix[headerRowIdx] as unknown[]).map((c) => norm(c));
  const errors: ParseLiveResult["errors"] = [];
  const rows: LiveSessionPayload[] = [];

  for (let i = headerRowIdx + 2; i < matrix.length; i++) {
    const line = matrix[i] as unknown[];
    if (!line || line.every((c) => c == null || c === "")) continue;

    const brand = norm(line[0]);
    if (!brand) continue;

    const rec = rowToRecord(headers, line);
    rec["Brand name"] = brand;
    const payload = mapRecord(rec);

    if (!payload.session_date) {
      errors.push({ rowIndex: i + 1, message: "Kolom Date tidak valid." });
    }

    rows.push(payload);
  }

  return { rows, errors };
}

export function parseLiveArrayBuffer(buf: ArrayBuffer): ParseLiveResult {
  const wb = XLSX.read(buf, { type: "array", cellDates: true });
  return parseLiveWorkbook(wb);
}
