import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Field } from "@/components/ui";
import { FormFooter } from "@/components/FormFooter";
import { formatDate } from "@/utils/format";
import { yearsApi, type AcademicYear, type YearInput } from "./api";
import { CrudTab, type FormProps } from "./CrudTab";

const schema = z
  .object({
    name: z.string().trim().min(1, "أدخل اسم السنة").max(50),
    startDate: z.string().min(1, "حدد تاريخ البداية"),
    endDate: z.string().min(1, "حدد تاريخ النهاية"),
    isCurrent: z.boolean(),
  })
  .refine((v) => !v.startDate || !v.endDate || v.endDate > v.startDate, {
    path: ["endDate"],
    message: "تاريخ النهاية يجب أن يكون بعد البداية",
  });
type Values = z.infer<typeof schema>;

function YearForm({ initial, pending, error, onSubmit, onCancel }: FormProps<AcademicYear, YearInput>) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: initial?.name ?? "",
      startDate: initial?.startDate ?? "",
      endDate: initial?.endDate ?? "",
      isCurrent: initial?.isCurrent ?? false,
    },
  });

  return (
    <form onSubmit={handleSubmit((v) => onSubmit(v))} className="space-y-4" noValidate>
      <Field label="اسم السنة (مثال: 2026-2027)" dir="ltr" error={errors.name?.message} {...register("name")} />
      <Field label="تاريخ البداية" type="date" dir="ltr" error={errors.startDate?.message} {...register("startDate")} />
      <Field label="تاريخ النهاية" type="date" dir="ltr" error={errors.endDate?.message} {...register("endDate")} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="h-4 w-4" {...register("isCurrent")} />
        السنة الدراسية الحالية
      </label>
      <FormFooter pending={pending} error={error} onCancel={onCancel} />
    </form>
  );
}

export function YearsTab() {
  return (
    <CrudTab<AcademicYear, YearInput>
      title="السنوات الدراسية"
      addLabel="إضافة سنة"
      entityLabel="سنة دراسية"
      queryKey="academic-years"
      api={yearsApi}
      headers={["السنة", "البداية", "النهاية", "الحالة"]}
      cells={(y) => [
        <span className="font-semibold" dir="ltr">{y.name}</span>,
        formatDate(y.startDate),
        formatDate(y.endDate),
        y.isCurrent ? (
          <span className="rounded-full bg-indigo-100 px-2.5 py-1 text-xs font-semibold text-slate-900">الحالية</span>
        ) : (
          "—"
        ),
      ]}
      Form={YearForm}
      confirmDelete={(y) => `حذف السنة الدراسية "${y.name}"؟`}
    />
  );
}
