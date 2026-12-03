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
import { createAssignment, updateAssignment, type AssignmentDetail } from "./api";

const schema = z
  .object({
    title: z.string().trim().min(1, "أدخل عنوان الواجب").max(200, "العنوان طويل جداً"),
    description: z.string().max(4000, "الوصف طويل جداً"),
    targetType: z.enum(["group", "course"]),
    groupId: z.string(),
    courseId: z.string(),
    dueAt: z.string().min(1, "حدد موعد التسليم"),
    maxScore: z
      .number({ invalid_type_error: "أدخل رقماً" })
      .positive("يجب أن تكون أكبر من صفر")
      .max(10000, "الدرجة كبيرة جداً"),
    isPublished: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.targetType === "group" && !v.groupId)
      ctx.addIssue({ code: "custom", path: ["groupId"], message: "اختر المجموعة" });
    if (v.targetType === "course" && !v.courseId)
      ctx.addIssue({ code: "custom", path: ["courseId"], message: "اختر الكورس" });
  });
type Values = z.infer<typeof schema>;

type Props = {
  assignment?: AssignmentDetail;
  groups: GroupListItem[];
  courses: CourseListItem[];
  onClose: () => void;
};

export function AssignmentForm({ assignment, groups, courses, onClose }: Props) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const editing = !!assignment;

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: assignment?.title ?? "",
      description: assignment?.description ?? "",
      targetType: assignment?.courseId ? "course" : "group",
      groupId: assignment?.groupId ?? "",
      courseId: assignment?.courseId ?? "",
      dueAt: assignment ? toSaudiLocalInput(assignment.dueAt) : "",
      maxScore: assignment?.maxScore ?? 100,
      isPublished: assignment?.isPublished ?? false,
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
        dueAt: fromSaudiLocalInput(v.dueAt),
        maxScore: v.maxScore,
        isPublished: v.isPublished,
      };
      return assignment ? updateAssignment(assignment.id, body) : createAssignment(body);
    },
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ["assignments"] });
      if (assignment) void qc.invalidateQueries({ queryKey: ["assignment", assignment.id] });
      onClose();
      if (!assignment) navigate(`/admin/assignments/${res.id}`);
    },
    onError: (e) => setError(errorMessage(e)),
  });

  return (
    <Modal title={editing ? "تعديل الواجب" : "إضافة واجب"} onClose={onClose} wide>
      <form
        onSubmit={handleSubmit((v) => {
          setError(null);
          save.mutate(v);
        })}
        className="space-y-4"
        noValidate
      >
        <Field label="عنوان الواجب" error={errors.title?.message} {...register("title")} />

        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-slate-700">وصف الواجب / التعليمات</span>
          <textarea
            rows={4}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:border-indigo-600 focus:ring-indigo-600/25"
            {...register("description")}
          />
          {errors.description && <span className="mt-1 block text-sm text-red-600">{errors.description.message}</span>}
        </label>

        {editing ? (
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
            الواجب موجَّه إلى: <b>{assignment.groupName ?? assignment.courseTitle}</b> (لا يمكن تغيير الجهة بعد الإنشاء)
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

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <Field
              label="موعد التسليم (بتوقيت السعودية)"
              type="datetime-local"
              dir="ltr"
              error={errors.dueAt?.message}
              {...register("dueAt")}
            />
          </div>
          <Field
            label="الدرجة العظمى"
            type="number"
            step="0.5"
            dir="ltr"
            error={errors.maxScore?.message}
            {...register("maxScore", { valueAsNumber: true })}
          />
        </div>

        <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <input type="checkbox" className="h-4 w-4" {...register("isPublished")} />
          نشر الواجب للطلاب
        </label>

        <FormFooter pending={save.isPending} error={error} onCancel={onClose} />
      </form>
    </Modal>
  );
}
