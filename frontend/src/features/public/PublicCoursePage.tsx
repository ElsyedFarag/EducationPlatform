import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Alert, Spinner } from "@/components/ui";
import { LESSON_TYPE_LABEL } from "@/features/courses/labels";
import { getPublicCourse } from "./api";
import { SignupNudge } from "./PublicLayout";

export function PublicCoursePage() {
  const { id = "" } = useParams();
  const q = useQuery({ queryKey: ["public-course", id], queryFn: () => getPublicCourse(id), enabled: !!id });

  if (q.isPending) return <Spinner />;
  if (q.isError)
    return (
      <div className="space-y-3">
        <Alert>هذا الكورس غير متاح.</Alert>
        <Link to="/" className="text-indigo-700 hover:underline">
          العودة للرئيسية
        </Link>
      </div>
    );

  const c = q.data;
  return (
    <div className="space-y-6">
      <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold">{c.title}</h1>
        <p className="text-sm text-slate-500">
          {c.subjectName} · {c.gradeName} · {c.lessonsCount} درس
        </p>
        {c.description && <p className="whitespace-pre-wrap leading-8 text-slate-700">{c.description}</p>}
      </section>

      {c.modules.map((m) => (
        <section key={m.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 bg-slate-50 px-5 py-3">
            <h2 className="font-bold">{m.title}</h2>
            {m.description && <p className="text-sm text-slate-500">{m.description}</p>}
          </div>
          <ul className="divide-y divide-slate-100">
            {m.lessons.map((l) => (
              <li key={l.id}>
                <Link to={`/learn/${l.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-indigo-50/40">
                  <span className="font-medium">{l.title}</span>
                  <span className="shrink-0 text-xs text-slate-500">
                    {LESSON_TYPE_LABEL[l.type]}
                    {l.videoDurationMinutes ? ` · ${l.videoDurationMinutes} دقيقة` : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <SignupNudge />
    </div>
  );
}
