import { Link, Outlet } from "react-router-dom";
import { Brand } from "@/components/Brand";
import { InstallButton } from "@/pwa/InstallButton";

/** Sign-in family shell. Content starts near the top (not vertically centred) so the form never sits low on tall screens. */
export function AuthLayout() {
  return (
    <div className="relative flex min-h-screen flex-col items-center overflow-hidden bg-gradient-to-b from-indigo-50 via-slate-50 to-slate-50 px-4 pb-10 pt-6 sm:pt-12">
      <div aria-hidden className="dots pointer-events-none absolute inset-x-0 top-0 h-64 opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      <Link to="/" className="relative mb-5 sm:mb-7" aria-label="الصفحة الرئيسية">
        <Brand />
      </Link>
      <div className="soft-in relative w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_12px_40px_rgb(47_79_176/0.10)] sm:p-8">
        <div aria-hidden className="absolute inset-x-0 top-0 h-1 bg-gradient-to-l from-indigo-500 via-indigo-600 to-pencil" />
        <Outlet />
      </div>
      <InstallButton className="mt-5 text-center" />
    </div>
  );
}
