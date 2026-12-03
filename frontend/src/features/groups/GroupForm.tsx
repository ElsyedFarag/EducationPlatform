import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button, Field } from "@/components/ui";
import { FormFooter } from "@/components/FormFooter";
import { Modal } from "@/components/Modal";
import { SelectField } from "@/components/Select";
import type { Grade, Subject } from "@/features/academic/api";
import { errorMessage } from "@/utils/errors";
import { createGroup, updateGroup, type GroupDetail, type GroupInput } from "./api";
import { DAY_LABEL, DAY_ORDER, MODE_LABEL } from "./labels";

const slotSchema = z.object({
  day: z.enum(DAY_ORDER),
  startTime: z.string().min(1, "حدد الوقت"),
  durationMinutes: z
    .number({ invalid_type_error: "أدخل رقماً" })
    .int("أدخل رقماً صحيحاً")
    .min(15, "15 دقيقة على الأقل")
    .max(480, "8 ساعات كحد أقصى"),
});

const schema = z.object({
  name: z.string().trim().min(1, "أدخل اسم المجموعة").max(100),
  gradeId: z.string().min(1, "اختر الصف"),
  subjectId: z.string().min(1, "اختر المادة"),
  mode: z.enum(["Online", "InPerson", "Hybrid"]),
  maxStudents: z.number({ invalid_type_error: "أدخل رقماً" }).int("أدخل رقماً صحيحاً").min(1, "1 على الأقل").max(500, "500 كحد أقصى"),
  price: z.number({ invalid_type_error: "أدخل رقماً" }).min(0, "لا يقل عن 0").max(1000000, "قيمة كبيرة جداً"),
  status: z.enum(["Active", "Inactive"]),
  description: z.string().max(1000, "الوصف طويل جداً"),
  slots: z.array(slotSchema),
});
type Values = z.infer<typeof schema>;

type Props = { group?: GroupDetail; grades: Grade[]; subjects: Subject[]; onClose: () => void };

const inputCls =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none focus:ring-2 focus:border-indigo-600 focus:ring-indigo-600/25";

export function GroupForm({ group, grades, subjects, onClose }: Props) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: group?.name ?? "",
      gradeId: group?.gradeId ?? "",
      subjectId: group?.subjectId ?? "",
      mode: group?.mode ?? "InPerson",
      maxStudents: group?.maxStudents ?? 10,
      price: group?.price ?? 0,
      status: group?.status ?? "Active",
      description: group?.description ?? "",
      slots: (group?.slots ?? []).map((s) => ({
        day: s.day,
        startTime: s.startTime.slice(0, 5),
        durationMinutes: s.durationMinutes,
      })),
    },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "slots" });

  // Only the subjects linked to the chosen grade can be picked.
  const gradeId = watch("gradeId");
  const subjectId = watch("subjectId");
  const linked = grades.find((g) => g.id === gradeId)?.subjectIds ?? [];
  const subjectOptions = subjects.filter((s) => linked.includes(s.id) && (s.isActive || s.id === group?.subjectId));

  useEffect(() => {
    if (subjectId && !subjectOptions.some((s) => s.id === subjectId)) setValue("subjectId", "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gradeId]);

  const save = useMutation({
    mutationFn: (v: Values) => {
      const body: GroupInput = {
        name: v.name,
        description: v.description || undefined,
        gradeId: v.gradeId,
        subjectId: v.subjectId,
        mode: v.mode,
        maxStudents: v.maxStudents,
        price: v.price,
        status: v.status,
        slots: v.slots.map((s) => ({
          day: s.day,
          startTime: s.startTime.length === 5 ? `${s.startTime}:00` : s.startTime,
          durationMinutes: s.durationMinutes,
        })),
      };
      return group ? updateGroup(group.id, body) : createGroup(body);
    },
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ["groups"] });
      if (group) void qc.invalidateQueries({ queryKey: ["group", group.id] });
      onClose();
      if (!group) navigate(`/admin/groups/${res.id}`);
    },
    onError: (e) => setError(errorMessage(e)),
  });

  return (
    <Modal title={group ? "تعديل المجموعة" : "إضافة مجموعة"} onClose={onClose} wide>
      <form
        onSubmit={handleSubmit((v) => {
          setError(null);
          save.mutate(v);
        })}
        className="space-y-4"
        noValidate
      >
        <Field label="اسم المجموعة" error={errors.name?.message} {...register("name")} />

        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="الصف" error={errors.gradeId?.message} {...register("gradeId")}>
            <option value="">— اختر الصف —</option>
            {grades
              .filter((g) => g.isActive || g.id === group?.gradeId)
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

          <SelectField label="طريقة التدريس" {...register("mode")}>
            {(Object.keys(MODE_LABEL) as (keyof typeof MODE_LABEL)[]).map((m) => (
              <option key={m} value={m}>
                {MODE_LABEL[m]}
              </option>
            ))}
          </SelectField>

          <SelectField label="حالة المجموعة" {...register("status")}>
            <option value="Active">نشطة</option>
            <option value="Inactive">غير نشطة</option>
          </SelectField>

          <Field
            label="الحد الأقصى للطلاب"
            type="number"
            dir="ltr"
            error={errors.maxStudents?.message}
            {...register("maxStudents", { valueAsNumber: true })}
          />
          <Field
            label="سعر الاشتراك"
            type="number"
            step="0.01"
            dir="ltr"
            error={errors.price?.message}
            {...register("price", { valueAsNumber: true })}
          />
        </div>

        <fieldset className="space-y-2 rounded-xl border border-slate-200 p-3">
          <legend className="px-1 text-sm font-semibold text-slate-700">المواعيد الأسبوعية (بتوقيت السعودية)</legend>
          {fields.length === 0 && <p className="text-sm text-slate-500">لم تُضف مواعيد بعد.</p>}
          {fields.map((f, i) => (
            <div key={f.id} className="space-y-1">
              <div className="grid grid-cols-[1fr_7rem_5rem_auto] items-center gap-2">
                <select aria-label="اليوم" className={inputCls} {...register(`slots.${i}.day`)}>
                  {DAY_ORDER.map((d) => (
                    <option key={d} value={d}>
                      {DAY_LABEL[d]}
                    </option>
                  ))}
                </select>
                <input aria-label="الوقت" type="time" dir="ltr" className={inputCls} {...register(`slots.${i}.startTime`)} />
                <input
                  aria-label="المدة بالدقائق"
                  type="number"
                  dir="ltr"
                  title="المدة بالدقائق"
                  className={inputCls}
                  {...register(`slots.${i}.durationMinutes`, { valueAsNumber: true })}
                />
                <Button type="button" variant="ghost" onClick={() => remove(i)} aria-label="حذف الموعد">
                  ✕
                </Button>
              </div>
              {(errors.slots?.[i]?.startTime || errors.slots?.[i]?.durationMinutes) && (
                <p className="text-sm text-red-600">
                  {errors.slots?.[i]?.startTime?.message ?? errors.slots?.[i]?.durationMinutes?.message}
                </p>
              )}
            </div>
          ))}
          <Button
            type="button"
            variant="ghost"
            onClick={() => append({ day: "Sunday", startTime: "16:00", durationMinutes: 60 })}
          >
            + إضافة موعد
          </Button>
        </fieldset>

        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-slate-700">وصف المجموعة (اختياري)</span>
          <textarea rows={3} className={inputCls} {...register("description")} />
          {errors.description && <span className="mt-1 block text-sm text-red-600">{errors.description.message}</span>}
        </label>

        <FormFooter pending={save.isPending} error={error} onCancel={onClose} />
      </form>
    </Modal>
  );
}
