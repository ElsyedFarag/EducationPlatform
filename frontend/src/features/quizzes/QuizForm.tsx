import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Field } from "@/components/ui";
import { FormFooter } from "@/components/FormFooter";
import { Modal } from "@/components/Modal";
import { SelectField } from "@/components/Select";
import type { CourseListItem } from "@/features/courses/api";
import type { GroupListItem } from "@/features/groups/api";
import { fromSaudiLocalInput, toSaudiLocalInput } from "@/features/liveclasses/time";
import { errorMessage } from "@/utils/errors";
import { createQuiz, updateQuiz, type QuizDetail } from "./api";

const schema = z
  .object({
    title: z.string().trim().min(1, "أدخل عنوان الاختبار").max(200, "العنوان طويل جداً"),
    description: z.string().max(2000, "الوصف طويل جداً"),
    targetType: z.enum(["group", "course"]),
    groupId: z.string(),
    courseId: z.string(),
    opensAt: z.string(),
    closesAt: z.string(),
    timeLimit: z.string(),
    maxAttempts: z
      .number({ invalid_type_error: "أدخل رقماً" })
      .int("أدخل رقماً صحيحاً")
      .min(1, "محاولة واحدة على الأقل")
      .max(10, "10 محاولات كحد أقصى"),
    showAnswers: z.boolean(),
    isPublished: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.targetType === "group" && !v.groupId) ctx.addIssue({ code: "custom", path: ["groupId"], message: "اختر المجموعة" });
    if (v.targetType === "course" && !v.courseId) ctx.addIssue({ code: "custom", path: ["courseId"], message: "اختر الكورس" });
    if (v.timeLimit.trim() !== "") {
      const n = Number(v.timeLimit);
      if (!Number.isInteger(n) || n < 1 || n > 300) ctx.addIssue({ code: "custom", path: ["timeLimit"], message: "بين 1 و 300 دقيقة" });
    }
    if (v.opensAt && v.closesAt && v.closesAt <= v.opensAt)
      ctx.addIssue({ code: "custom", path: ["closesAt"], message: "يجب أن يكون بعد موعد الفتح" });
  });
type Values = z.infer<typeof schema>;

type Props = { quiz?: QuizDetail; groups: GroupListItem[]; courses: CourseListItem[]; onClose: () => void };

export function QuizForm({ quiz, groups, courses, onClose }: Props) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: quiz?.title ?? "",
      description: quiz?.description ?? "",
      targetType: quiz?.courseId ? "course" : "group",
      groupId: quiz?.groupId ?? "",
      courseId: quiz?.courseId ?? "",
      opensAt: quiz?.opensAt ? toSaudiLocalInput(quiz.opensAt) : "",
      closesAt: quiz?.closesAt ? toSaudiLocalInput(quiz.closesAt) : "",
      timeLimit: quiz?.timeLimitMinutes ? String(quiz.timeLimitMinutes) : "",
      maxAttempts: quiz?.maxAttempts ?? 1,
      showAnswers: quiz?.showAnswers ?? true,
      // A new quiz starts as a draft: questions come first.
      isPublished: quiz?.isPublished ?? false,
    },
  });

  const targetType = watch("targetType");

  const save = useMutation({
    mutationFn: (v: Values) => {
      const body = {
        title: v.title.trim(),
        description: v.description.trim() || undefined,
        groupId: v.targetType === "group" ? v.groupId : undefined,
        courseId: v.targetType === "course" ? v.courseId : undefined,
        opensAt: v.opensAt ? fromSaudiLocalInput(v.opensAt) : undefined,
        closesAt: v.closesAt ? fromSaudiLocalInput(v.closesAt) : undefined,
        timeLimitMinutes: v.timeLimit.trim() ? Number(v.timeLimit) : undefined,
        maxAttempts: v.maxAttempts,
        showAnswers: v.showAnswers,
        isPublished: v.isPublished,
      };
      return quiz ? updateQuiz(quiz.id, body) : createQuiz(body);
    },
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ["quizzes"] });
      if (quiz) void qc.invalidateQueries({ queryKey: ["quiz", quiz.id] });
      onClose();
      if (!quiz) navigate(`/admin/quizzes/${res.id}`);
    },
    onError: (e) => setError(errorMessage(e)),
  });

  return (
    <Modal title={quiz ? "تعديل الاختبار" : "إضافة اختبار"} onClose={onClose} wide>
      <form
        onSubmit={handleSubmit((v) => {
          setError(null);
          save.mutate(v);
        })}
        className="space-y-4"
        noValidate
      >
        <Field label="عنوان الاختبار" error={errors.title?.message} {...register("title")} />

        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-slate-700">الوصف / التعليمات (اختياري)</span>
          <textarea
            rows={3}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:border-indigo-600 focus:ring-indigo-600/25"
            {...register("description")}
          />
          {errors.description && <span className="mt-1 block text-sm text-red-600">{errors.description.message}</span>}
        </label>

        {quiz ? (
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
            الاختبار موجَّه إلى: <b>{quiz.groupName ?? quiz.courseTitle}</b> (لا يمكن تغيير الجهة بعد الإنشاء)
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField label="موجَّه إلى" {...register("targetType")}>
              <option value="group">مجموعة</option>
              <option value="course">كورس</option>
            </SelectField>
            {targetType === "group" ? (
              <SelectField label="المجموعة" error={errors.groupId?.message} {...register("groupId")}>
                <option value="">— اختر المجموعة —</option>
                {groups
                  .filter((g) => g.status === "Active")
                  .map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} ({g.subjectName})
                    </option>
                  ))}
              </SelectField>
            ) : (
              <SelectField label="الكورس" error={errors.courseId?.message} {...register("courseId")}>
                <option value="">— اختر الكورس —</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </SelectField>
            )}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="يُفتح في (اختياري، بتوقيت السعودية)" type="datetime-local" dir="ltr" error={errors.opensAt?.message} {...register("opensAt")} />
          <Field label="يُغلق في (اختياري)" type="datetime-local" dir="ltr" error={errors.closesAt?.message} {...register("closesAt")} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="مدة الاختبار بالدقائق (اختياري)"
            type="number"
            dir="ltr"
            placeholder="بدون حد زمني"
            error={errors.timeLimit?.message}
            {...register("timeLimit")}
          />
          <Field
            label="عدد المحاولات المسموحة"
            type="number"
            dir="ltr"
            error={errors.maxAttempts?.message}
            {...register("maxAttempts", { valueAsNumber: true })}
          />
        </div>

        <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <input type="checkbox" className="h-4 w-4" {...register("showAnswers")} />
          إظهار الإجابات الصحيحة للطالب بعد التسليم
        </label>
        {quiz && (
          <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <input type="checkbox" className="h-4 w-4" {...register("isPublished")} />
            منشور للطلاب
          </label>
        )}

        <FormFooter pending={save.isPending} error={error} onCancel={onClose} />
      </form>
    </Modal>
  );
}
