import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, Field, PasswordField } from "@/components/ui";
import { useSite } from "@/features/landing/siteConfig";
import { api, ApiError } from "@/services/http";
import { useAuth } from "./AuthContext";
import { homePath } from "./homePath";
import { Turnstile } from "./Turnstile";
import { SelectField } from "@/components/Select";
import { useAuthConfig, useRegistrationOptions } from "./useAuthConfig";
import { registerSchema, type RegisterForm } from "./schemas";

function groupByStage<T extends { stage: string | null }>(items: T[]): [string, T[]][] {
  const map = new Map<string, T[]>();
  for (const g of items) map.set(g.stage?.trim() || "الصفوف", [...(map.get(g.stage?.trim() || "الصفوف") ?? []), g]);
  return [...map.entries()];
}


type StepKey = "account" | "study" | "security";
const STEP_LABEL: Record<StepKey, string> = { account: "بياناتك", study: "دراستك", security: "كلمة المرور" };

function Stepper({ steps, current }: { steps: StepKey[]; current: number }) {
  return (
    <ol className="flex items-center" aria-label="خطوات التسجيل">
      {steps.map((k, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={k} className="flex flex-1 items-center last:flex-none" aria-current={active ? "step" : undefined}>
            <span className="flex flex-col items-center gap-1">
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold transition ${
                  done ? "bg-indigo-600 text-white" : active ? "bg-indigo-600 text-white ring-4 ring-indigo-100" : "bg-slate-100 text-slate-400"
                }`}
              >
                {done ? "✓" : i + 1}
              </span>
              <span className={`text-xs font-semibold ${active ? "text-indigo-700" : done ? "text-slate-700" : "text-slate-400"}`}>{STEP_LABEL[k]}</span>
            </span>
            {i < steps.length - 1 && <span className={`mx-2 mb-5 h-0.5 flex-1 rounded transition ${done ? "bg-indigo-600" : "bg-slate-200"}`} />}
          </li>
        );
      })}
    </ol>
  );
}

export function RegisterPage() {
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [needsConfirm, setNeedsConfirm] = useState(false);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);
  const SITE = useSite();
  const cfg = useAuthConfig().data;
  const opts = useRegistrationOptions().data;
  const { login } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);

  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    watch,
    setError: setFieldError,
    trigger,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({ resolver: zodResolver(registerSchema) });

  // Pre-select the current academic year; the student rarely needs to change it.
  const currentYear = (opts?.years.find((y) => y.isCurrent) ?? opts?.years[0])?.id;
  useEffect(() => {
    if (currentYear) setValue("academicYearId", currentYear);
  }, [currentYear, setValue]);

  const pw = watch("password") ?? "";

  // Stage first (ابتدائي / متوسط / ثانوي ...), then the grade inside it.
  const [stage, setStage] = useState("");
  const stageGroups = opts ? groupByStage(opts.grades) : [];
  const hasStages = stageGroups.length > 1 || (stageGroups.length === 1 && stageGroups[0][0] !== "الصفوف");
  const gradesOfStage = hasStages ? (stageGroups.find(([n]) => n === stage)?.[1] ?? []) : (opts?.grades ?? []);

  // The "study" step only exists when the teacher has defined grades or academic years.
  const hasStudy = !!opts && (opts.grades.length > 0 || opts.years.length > 0);
  const steps: StepKey[] = hasStudy ? ["account", "study", "security"] : ["account", "security"];
  const key = steps[Math.min(step, steps.length - 1)];
  const last = step >= steps.length - 1;

  // Move focus to the first field of the new step so the keyboard flow continues.
  useEffect(() => {
    panelRef.current?.querySelector<HTMLElement>("input,select")?.focus({ preventScroll: true });
  }, [step]);

  const next = async () => {
    setError(null);
    if (key === "account") {
      if (!(await trigger(["fullName", "email", "phoneNumber"]))) return;
    } else if (key === "study") {
      if (hasStages && !stage) {
        setError("اختر المرحلة الدراسية");
        return;
      }
      if (opts?.grades.length && !getValues("gradeId")) {
        setFieldError("gradeId", { message: "اختر الصف الدراسي" });
        return;
      }
      if (opts?.years.length && !getValues("academicYearId")) {
        setFieldError("academicYearId", { message: "اختر السنة الدراسية" });
        return;
      }
    }
    setStep((n) => Math.min(n + 1, steps.length - 1));
  };

  const onSubmit = handleSubmit(async (v) => {
    setError(null);
    if (opts?.grades.length && !v.gradeId) {
      setError("اختر الصف الدراسي");
      return;
    }
    if (opts?.years.length && !v.academicYearId) {
      setError("اختر السنة الدراسية");
      return;
    }
    if (cfg?.captchaSiteKey && !captcha) {
      setError("أكمل التحقق من أنك لست روبوتاً");
      return;
    }
    try {
      const res = await api<{ message: string; autoApproved: boolean; requiresEmailConfirmation: boolean }>("/api/auth/register", {
        method: "POST",
        auth: false,
        body: {
          fullName: v.fullName,
          email: v.email,
          phoneNumber: v.phoneNumber || undefined,
          password: v.password,
          gradeId: v.gradeId || undefined,
          academicYearId: v.academicYearId || undefined,
          captchaToken: captcha ?? undefined,
        },
      });
      if (res.requiresEmailConfirmation) setNeedsConfirm(true);
      if (res.autoApproved && !res.requiresEmailConfirmation) {
        // The account is active right away: sign in and go straight to the student's page.
        try {
          const me = await login(v.email, v.password);
          navigate(homePath(me.roles), { replace: true });
          return;
        } catch {
          /* fall through to the message; the student can sign in manually */
        }
      }
      setDone(res.message);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "تعذر الاتصال بالخادم");
      setCaptchaReset((n) => n + 1); // a CAPTCHA token works once
    }
  });

  if (done) {
    return (
      <div className="space-y-4">
        <Alert tone="success">{done}</Alert>
        <p className="text-sm text-slate-600">
          {needsConfirm
            ? "افتح الرسالة التي أرسلناها إلى بريدك واضغط على رابط التأكيد. الرابط صالح لمدة 3 أيام، وراجع مجلد الرسائل غير المرغوبة إن لم تصلك."
            : done.includes("بانتظار")
            ? `لن تتمكن من الدخول قبل أن يوافق ${SITE.teacherName ? `الأستاذ ${SITE.teacherName}` : "المدرس"} على طلبك، وسنراسلك على بريدك بالقرار.`
            : "يمكنك الآن تسجيل الدخول."}
        </p>
        <Link to="/login" className="block text-center font-semibold text-indigo-700 hover:underline">
          العودة لتسجيل الدخول
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        if (!last) {
          e.preventDefault();
          void next();
          return;
        }
        void onSubmit(e);
      }}
      className="space-y-5"
      noValidate
    >
      <div>
        <h2 className="text-xl font-bold">إنشاء حساب طالب</h2>
        <p className="mt-1 text-sm text-slate-500">ثلاث خطوات قصيرة وتدخل صفحتك.</p>
      </div>
      <Stepper steps={steps} current={step} />
      {error && <Alert>{error}</Alert>}
      <div ref={panelRef} className="soft-in space-y-4" key={key}>
      {key === "account" && (<>
      <Field label="الاسم الكامل" autoComplete="name" error={errors.fullName?.message} {...register("fullName")} />
      <Field
        label="البريد الإلكتروني"
        type="email"
        dir="ltr"
        autoComplete="email"
        error={errors.email?.message}
        {...register("email")}
      />
      <Field
        label="رقم الجوال (اختياري)"
        type="tel"
        dir="ltr"
        autoComplete="tel"
        error={errors.phoneNumber?.message}
        {...register("phoneNumber")}
      />
      </>)}
      {key === "study" && (<>
      <p className="text-sm text-slate-600">نستخدمها لنعرض لك المجموعات والكورسات المناسبة لصفك.</p>
      {opts && hasStages && (
        <SelectField
          label="المرحلة الدراسية"
          value={stage}
          onChange={(e) => {
            setStage(e.target.value);
            setValue("gradeId", ""); // the old grade belongs to another stage
          }}
        >
          <option value="" disabled>
            اختر المرحلة
          </option>
          {stageGroups.map(([name]) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </SelectField>
      )}
      {opts && opts.grades.length > 0 && (
        <SelectField
          label="الصف الدراسي"
          error={errors.gradeId?.message}
          disabled={hasStages && !stage}
          {...register("gradeId")}
          defaultValue=""
        >
          <option value="" disabled>
            {hasStages && !stage ? "اختر المرحلة أولاً" : "اختر الصف"}
          </option>
          {gradesOfStage.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </SelectField>
      )}
      {opts && opts.years.length > 0 && (
        <SelectField label="السنة الدراسية" error={errors.academicYearId?.message} {...register("academicYearId")}>
          {opts.years.map((y) => (
            <option key={y.id} value={y.id}>
              {y.name}
            </option>
          ))}
        </SelectField>
      )}
      </>)}
      {key === "security" && (<>
      <PasswordField
        label="كلمة المرور"
        autoComplete="new-password"
        error={errors.password?.message}
        {...register("password")}
      />
      <ul className="-mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
        {[
          ["8 أحرف على الأقل", pw.length >= 8],
          ["حرف كبير (A)", /[A-Z]/.test(pw)],
          ["حرف صغير (a)", /[a-z]/.test(pw)],
          ["رقم", /\d/.test(pw)],
          ["رمز مثل @ أو #", /[^A-Za-z0-9]/.test(pw)],
        ].map(([label, ok]) => (
          <li key={label as string} className={ok ? "text-emerald-700" : "text-slate-500"}>
            <span aria-hidden>{ok ? "✓" : "○"}</span> {label}
          </li>
        ))}
      </ul>
      <PasswordField
        label="تأكيد كلمة المرور"
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        {...register("confirmPassword")}
      />
      <Turnstile siteKey={cfg?.captchaSiteKey} onToken={setCaptcha} resetKey={captchaReset} />
      </>)}
      </div>
      <div className="flex gap-3">
        {step > 0 && (
          <Button type="button" variant="ghost" className="px-5" onClick={() => { setError(null); setStep((n) => Math.max(n - 1, 0)); }}>
            السابق
          </Button>
        )}
        {last ? (
          <Button type="submit" className="flex-1" disabled={isSubmitting}>
            {isSubmitting ? "جارٍ الإرسال..." : "إرسال طلب التسجيل"}
          </Button>
        ) : (
          <Button type="submit" className="flex-1">
            التالي
          </Button>
        )}
      </div>
      <p className="text-center text-sm text-slate-600">
        لديك حساب؟{" "}
        <Link to="/login" className="font-semibold text-indigo-700 hover:underline">
          تسجيل الدخول
        </Link>
      </p>
    </form>
  );
}
