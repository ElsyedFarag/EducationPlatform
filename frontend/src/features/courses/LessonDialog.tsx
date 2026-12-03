import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Field, Spinner } from "@/components/ui";
import { Modal } from "@/components/Modal";
import { SelectField } from "@/components/Select";
import { errorMessage } from "@/utils/errors";
import {
  createLesson,
  deleteAttachment,
  downloadAttachment,
  getLesson,
  setAttachmentDownload,
  updateLesson,
  uploadAttachment,
  type Lesson,
  type LessonType,
} from "./api";
import { formatSize, LESSON_TYPE_LABEL } from "./labels";
import { confirmDialog } from "@/components/Confirm";

const TYPES = Object.keys(LESSON_TYPE_LABEL) as LessonType[];
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const ALLOWED_EXT = [".pdf", ".doc", ".docx", ".ppt", ".pptx", ".xls", ".xlsx", ".png", ".jpg", ".jpeg", ".txt"];

const isHttpUrl = (s: string) => {
  try {
    const u = new URL(s.trim());
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
};

const schema = z
  .object({
    title: z.string().trim().min(1, "أدخل عنوان الدرس").max(200),
    type: z.enum(["Video", "Pdf", "File", "ExternalLink", "Text", "Mixed"]),
    videoUrl: z.string(),
    videoDurationMinutes: z.string(),
    externalUrl: z.string(),
    textContent: z.string().max(20000, "النص طويل جداً"),
    isPublished: z.boolean(),
  })
  .superRefine((v, ctx) => {
    const add = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });

    if (v.type === "Video" && !isHttpUrl(v.videoUrl)) add("videoUrl", "أدخل رابط فيديو صحيحاً يبدأ بـ https://");
    if (v.type === "Mixed" && v.videoUrl.trim() && !isHttpUrl(v.videoUrl)) add("videoUrl", "رابط الفيديو غير صحيح");

    if (v.type === "ExternalLink" && !isHttpUrl(v.externalUrl)) add("externalUrl", "أدخل رابطاً صحيحاً يبدأ بـ https://");
    if (v.type === "Mixed" && v.externalUrl.trim() && !isHttpUrl(v.externalUrl)) add("externalUrl", "الرابط غير صحيح");

    if (v.type === "Text" && !v.textContent.trim()) add("textContent", "أدخل نص الدرس");

    if ((v.type === "Video" || v.type === "Mixed") && v.videoDurationMinutes.trim()) {
      const n = Number(v.videoDurationMinutes);
      if (!Number.isInteger(n) || n < 1 || n > 1000) add("videoDurationMinutes", "أدخل مدة بالدقائق بين 1 و 1000");
    }
  });
type Values = z.infer<typeof schema>;

