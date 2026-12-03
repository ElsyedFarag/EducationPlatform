import type { HonorCategory } from "./api";

export const CATEGORY_LABEL: Record<HonorCategory, string> = {
  TopScore: "الأعلى درجة",
  MostImproved: "الأكثر تحسناً",
  Committed: "الأكثر التزاماً",
  Custom: "تميّز",
};

// Tailwind classes per category: a different tint for each so the board is easy to scan.
export const CATEGORY_TONE: Record<HonorCategory, string> = {
  TopScore: "bg-amber-50 text-amber-800 ring-amber-200",
  MostImproved: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  Committed: "bg-sky-50 text-sky-800 ring-sky-200",
  Custom: "bg-indigo-50 text-indigo-800 ring-indigo-200",
};

export const formatAwardDate = (dateOnly: string) =>
  new Date(dateOnly + "T00:00:00Z").toLocaleDateString("ar-SA-u-ca-gregory", { timeZone: "UTC", dateStyle: "long" });
