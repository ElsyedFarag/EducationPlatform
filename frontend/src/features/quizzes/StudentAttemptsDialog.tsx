import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Spinner } from "@/components/ui";
import { Modal } from "@/components/Modal";
import { formatClassTime } from "@/features/liveclasses/time";
import { errorMessage } from "@/utils/errors";
import { getStudentAttempts, gradeAttempt, type AttemptResult, type ReviewItem } from "./api";
import { fmtPts } from "./QuizBadge";
import { ReviewList } from "./ReviewList";

export function StudentAttemptsDialog({ quizId, studentId, studentName, onClose }: { quizId: string; studentId: string; studentName: string; onClose: () => void }) {
  const q = useQuery({ queryKey: ["quiz-attempts", quizId, studentId], queryFn: () => getStudentAttempts(quizId, studentId) });

  return (
    <Modal title={`محاولات ${studentName}`} onClose={onClose} wide>
      {q.isPending ? (
        <Spinner />
      ) : q.isError ? (
        <Alert>تعذر تحميل المحاولات.</Alert>
      ) : q.data.length === 0 ? (
        <p className="text-slate-500">لم يسلّم الطالب أي محاولة.</p>
      ) : (
        <div className="space-y-6">
          {q.data.map((a) => (
            <AttemptSection key={a.attemptId} quizId={quizId} studentId={studentId} attempt={a} />
          ))}
        </div>
      )}
    </Modal>
  );
}

type Draft = Record<string, { points: string; feedback: string }>;

function AttemptSection({ quizId, studentId, attempt: a }: { quizId: string; studentId: string; attempt: AttemptResult }) {
  const qc = useQueryClient();
  const essays = (a.items ?? []).filter((it) => it.type === "Essay" && it.textAnswer);
  const gradable = essays.length > 0 && !a.timedOut;
  const [draft, setDraft] = useState<Draft>(() =>
    Object.fromEntries(essays.map((it) => [it.questionId, { points: it.earned === null ? "" : String(it.earned), feedback: it.feedback ?? "" }])),
  );
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const save = useMutation({
    mutationFn: () =>
      gradeAttempt(
        a.attemptId,
        essays
          .filter((it) => draft[it.questionId]?.points.trim() !== "")
          .map((it) => ({
            questionId: it.questionId,
            points: Number(draft[it.questionId].points),
            feedback: draft[it.questionId].feedback.trim() || undefined,
          })),
      ),
    onSuccess: () => {
      setError(null);
      setSaved(true);
      void qc.invalidateQueries({ queryKey: ["quiz-attempts", quizId, studentId] });
      void qc.invalidateQueries({ queryKey: ["quiz", quizId] });
      void qc.invalidateQueries({ queryKey: ["quizzes"] });
    },
    onError: (e) => {
      setSaved(false);
      setError(errorMessage(e));
    },
  });

  const set = (qid: string, patch: Partial<Draft[string]>) => {
    setSaved(false);
    setDraft((d) => ({ ...d, [qid]: { ...d[qid], ...patch } }));
  };

  const invalid = essays.find((it) => {
    const v = draft[it.questionId]?.points.trim() ?? "";
    if (v === "") return false;
    const n = Number(v);
    return Number.isNaN(n) || n < 0 || n > it.points;
  });
  const anyFilled = essays.some((it) => (draft[it.questionId]?.points.trim() ?? "") !== "");

  const essayExtra = (it: ReviewItem) => {
    if (!gradable || !it.textAnswer) return null;
    const d = draft[it.questionId] ?? { points: "", feedback: "" };
    return (
      <div className="grid gap-2 rounded-md bg-amber-50/60 p-2 sm:grid-cols-[8rem_1fr]">
        <label className="text-xs font-semibold text-slate-700">
          الدرجة (من {fmtPts(it.points)})
          <input
            type="number"
            step="0.5"
            min="0"
            max={it.points}
            dir="ltr"
            value={d.points}
            onChange={(e) => set(it.questionId, { points: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm outline-none focus:ring-2 focus:border-indigo-600 focus:ring-indigo-600/25"
          />
        </label>
        <label className="text-xs font-semibold text-slate-700">
          ملاحظة للطالب (اختياري)
          <textarea
            rows={2}
            maxLength={2000}
            value={d.feedback}
            onChange={(e) => set(it.questionId, { feedback: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm outline-none focus:ring-2 focus:border-indigo-600 focus:ring-indigo-600/25"
          />
        </label>
      </div>
    );
  };

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-bold">المحاولة {a.attemptNumber}</h4>
        {a.pendingReview ? (
          <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">بانتظار التصحيح</span>
        ) : (
          <span className="text-sm font-bold" dir="ltr">
            {a.score === null ? "—" : fmtPts(a.score)} / {fmtPts(a.maxScore)}
          </span>
        )}
      </div>
      <p className="text-xs text-slate-500">
        بدأت: {formatClassTime(a.startedAt)}
        {a.submittedAt && ` · سُلِّمت: ${formatClassTime(a.submittedAt)}`}
        {a.timedOut && <span className="font-semibold text-red-600"> · انتهى الوقت دون تسليم</span>}
      </p>
      {a.items && <ReviewList items={a.items} chosenLabel="اختيار الطالب" essayExtra={essayExtra} />}

      {gradable && (
        <div className="space-y-2">
          {invalid && <Alert>درجة السؤال «{invalid.text.slice(0, 40)}» يجب أن تكون بين 0 و {fmtPts(invalid.points)}</Alert>}
          {error && <Alert>{error}</Alert>}
          {saved && <Alert tone="success">تم حفظ التصحيح.{a.pendingReview ? " ما زالت هناك إجابات بدون درجة." : " اكتملت درجة هذه المحاولة."}</Alert>}
          <div className="flex justify-end">
            <Button variant="success" disabled={!!invalid || !anyFilled || save.isPending} onClick={() => save.mutate()}>
              {save.isPending ? "جارٍ الحفظ..." : "حفظ التصحيح"}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
