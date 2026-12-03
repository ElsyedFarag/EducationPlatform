import { Link } from "react-router-dom";
import { Brand } from "@/components/Brand";
import { useAuth } from "@/features/auth/AuthContext";
import { homePath } from "@/features/auth/homePath";

export function NotFoundPage() {
  const { user } = useAuth();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <Brand />
      <h1 className="text-3xl font-bold text-slate-900">الصفحة غير موجودة</h1>
      <p className="max-w-sm text-slate-600">قد يكون الرابط قديماً أو غير صحيح.</p>
      <Link to={user ? homePath(user.roles) : "/login"} className="rounded-lg bg-indigo-700 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-800">
        {user ? "العودة للرئيسية" : "تسجيل الدخول"}
      </Link>
    </div>
  );
}
