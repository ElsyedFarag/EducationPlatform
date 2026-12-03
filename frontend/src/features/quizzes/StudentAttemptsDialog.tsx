import { useQuery } from "@tanstack/react-query";
import { Alert, Spinner } from "@/components/ui";
import { Modal } from "@/components/Modal";
import { formatClassTime } from "@/features/liveclasses/time";
import { getStudentAttempts } from "./api";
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
            <section key={a.attemptId} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-bold">المحاولة {a.attemptNumber}</h4>
                <span className="text-sm font-bold" dir="ltr">
                  {a.score === null ? "—" : fmtPts(a.score)} / {fmtPts(a.maxScore)}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                بدأت: {formatClassTime(a.startedAt)}
                {a.submittedAt && ` · سُلِّمت: ${formatClassTime(a.submittedAt)}`}
                {a.timedOut && <span className="font-semibold text-red-600"> · انتهى الوقت دون تسليم</span>}
              </p>
              {a.items && <ReviewList items={a.items} chosenLabel="اختيار الطالب" />}
            </section>
          ))}
        </div>
      )}
    </Modal>
  );
}
