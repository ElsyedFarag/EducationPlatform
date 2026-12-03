import type { CSSProperties } from "react";
import { ReviewNudge } from "@/features/reviews/ReviewNudge";
import { Link } from "react-router-dom";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { CountUp } from "@/components/CountUp";
import { greetingText, todayText } from "@/components/Greeting";
import { Alert, Spinner } from "@/components/ui";
import { formatDate } from "@/utils/format";
import { getProfile, listMyClasses, listMyCourses, type PortalCourse } from "./api";
import { ProgressBar } from "./ProgressBar";
import { StudentClassCard } from "./StudentClassCard";

export function StudentHome() {
  const profile = useQuery({ queryKey: ["student-profile"], queryFn: getProfile });
  const courses = useQuery({ queryKey: ["student-courses"], queryFn: listMyCourses });
  const classes = useQuery({ queryKey: ["student-classes"], queryFn: listMyClasses });

  const now = Date.now();
  const nextClasses = (classes.data ?? [])
    .filter((c) => c.status === "Scheduled" && new Date(c.startsAt).getTime() + c.durationMinutes * 60_000 >= now)
    .slice(0, 3);

  const myCourses = (courses.data ?? []).filter((c) => c.isEnrolled);
  const totalLessons = myCourses.reduce((n, c) => n + c.lessonsCount, 0);
  const doneLessons = myCourses.reduce((n, c) => n + c.completedCount, 0);
  const overall = totalLessons === 0 ? 0 : Math.round((doneLessons / totalLessons) * 100);

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-l from-indigo-700 to-indigo-500 p-6 text-white shadow-[0_12px_32px_rgb(47_79_176/0.25)]">
        <div aria-hidden className="dots absolute inset-y-0 start-0 w-1/2 opacity-20 [mask-image:linear-gradient(to_right,black,transparent)]" />
        <div className="relative">
        {profile.isPending ? (
          <div className="h-12" />
        ) : profile.isError ? (
          <h2 className="text-xl font-bold text-white">أهلاً بك</h2>
        ) : (
          <>
            <p className="text-sm text-indigo-100">{greetingText()} · {todayText()}</p>
            <h2 className="mt-0.5 text-2xl font-bold text-white">أهلاً {profile.data.fullName}</h2>
            <p className="mt-1 text-sm text-indigo-100">
              {[profile.data.gradeName, profile.data.academicYearName].filter(Boolean).join(" · ") || "مرحباً بك في المنصة"}
            </p>
          </>
        )}
        </div>
      </section>
      <ReviewNudge to="/student/review" />

      <div className="stagger grid grid-cols-3 gap-3">
        {[
          { label: "كورساتي", node: <CountUp value={myCourses.length} />, to: undefined },
          { label: "حصص قادمة", node: <CountUp value={nextClasses.length} />, to: "/student/classes" },
          { label: "إنجازي", node: <><CountUp value={overall} />%</>, to: undefined },
        ].map((t, i) => {
          const body = (
            <>
              <div className="text-2xl font-bold text-indigo-700">{t.node}</div>
              <div className="text-xs text-slate-500">{t.label}</div>
            </>
          );
          const cls = "card p-4 text-center";
          const style = { "--i": i } as CSSProperties;
          return t.to ? (
            <Link key={t.label} to={t.to} className={cls} style={style}>{body}</Link>
          ) : (
            <div key={t.label} className={cls} style={style}>{body}</div>
          );
        })}
      </div>

      {nextClasses.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold">حصصي القادمة</h3>
            <Link to="/student/classes" className="text-sm font-semibold text-indigo-600 hover:underline">
              عرض الكل
            </Link>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {nextClasses.map((c) => (
              <StudentClassCard key={c.id} c={c} />
            ))}
          </div>
        </section>
      )}

      <CourseSection
        title="كورساتي"
        query={courses}
        pick={(c) => c.isEnrolled}
        empty="لم يسجّلك المدرس في أي كورس بعد. ستجد هنا كل كورس يشركك فيه، وتجد أدناه الكورسات المفتوحة لك."
      />
      <CourseSection title="كورسات مفتوحة لك" query={courses} pick={(c) => !c.isEnrolled} hideWhenEmpty />
    </div>
  );
}

function CourseSection({
  title,
  query,
  pick,
  empty,
  hideWhenEmpty,
}: {
  title: string;
  query: UseQueryResult<PortalCourse[]>;
  pick: (c: PortalCourse) => boolean;
  empty?: string;
  hideWhenEmpty?: boolean;
}) {
  const list = (query.data ?? []).filter(pick);
  if (hideWhenEmpty && (query.isPending || list.length === 0)) return null;

  return (
    <section className="space-y-3">
      <h3 className="text-lg font-bold">{title}</h3>
      {query.isPending ? (
        <Spinner />
      ) : query.isError ? (
        <Alert>تعذر تحميل الكورسات. حاول مرة أخرى بعد قليل.</Alert>
      ) : list.length === 0 ? (
        <div className="card p-8 text-center text-slate-500">{empty}</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {list.map((c) => (
            <Link
              key={c.id}
              to={`/student/courses/${c.id}`}
              className="card space-y-3 p-5"
            >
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
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
