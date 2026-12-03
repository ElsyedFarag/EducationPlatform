import type { AttendanceStatus, LiveClassStatus } from "./api";

export const CLASS_STATUS_LABEL: Record<LiveClassStatus, { text: string; cls: string }> = {
  Scheduled: { text: "مجدولة", cls: "bg-indigo-100 text-indigo-800" },
  Completed: { text: "منتهية", cls: "bg-emerald-100 text-emerald-800" },
  Cancelled: { text: "ملغاة", cls: "bg-slate-200 text-slate-700" },
};

export const ATTENDANCE_LABEL: Record<AttendanceStatus, { text: string; cls: string }> = {
  Present: { text: "حاضر", cls: "bg-emerald-100 text-emerald-800" },
  Absent: { text: "غائب", cls: "bg-red-100 text-red-800" },
  Late: { text: "متأخر", cls: "bg-amber-100 text-amber-800" },
  Excused: { text: "بعذر", cls: "bg-sky-100 text-sky-800" },
};

export const ATTENDANCE_OPTIONS = Object.keys(ATTENDANCE_LABEL) as AttendanceStatus[];
