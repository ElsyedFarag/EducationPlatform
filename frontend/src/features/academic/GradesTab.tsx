import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, Field, Spinner } from "@/components/ui";
import { ActiveBadge } from "@/components/DataTable";
import { FormFooter } from "@/components/FormFooter";
import { Modal } from "@/components/Modal";
import { errorMessage } from "@/utils/errors";
import { gradesApi, subjectsApi, type Grade, type GradeInput } from "./api";
import { CrudTab, type FormProps } from "./CrudTab";

const schema = z.object({
  name: z.string().trim().min(1, "أدخل اسم الصف").max(100),
  stage: z.string().max(100),
  sortOrder: z.number({ invalid_type_error: "أدخل رقماً" }).int("أدخل رقماً صحيحاً").min(0, "لا يقل عن 0"),
  isActive: z.boolean(),
});
type Values = z.infer<typeof schema>;

function GradeForm({ initial, pending, error, onSubmit, onCancel }: FormProps<Grade, GradeInput>) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: initial?.name ?? "",
      stage: initial?.stage ?? "",
      sortOrder: initial?.sortOrder ?? 0,
      isActive: initial?.isActive ?? true,
    },
  });

  return (
    <form
      onSubmit={handleSubmit((v) =>
        onSubmit({ name: v.name, stage: v.stage || undefined, sortOrder: v.sortOrder, isActive: v.isActive }),
      )}
      className="space-y-4"
      noValidate
    >
      <Field label="اسم الصف" error={errors.name?.message} {...register("name")} />
      <Field label="المرحلة (ابتدائي / متوسط / ثانوي)" error={errors.stage?.message} {...register("stage")} />
      <Field
        label="ترتيب العرض"
        type="number"
        dir="ltr"
        error={errors.sortOrder?.message}
        {...register("sortOrder", { valueAsNumber: true })}
      />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="h-4 w-4" {...register("isActive")} />
        الصف نشط
      </label>
      <FormFooter pending={pending} error={error} onCancel={onCancel} />
    </form>
  );
}

function GradeSubjectsDialog({ grade, onClose }: { grade: Grade; onClose: () => void }) {
  const qc = useQueryClient();
  const subjects = useQuery({ queryKey: ["subjects"], queryFn: () => subjectsApi.list() });
  const [selected, setSelected] = useState<Set<string>>(new Set(grade.subjectIds));
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: () => gradesApi.setSubjects(grade.id, [...selected]),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["grades"] });
      onClose();
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const visible = (subjects.data ?? []).filter((s) => s.isActive || selected.has(s.id));

  return (
    <Modal title={`مواد ${grade.name}`} onClose={onClose}>
      {subjects.isPending ? (
        <Spinner />
      ) : subjects.isError ? (
        <Alert>تعذر تحميل المواد.</Alert>
      ) : visible.length === 0 ? (
        <p className="text-sm text-slate-600">لا توجد مواد نشطة. أضف مواد أولاً من تبويب «المواد».</p>
      ) : (
        <div className="space-y-4">
          <div className="max-h-72 space-y-1 overflow-y-auto">
            {visible.map((s) => (
              <label key={s.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50">
                <input type="checkbox" className="h-4 w-4" checked={selected.has(s.id)} onChange={() => toggle(s.id)} />
                {s.name}
                {!s.isActive && <span className="text-xs text-slate-400">(غير نشطة)</span>}
              </label>
            ))}
          </div>
          {error && <Alert>{error}</Alert>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              إلغاء
            </Button>
            <Button disabled={save.isPending} onClick={() => save.mutate()}>
              {save.isPending ? "جارٍ الحفظ..." : "حفظ"}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

export function GradesTab() {
  const subjects = useQuery({ queryKey: ["subjects"], queryFn: () => subjectsApi.list() });
  const [linking, setLinking] = useState<Grade | null>(null);
  const names = new Map((subjects.data ?? []).map((s) => [s.id, s.name]));

  return (
    <>
      <CrudTab<Grade, GradeInput>
        title="الصفوف الدراسية"
        addLabel="إضافة صف"
        entityLabel="صف"
        queryKey="grades"
        api={gradesApi}
        headers={["الصف", "المرحلة", "الترتيب", "الحالة", "المواد"]}
        cells={(g) => [
          <span className="font-semibold">{g.name}</span>,
          g.stage ?? "—",
          g.sortOrder,
          <ActiveBadge active={g.isActive} />,
          g.subjectIds.map((id) => names.get(id)).filter(Boolean).join("، ") || "—",
        ]}
        extraActions={(g) => (
          <Button variant="ghost" onClick={() => setLinking(g)}>
            المواد
          </Button>
        )}
        Form={GradeForm}
        confirmDelete={(g) => `حذف الصف "${g.name}"؟`}
      />
      {linking && <GradeSubjectsDialog grade={linking} onClose={() => setLinking(null)} />}
    </>
  );
}
