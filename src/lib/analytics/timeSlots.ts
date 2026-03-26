export type TimeSlotKey =
  | "pagi"
  | "siang"
  | "sore"
  | "malam"
  | "midnight"
  | "other";

export const TIME_SLOT_LABELS: Record<TimeSlotKey, string> = {
  pagi: "Pagi (09.00–13.00)",
  siang: "Siang (13.00–15.00)",
  sore: "Sore (15.00–17.00)",
  malam: "Malam (19.00–23.00)",
  midnight: "Midnight (00.00–04.00)",
  other: "Di luar slot / belum terklasifikasi",
};

/** Jam lokal Asia/Jakarta */
export function bucketTimeSlot(
  iso: string | null | undefined,
): TimeSlotKey | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).formatToParts(d);
  const hour = parseInt(
    parts.find((p) => p.type === "hour")?.value ?? "NaN",
    10,
  );
  if (Number.isNaN(hour)) return null;
  if (hour >= 9 && hour < 13) return "pagi";
  if (hour >= 13 && hour < 15) return "siang";
  if (hour >= 15 && hour < 17) return "sore";
  if (hour >= 19 && hour < 23) return "malam";
  if (hour >= 0 && hour < 4) return "midnight";
  return "other";
}
