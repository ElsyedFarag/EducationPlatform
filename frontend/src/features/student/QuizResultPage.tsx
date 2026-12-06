import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Alert, Spinner } from "@/components/ui";
import { formatClassTime } from "@/features/liveclasses/time";
import { getAttemptResult } from "@/features/quizzes/api";
import { fmtPts } from "@/features/quizzes/QuizBadge";
import { ReviewList } from "@/features/quizzes/ReviewList";

export function QuizResultPage() {
  const { attemptId = "" } = useParams();
  const q = useQuery({ queryKey: ["quiz-result", attemptId], queryFn: () => getAttemptResult(attemptId), enabled: !!attemptId });

  if (q.isPending) return <Spinner />;
  if (q.isError) {
    return (
      <div className="space-y-3">
        <Alert>النتيجة غير متاحة.</Alert>
        <Link to="/student/quizzes" className="text-indigo-600 hover:underline">
          العودة للاختبارات
        </Link>
      </div>
    );
  }

  const r = q.data;
  const pct = r.maxScore > 0 && r.score !== null ? Math.round((r.score / r.maxScore) * 100) : null;

  return (
    <div className="space-y-6">
      <Link to="/student/quizzes" className="text-sm text-indigo-600 hover:underline">
        → الاختبارات
      </Link>

      <section className="card space-y-2 p-6 text-center">
        <h2 className="text-lg font-bold">نتيجة المحاولة {r.attemptNumber}</h2>
        {r.pendingReview ? (
          <div className="text-2xl font-bold text-amber-700">بانتظار تصحيح المدرس</div>
        ) : (
          <div className="text-4xl font-bold text-indigo-700" dir="ltr">
            {r.score === null ? "—" : fmtPts(r.score)} / {fmtPts(r.maxScore)}
          </div>
        )}
        {pct !== null && <div className="text-slate-500" dir="ltr">{pct}%</div>}
        {r.pendingReview && (
          <p className="text-sm text-slate-600">في الاختبار أسئلة مقالية يصحّحها المدرس، وستظهر درجتك ويصلك إشعار عند الانتهاء.</p>
        )}
        {r.submittedAt && <p className="text-xs text-slate-500">سُلِّمت: {formatClassTime(r.submittedAt)}</p>}
      </section>

      {r.timedOut && <Alert>انتهى الوقت دون تسليم الإجابات، فسُجِّلت الدرجة صفراً.</Alert>}

      {r.items ? (
        <section className="space-y-3">
          <h3 className="text-lg font-bold">مراجعة الإجابات</h3>
          {r.items.some((it) => it.type !== "Essay") || r.items.length === 0 ? null : (
            <p className="text-sm text-slate-500">تظهر هنا إجاباتك المقالية وملاحظات المدرس عليها.</p>
          )}
          <ReviewList items={r.items} />
        </section>
      ) : (
        !r.timedOut && <p className="text-center text-sm text-slate-500">لم يفعّل المدرس إظهار الإجابات الصحيحة لهذا الاختبار.</p>
      )}
    </div>
  );
}
