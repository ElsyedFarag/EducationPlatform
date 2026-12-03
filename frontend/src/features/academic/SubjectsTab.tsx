import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Field } from "@/components/ui";
import { ActiveBadge } from "@/components/DataTable";
import { FormFooter } from "@/components/FormFooter";
import { subjectsApi, type Subject, type SubjectInput } from "./api";
import { CrudTab, type FormProps } from "./CrudTab";

const schema = z.object({
  name: z.string().trim().min(1, "أدخل اسم المادة").max(100),
  description: z.string().max(1000, "الوصف طويل جداً"),
  isActive: z.boolean(),
});
type Values = z.infer<typeof schema>;

function SubjectForm({ initial, pending, error, onSubmit, onCancel }: FormProps<Subject, SubjectInput>) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: initial?.name ?? "",
      description: initial?.description ?? "",
      isActive: initial?.isActive ?? true,
    },
  });

  return (
    <form
      onSubmit={handleSubmit((v) => onSubmit({ name: v.name, description: v.description || undefined, isActive: v.isActive }))}
      className="space-y-4"
      noValidate
    >
      <Field label="اسم المادة" error={errors.name?.message} {...register("name")} />
      <label className="block">
        <span className="mb-1 block text-sm font-semibold text-slate-700">وصف المادة (اختياري)</span>
        <textarea
          rows={3}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:border-indigo-600 focus:ring-indigo-600/25"
          {...register("description")}
        />
        {errors.description && <span className="mt-1 block text-sm text-red-600">{errors.description.message}</span>}
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="h-4 w-4" {...register("isActive")} />
        المادة نشطة
      </label>
      <FormFooter pending={pending} error={error} onCancel={onCancel} />
    </form>
  );
}

export function SubjectsTab() {
  return (
    <CrudTab<Subject, SubjectInput>
      title="المواد الدراسية"
      addLabel="إضافة مادة"
      entityLabel="مادة"
      queryKey="subjects"
      api={subjectsApi}
      headers={["المادة", "الوصف", "الحالة"]}
      cells={(s) => [
        <span className="font-semibold">{s.name}</span>,
        s.description ?? "—",
        <ActiveBadge active={s.isActive} />,
      ]}
      Form={SubjectForm}
      confirmDelete={(s) => `حذف المادة "${s.name}"؟ سيتم فك ارتباطها بالصفوف.`}
    />
  );
}
