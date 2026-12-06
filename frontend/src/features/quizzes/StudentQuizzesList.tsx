import { Link } from "react-router-dom";
import { formatClassTime } from "@/features/liveclasses/time";
import type { StudentQuizListItem } from "./api";
import { QuizStateBadge, fmtPts } from "./QuizBadge";

/// Shared by the student page and the parent's read-only view (linkFor omitted = no links).
export function StudentQuizzesList({
  items,
  linkFor,
  empty,
}: {
  items: StudentQuizListItem[];
  linkFor?: (q: StudentQuizListItem) => string;
  empty: string;
}) {
  if (items.length === 0) {
    return <div className="card p-6 text-center text-slate-500">{empty}</div>;
  }
  return (
    <ul className="card divide-y divide-slate-100">
      {items.map((q) => {
        const title = <span className="font-semibold">{q.title}</span>;
        return (
          <li key={q.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              {linkFor ? (
                <Link to={linkFor(q)} className="text-indigo-700 hover:underline">
                  {title}
                </Link>
              ) : (
                title
              )}
              <div className="text-xs text-slate-500">
                {q.subjectOrCourse ? `${q.subjectOrCourse} · ` : ""}
                {q.timeLimitMinutes ? `${q.timeLimitMinutes} دقيقة · ` : ""}
                المحاولات: {q.attemptsUsed}/{q.maxAttempts}
                {q.closesAt ? ` · يُغلق: ${formatClassTime(q.closesAt)}` : ""}
              </div>
            </div>
            <div className="flex items-center gap-3">
              {q.pendingReview && (
                <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">بانتظار التصحيح</span>
              )}
              {q.bestScore !== null && (
                <span className="text-sm font-bold text-indigo-700" dir="ltr">
                  {fmtPts(q.bestScore)} / {fmtPts(q.maxScore)}
                </span>
              )}
              <QuizStateBadge state={q.state} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
