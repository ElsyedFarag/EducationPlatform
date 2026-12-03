import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Alert, Spinner } from "@/components/ui";
import { AssignmentsList } from "@/features/assignments/AssignmentsList";
import { PaymentsList } from "@/features/payments/PaymentsList";
import { StudentQuizzesList } from "@/features/quizzes/StudentQuizzesList";
import { StatusBadge } from "@/components/StatusBadge";
import { AttendanceBadge } from "@/features/liveclasses/Badges";
import { formatClassTime } from "@/features/liveclasses/time";
import { ProgressBar } from "@/features/student/ProgressBar";
import { StudentClassCard } from "@/features/student/StudentClassCard";
import { formatDate } from "@/utils/format";
import { ChildShowcaseToggle } from "@/features/honor/ChildShowcaseToggle";
import { getChild } from "./api";

export function ChildDetailPage() {
  const { studentId = "" } = useParams();
  const child = useQuery({ queryKey: ["parent-child", studentId], queryFn: () => getChild(studentId), enabled: !!studentId });

  if (child.isPending) return <Spinner />;
  if (child.isError) {
    return (
      <div className="space-y-3">
        <Alert>هذا الطالب غير موجود أو غير مرتبط بحسابك.</Alert>
        <Link to="/parent" className="text-indigo-600 hover:underline">
          العودة للرئيسية
        </Link>
      </div>
    );
  }

  const d = child.data;
  const now = Date.now();
  const upcoming = d.classes
    .filter((c) => c.status === "Scheduled" && new Date(c.startsAt).getTime() + c.durationMinutes * 60_000 >= now)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  return (
    <div className="space-y-6">
      <Link to="/parent" className="text-sm text-indigo-600 hover:underline">
        → أبنائي
      </Link>

      <section className="card space-y-2 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h2 className="text-xl font-bold">{d.profile.fullName}</h2>
          <StatusBadge status={d.status} />
        </div>
        <p className="text-sm text-slate-500">
          {[d.profile.gradeName, d.profile.academicYearName].filter(Boolean).join(" · ") || "—"}
        </p>
        <p className="text-sm text-slate-500" dir="ltr">
          {d.profile.email}
        </p>
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-bold">الحضور والغياب</h3>
        <div className="card space-y-4 p-5">
          <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-5">
            {[
              ["حاضر", d.attendance.present],
              ["غائب", d.attendance.absent],
              ["متأخر", d.attendance.late],
              ["بعذر", d.attendance.excused],
            ].map(([label, n]) => (
              <div key={label}>
                <div className="text-2xl font-bold text-indigo-700">{n}</div>
                <div className="text-xs text-slate-500">{label}</div>
              </div>
            ))}
            <div>
              <div className="text-2xl font-bold text-emerald-700" dir="ltr">
                {d.attendance.ratePercent === null ? "—" : `${d.attendance.ratePercent}%`}
              </div>
              <div className="text-xs text-slate-500">نسبة الحضور</div>
            </div>
          </div>

          {d.attendance.records.length === 0 ? (
            <p className="text-sm text-slate-500">لم يُسجل حضور بعد.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {d.attendance.records.slice(0, 15).map((r) => (
                <li key={r.classId} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <div>
                    <span className="font-semibold">{r.title ?? r.subjectName}</span>
                    <span className="text-slate-500"> · {formatClassTime(r.startsAt)}</span>
                  </div>
                  <AttendanceBadge status={r.status} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-bold">الحصص القادمة</h3>
        {upcoming.length === 0 ? (
          <div className="card p-6 text-center text-slate-500">لا توجد حصص قادمة</div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {upcoming.map((c) => (
              <StudentClassCard key={c.id} c={c} readOnly />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-bold">الواجبات</h3>
        <AssignmentsList items={d.assignments} empty="لا توجد واجبات" />
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-bold">الاختبارات</h3>
        <StudentQuizzesList items={d.quizzes} empty="لا توجد اختبارات" />
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-bold">المدفوعات</h3>
        <PaymentsList items={d.payments} empty="لا توجد مدفوعات مسجلة" />
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-bold">الكورسات</h3>
        {d.courses.length === 0 ? (
          <div className="card p-6 text-center text-slate-500">لا توجد كورسات مسجل فيها</div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {d.courses.map((c) => (
              <div key={c.id} className="card space-y-3 p-5">
                <div>
                  <h4 className="font-bold">{c.title}</h4>
                  <p className="text-sm text-slate-500">
                    {c.subjectName} · {c.gradeName}
                  </p>
                  {(c.startDate || c.endDate) && (
                    <p className="mt-0.5 text-xs text-slate-400">
                      {c.startDate ? formatDate(c.startDate) : "…"} ← {c.endDate ? formatDate(c.endDate) : "…"}
                    </p>
                  )}
                </div>
                <ProgressBar done={c.completedCount} total={c.lessonsCount} />
              </div>
            ))}
          </div>
        )}
      </section>

      <ChildShowcaseToggle studentId={studentId} />
    </div>
  );
}
