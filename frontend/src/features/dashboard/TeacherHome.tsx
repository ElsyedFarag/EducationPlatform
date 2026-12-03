import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CountUp } from "@/components/CountUp";
import { greetingText, todayText } from "@/components/Greeting";
import { Alert, Spinner } from "@/components/ui";
import { getDashboard } from "@/features/reports/api";
import { BarChart } from "@/features/reports/BarChart";

const num = (n: number) => n.toLocaleString("en-US");
const when = (iso: string) =>
  new Date(iso).toLocaleString("ar", { weekday: "long", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Riyadh" });

type Tile = { label: string; value: string; count?: number; to?: string; attention?: boolean };

export function TeacherHome() {
  const q = useQuery({ queryKey: ["dashboard"], queryFn: getDashboard });
  if (q.isPending) return <Spinner />;
  if (q.isError) return <Alert>تعذر تحميل البيانات. تأكد من تشغيل الـ API.</Alert>;
  const d = q.data;

  const tiles: Tile[] = [
    { label: "الطلاب", value: num(d.students), count: d.students, to: "/admin/students" },
    { label: "طلبات تسجيل بانتظار المراجعة", value: num(d.pendingRegistrations), count: d.pendingRegistrations, to: "/admin/registrations", attention: d.pendingRegistrations > 0 },
    { label: "دفعات بانتظار المراجعة", value: num(d.pendingPayments), count: d.pendingPayments, to: "/admin/payments", attention: d.pendingPayments > 0 },
    { label: "واجبات لم تُصحَّح", value: num(d.ungradedSubmissions), count: d.ungradedSubmissions, to: "/admin/assignments", attention: d.ungradedSubmissions > 0 },
    { label: "إيراد هذا الشهر (ر.س)", value: num(d.monthRevenue), count: d.monthRevenue, to: "/admin/payments" },
    { label: "حصص خلال 7 أيام", value: num(d.upcomingClassesCount), count: d.upcomingClassesCount, to: "/admin/live-classes" },
    { label: "حضور آخر 30 يوماً", value: d.attendanceRate30Days === null ? "—" : `${num(d.attendanceRate30Days)}%`, to: "/admin/attendance" },
    { label: "مجموعات نشطة / كورسات منشورة", value: `${num(d.activeGroups)} / ${num(d.publishedCourses)}` },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">{greetingText()}</h2>
          <svg className="scribble" viewBox="0 0 72 9" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
            <path d="M2 6.5C14 2 20 8 32 4.5S54 3 70 5.5" />
          </svg>
          <p className="mt-1 text-sm text-slate-500">{todayText()}</p>
        </div>
        <Link to="/admin/reports" className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
          التقارير والتصدير
        </Link>
      </div>

      <dl className="stagger grid gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 shadow-sm sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t, i) => {
          const body = (
            <div className={`relative h-full p-5 transition-colors ${t.attention ? "bg-pencil-soft" : "bg-white"} ${t.to ? "hover:bg-slate-50" : ""}`}>
              {t.attention && <span aria-hidden className="absolute end-4 top-4 h-2 w-2 rounded-full bg-pencil" />}
              <dt className="text-sm text-slate-600">{t.label}</dt>
              <dd className="mt-2 text-3xl font-bold text-slate-900">{t.count !== undefined ? <CountUp value={t.count} /> : t.value}</dd>
            </div>
          );
          return t.to ? (
            <Link key={t.label} to={t.to} className="block" style={{ "--i": i } as CSSProperties}>
              {body}
            </Link>
          ) : (
            <div key={t.label} style={{ "--i": i } as CSSProperties}>{body}</div>
          );
        })}
      </dl>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <h3 className="mb-3 font-bold text-slate-900">الإيراد المقبول آخر 6 أشهر (ر.س)</h3>
          <BarChart data={d.revenue} unit="ر.س" />
        </section>
        <section className="card p-5">
          <h3 className="mb-3 font-bold text-slate-900">طلاب جدد آخر 6 أشهر</h3>
          <BarChart data={d.newStudents} unit="طالب" tone="pencil" />
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <h3 className="mb-3 font-bold text-slate-900">الحصص القادمة</h3>
          {d.upcoming.length === 0 ? (
            <p className="text-sm text-slate-500">لا توجد حصص مجدولة خلال 7 أيام.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {d.upcoming.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="font-semibold text-slate-900">
                    {c.title}
                    {c.groupName && <span className="font-normal text-slate-500"> · {c.groupName}</span>}
                  </span>
                  <span className="shrink-0 text-slate-600">{when(c.startsAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card p-5">
          <h3 className="mb-3 font-bold text-slate-900">لم يدفعوا هذا الشهر</h3>
          {d.unpaidMembers.length === 0 ? (
            <p className="text-sm text-slate-500">كل أعضاء المجموعات المدفوعة سدّدوا هذا الشهر.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {d.unpaidMembers.map((m) => (
                <li key={`${m.studentId}-${m.groupId}`} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="font-semibold text-slate-900">{m.studentName}</span>
                  <span className="text-slate-600">{m.groupName}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
