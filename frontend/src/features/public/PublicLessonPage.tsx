import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Alert, Spinner } from "@/components/ui";
import { LESSON_TYPE_LABEL } from "@/features/courses/labels";
import { getPublicLesson } from "./api";
import { SignupNudge } from "./PublicLayout";

export function PublicLessonPage() {
  const { lessonId = "" } = useParams();
  const q = useQuery({ queryKey: ["public-lesson", lessonId], queryFn: () => getPublicLesson(lessonId), enabled: !!lessonId });

  if (q.isPending) return <Spinner />;
  if (q.isError)
    return (
      <div className="space-y-3">
        <Alert>هذا الدرس غير متاح.</Alert>
        <Link to="/" className="text-indigo-700 hover:underline">
          العودة للرئيسية
        </Link>
      </div>
    );

  const l = q.data;
  return (
    <div className="space-y-6">
      <Link to={`/courses/${l.courseId}`} className="text-sm text-indigo-700 hover:underline">
        → {l.courseTitle}
      </Link>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold">{l.title}</h1>
          <p className="text-sm text-slate-500">
            {LESSON_TYPE_LABEL[l.type]}
            {l.videoDurationMinutes ? ` · ${l.videoDurationMinutes} دقيقة` : ""}
          </p>
        </div>
        {l.videoUrl && (
          <a href={l.videoUrl} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
            ▶ مشاهدة الفيديو
          </a>
        )}
        {l.externalUrl && (
          <a href={l.externalUrl} target="_blank" rel="noopener noreferrer" className="ms-2 inline-flex rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-slate-50">
            فتح الرابط
          </a>
        )}
        {/* Plain text only (React escapes it). */}
        {l.textContent && <p className="whitespace-pre-wrap leading-8 text-slate-800">{l.textContent}</p>}

        <div className="flex justify-between gap-3 border-t border-slate-100 pt-4 text-sm font-semibold">
          {l.previousLessonId ? (
            <Link to={`/learn/${l.previousLessonId}`} className="text-indigo-700 hover:underline">
              → الدرس السابق
            </Link>
          ) : (
            <span />
          )}
          {l.nextLessonId && (
            <Link to={`/learn/${l.nextLessonId}`} className="text-indigo-700 hover:underline">
              الدرس التالي ←
            </Link>
          )}
        </div>
      </section>

      <SignupNudge />
    </div>
  );
}
