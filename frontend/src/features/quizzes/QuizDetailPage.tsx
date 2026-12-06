import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Spinner } from "@/components/ui";
import { ActiveBadge, DataTable } from "@/components/DataTable";
import { listCourses } from "@/features/courses/api";
import { listGroups } from "@/features/groups/api";
import { formatClassTime } from "@/features/liveclasses/time";
import { errorMessage } from "@/utils/errors";
import { deleteQuestion, deleteQuiz, getQuiz, saveQuestionToBank, setQuizPublished, type QuizQuestion } from "./api";
import { PickFromBankDialog } from "./PickFromBankDialog";
import { fmtPts } from "./QuizBadge";
import { QuestionDialog } from "./QuestionDialog";
import { QuizForm } from "./QuizForm";
import { StudentAttemptsDialog } from "./StudentAttemptsDialog";
import { confirmDialog } from "@/components/Confirm";

export function QuizDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [pickingBank, setPickingBank] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [questionDialog, setQuestionDialog] = useState<{ question?: QuizQuestion } | null>(null);
  const [viewing, setViewing] = useState<{ id: string; name: string } | null>(null);

  const q = useQuery({ queryKey: ["quiz", id], queryFn: () => getQuiz(id), enabled: !!id });
  const groups = useQuery({ queryKey: ["groups", "", "", "", ""], queryFn: () => listGroups({}), enabled: editing });
  const courses = useQuery({ queryKey: ["courses", "all"], queryFn: () => listCourses({}), enabled: editing });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["quiz", id] });
    void qc.invalidateQueries({ queryKey: ["quizzes"] });
  };

  const publish = useMutation({
    mutationFn: (v: boolean) => setQuizPublished(id, v),
    onSuccess: () => {
      setError(null);
      refresh();
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const toBank = useMutation({
    mutationFn: (questionId: string) => saveQuestionToBank(questionId),
    onSuccess: () => {
      setError(null);
      setNotice("تم حفظ السؤال في بنك الأسئلة");
      void qc.invalidateQueries({ queryKey: ["question-bank"] });
    },
    onError: (e) => {
      setNotice(null);
      setError(errorMessage(e));
    },
  });

  const removeQuestion = useMutation({
    mutationFn: (qid: string) => deleteQuestion(qid),
    onSuccess: () => {
      setError(null);
      refresh();
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: () => deleteQuiz(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["quizzes"] });
      navigate("/admin/quizzes");
    },
    onError: (e) => setError(errorMessage(e)),
  });

  if (q.isPending) return <Spinner />;
  if (q.isError) {
    return (
      <div className="space-y-3">
        <Alert>الاختبار غير موجود.</Alert>
        <Link to="/admin/quizzes" className="text-indigo-600 hover:underline">
          العودة للاختبارات
        </Link>
      </div>
    );
  }

  const z = q.data;

  return (
    <div className="space-y-6">
      <Link to="/admin/quizzes" className="text-sm text-indigo-600 hover:underline">
        → الاختبارات
      </Link>

      <section className="card space-y-3 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold">{z.title}</h2>
            <p className="text-sm text-slate-500">
              {z.targetLabel}
              {z.liveClassLabel && (
                <>
                  {" · بعد حصة: "}
                  <Link to={`/admin/live-classes/${z.liveClassId}`} className="text-indigo-600 hover:underline">
                    {z.liveClassLabel}
                  </Link>
                </>
              )}
            </p>
            {z.targetStudents.length > 0 && (
              <p className="mt-1 text-xs text-slate-500">الطلاب: {z.targetStudents.map((s) => s.fullName).join("، ")}</p>
            )}
          </div>
          <ActiveBadge active={z.isPublished} on="منشور" off="مسودة" />
        </div>

        <dl className="grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-slate-500">المدة</dt>
            <dd className="font-semibold">{z.timeLimitMinutes ? `${z.timeLimitMinutes} دقيقة` : "بدون حد زمني"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">المحاولات</dt>
            <dd className="font-semibold">{z.maxAttempts}</dd>
          </div>
          <div>
            <dt className="text-slate-500">الدرجة الكلية</dt>
            <dd className="font-semibold">{fmtPts(z.totalPoints)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">يُفتح</dt>
            <dd className="font-semibold">{z.opensAt ? formatClassTime(z.opensAt) : "فوراً"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">يُغلق</dt>
            <dd className="font-semibold">{z.closesAt ? formatClassTime(z.closesAt) : "مفتوح"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">إظهار الإجابات للطالب</dt>
            <dd className="font-semibold">{z.showAnswers ? "نعم" : "لا"}</dd>
          </div>
        </dl>

        {z.description && <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm">{z.description}</p>}
        {error && <Alert>{error}</Alert>}

        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={() => setEditing(true)}>
            تعديل
          </Button>
          <Button variant={z.isPublished ? "ghost" : "success"} disabled={publish.isPending} onClick={() => publish.mutate(!z.isPublished)}>
            {z.isPublished ? "إلغاء النشر" : "نشر للطلاب"}
          </Button>
          <Button
            variant="danger"
            disabled={remove.isPending}
            onClick={() => {
              void confirmDialog("سيتم حذف الاختبار وكل محاولات الطلاب ونتائجهم نهائياً. هل أنت متأكد؟").then((ok) => {
                if (ok) remove.mutate();
              });
            }}
          >
            حذف
          </Button>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-bold">الأسئلة ({z.questions.length})</h3>
          <div className="flex gap-2">
            <Button variant="ghost" disabled={z.hasAttempts} onClick={() => setPickingBank(true)}>
              من بنك الأسئلة
            </Button>
            <Button variant="ghost" disabled={z.hasAttempts} onClick={() => setQuestionDialog({})}>
              + إضافة سؤال
            </Button>
          </div>
        </div>
        {notice && <Alert tone="success">{notice}</Alert>}
        {z.hasAttempts && <Alert tone="warning">بدأ الطلاب في الحل، فلا يمكن إضافة الأسئلة أو تعديلها أو حذفها.</Alert>}

        {z.questions.length === 0 ? (
          <div className="card p-6 text-center text-slate-500">أضف أسئلة الاختبار ثم انشره</div>
        ) : (
          <ol className="space-y-3">
            {z.questions.map((qq, i) => (
              <li key={qq.id} className="card space-y-2 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="font-semibold">
                    {i + 1}. {qq.text}
                  </div>
                  <span className="text-xs text-slate-500">
                    {qq.type === "Essay" && "مقالي · "}
                    {fmtPts(qq.points)} درجة
                  </span>
                </div>
                {qq.type === "Essay" ? (
                  <p className="rounded-md bg-amber-50 px-3 py-1.5 text-sm text-amber-900">سؤال مقالي: يكتب الطالب إجابته وتصحّحها أنت.</p>
                ) : (
                <ul className="space-y-1 text-sm">
                  {qq.options.map((o) => (
                    <li
                      key={o.id}
                      className={`rounded-md px-3 py-1.5 ring-1 ${o.isCorrect ? "bg-emerald-50 text-emerald-900 ring-emerald-200" : "ring-slate-100"}`}
                    >
                      {o.text}
                      {o.isCorrect && <span className="text-xs"> ✓ الإجابة الصحيحة</span>}
                    </li>
                  ))}
                </ul>
                )}
                <div className="flex flex-wrap gap-3 text-sm">
                  <button
                    className="font-semibold text-slate-600 hover:underline"
                    disabled={toBank.isPending}
                    onClick={() => toBank.mutate(qq.id)}
                  >
                    حفظ في البنك
                  </button>
                </div>
                {!z.hasAttempts && (
                  <div className="flex gap-3 text-sm">
                    <button className="font-semibold text-indigo-600 hover:underline" onClick={() => setQuestionDialog({ question: qq })}>
                      تعديل
                    </button>
                    <button
                      className="font-semibold text-red-600 hover:underline"
                      disabled={removeQuestion.isPending}
                      onClick={() => {
                        void confirmDialog("حذف هذا السؤال؟").then((ok) => {
                          if (ok) removeQuestion.mutate(qq.id);
                        });
                      }}
                    >
                      حذف
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-bold">نتائج الطلاب</h3>
        {z.students.length === 0 ? (
          <div className="card p-6 text-center text-slate-500">لا يوجد طلاب في هذه الجهة بعد</div>
        ) : (
          <DataTable headers={["الطالب", "المحاولات", "أفضل درجة", "آخر تسليم", ""]}>
            {z.students.map((s) => (
              <tr key={s.studentId}>
                <td className="px-4 py-3 font-semibold">{s.studentName}</td>
                <td className="px-4 py-3">{s.attemptsCount}</td>
                <td className="px-4 py-3" dir="ltr">
                  {s.bestScore === null ? "—" : `${fmtPts(s.bestScore)} / ${fmtPts(z.totalPoints)}`}
                  {s.pendingReviewCount > 0 && (
                    <span className="ms-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800" dir="rtl">
                      بانتظار التصحيح
                    </span>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-xs">{s.lastSubmittedAt ? formatClassTime(s.lastSubmittedAt) : "—"}</td>
                <td className="px-4 py-3">
                  {s.attemptsCount > 0 && (
                    <button onClick={() => setViewing({ id: s.studentId, name: s.studentName })} className="font-semibold text-indigo-600 hover:underline">
                      {s.pendingReviewCount > 0 ? "تصحيح الإجابات" : "عرض الإجابات"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </DataTable>
        )}
      </section>

      {editing && <QuizForm quiz={z} groups={groups.data ?? []} courses={courses.data ?? []} onClose={() => setEditing(false)} />}
      {pickingBank && <PickFromBankDialog quizId={id} onClose={() => setPickingBank(false)} />}
      {questionDialog && <QuestionDialog quizId={id} question={questionDialog.question} onClose={() => setQuestionDialog(null)} />}
      {viewing && <StudentAttemptsDialog quizId={id} studentId={viewing.id} studentName={viewing.name} onClose={() => setViewing(null)} />}
    </div>
  );
}
