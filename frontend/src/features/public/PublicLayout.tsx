import { Link, Outlet } from "react-router-dom";
import { Brand } from "@/components/Brand";
import { useSite } from "@/features/landing/siteConfig";

/** Shell for pages any visitor can open without an account. */
export function PublicLayout() {
  const SITE = useSite();
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-10 border-b border-slate-100 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/">
            <Brand sub={SITE.teacherName ? `الأستاذ ${SITE.teacherName}` : undefined} />
          </Link>
          <nav className="flex items-center gap-2">
            <Link to="/register" className="hidden rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 hover:text-slate-900 sm:inline">
              إنشاء حساب
            </Link>
            <Link to="/login" className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
              تسجيل الدخول
            </Link>
          </nav>
        </div>
      </header>
      <main className="soft-in mx-auto max-w-4xl p-4 md:p-6">
        <Outlet />
      </main>
    </div>
  );
}

export function SignupNudge() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-indigo-50 p-5">
      <p className="font-semibold text-slate-800">أنشئ حساباً مجانياً لتتابع تقدّمك وتصلك الواجبات والاختبارات.</p>
      <Link to="/register" className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
        إنشاء حساب
      </Link>
    </div>
  );
}
