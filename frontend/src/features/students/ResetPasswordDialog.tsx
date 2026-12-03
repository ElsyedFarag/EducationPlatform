import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Alert, Button, Field } from "@/components/ui";
import { FormFooter } from "@/components/FormFooter";
import { Modal } from "@/components/Modal";
import { api } from "@/services/http";
import { errorMessage } from "@/utils/errors";
import { passwordIssue } from "@/utils/password";

const schema = z.object({ newPassword: z.string() }).superRefine((v, ctx) => {
  const issue = passwordIssue(v.newPassword);
  if (issue) ctx.addIssue({ code: "custom", path: ["newPassword"], message: issue });
});
type Values = z.infer<typeof schema>;

/** Teacher sets a new password for a student or a parent (no e-mail recovery in this app). */
export function ResetPasswordDialog({
  kind,
  id,
  name,
  onClose,
}: {
  kind: "students" | "parents";
  id: string;
  name: string;
  onClose: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { newPassword: "" } });

  const reset = useMutation({
    mutationFn: (v: Values) =>
      api(`/api/accounts/${kind}/${id}/reset-password`, { method: "POST", body: { newPassword: v.newPassword } }),
    onSuccess: () => setDone(true),
    onError: (e) => setError(errorMessage(e)),
  });

  return (
    <Modal title="إعادة تعيين كلمة المرور" onClose={onClose}>
      {done ? (
        <div className="space-y-4">
          <Alert tone="success">تم تعيين كلمة مرور جديدة لـ {name}. تم إنهاء جلساته الحالية. أبلغه بها مباشرة.</Alert>
          <div className="flex justify-end">
            <Button onClick={onClose}>إغلاق</Button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit((v) => {
            setError(null);
            reset.mutate(v);
          })}
          className="space-y-4"
          noValidate
        >
          <p className="text-sm text-slate-600">كلمة مرور جديدة لـ «{name}». سيُنهى تسجيل دخوله من كل الأجهزة ويُفك قفل الحساب إن كان مقفلاً.</p>
          <Field label="كلمة المرور الجديدة" type="text" dir="ltr" autoComplete="off"
            error={errors.newPassword?.message} {...register("newPassword")} />
          <FormFooter pending={reset.isPending} error={error} onCancel={onClose} />
        </form>
      )}
    </Modal>
  );
}
