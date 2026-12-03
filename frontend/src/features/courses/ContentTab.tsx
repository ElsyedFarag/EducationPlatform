import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, EmptyState } from "@/components/ui";
import { errorMessage } from "@/utils/errors";
import {
  deleteLesson,
  deleteModule,
  reorderLessons,
  reorderModules,
  setLessonPublished,
  type CourseDetail,
  type CourseModule,
} from "./api";
import { LESSON_TYPE_LABEL } from "./labels";
import { LessonDialog } from "./LessonDialog";
import { ModuleDialog } from "./ModuleDialog";
import { confirmDialog } from "@/components/Confirm";

// returns a new id order with the item at i moved one step (dir = -1 up, +1 down)
function moved(ids: string[], i: number, dir: -1 | 1): string[] {
  const j = i + dir;
  if (j < 0 || j >= ids.length) return ids;
  const next = [...ids];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

export function ContentTab({ course }: { course: CourseDetail }) {
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [moduleDialog, setModuleDialog] = useState<CourseModule | "new" | null>(null);
  const [lessonDialog, setLessonDialog] = useState<{ moduleId: string; lessonId?: string } | null>(null);

  const run = useMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => {
      setError(null);
      void qc.invalidateQueries({ queryKey: ["course", course.id] });
      void qc.invalidateQueries({ queryKey: ["courses"] });
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const moduleIds = course.modules.map((m) => m.id);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg font-bold">محتوى الكورس</h3>
        <Button onClick={() => setModuleDialog("new")}>+ إضافة وحدة</Button>
      </div>

      {error && <Alert>{error}</Alert>}

      {course.modules.length === 0 && (
        <EmptyState title="لا توجد وحدات بعد. ابدأ بإضافة وحدة ثم أضف إليها الدروس." />
      )}

      {course.modules.map((m, mi) => {
        const lessonIds = m.lessons.map((l) => l.id);
        return (
          <section key={m.id} className="card space-y-3 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h4 className="font-bold">
                  {mi + 1}. {m.title}
                </h4>
                {m.description && <p className="text-sm text-slate-500">{m.description}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="ghost"
                  disabled={mi === 0 || run.isPending}
                  aria-label="تحريك للأعلى"
                  onClick={() => run.mutate(() => reorderModules(course.id, moved(moduleIds, mi, -1)))}
                >
                  ↑
                </Button>
                <Button
                  variant="ghost"
                  disabled={mi === course.modules.length - 1 || run.isPending}
                  aria-label="تحريك للأسفل"
                  onClick={() => run.mutate(() => reorderModules(course.id, moved(moduleIds, mi, 1)))}
                >
                  ↓
                </Button>
                <Button variant="ghost" onClick={() => setModuleDialog(m)}>
                  تعديل
                </Button>
                <Button
                  variant="danger"
                  disabled={run.isPending}
                  onClick={() => {
                    void confirmDialog(`حذف الوحدة "${m.title}" بكل دروسها ومرفقاتها؟`).then((ok) => {
                      if (ok) run.mutate(() => deleteModule(m.id));
                    });
                  }}
                >
                  حذف
                </Button>
              </div>
            </div>

            {m.lessons.length === 0 ? (
              <p className="text-sm text-slate-500">لا توجد دروس في هذه الوحدة.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {m.lessons.map((l, li) => (
                  <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div className="min-w-0">
                      <div className="font-semibold">{l.title}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5">{LESSON_TYPE_LABEL[l.type]}</span>
                        {l.attachmentsCount > 0 && <span>{l.attachmentsCount} مرفق</span>}
                        <span className={l.isPublished ? "text-emerald-700" : "text-amber-700"}>
                          {l.isPublished ? "منشور" : "مخفي"}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="ghost"
                        disabled={li === 0 || run.isPending}
                        aria-label="تحريك للأعلى"
                        onClick={() => run.mutate(() => reorderLessons(m.id, moved(lessonIds, li, -1)))}
                      >
                        ↑
                      </Button>
                      <Button
                        variant="ghost"
                        disabled={li === m.lessons.length - 1 || run.isPending}
                        aria-label="تحريك للأسفل"
                        onClick={() => run.mutate(() => reorderLessons(m.id, moved(lessonIds, li, 1)))}
                      >
                        ↓
                      </Button>
                      <Button
                        variant="ghost"
                        disabled={run.isPending}
                        onClick={() => run.mutate(() => setLessonPublished(l.id, !l.isPublished))}
                      >
                        {l.isPublished ? "إخفاء" : "نشر"}
                      </Button>
                      <Button variant="ghost" onClick={() => setLessonDialog({ moduleId: m.id, lessonId: l.id })}>
                        تعديل
                      </Button>
                      <Button
                        variant="danger"
                        disabled={run.isPending}
                        onClick={() => {
                          void confirmDialog(`حذف الدرس "${l.title}" ومرفقاته؟`).then((ok) => {
                            if (ok) run.mutate(() => deleteLesson(l.id));
                          });
                        }}
                      >
                        حذف
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <Button variant="ghost" onClick={() => setLessonDialog({ moduleId: m.id })}>
              + إضافة درس
            </Button>
          </section>
        );
      })}

      {moduleDialog !== null && (
        <ModuleDialog
          courseId={course.id}
          module={moduleDialog === "new" ? undefined : moduleDialog}
          onClose={() => setModuleDialog(null)}
        />
      )}
      {lessonDialog && (
        <LessonDialog
          courseId={course.id}
          moduleId={lessonDialog.moduleId}
          lessonId={lessonDialog.lessonId}
          onClose={() => setLessonDialog(null)}
        />
      )}
    </div>
  );
}
