import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Spinner } from "@/components/ui";
import { LESSON_TYPE_LABEL, formatSize } from "@/features/courses/labels";
import { errorMessage } from "@/utils/errors";
import { downloadMyAttachment, getMyLesson, setLessonCompleted, viewAttachment } from "./api";

export function StudentLessonPage() {
  const { id = "" } = useParams();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const lesson = useQuery({ queryKey: ["student-lesson", id], queryFn: () => getMyLesson(id), enabled: !!id });

  const toggle = useMutation({
    mutationFn: (completed: boolean) => setLessonCompleted(id, completed),
    onSuccess: () => {
      setError(null);
      void qc.invalidateQueries({ queryKey: ["student-lesson", id] });
      void qc.invalidateQueries({ queryKey: ["student-course"] });
      void qc.invalidateQueries({ queryKey: ["student-courses"] });
    },
    onError: (e) => setError(errorMessage(e)),
  });

  if (lesson.isPending) return <Spinner />;
  if (lesson.isError) {
    return (
      <div className="space-y-3">
        <Alert>هذا الدرس غير متاح لك.</Alert>
        <Link to="/student" className="text-indigo-600 hover:underline">
          العودة للرئيسية
        </Link>
      </div>
    );
  }

  const l = lesson.data;

  return (
    <div className="space-y-6">
      <Link to={`/student/courses/${l.courseId}`} className="text-sm text-indigo-600 hover:underline">
        → {l.courseTitle}
      </Link>

      <section className="card space-y-4 p-5">
        <div>
          <h2 className="text-xl font-bold">{l.title}</h2>
          <p className="text-sm text-slate-500">
            {LESSON_TYPE_LABEL[l.type]}
            {l.videoDurationMinutes ? ` · ${l.videoDurationMinutes} دقيقة` : ""}
          </p>
        </div>

        {/* Links open in a new tab; the server only ever stores http/https URLs. */}
        {l.videoUrl && (
          <a
            href={l.videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            ▶ مشاهدة الفيديو
          </a>
        )}
        {l.externalUrl && (
          <a
            href={l.externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-slate-50"
          >
            فتح الرابط
          </a>
        )}

        {/* Plain text only (React escapes it): lesson text is never rendered as HTML. */}
        {l.textContent && <p className="whitespace-pre-wrap leading-8 text-slate-800">{l.textContent}</p>}

        {error && <Alert>{error}</Alert>}

        {l.attachments.length > 0 && (
          <div className="space-y-2 border-t border-slate-100 pt-4">
            <h3 className="font-bold">الملفات</h3>
            <ul className="divide-y divide-slate-100">
              {l.attachments.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <div className="truncate font-semibold" dir="ltr">
                      {a.fileName}
                    </div>
                    <div className="text-xs text-slate-500">{formatSize(a.sizeBytes)}</div>
                  </div>
                  <div className="flex gap-2">
                    {a.viewable && (
                      <Button variant="ghost" onClick={() => viewAttachment(a).catch((e: unknown) => setError(errorMessage(e)))}>
                        عرض
                      </Button>
                    )}
                    {a.allowDownload && (
                      <Button
                        variant="ghost"
                        onClick={() => downloadMyAttachment(a).catch((e: unknown) => setError(errorMessage(e)))}
                      >
                        تنزيل
                      </Button>
                    )}
                    {!a.viewable && !a.allowDownload && <span className="text-xs text-slate-400">غير متاح للتنزيل</span>}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {l.previousLessonId && (
            <Link to={`/student/lessons/${l.previousLessonId}`} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50">
              → الدرس السابق
            </Link>
          )}
          {l.nextLessonId && (
            <Link to={`/student/lessons/${l.nextLessonId}`} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50">
              الدرس التالي ←
            </Link>
          )}
        </div>
        <Button variant={l.completed ? "ghost" : "success"} disabled={toggle.isPending} onClick={() => toggle.mutate(!l.completed)}>
          {l.completed ? "✓ تم الإنجاز (إلغاء)" : "تحديد كمكتمل"}
        </Button>
      </div>
    </div>
  );
}
