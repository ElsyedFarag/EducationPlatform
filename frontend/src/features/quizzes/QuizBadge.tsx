import type { QuizStudentState } from "./api";

const STATE: Record<QuizStudentState, { text: string; cls: string }> = {
  Upcoming: { text: "لم يُفتح بعد", cls: "bg-slate-200 text-slate-700" },
  Open: { text: "متاح", cls: "bg-emerald-100 text-emerald-800" },
  InProgress: { text: "جارٍ الحل", cls: "bg-sky-100 text-sky-800" },
  Done: { text: "مكتمل", cls: "bg-indigo-100 text-slate-900" },
  Closed: { text: "انتهى الموعد", cls: "bg-red-100 text-red-800" },
};

export function QuizStateBadge({ state }: { state: QuizStudentState }) {
  const s = STATE[state];
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${s.cls}`}>{s.text}</span>;
}

export const fmtPts = (n: number) => String(Number(n.toFixed(2)));
