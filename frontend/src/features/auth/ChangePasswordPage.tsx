import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, PasswordField } from "@/components/ui";
import { api } from "@/services/http";
import { errorMessage } from "@/utils/errors";
import { passwordIssue } from "@/utils/password";
import { useAuth } from "./AuthContext";

const schema = z
  .object({
    currentPassword: z.string().min(1, "أدخل كلمة المرور الحالية"),
    newPassword: z.string(),
    confirm: z.string(),
  })
  .superRefine((v, ctx) => {
    const issue = passwordIssue(v.newPassword);
    if (issue) ctx.addIssue({ code: "custom", path: ["newPassword"], message: issue });
    else if (v.newPassword === v.currentPassword)
      ctx.addIssue({ code: "custom", path: ["newPassword"], message: "يجب أن تختلف عن كلمة المرور الحالية" });
    if (v.confirm !== v.newPassword) ctx.addIssue({ code: "custom", path: ["confirm"], message: "كلمتا المرور غير متطابقتين" });
  });
type Values = z.infer<typeof schema>;

export function ChangePasswordPage() {
  const { logout } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async (v) => {
    setError(null);
    try {
      await api("/api/auth/change-password", {
        method: "POST",
        body: { currentPassword: v.currentPassword, newPassword: v.newPassword },
      });
      setDone(true);
      // The server ended every session, so sign in again with the new password.
      setTimeout(() => void logout(), 2000);
    } catch (e) {
      setError(errorMessage(e));
    }
  });

  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-xl font-bold text-slate-900">تغيير كلمة المرور</h1>
      {done ? (
        <Alert tone="success">تم تغيير كلمة المرور. سيتم تسجيل خروجك الآن لتسجّل الدخول بكلمة المرور الجديدة.</Alert>
      ) : (
        <form onSubmit={onSubmit} className="card space-y-4 p-5" noValidate>
          <PasswordField label="كلمة المرور الحالية" autoComplete="current-password"
            error={errors.currentPassword?.message} {...register("currentPassword")} />
          <PasswordField label="كلمة المرور الجديدة" autoComplete="new-password"
            error={errors.newPassword?.message} {...register("newPassword")} />
          <PasswordField label="تأكيد كلمة المرور الجديدة" autoComplete="new-password"
            error={errors.confirm?.message} {...register("confirm")} />
          {error && <Alert>{error}</Alert>}
          <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting ? "جارٍ الحفظ..." : "تغيير كلمة المرور"}
          </Button>
        </form>
      )}
    </div>
  );
}