// ---------------------------------------------------------------- attachments
function AttachmentsSection({ lesson }: { lesson: Lesson }) {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [allow, setAllow] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["lesson", lesson.id] });
    void qc.invalidateQueries({ queryKey: ["course", lesson.courseId] });
  };

  const upload = useMutation({
    mutationFn: () => uploadAttachment(lesson.id, file!, allow),
    onSuccess: () => {
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
      setError(null);
      refresh();
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const toggle = useMutation({
    mutationFn: (v: { id: string; allow: boolean }) => setAttachmentDownload(v.id, v.allow),
    onSuccess: refresh,
    onError: (e) => setError(errorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteAttachment(id),
    onSuccess: refresh,
    onError: (e) => setError(errorMessage(e)),
  });

  const pick = (f: File | null) => {
    setError(null);
    if (!f) return setFile(null);
    const ext = f.name.slice(f.name.lastIndexOf(".")).toLowerCase();
    if (!ALLOWED_EXT.includes(ext)) {
      setError("نوع الملف غير مسموح. المسموح: PDF و Word و PowerPoint و Excel وصور PNG/JPG ونص TXT");
      setFile(null);
      return;
    }
    if (f.size > MAX_FILE_BYTES) {
      setError("حجم الملف يتجاوز 25 ميجابايت");
      setFile(null);
      return;
    }
    setFile(f);
  };

  return (
    <section className="space-y-3 rounded-xl border border-slate-200 p-4">
      <h4 className="font-bold">المرفقات</h4>
      {error && <Alert>{error}</Alert>}

      {lesson.attachments.length === 0 ? (
        <p className="text-sm text-slate-500">لا توجد مرفقات.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {lesson.attachments.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div className="min-w-0">
                <div className="truncate font-semibold" dir="ltr">
                  {a.fileName}
                </div>
                <div className="text-xs text-slate-500">{formatSize(a.sizeBytes)}</div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    className="h-4 w-4"
                    checked={a.allowDownload}
                    onChange={(e) => toggle.mutate({ id: a.id, allow: e.target.checked })}
                  />
                  السماح للطلاب بالتنزيل
                </label>
                <Button
                  variant="ghost"
                  onClick={() => downloadAttachment(a).catch((e: unknown) => setError(errorMessage(e)))}
                >
                  تنزيل
                </Button>
                <Button
                  variant="danger"
                  disabled={remove.isPending}
                  onClick={() => {
                    void confirmDialog(`حذف المرفق "${a.fileName}"؟`).then((ok) => {
                      if (ok) remove.mutate(a.id);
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

      <div className="space-y-2 border-t border-slate-100 pt-3">
        <input
          ref={fileRef}
          type="file"
          accept={ALLOWED_EXT.join(",")}
          onChange={(e) => pick(e.target.files?.[0] ?? null)}
          className="block w-full text-sm file:me-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:font-semibold"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4" checked={allow} onChange={(e) => setAllow(e.target.checked)} />
            السماح للطلاب بتنزيل الملف
          </label>
          <Button disabled={!file || upload.isPending} onClick={() => upload.mutate()}>
            {upload.isPending ? "جارٍ الرفع..." : "رفع المرفق"}
          </Button>
        </div>
        <p className="text-xs text-slate-500">الحد الأقصى 25 ميجابايت للملف الواحد.</p>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- form
function LessonForm({
  lesson,
  moduleId,
  courseId,
  onSaved,
  onClose,
}: {
  lesson?: Lesson;
  moduleId: string;
  courseId: string;
  onSaved: (l: Lesson, created: boolean) => void;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: lesson?.title ?? "",
      type: lesson?.type ?? "Video",
      videoUrl: lesson?.videoUrl ?? "",
      videoDurationMinutes: lesson?.videoDurationMinutes ? String(lesson.videoDurationMinutes) : "",
      externalUrl: lesson?.externalUrl ?? "",
      textContent: lesson?.textContent ?? "",
      isPublished: lesson?.isPublished ?? false,
    },
  });

  const type = watch("type");
  const showVideo = type === "Video" || type === "Mixed";
  const showExternal = type === "ExternalLink" || type === "Mixed";
  const showText = type === "Text" || type === "Mixed";

  const save = useMutation({
    mutationFn: (v: Values) => {
      const body = {
        title: v.title,
        type: v.type,
        videoUrl: v.videoUrl.trim() || undefined,
        videoDurationMinutes: v.videoDurationMinutes.trim() ? Number(v.videoDurationMinutes) : undefined,
        externalUrl: v.externalUrl.trim() || undefined,
        textContent: v.textContent.trim() || undefined,
        isPublished: v.isPublished,
      };
      return lesson ? updateLesson(lesson.id, body) : createLesson(moduleId, body);
    },
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ["course", courseId] });
      void qc.invalidateQueries({ queryKey: ["courses"] });
      void qc.invalidateQueries({ queryKey: ["lesson", res.id] });
      onSaved(res, !lesson);
    },
    onError: (e) => setError(errorMessage(e)),
  });

  return (
    <form
      onSubmit={handleSubmit((v) => {
        setError(null);
        save.mutate(v);
      })}
      className="space-y-4"
      noValidate
    >
      <Field label="عنوان الدرس" error={errors.title?.message} {...register("title")} />

      <SelectField label="نوع الدرس" {...register("type")}>
        {TYPES.map((t) => (
          <option key={t} value={t}>
            {LESSON_TYPE_LABEL[t]}
          </option>
        ))}
      </SelectField>

      {(type === "Pdf" || type === "File") && (
        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
          محتوى هذا النوع هو الملفات المرفقة. احفظ الدرس أولاً ثم ارفع الملف من قسم المرفقات.
        </p>
      )}

      {showVideo && (
        <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
          <Field
            label="رابط الفيديو (YouTube / Vimeo / Drive ...)"
            type="url"
            dir="ltr"
            error={errors.videoUrl?.message}
            {...register("videoUrl")}
          />
          <Field
            label="المدة (دقائق)"
            type="number"
            dir="ltr"
            error={errors.videoDurationMinutes?.message}
            {...register("videoDurationMinutes")}
          />
        </div>
      )}

      {showExternal && (
        <Field label="الرابط الخارجي" type="url" dir="ltr" error={errors.externalUrl?.message} {...register("externalUrl")} />
      )}

      {showText && (
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-slate-700">نص الدرس</span>
          <textarea
            rows={6}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:border-indigo-600 focus:ring-indigo-600/25"
            {...register("textContent")}
          />
          {errors.textContent && <span className="mt-1 block text-sm text-red-600">{errors.textContent.message}</span>}
        </label>
      )}

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="h-4 w-4" {...register("isPublished")} />
        منشور (يظهر للطلاب المسجلين في الكورس)
      </label>

      {error && <Alert>{error}</Alert>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          إغلاق
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "جارٍ الحفظ..." : "حفظ الدرس"}
        </Button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------- dialog
export function LessonDialog({
  courseId,
  moduleId,
  lessonId,
  onClose,
}: {
  courseId: string;
  moduleId: string;
  lessonId?: string;
  onClose: () => void;
}) {
  // After a create succeeds the dialog switches to "edit" so attachments can be added right away.
  const [currentId, setCurrentId] = useState<string | undefined>(lessonId);
  const [notice, setNotice] = useState<string | null>(null);

  const lesson = useQuery({ queryKey: ["lesson", currentId], queryFn: () => getLesson(currentId!), enabled: !!currentId });

  return (
    <Modal title={currentId ? "تعديل الدرس" : "إضافة درس"} onClose={onClose} wide>
      {currentId && lesson.isPending ? (
        <Spinner />
      ) : currentId && lesson.isError ? (
        <Alert>تعذر تحميل بيانات الدرس.</Alert>
      ) : (
        <div className="space-y-5">
          {notice && <Alert tone="success">{notice}</Alert>}
          <LessonForm
            key={lesson.data?.id ?? "new"}
            lesson={lesson.data}
            moduleId={moduleId}
            courseId={courseId}
            onClose={onClose}
            onSaved={(l, created) => {
              setCurrentId(l.id);
              setNotice(created ? "تم إنشاء الدرس. يمكنك الآن رفع المرفقات." : "تم حفظ التعديلات.");
            }}
          />
          {lesson.data ? (
            <AttachmentsSection lesson={lesson.data} />
          ) : (
            <p className="text-sm text-slate-500">احفظ الدرس أولاً لتتمكن من إضافة مرفقات.</p>
          )}
        </div>
      )}
    </Modal>
  );
}
