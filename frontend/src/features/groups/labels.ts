import type { Slot, TeachingMode } from "./api";

export const MODE_LABEL: Record<TeachingMode, string> = {
  Online: "أونلاين",
  InPerson: "حضوري",
  Hybrid: "مدمج",
};

// Saudi week order: Saturday first.
export const DAY_ORDER = ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] as const;
export type DayName = (typeof DAY_ORDER)[number];

export const DAY_LABEL: Record<DayName, string> = {
  Saturday: "السبت",
  Sunday: "الأحد",
  Monday: "الاثنين",
  Tuesday: "الثلاثاء",
  Wednesday: "الأربعاء",
  Thursday: "الخميس",
  Friday: "الجمعة",
};

export const formatSlot = (s: Slot) => `${DAY_LABEL[s.day]} ${s.startTime.slice(0, 5)} (${s.durationMinutes} د)`;
