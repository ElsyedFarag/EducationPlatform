import { useQuery } from "@tanstack/react-query";
import { Alert, Spinner, EmptyState } from "@/components/ui";
import { AttendanceBadge } from "@/features/liveclasses/Badges";
import { formatClassTime } from "@/features/liveclasses/time";
import { getMyAttendance, listMyClasses } from "./api";
import { StudentClassCard } from "./StudentClassCard";

export function StudentClassesPage() {
  const classes = useQuery({ queryKey: ["student-classes"], queryFn: listMyClasses });
  const attendance = useQuery({ queryKey: ["student-attendance"], queryFn: getMyAttendance });

  const now = Date.now();
  const isUpcoming = (startsAt: string, minutes: number) => new Date(startsAt).getTime() + minutes * 60_000 >= now;
  const upcoming = (classes.data ?? []).filter((c) => c.status === "Scheduled" && isUpcoming(c.startsAt, c.durationMinutes));
  const past = (classes.data ?? [])
    .filter((c) => !upcoming.includes(c))
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt));

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h2 className="text-xl font-bold">حصصي القادمة</h2>
        {classes.isPending ? (
          <Spinner />
        ) : classes.isError ? (
          <Alert>تعذر تحميل الحصص.</Alert>
        ) : upcoming.length === 0 ? (
          <EmptyState title="لا توجد حصص قادمة" />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {upcoming.map((c) => (
              <StudentClassCard key={c.id} c={c} />
            ))}
          </div>
        )}
        <p className="text-xs text-slate-500">يظهر رابط الدخول للحصص الأونلاين قبل الموعد بـ 10 دقائق.</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">سجل حضوري</h2>
        {attendance.isPending ? (
          <Spinner />
        ) : attendance.isError ? (
          <Alert>تعذر تحميل سجل الحضور.</Alert>
        ) : (
          <div className="card space-y-4 p-5">
            <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-5">
              {[
                ["حاضر", attendance.data.present],
                ["غائب", attendance.data.absent],
                ["متأخر", attendance.data.late],
                ["بعذر", attendance.data.excused],
              ].map(([label, n]) => (
                <div key={label}>
                  <div className="text-2xl font-bold text-indigo-700">{n}</div>
                  <div className="text-xs text-slate-500">{label}</div>
                </div>
              ))}
              <div>
                <div className="text-2xl font-bold text-emerald-700" dir="ltr">
                  {attendance.data.ratePercent === null ? "—" : `${attendance.data.ratePercent}%`}
                </div>
                <div className="text-xs text-slate-500">نسبة الحضور</div>
              </div>
            </div>

            {attendance.data.records.length === 0 ? (
              <p className="text-sm text-slate-500">لم يُسجل حضورك في أي حصة بعد.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {attendance.data.records.map((r) => (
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
        )}
      </section>

      {past.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold">حصص سابقة</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {past.map((c) => (
              <StudentClassCard key={c.id} c={c} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
