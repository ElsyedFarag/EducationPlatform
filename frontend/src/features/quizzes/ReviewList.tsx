import type { ReviewItem } from "./api";
import { fmtPts } from "./QuizBadge";

/// Per-question review: the chosen option and the correct one. Shared by the teacher and the student result.
export function ReviewList({ items, chosenLabel = "اختيارك" }: { items: ReviewItem[]; chosenLabel?: string }) {
  return (
    <ol className="space-y-4">
      {items.map((it, i) => {
        const correct = it.earned > 0;
        return (
          <li key={it.questionId} className="space-y-2 rounded-lg p-3 border border-slate-200 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="font-semibold">
                {i + 1}. {it.text}
              </div>
              <span className={`text-xs font-bold ${correct ? "text-emerald-700" : "text-red-700"}`} dir="ltr">
                {fmtPts(it.earned)} / {fmtPts(it.points)}
              </span>
            </div>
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
          </li>
        );
      })}
    </ol>
  );
}
