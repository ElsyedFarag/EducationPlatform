// The platform works in Saudi time (UTC+3, no daylight saving). The API stores UTC.
const SAUDI_OFFSET_MS = 3 * 60 * 60 * 1000;

/** Today's date in Saudi time as YYYY-MM-DD. */
export const saudiToday = () => new Date(Date.now() + SAUDI_OFFSET_MS).toISOString().slice(0, 10);
export const saudiMonth = () => saudiToday().slice(0, 7);

export function addDays(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** UTC instant (ISO) of 00:00 Saudi time on the given day. */
export const saudiDayStartIso = (ymd: string) => new Date(`${ymd}T00:00:00+03:00`).toISOString();

/** UTC ISO -> value for <input type="datetime-local"> expressed in Saudi time. */
export const toSaudiLocalInput = (iso: string) => new Date(new Date(iso).getTime() + SAUDI_OFFSET_MS).toISOString().slice(0, 16);

/** <input type="datetime-local"> value (read as Saudi time) -> UTC ISO. */
export const fromSaudiLocalInput = (v: string) => new Date(`${v}:00+03:00`).toISOString();

export function formatClassTime(iso: string): string {
  return new Date(iso).toLocaleString("ar-SA-u-ca-gregory", {
    timeZone: "Asia/Riyadh",
    weekday: "long",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatClassRange(iso: string, durationMinutes: number): string {
  const end = new Date(new Date(iso).getTime() + durationMinutes * 60_000);
  const endTime = end.toLocaleTimeString("ar-SA-u-ca-gregory", { timeZone: "Asia/Riyadh", hour: "numeric", minute: "2-digit" });
  return `${formatClassTime(iso)} → ${endTime}`;
}
