import { Link } from "react-router-dom";
import { formatClassTime } from "@/features/liveclasses/time";
import type { StudentAssignmentListItem } from "./api";
import { SubmissionBadge, formatScore } from "./SubmissionBadge";

/// Shared by the student page and the parent's read-only view (linkFor omitted = no links).
export function AssignmentsList({
  items,
  linkFor,
  empty,
}: {
  items: StudentAssignmentListItem[];
  linkFor?: (a: StudentAssignmentListItem) => string;
  empty: string;
}) {
  if (items.length === 0) {
    return <div className="card p-6 text-center text-slate-500">{empty}</div>;
  }

  const now = Date.now();
  return (
    <ul className="card divide-y divide-slate-100">
      {items.map((a) => {
        const overdue = a.status === "Assigned" && new Date(a.dueAt).getTime() < now;
        const title = <span className="font-semibold">{a.title}</span>;
        return (
          <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              {linkFor ? (
                <Link to={linkFor(a)} className="text-indigo-700 hover:underline">
                  {title}
                </Link>
              ) : (
                title
              )}
              <div className="text-xs text-slate-500">
                {a.subjectOrCourse ? `${a.subjectOrCourse} · ` : ""}
                التسليم: {formatClassTime(a.dueAt)}
                {overdue && <span className="font-semibold text-red-600"> · انتهى الموعد</span>}
              </div>
            </div>
            <div className="flex items-center gap-3">
              {a.status === "Graded" && a.score !== null && (
                <span className="text-sm font-bold text-emerald-700" dir="ltr">
                  {formatScore(a.score)} / {formatScore(a.maxScore)}
                </span>
              )}
              <SubmissionBadge status={a.status} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
