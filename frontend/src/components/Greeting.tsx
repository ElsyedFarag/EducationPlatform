/// "صباح الخير / مساء الخير" by Saudi time, plus today's date.
export function greetingText(now = new Date()): string {
  const h = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Riyadh" }).format(now)) % 24;
  return h < 5 ? "مساء النور" : h < 12 ? "صباح الخير" : h < 17 ? "طاب يومك" : "مساء الخير";
}

export function todayText(now = new Date()): string {
  return now.toLocaleDateString("ar-SA-u-ca-gregory", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Riyadh" });
}
