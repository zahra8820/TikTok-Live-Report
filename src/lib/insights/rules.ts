export const DEFAULT_BENCHMARKS = {
  ttrPct: 3.86,
  ctrPct: 21.94,
  coPct: 3.63,
  /** AOV dalam IDR — sesuaikan di profil */
  aovIdr: 80_000,
} as const;

export type Benchmarks = {
  ttrPct: number;
  ctrPct: number;
  coPct: number;
  aovIdr: number;
};

export type MetricPulse = {
  label: string;
  current: number;
  previous: number;
  unit: "pct" | "idr" | "ratio";
};

export type Recommendation = {
  metric: string;
  reason: string;
  action: string;
  caption: string;
};

function pctDelta(cur: number, prev: number): number {
  if (!Number.isFinite(prev) || prev === 0) return 0;
  return ((cur - prev) / prev) * 100;
}

/** Insight utama bahasa Indonesia + caption hard-selling pendek */
export function buildRecommendations(
  pulses: Partial<{
    ttr: MetricPulse;
    ctr: MetricPulse;
    co: MetricPulse;
    aov: MetricPulse;
  }>,
  benchmarks: Benchmarks,
): Recommendation[] {
  const out: Recommendation[] = [];

  const ttr = pulses.ttr;
  if (ttr && ttr.current < benchmarks.ttrPct * 0.95) {
    const down = ttr.current < ttr.previous;
    out.push({
      metric: "TTR",
      reason: down
        ? "TTR turun vs periode sebelumnya — hook visual & menit awal live kurang memikat retention."
        : "TTR di bawah benchmark industri — penonton belum tertahan cukup lama di funnel live.",
      action:
        "Perkuat opening 60 detik: demo produk cepat + CTA jelas; uji angle thumbnail/background live.",
      caption: "TTR jeblok? Hook 60 detikmu belum jual — perbaiki NOW atau buang-buang traffic.",
    });
  }

  const ctr = pulses.ctr;
  if (ctr && ctr.current < benchmarks.ctrPct * 0.95) {
    const down = ctr.current < ctr.previous;
    out.push({
      metric: "CTR",
      reason: down
        ? "CTR turun — penempatan & penjelasan produk di live kurang kuat."
        : "CTR di bawah standar — audience lihat tapi tidak mencoba membuka produk.",
      action:
        "Repositioning: repeat USP 3x per jam, pakai pin produk + demo before-after; rapikan bundle di tile.",
      caption:
        "CTR lemah? Produk kamu “kabur” di stage — pin, demo, ulang, jual.",
    });
  }

  const co = pulses.co;
  if (co && co.current < benchmarks.coPct * 0.95) {
    const down = co.current < co.previous;
    out.push({
      metric: "CO Rate",
      reason: down
        ? "Checkout rate turun — urgency & offer tidak memadai di closing."
        : "Konversi klik-ke-beli di bawah benchmark — gesekan checkout atau value prop lemah.",
      action:
        "Flash voucher terbatas + reminder stock; ringing 3 menit sebelum putus; pastikan skenario closing teruji.",
      caption:
        "Klik banyak tapi bayar dikit? Offer & urgency kamu hambar — kasih alasan FOMO sekarang.",
    });
  }

  const aov = pulses.aov;
  if (aov && aov.current > 0 && aov.current < benchmarks.aovIdr * 0.85) {
    out.push({
      metric: "AOV",
      reason:
        "Keranjang per order tipis — upsell/bundling belum optimal dibanding pola penontonmu.",
      action:
        "Bundling tier (2+1), add-on serum travel, paket hadiah; jadwalkan block khusus upsell tiap 20 menit.",
      caption:
        "AOV rendah? Kamu jual unit, belum jual solusi — bundle & upsell atau rugi margin.",
    });
  }

  if (!out.length) {
    out.push({
      metric: "Performa",
      reason:
        "Mayor metrik utama sejajar atau di atas baseline internal vs benchmark yang diset.",
      action:
        "Pertahankan ritme live; eksperimen kecil-per-session untuk CTR/TTR guna menjaga tren positif.",
      caption: "Angka sudah kuat — jangan puas, skalakan jam prime & SKU hero.",
    });
  }

  return out.slice(0, 6);
}

export function formatInterpretationBlock(opts: {
  gmvTotal: number;
  ordersTotal: number;
  ctrAvg: number;
  ttrAvg: number;
  vsPrevGmvPct: number;
}): string {
  const {
    gmvTotal,
    ordersTotal,
    ctrAvg,
    ttrAvg,
    vsPrevGmvPct,
  } = opts;
  const trend =
    vsPrevGmvPct > 2
      ? "momentum positif"
      : vsPrevGmvPct < -2
        ? "perlu perhatian"
        : "relatif stabil";
  return (
    `Ringkasan: GMV total ${gmvTotal.toLocaleString("id-ID")} IDR dari ${ordersTotal} order terbayar. ` +
    `CTR rata-rata ${ctrAvg.toFixed(2)}% dan TTR ${ttrAvg.toFixed(2)}% memberi sinyal minat & retensi penonton. ` +
    `Banding periode: GMV ${trend} (${vsPrevGmvPct >= 0 ? "+" : ""}${vsPrevGmvPct.toFixed(1)}% vs periode lalu).`
  );
}
