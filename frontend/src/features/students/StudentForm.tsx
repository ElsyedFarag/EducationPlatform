import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Field } from "@/components/ui";
import { FormFooter } from "@/components/FormFooter";
import { Modal } from "@/components/Modal";
import { SelectField } from "@/components/Select";
import type { AcademicYear, Grade } from "@/features/academic/api";
import { errorMessage } from "@/utils/errors";
import { EMAIL_REGEX, PHONE_REGEX, passwordIssue } from "@/utils/password";
import { createStudent, updateStudent, type StudentDetail } from "./api";

const schema = z
  .object({
    mode: z.enum(["create", "edit"]),
    fullName: z.string().trim().min(3, "الاسم يجب ألا يقل عن 3 أحرف").max(200),
    email: z.string(),
    phoneNumber: z.string().regex(PHONE_REGEX, "رقم الجوال غير صحيح").or(z.literal("")),
    password: z.string(),
    gradeId: z.string(),
    academicYearId: z.string(),
    teacherNotes: z.string().max(2000, "الملاحظات طويلة جداً"),
  })
  .superRefine((v, ctx) => {
    if (v.mode !== "create") return; // email + password are only needed when creating
    if (!EMAIL_REGEX.test(v.email)) ctx.addIssue({ code: "custom", path: ["email"], message: "البريد الإلكتروني غير صحيح" });
    const pw = passwordIssue(v.password);
    if (pw) ctx.addIssue({ code: "custom", path: ["password"], message: pw });
  });
type Values = z.infer<typeof schema>;

type Props = {
  student?: StudentDetail; // present = edit, absent = create
  grades: Grade[];
  years: AcademicYear[];
  onClose: () => void;
};

export function StudentForm({ student, grades, years, onClose }: Props) {
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      mode: student ? "edit" : "create",
      fullName: student?.fullName ?? "",
      email: student?.email ?? "",
      phoneNumber: student?.phoneNumber ?? "",
      password: "",
      gradeId: student?.gradeId ?? "",
      academicYearId: student?.academicYearId ?? years.find((y) => y.isCurrent)?.id ?? "",
      teacherNotes: student?.teacherNotes ?? "",
    },
  });

  const save = useMutation({
    mutationFn: (v: Values) => {
      const common = {
        fullName: v.fullName,
        phoneNumber: v.phoneNumber || undefined,
        gradeId: v.gradeId || undefined,
        academicYearId: v.academicYearId || undefined,
        teacherNotes: v.teacherNotes || undefined,
      };
      return student
        ? updateStudent(student.id, common)
        : createStudent({ ...common, email: v.email.trim(), password: v.password });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["students"] });
      if (student) void qc.invalidateQueries({ queryKey: ["student", student.id] });
      onClose();
    },
    onError: (e) => setError(errorMessage(e)),
  });

  return (
    <Modal title={student ? "تعديل بيانات الطالب" : "إضافة طالب"} onClose={onClose}>
      <form
        onSubmit={handleSubmit((v) => {
          setError(null);
          save.mutate(v);
        })}
        className="space-y-4"
        noValidate
      >
        <input type="hidden" {...register("mode")} />
        <Field label="الاسم الكامل" error={errors.fullName?.message} {...register("fullName")} />

        {!student && (
          <>
            <Field label="البريد الإلكتروني" type="email" dir="ltr" error={errors.email?.message} {...register("email")} />
            <Field
              label="كلمة المرور المبدئية"
              type="text"
              dir="ltr"
              autoComplete="off"
              error={errors.password?.message}
              {...register("password")}
            />
          </>
        )}

        <Field label="رقم الجوال (اختياري)" type="tel" dir="ltr" error={errors.phoneNumber?.message} {...register("phoneNumber")} />

        <SelectField label="الصف الدراسي" {...register("gradeId")}>
          <option value="">— غير محدد —</option>
          {grades
            .filter((g) => g.isActive || g.id === student?.gradeId)
            .map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
        </SelectField>

        <SelectField label="السنة الدراسية" {...register("academicYearId")}>
          <option value="">— غير محددة —</option>
          {years.map((y) => (
            <option key={y.id} value={y.id}>
              {y.name}
              {y.isCurrent ? " (الحالية)" : ""}
            </option>
          ))}
        </SelectField>

        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-slate-700">ملاحظات خاصة (تظهر للمدرس فقط)</span>
          <textarea
            rows={3}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:border-indigo-600 focus:ring-indigo-600/25"
            {...register("teacherNotes")}
          />
          {errors.teacherNotes && <span className="mt-1 block text-sm text-red-600">{errors.teacherNotes.message}</span>}
        </label>

        <FormFooter pending={save.isPending} error={error} onCancel={onClose} />
      </form>
    </Modal>
  );
}
