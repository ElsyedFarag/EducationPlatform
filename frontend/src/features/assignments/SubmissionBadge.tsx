import type { SubmissionStatus } from "./api";

export const SUBMISSION_LABEL: Record<SubmissionStatus, { text: string; cls: string }> = {
  Assigned: { text: "لم يُسلَّم", cls: "bg-slate-200 text-slate-700" },
  Submitted: { text: "تم التسليم", cls: "bg-sky-100 text-sky-800" },
  Late: { text: "مُسلَّم متأخراً", cls: "bg-amber-100 text-amber-800" },
  Graded: { text: "تم التصحيح", cls: "bg-emerald-100 text-emerald-800" },
};

export function SubmissionBadge({ status }: { status: SubmissionStatus }) {
  const s = SUBMISSION_LABEL[status];
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${s.cls}`}>{s.text}</span>;
}

export const formatScore = (n: number) => String(Number(n.toFixed(2)));
