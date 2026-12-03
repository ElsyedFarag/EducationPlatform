import { Link } from "react-router-dom";
import { ReviewNudge } from "@/features/reviews/ReviewNudge";
import { useQuery } from "@tanstack/react-query";
import { greetingText, todayText } from "@/components/Greeting";
import { Alert, Spinner, EmptyState } from "@/components/ui";
import { StatusBadge } from "@/components/StatusBadge";
import { formatClassTime } from "@/features/liveclasses/time";
import { listChildren } from "./api";

export function ParentHome() {
  const children = useQuery({ queryKey: ["parent-children"], queryFn: listChildren });

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-l from-indigo-700 to-indigo-500 p-6 text-white shadow-[0_12px_32px_rgb(47_79_176/0.25)]">
        <div aria-hidden className="dots absolute inset-y-0 start-0 w-1/2 opacity-20 [mask-image:linear-gradient(to_right,black,transparent)]" />
        <div className="relative">
          <p className="text-sm text-indigo-100">{greetingText()} · {todayText()}</p>
          <h2 className="mt-0.5 text-2xl font-bold text-white">أهلاً بك</h2>
          <p className="mt-1 text-sm text-indigo-100">تابع مستوى أبنائك وحضورهم وحصصهم القادمة.</p>
        </div>
      </section>
      <ReviewNudge to="/parent/review" />

      <section className="space-y-3">
        <h3 className="text-lg font-bold">أبنائي</h3>

        {children.isPending ? (
          <Spinner />
        ) : children.isError ? (
          <Alert>تعذر تحميل البيانات. حاول مرة أخرى بعد قليل.</Alert>
        ) : children.data.length === 0 ? (
          <EmptyState title="لا يوجد أبناء مرتبطون بحسابك حالياً. تواصل مع المدرس لربط حسابك بحساب ابنك." />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {children.data.map((c) => (
              <Link
                key={c.studentId}
                to={`/parent/children/${c.studentId}`}
                className="card space-y-3 p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-lg font-bold text-indigo-700">
                      {c.fullName.charAt(0)}
                    </span>
                    <div>
                      <h4 className="font-bold">{c.fullName}</h4>
                      <p className="text-sm text-slate-500">
                        {[c.gradeName, c.academicYearName].filter(Boolean).join(" · ") || "—"}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={c.status} />
                </div>

                <div className="grid grid-cols-2 gap-3 text-center">
                  <div className="rounded-lg bg-slate-50 p-2">
                    <div className="text-xl font-bold text-indigo-700">{c.coursesCount}</div>
                    <div className="text-xs text-slate-500">كورس</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2">
                    <div className="text-xl font-bold text-emerald-700" dir="ltr">
                      {c.attendanceRatePercent === null ? "—" : `${c.attendanceRatePercent}%`}
                    </div>
                    <div className="text-xs text-slate-500">نسبة الحضور</div>
                  </div>
                </div>

                <p className="text-sm text-slate-600">
                  {c.nextClass ? (
                    <>
                      الحصة القادمة: <span className="font-semibold">{c.nextClass.title ?? c.nextClass.subjectName}</span> ·{" "}
                      {formatClassTime(c.nextClass.startsAt)}
                    </>
                  ) : (
                    "لا توجد حصص قادمة"
                  )}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
