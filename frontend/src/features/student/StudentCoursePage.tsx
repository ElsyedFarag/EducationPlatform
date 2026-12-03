import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Alert, Spinner, EmptyState } from "@/components/ui";
import { LESSON_TYPE_LABEL } from "@/features/courses/labels";
import { getMyCourse } from "./api";
import { ProgressBar } from "./ProgressBar";

export function StudentCoursePage() {
  const { id = "" } = useParams();
  const course = useQuery({ queryKey: ["student-course", id], queryFn: () => getMyCourse(id), enabled: !!id });

  if (course.isPending) return <Spinner />;
  if (course.isError) {
    return (
      <div className="space-y-3">
        <Alert>هذا الكورس غير متاح لك.</Alert>
        <Link to="/student" className="text-indigo-600 hover:underline">
          العودة للرئيسية
        </Link>
      </div>
    );
  }

  const c = course.data;
  return (
    <div className="space-y-6">
      <Link to="/student" className="text-sm text-indigo-600 hover:underline">
        → كورساتي
      </Link>

      <section className="card space-y-3 p-5">
        <h2 className="text-xl font-bold">{c.title}</h2>
        <p className="text-sm text-slate-500">
          {c.subjectName} · {c.gradeName}
        </p>
        {c.description && <p className="whitespace-pre-wrap text-sm text-slate-700">{c.description}</p>}
        <ProgressBar done={c.completedCount} total={c.lessonsCount} />
      </section>

      {c.modules.length === 0 && (
        <EmptyState title="لم تُنشر دروس في هذا الكورس بعد." />
      )}

      {c.modules.map((m, mi) => (
        <section key={m.id} className="card space-y-2 p-4">
          <h3 className="font-bold">
            {mi + 1}. {m.title}
          </h3>
          {m.description && <p className="text-sm text-slate-500">{m.description}</p>}
          <ul className="divide-y divide-slate-100">
            {m.lessons.map((l) => (
              <li key={l.id}>
                <Link to={`/student/lessons/${l.id}`} className="flex items-center justify-between gap-3 py-3 hover:bg-slate-50">
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                        l.completed ? "bg-emerald-500 text-white" : "border border-slate-300 text-transparent"
                      }`}
                      aria-label={l.completed ? "مكتمل" : "غير مكتمل"}
                    >
                      ✓
                    </span>
                    <div>
                      <div className="font-semibold">{l.title}</div>
                      <div className="text-xs text-slate-500">
                        {LESSON_TYPE_LABEL[l.type]}
                        {l.videoDurationMinutes ? ` · ${l.videoDurationMinutes} د` : ""}
                        {l.attachmentsCount > 0 ? ` · ${l.attachmentsCount} مرفق` : ""}
                      </div>
                    </div>
                  </div>
                  <span className="text-sm text-indigo-600">فتح</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
