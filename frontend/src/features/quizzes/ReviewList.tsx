import type { ReactNode } from "react";
import type { ReviewItem } from "./api";
import { fmtPts } from "./QuizBadge";

/// Per-question review: the chosen option and the correct one, or the essay answer with the teacher's grade.
/// Shared by the teacher and the student result. essayExtra lets the teacher put grading inputs under an essay.
export function ReviewList({
  items,
  chosenLabel = "اختيارك",
  essayExtra,
}: {
  items: ReviewItem[];
  chosenLabel?: string;
  essayExtra?: (item: ReviewItem) => ReactNode;
}) {
  return (
    <ol className="space-y-4">
      {items.map((it, i) => {
        const pending = it.earned === null;
        const scoreCls = pending ? "text-amber-700" : it.earned! > 0 ? "text-emerald-700" : "text-red-700";
        return (
          <li key={it.questionId} className="space-y-2 rounded-lg p-3 border border-slate-200 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="font-semibold">
                {i + 1}. {it.text}
              </div>
              <span className={`text-xs font-bold ${scoreCls}`} dir={pending ? undefined : "ltr"}>
                {pending ? `قيد التصحيح (من ${fmtPts(it.points)})` : `${fmtPts(it.earned!)} / ${fmtPts(it.points)}`}
              </span>
            </div>

            {it.type === "Essay" ? (
              <>
                {it.textAnswer ? (
                  // Plain text only (React escapes it).
                  <p className="whitespace-pre-wrap rounded-md bg-slate-50 px-3 py-2 text-sm leading-7 ring-1 ring-slate-100">{it.textAnswer}</p>
                ) : (
                  <p className="text-xs text-amber-700">لم تتم الإجابة على هذا السؤال</p>
                )}
                {it.feedback && !essayExtra && (
                  <p className="whitespace-pre-wrap rounded-md bg-indigo-50 px-3 py-2 text-sm text-indigo-900">
                    <b>ملاحظة المدرس: </b>
                    {it.feedback}
                  </p>
                )}
                {essayExtra?.(it)}
              </>
            ) : (
              <>
                <ul className="space-y-1 text-sm">
                  {it.options.map((o) => {
                    const chosen = o.id === it.selectedOptionId;
                    const cls = o.isCorrect
                      ? "bg-emerald-50 text-emerald-900 ring-emerald-200"
                      : chosen
                        ? "bg-red-50 text-red-900 ring-red-200"
                        : "ring-slate-100";
                    return (
                      <li key={o.id} className={`flex items-center justify-between gap-2 rounded-md px-3 py-1.5 ring-1 ${cls}`}>
                        <span>{o.text}</span>
                        <span className="text-xs">
                          {chosen && chosenLabel}
                          {chosen && o.isCorrect && " ✓"}
                          {!chosen && o.isCorrect && "الإجابة الصحيحة"}
                        </span>
                      </li>
                    );
                  })}
                </ul>
                {it.selectedOptionId === null && <p className="text-xs text-amber-700">لم تتم الإجابة على هذا السؤال</p>}
              </>
            )}
          </li>
        );
      })}
    </ol>
  );
}
