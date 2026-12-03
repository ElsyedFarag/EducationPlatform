import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Field } from "@/components/ui";
import { FormFooter } from "@/components/FormFooter";
import { Modal } from "@/components/Modal";
import { SelectField } from "@/components/Select";
import type { Grade, Subject } from "@/features/academic/api";
import { errorMessage } from "@/utils/errors";
import { createCourse, updateCourse, type CourseAccess, type CourseDetail } from "./api";
import { COURSE_ACCESS_HINT, COURSE_ACCESS_LABEL } from "./labels";

const schema = z
  .object({
    title: z.string().trim().min(1, "أدخل اسم الكورس").max(200),
    description: z.string().max(2000, "الوصف طويل جداً"),
    gradeId: z.string().min(1, "اختر الصف"),
    subjectId: z.string().min(1, "اختر المادة"),
    startDate: z.string(),
    endDate: z.string(),
    isPublished: z.boolean(),
    access: z.enum(["Enrolled", "Registered", "Public"]),
  })
  .refine((v) => !v.startDate || !v.endDate || v.endDate >= v.startDate, {
    path: ["endDate"],
    message: "تاريخ النهاية يجب ألا يسبق البداية",
  });
type Values = z.infer<typeof schema>;

type Props = { course?: CourseDetail; grades: Grade[]; subjects: Subject[]; onClose: () => void };

export function CourseForm({ course, grades, subjects, onClose }: Props) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: course?.title ?? "",
      description: course?.description ?? "",
      gradeId: course?.gradeId ?? "",
      subjectId: course?.subjectId ?? "",
      startDate: course?.startDate ?? "",
      endDate: course?.endDate ?? "",
      isPublished: course?.isPublished ?? false,
      access: course?.access ?? "Enrolled",
    },
  });

  // Only the subjects linked to the chosen grade can be picked.
  const gradeId = watch("gradeId");
  const subjectId = watch("subjectId");
  const linked = grades.find((g) => g.id === gradeId)?.subjectIds ?? [];
  const subjectOptions = subjects.filter((s) => linked.includes(s.id) && (s.isActive || s.id === course?.subjectId));

  useEffect(() => {
    if (subjectId && !subjectOptions.some((s) => s.id === subjectId)) setValue("subjectId", "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gradeId]);

  const save = useMutation({
    mutationFn: (v: Values) => {
      const body = {
        title: v.title,
        description: v.description || undefined,
        gradeId: v.gradeId,
        subjectId: v.subjectId,
        startDate: v.startDate || undefined,
        endDate: v.endDate || undefined,
        isPublished: v.isPublished,
        access: v.access,
      };
      return course ? updateCourse(course.id, body) : createCourse(body);
    },
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ["courses"] });
      if (course) void qc.invalidateQueries({ queryKey: ["course", course.id] });
      onClose();
      if (!course) navigate(`/admin/courses/${res.id}`);
    },
    onError: (e) => setError(errorMessage(e)),
  });

  return (
    <Modal title={course ? "تعديل الكورس" : "إضافة كورس"} onClose={onClose}>
      <form
        onSubmit={handleSubmit((v) => {
          setError(null);
          save.mutate(v);
        })}
        className="space-y-4"
        noValidate
      >
        <Field label="اسم الكورس" error={errors.title?.message} {...register("title")} />

        <SelectField label="الصف" error={errors.gradeId?.message} {...register("gradeId")}>
          <option value="">— اختر الصف —</option>
          {grades
            .filter((g) => g.isActive || g.id === course?.gradeId)
            .map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
        </SelectField>

        <SelectField label="المادة" error={errors.subjectId?.message} {...register("subjectId")}>
          <option value="">{gradeId ? "— اختر المادة —" : "اختر الصف أولاً"}</option>
          {subjectOptions.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </SelectField>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="تاريخ البداية (اختياري)" type="date" dir="ltr" error={errors.startDate?.message} {...register("startDate")} />
          <Field label="تاريخ النهاية (اختياري)" type="date" dir="ltr" error={errors.endDate?.message} {...register("endDate")} />
        </div>

        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-slate-700">وصف الكورس (اختياري)</span>
          <textarea
            rows={3}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:border-indigo-600 focus:ring-indigo-600/25"
            {...register("description")}
          />
          {errors.description && <span className="mt-1 block text-sm text-red-600">{errors.description.message}</span>}
        </label>

        <SelectField label="من يستطيع رؤية الكورس؟" {...register("access")}>
          {(Object.keys(COURSE_ACCESS_LABEL) as CourseAccess[]).map((k) => (
            <option key={k} value={k}>
              {COURSE_ACCESS_LABEL[k]}
            </option>
          ))}
        </SelectField>
        <p className="-mt-2 text-xs text-slate-500">{COURSE_ACCESS_HINT[watch("access")]}</p>

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4" {...register("isPublished")} />
          منشور (غير المنشور لا يراه أحد، مهما كان نوع الإتاحة)
        </label>

        <FormFooter pending={save.isPending} error={error} onCancel={onClose} />
      </form>
    </Modal>
  );
}
