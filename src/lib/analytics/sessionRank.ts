type SessionRow = {
  id: string;
  session_date: string | null;
  gmv: number | null;
  new_followers: number | null;
  watch_pv: number | null;
  paid_orders: number | null;
};

function norm(n: number | null | undefined): number {
  if (n == null || !Number.isFinite(n)) return 0;
  return n;
}

function zscore(values: number[], v: number): number {
  const m = values.length
    ? values.reduce((a, b) => a + b, 0) / values.length
    : 0;
  const sd = Math.sqrt(
    values.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(values.length, 1),
  );
  if (sd < 1e-9) return 0;
  return (v - m) / sd;
}

export function scoreSession(r: SessionRow, aggregates: SessionRow[]): number {
  const gmvs = aggregates.map((x) => norm(x.gmv));
  const fos = aggregates.map((x) => norm(x.new_followers));
  const pvs = aggregates.map((x) => norm(x.watch_pv));
  return (
    0.5 * zscore(gmvs, norm(r.gmv)) +
    0.3 * zscore(fos, norm(r.new_followers)) +
    0.2 * zscore(pvs, norm(r.watch_pv))
  );
}

export type RankedCluster = {
  top: SessionRow[];
  bottom: SessionRow[];
  highPotential: SessionRow[];
};

/** High potential: engagement (watch PV) tinggi relatif tapi GMV rendah relatif */
export function rankSessions(rows: SessionRow[]): RankedCluster {
  if (!rows.length) return { top: [], bottom: [], highPotential: [] };
  const withScore = rows.map((r) => ({
    r,
    s: scoreSession(r, rows),
  }));
  const sorted = [...withScore].sort((a, b) => b.s - a.s);
  const top = sorted.slice(0, 3).map((x) => x.r);
  const bottom = [...sorted]
    .sort((a, b) => a.s - b.s)
    .slice(0, 3)
    .map((x) => x.r);

  const hp = rows
    .map((r) => {
      const g = zscore(
        rows.map((x) => norm(x.gmv)),
        norm(r.gmv),
      );
      const eng = zscore(
        rows.map((x) => norm(x.watch_pv)),
        norm(r.watch_pv),
      );
      return { r, pot: eng - g };
    })
    .sort((a, b) => b.pot - a.pot)
    .slice(0, 3)
    .map((x) => x.r);

  return { top, bottom, highPotential: hp };
}
