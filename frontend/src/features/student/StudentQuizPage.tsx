import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Spinner } from "@/components/ui";
import { formatClassTime } from "@/features/liveclasses/time";
import { getMyQuiz } from "@/features/quizzes/api";
import { QuizStateBadge, fmtPts } from "@/features/quizzes/QuizBadge";

export function StudentQuizPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const q = useQuery({ queryKey: ["student-quiz", id], queryFn: () => getMyQuiz(id), enabled: !!id });

  if (q.isPending) return <Spinner />;
  if (q.isError) {
    return (
      <div className="space-y-3">
        <Alert>هذا الاختبار غير متاح لك.</Alert>
        <Link to="/student/quizzes" className="text-indigo-600 hover:underline">
          العودة للاختبارات
        </Link>
      </div>
    );
  }

  const z = q.data;
  const canStart = z.state === "Open" || z.state === "InProgress";

  return (
    <div className="space-y-6">
      <Link to="/student/quizzes" className="text-sm text-indigo-600 hover:underline">
        → الاختبارات
      </Link>

      <section className="card space-y-3 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold">{z.title}</h2>
            {z.subjectOrCourse && <p className="text-sm text-slate-500">{z.subjectOrCourse}</p>}
          </div>
          <QuizStateBadge state={z.state} />
        </div>

        {/* Plain text only (React escapes it). */}
        {z.description && <p className="whitespace-pre-wrap leading-8 text-slate-800">{z.description}</p>}

        <ul className="space-y-1 text-sm text-slate-700">
          <li>الدرجة الكلية: <b>{fmtPts(z.maxScore)}</b></li>
          <li>المدة: <b>{z.timeLimitMinutes ? `${z.timeLimitMinutes} دقيقة` : "بدون حد زمني"}</b></li>
          <li>عدد المحاولات: <b>{z.maxAttempts}</b> (المستخدمة: {z.attempts.length}{z.inProgressAttemptId ? " + محاولة جارية" : ""})</li>
          {z.opensAt && <li>يُفتح: <b>{formatClassTime(z.opensAt)}</b></li>}
          {z.closesAt && <li>يُغلق: <b>{formatClassTime(z.closesAt)}</b></li>}
        </ul>

        {z.state === "Upcoming" && <Alert tone="warning">الاختبار لم يُفتح بعد.</Alert>}
        {z.state === "Closed" && <Alert>انتهى موعد الاختبار.</Alert>}
        {z.state === "InProgress" && <Alert tone="warning">لديك محاولة جارية، والوقت يُحتسب. تابع الحل الآن.</Alert>}
        {z.state === "Open" && z.timeLimitMinutes && (
          <Alert tone="warning">بمجرد الضغط على «ابدأ» يبدأ العدّ التنازلي ({z.timeLimitMinutes} دقيقة) ولا يمكن إيقافه.</Alert>
        )}

        {canStart && (
          <Button onClick={() => navigate(`/student/quizzes/${z.id}/take`)}>{z.state === "InProgress" ? "متابعة الحل" : "ابدأ الاختبار"}</Button>
        )}
      </section>

      {z.attempts.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-lg font-bold">محاولاتي</h3>
          <ul className="card divide-y divide-slate-100">
            {z.attempts.map((a) => (
              <li key={a.attemptId} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <div>
                  <span className="font-semibold">المحاولة {a.attemptNumber}</span>
                  {a.submittedAt && <span className="text-slate-500"> · {formatClassTime(a.submittedAt)}</span>}
                  {a.timedOut && <span className="font-semibold text-red-600"> · انتهى الوقت</span>}
                </div>
                <div className="flex items-center gap-3">
                  {a.pendingReview ? (
                    <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">بانتظار التصحيح</span>
                  ) : (
                    <span className="font-bold" dir="ltr">
                      {a.score === null ? "—" : fmtPts(a.score)} / {fmtPts(a.maxScore)}
                    </span>
                  )}
                  <Link to={`/student/quiz-attempts/${a.attemptId}`} className="font-semibold text-indigo-600 hover:underline">
                    التفاصيل
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
