import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, Field, PasswordField } from "@/components/ui";
import { api, ApiError } from "@/services/http";
import { errorMessage } from "@/utils/errors";
import { Turnstile } from "./Turnstile";
import { useAuthConfig } from "./useAuthConfig";
import { useAuth } from "./AuthContext";
import { homePath } from "./homePath";
import { loginSchema, type LoginForm } from "./schemas";

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<ApiError | string | null>(null);
  const [resent, setResent] = useState<string | null>(null);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);
  const cfg = useAuthConfig().data;

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  if (user) return <Navigate to={homePath(user.roles)} replace />;

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    setResent(null);
    try {
      const me = await login(values.email, values.password);
      navigate(homePath(me.roles), { replace: true });
    } catch (e) {
      setError(e instanceof ApiError ? e : "تعذر الاتصال بالخادم");
    }
  });

  // Account-status problems (pending / rejected / suspended) are information, not "wrong password".
  const isStatus = error instanceof ApiError && (error.code?.startsWith("Account") || error.code === "EmailNotConfirmed");
  const needsConfirm = error instanceof ApiError && error.code === "EmailNotConfirmed";

  const resend = async () => {
    if (cfg?.captchaSiteKey && !captcha) {
      setResent("أكمل التحقق من أنك لست روبوتاً أولاً");
      return;
    }
    try {
      await api("/api/auth/resend-confirmation", {
        method: "POST",
        auth: false,
        body: { email: getValues("email").trim(), captchaToken: captcha ?? undefined },
      });
      setResent("أرسلنا رابط تأكيد جديداً إلى بريدك");
    } catch (e) {
      setResent(errorMessage(e));
    }
    setCaptchaReset((n) => n + 1);
  };

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <div>
        <h2 className="text-xl font-bold">تسجيل الدخول</h2>
        <p className="mt-1 text-sm text-slate-500">أهلاً بعودتك، أدخل بياناتك لمتابعة دروسك.</p>
      </div>
      {error && (
        <Alert tone={isStatus ? "warning" : "error"}>
          {error instanceof ApiError ? error.message : error}
        </Alert>
      )}
      {needsConfirm && (
        <div className="space-y-3">
          <Turnstile siteKey={cfg?.captchaSiteKey} onToken={setCaptcha} resetKey={captchaReset} />
          <button type="button" onClick={resend} className="text-sm font-semibold text-indigo-700 hover:underline">
            إعادة إرسال رابط التأكيد
          </button>
          {resent && <p className="text-sm text-slate-600">{resent}</p>}
        </div>
      )}
      <Field
        label="البريد الإلكتروني"
        type="email"
        dir="ltr"
        autoComplete="username"
        error={errors.email?.message}
        {...register("email")}
      />
      <PasswordField
        label="كلمة المرور"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register("password")}
      />
      <div className="-mt-2 text-end">
        <Link to="/forgot-password" className="text-sm font-semibold text-indigo-700 hover:underline">
          نسيت كلمة المرور؟
        </Link>
      </div>
      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? "جارٍ الدخول..." : "دخول"}
      </Button>
      <p className="text-center text-sm text-slate-600">
        ليس لديك حساب؟{" "}
        <Link to="/register" className="font-semibold text-indigo-700 hover:underline">
          إنشاء حساب طالب
        </Link>
      </p>
    </form>
  );
}
