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
import type { Subject } from "@/features/academic/api";
import type { GroupListItem } from "@/features/groups/api";
import { MODE_LABEL } from "@/features/groups/labels";
import { ApiError } from "@/services/http";
import { errorMessage } from "@/utils/errors";
import { createLiveClass, updateLiveClass, type LiveClassDetail } from "./api";
import { fromSaudiLocalInput, toSaudiLocalInput } from "./time";
import { confirmDialog } from "@/components/Confirm";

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
    title: z.string().max(200, "العنوان طويل جداً"),
    groupId: z.string(),
    subjectId: z.string().min(1, "اختر المادة"),
    startsAt: z.string().min(1, "حدد التاريخ والوقت"),
    durationMinutes: z
      .number({ invalid_type_error: "أدخل رقماً" })
      .int("أدخل رقماً صحيحاً")
      .min(15, "15 دقيقة على الأقل")
      .max(480, "8 ساعات كحد أقصى"),
    mode: z.enum(["Online", "InPerson", "Hybrid"]),
    meetingUrl: z.string(),
    location: z.string().max(300, "المكان طويل جداً"),
    notes: z.string().max(2000, "الملاحظات طويلة جداً"),
    recordingUrl: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.meetingUrl.trim() && !isHttpUrl(v.meetingUrl))
      ctx.addIssue({ code: "custom", path: ["meetingUrl"], message: "الرابط يجب أن يبدأ بـ https://" });
    if (v.recordingUrl.trim() && !isHttpUrl(v.recordingUrl))
      ctx.addIssue({ code: "custom", path: ["recordingUrl"], message: "الرابط يجب أن يبدأ بـ https://" });
  });
type Values = z.infer<typeof schema>;

type Props = { cls?: LiveClassDetail; groups: GroupListItem[]; subjects: Subject[]; onClose: () => void };

export function LiveClassForm({ cls, groups, subjects, onClose }: Props) {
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
      title: cls?.title ?? "",
      groupId: cls?.groupId ?? "",
      subjectId: cls?.subjectId ?? "",
      startsAt: cls ? toSaudiLocalInput(cls.startsAt) : "",
      durationMinutes: cls?.durationMinutes ?? 60,
      mode: cls?.mode ?? "Online",
      meetingUrl: cls?.meetingUrl ?? "",
      location: cls?.location ?? "",
      notes: cls?.notes ?? "",
      recordingUrl: cls?.recordingUrl ?? "",
    },
  });

  const groupId = watch("groupId");
  const mode = watch("mode");
  const group = groups.find((g) => g.id === groupId);

  // A group's class is always about the group's subject.
  useEffect(() => {
    if (group) setValue("subjectId", group.subjectId, { shouldValidate: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId]);

  const save = useMutation({
    mutationFn: ({ v, ignoreConflicts }: { v: Values; ignoreConflicts: boolean }) => {
      const body = {
        title: v.title.trim() || undefined,
        subjectId: v.subjectId,
        groupId: v.groupId || undefined,
        startsAt: fromSaudiLocalInput(v.startsAt),
        durationMinutes: v.durationMinutes,
        mode: v.mode,
        meetingUrl: v.meetingUrl.trim() || undefined,
        location: v.location.trim() || undefined,
        notes: v.notes.trim() || undefined,
        recordingUrl: v.recordingUrl.trim() || undefined,
        ignoreConflicts,
      };
      return cls ? updateLiveClass(cls.id, body) : createLiveClass(body);
    },
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ["live-classes"] });
      if (cls) void qc.invalidateQueries({ queryKey: ["live-class", cls.id] });
      onClose();
      if (!cls) navigate(`/admin/live-classes/${res.id}`);
    },
    onError: (e, vars) => {
      // The server found an overlapping class: let the teacher decide, then resend with the override.
      if (e instanceof ApiError && e.code === "ScheduleConflict") {
        void confirmDialog({ title: "تعارض في المواعيد", message: `${e.message}\n\nهل تريد الحفظ رغم التعارض؟`, confirmLabel: "احفظ رغم التعارض", danger: false }).then((ok) => {
          if (ok) save.mutate({ ...vars, ignoreConflicts: true });
          else setError(e.message);
        });
        return;
      }
      setError(errorMessage(e));
    },
  });

  return (
    <Modal title={cls ? "تعديل الحصة" : "إضافة حصة"} onClose={onClose} wide>
      <form
        onSubmit={handleSubmit((v) => {
          setError(null);
          save.mutate({ v, ignoreConflicts: false });
        })}
        className="space-y-4"
        noValidate
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="المجموعة (اختياري)" {...register("groupId")}>
            <option value="">— بدون مجموعة (طلاب محددون) —</option>
            {groups
              .filter((g) => g.status === "Active" || g.id === cls?.groupId)
              .map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} ({g.subjectName})
                </option>
              ))}
          </SelectField>

          <SelectField label="المادة" error={errors.subjectId?.message} {...register("subjectId")}>
            <option value="">— اختر المادة —</option>
            {subjects
              .filter((s) => s.isActive || s.id === cls?.subjectId)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </SelectField>
        </div>
        {group && !cls && (
          <p className="text-sm text-slate-500">
            سيتم إضافة الطلاب النشطين في «{group.name}» كمشاركين تلقائياً، ويمكنك تعديل القائمة بعد الإنشاء.
          </p>
        )}

        <Field label="عنوان الحصة (اختياري)" error={errors.title?.message} {...register("title")} />

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <Field
              label="التاريخ والوقت (بتوقيت السعودية)"
              type="datetime-local"
              dir="ltr"
              error={errors.startsAt?.message}
              {...register("startsAt")}
            />
          </div>
          <Field
            label="المدة (دقيقة)"
            type="number"
            dir="ltr"
            error={errors.durationMinutes?.message}
            {...register("durationMinutes", { valueAsNumber: true })}
          />
        </div>

        <SelectField label="طريقة الحصة" {...register("mode")}>
          {(Object.keys(MODE_LABEL) as (keyof typeof MODE_LABEL)[]).map((m) => (
            <option key={m} value={m}>
              {MODE_LABEL[m]}
            </option>
          ))}
        </SelectField>

        {mode !== "InPerson" && (
          <Field
            label="رابط الاجتماع (Zoom / Google Meet)"
            type="url"
            dir="ltr"
            error={errors.meetingUrl?.message}
            {...register("meetingUrl")}
          />
        )}
        {mode !== "Online" && <Field label="مكان الحصة" error={errors.location?.message} {...register("location")} />}

        {mode !== "InPerson" && (
          <Field
            label="رابط تسجيل الحصة (اختياري، يظهر للطلاب بعد الحصة)"
            type="url"
            dir="ltr"
            error={errors.recordingUrl?.message}
            {...register("recordingUrl")}
          />
        )}

        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-slate-700">ملاحظات المدرس (تظهر للمدرس فقط)</span>
          <textarea
            rows={3}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:border-indigo-600 focus:ring-indigo-600/25"
            {...register("notes")}
          />
          {errors.notes && <span className="mt-1 block text-sm text-red-600">{errors.notes.message}</span>}
        </label>

        <FormFooter pending={save.isPending} error={error} onCancel={onClose} />
      </form>
    </Modal>
  );
}
