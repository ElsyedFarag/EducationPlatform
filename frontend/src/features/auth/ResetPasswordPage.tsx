import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Alert, Button, PasswordField } from "@/components/ui";
import { api } from "@/services/http";
import { errorMessage } from "@/utils/errors";
import { passwordIssue } from "@/utils/password";

const schema = z
  .object({ newPassword: z.string(), confirm: z.string() })
  .superRefine((v, ctx) => {
    const issue = passwordIssue(v.newPassword);
    if (issue) ctx.addIssue({ code: "custom", path: ["newPassword"], message: issue });
    if (v.confirm !== v.newPassword) ctx.addIssue({ code: "custom", path: ["confirm"], message: "كلمتا المرور غير متطابقتين" });
  });
type Values = z.infer<typeof schema>;

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const email = params.get("email") ?? "";
  const token = params.get("token") ?? "";
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  if (!email || !token)
    return (
      <div className="space-y-4">
        <Alert>رابط الاستعادة ناقص. افتح الرابط من رسالة البريد كاملاً أو اطلب رابطاً جديداً.</Alert>
        <Link to="/forgot-password" className="block text-center text-sm font-semibold text-indigo-700 hover:underline">
          طلب رابط جديد
        </Link>
      </div>
    );

  if (done)
    return (
      <div className="space-y-4">
        <Alert tone="success">تم تعيين كلمة المرور الجديدة. يمكنك الآن تسجيل الدخول.</Alert>
        <Link to="/login" className="block">
          <Button className="w-full">تسجيل الدخول</Button>
        </Link>
      </div>
    );

  const onSubmit = handleSubmit(async (v) => {
    setError(null);
    try {
      await api("/api/auth/reset-password", { method: "POST", auth: false, body: { email, token, newPassword: v.newPassword } });
      setDone(true);
    } catch (e) {
      setError(errorMessage(e));
    }
  });

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <div>
        <h2 className="text-xl font-bold">كلمة مرور جديدة</h2>
        <p className="mt-1 text-sm text-slate-500" dir="ltr">{email}</p>
      </div>
      {error && (
        <Alert>
          {error}{" "}
          <Link to="/forgot-password" className="font-semibold underline">
            طلب رابط جديد
          </Link>
        </Alert>
      )}
      <PasswordField label="كلمة المرور الجديدة" autoComplete="new-password" error={errors.newPassword?.message} {...register("newPassword")} />
      <PasswordField label="تأكيد كلمة المرور" autoComplete="new-password" error={errors.confirm?.message} {...register("confirm")} />
      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? "جارٍ الحفظ..." : "حفظ كلمة المرور"}
      </Button>
    </form>
  );
}
