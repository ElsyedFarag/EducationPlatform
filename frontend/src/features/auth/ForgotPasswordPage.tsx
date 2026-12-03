import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Alert, Button, Field } from "@/components/ui";
import { api } from "@/services/http";
import { errorMessage } from "@/utils/errors";
import { Turnstile } from "./Turnstile";
import { useAuthConfig } from "./useAuthConfig";

const schema = z.object({ email: z.string().min(1, "أدخل البريد الإلكتروني").email("البريد الإلكتروني غير صحيح") });
type Values = z.infer<typeof schema>;

export function ForgotPasswordPage() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);
  const cfg = useAuthConfig().data;
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async (v) => {
    setError(null);
    if (cfg?.captchaSiteKey && !captcha) {
      setError("أكمل التحقق من أنك لست روبوتاً");
      return;
    }
    try {
      await api("/api/auth/forgot-password", {
        method: "POST",
        auth: false,
        body: { email: v.email.trim(), captchaToken: captcha ?? undefined },
      });
      setSentTo(v.email.trim());
    } catch (e) {
      setError(errorMessage(e));
      setCaptchaReset((n) => n + 1);
    }
  });

  if (sentTo)
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-bold">تحقق من بريدك</h2>
        <Alert tone="success">
          إذا كان <span dir="ltr" className="font-semibold">{sentTo}</span> مسجلاً لدينا فقد أرسلنا إليه رابط الاستعادة. الرابط صالح لمدة ساعة.
        </Alert>
        <p className="text-sm text-slate-600">لم تصلك الرسالة؟ راجع مجلد الرسائل غير المرغوبة، أو اطلب من المدرس إعادة تعيين كلمة مرورك.</p>
        <Link to="/login" className="block text-center text-sm font-semibold text-indigo-700 hover:underline">
          العودة لتسجيل الدخول
        </Link>
      </div>
    );

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <div>
        <h2 className="text-xl font-bold">استعادة كلمة المرور</h2>
        <p className="mt-1 text-sm text-slate-500">أدخل بريدك وسنرسل لك رابطاً لتعيين كلمة مرور جديدة.</p>
      </div>
      {error && <Alert>{error}</Alert>}
      <Field label="البريد الإلكتروني" type="email" dir="ltr" autoComplete="username" error={errors.email?.message} {...register("email")} />
      <Turnstile siteKey={cfg?.captchaSiteKey} onToken={setCaptcha} resetKey={captchaReset} />
      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? "جارٍ الإرسال..." : "إرسال رابط الاستعادة"}
      </Button>
      <Link to="/login" className="block text-center text-sm font-semibold text-indigo-700 hover:underline">
        العودة لتسجيل الدخول
      </Link>
    </form>
  );
}
