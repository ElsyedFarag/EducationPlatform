import { useState, type ComponentProps, type ReactNode } from "react";

export function Field({
  label,
  error,
  ...props
}: ComponentProps<"input"> & { label: string; error?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-slate-700">{label}</span>
      <input
        {...props}
        className={`w-full rounded-lg border bg-white px-3 py-2 outline-none transition hover:border-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/25 ${
          error ? "border-red-400" : "border-slate-300"
        }`}
      />
      {error && <span className="mt-1 block text-sm text-red-600">{error}</span>}
    </label>
  );
}

const variants = {
  primary: "bg-indigo-600 text-white shadow-sm hover:bg-indigo-700 hover:shadow-md",
  success: "bg-emerald-600 text-white shadow-sm hover:bg-emerald-700",
  danger: "bg-red-600 text-white shadow-sm hover:bg-red-700",
  ghost: "border border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<"button"> & { variant?: keyof typeof variants }) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
    />
  );
}

const tones = {
  error: "border-red-200 bg-red-50 text-red-800",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  success: "border-emerald-200 bg-emerald-50 text-emerald-800",
};

export function Alert({ tone = "error", children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm leading-6 ${tones[tone]}`}>
      <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-70" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Loading placeholder shaped like a page: a heading line and a few content blocks. */
export function Spinner() {
  return (
    <div className="space-y-4 py-4" role="status" aria-label="جارٍ التحميل">
      <div className="skeleton h-7 w-40" />
      <div className="skeleton h-24 w-full" />
      <div className="skeleton h-24 w-full" />
    </div>
  );
}

const Scribble = () => (
  <svg className="scribble" viewBox="0 0 72 9" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
    <path d="M2 6.5C14 2 20 8 32 4.5S54 3 70 5.5" />
  </svg>
);

/** Page heading with the pencil underline. Use where a page doesn't need the full PageHeader. */
export function PageTitle({ children }: { children: ReactNode }) {
  return (
    <div>
      <h2 className="text-2xl font-bold text-slate-900">{children}</h2>
      <Scribble />
    </div>
  );
}

/** Title of a page with an optional line under it and actions on the opposite side. */
export function PageHeader({ title, hint, children }: { title: string; hint?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">{title}</h2>
        <Scribble />
        {hint && <p className="mt-1 text-sm text-slate-500">{hint}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

/** Shown when a list has nothing in it: says what the list is for and offers the next step. */
export function EmptyState({ title, hint, children }: { title: string; hint?: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center">
      <div aria-hidden className="relative mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-indigo-500">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 7l9-4 9 4-9 4-9-4z" />
          <path d="M3 12l9 4 9-4M3 17l9 4 9-4" />
        </svg>
        <span className="absolute -end-0.5 -top-0.5 h-3 w-3 rounded-full bg-pencil ring-2 ring-white" />
      </div>
      <p className="font-semibold text-slate-800">{title}</p>
      {hint && <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">{hint}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

/** Password input with a show/hide toggle. Use instead of <Field type="password"> in sign-in and password forms. */
export function PasswordField({
  label,
  error,
  ...props
}: Omit<ComponentProps<"input">, "type"> & { label: string; error?: string }) {
  const [shown, setShown] = useState(false);
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-slate-700">{label}</span>
      <span className="relative block">
        <input
          {...props}
          type={shown ? "text" : "password"}
          dir="ltr"
          className={`w-full rounded-lg border bg-white py-2 pl-3 pr-16 outline-none transition focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/25 ${
            error ? "border-red-400" : "border-slate-300"
          }`}
        />
        <button
          type="button"
          onClick={() => setShown((v) => !v)}
          aria-pressed={shown}
          className="absolute inset-y-0 right-1.5 my-1 rounded px-2 text-xs font-semibold text-slate-500 hover:text-indigo-700"
        >
          {shown ? "إخفاء" : "إظهار"}
        </button>
      </span>
      {error && <span className="mt-1 block text-sm text-red-600">{error}</span>}
    </label>
  );
}
