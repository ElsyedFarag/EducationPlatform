import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Field } from "@/components/ui";
import { FormFooter } from "@/components/FormFooter";
import { Modal } from "@/components/Modal";
import { errorMessage } from "@/utils/errors";
import { createModule, updateModule, type CourseModule } from "./api";

const schema = z.object({
  title: z.string().trim().min(1, "أدخل اسم الوحدة").max(200),
  description: z.string().max(1000, "الوصف طويل جداً"),
});
type Values = z.infer<typeof schema>;

export function ModuleDialog({ courseId, module, onClose }: { courseId: string; module?: CourseModule; onClose: () => void }) {
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { title: module?.title ?? "", description: module?.description ?? "" },
  });

  const save = useMutation({
    mutationFn: (v: Values) => {
      const body = { title: v.title, description: v.description || undefined };
      return module ? updateModule(module.id, body) : createModule(courseId, body);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["course", courseId] });
      void qc.invalidateQueries({ queryKey: ["courses"] });
      onClose();
    },
    onError: (e) => setError(errorMessage(e)),
  });

  return (
    <Modal title={module ? "تعديل الوحدة" : "إضافة وحدة"} onClose={onClose}>
      <form
        onSubmit={handleSubmit((v) => {
          setError(null);
          save.mutate(v);
        })}
        className="space-y-4"
        noValidate
      >
        <Field label="اسم الوحدة" error={errors.title?.message} {...register("title")} />
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-slate-700">وصف الوحدة (اختياري)</span>
          <textarea
            rows={3}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:border-indigo-600 focus:ring-indigo-600/25"
            {...register("description")}
          />
          {errors.description && <span className="mt-1 block text-sm text-red-600">{errors.description.message}</span>}
        </label>
        <FormFooter pending={save.isPending} error={error} onCancel={onClose} />
      </form>
    </Modal>
  );
}
