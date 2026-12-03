import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Alert, Spinner, PageTitle } from "@/components/ui";
import { api } from "@/services/http";
import { errorMessage } from "@/utils/errors";
import { ProfileSection } from "./ProfileSection";

type PlatformSettings = { autoApproveStudents: boolean; requirePaymentForClasses: boolean };

export function SettingsPage() {
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const q = useQuery({ queryKey: ["settings"], queryFn: () => api<PlatformSettings>("/api/settings") });
  const save = useMutation({
    mutationFn: (patch: Partial<PlatformSettings>) => api<PlatformSettings>("/api/settings", { method: "PUT", body: patch }),
    onSuccess: (s) => {
      setError(null);
      qc.setQueryData(["settings"], s);
    },
    onError: (e) => setError(errorMessage(e)),
  });

  if (q.isPending) return <Spinner />;
  if (q.isError) return <Alert>تعذر تحميل الإعدادات</Alert>;

  const auto = q.data.autoApproveStudents;
  return (
    <div className="max-w-3xl space-y-5">
      <PageTitle>إعدادات المنصة</PageTitle>
      {error && <Alert>{error}</Alert>}

      <ProfileSection />

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="text-lg font-bold">تسجيل الطلاب الجدد</h3>
        <label className="flex cursor-pointer items-start gap-3">
          <input type="radio" name="reg" className="mt-1.5 h-4 w-4" checked={auto} disabled={save.isPending} onChange={() => save.mutate({ autoApproveStudents: true })} />
          <span>
            <span className="block font-semibold">دخول مباشر</span>
            <span className="text-sm text-slate-600">
              الطالب ينشئ حسابه ويدخل صفحته فوراً. يرى الكورسات المفتوحة لكل المسجّلين، أما محتوى المشتركين (المجموعات والكورسات المخصصة) فلا يراه حتى تضيفه أنت.
            </span>
          </span>
        </label>
        <label className="flex cursor-pointer items-start gap-3">
          <input type="radio" name="reg" className="mt-1.5 h-4 w-4" checked={!auto} disabled={save.isPending} onChange={() => save.mutate({ autoApproveStudents: false })} />
          <span>
            <span className="block font-semibold">بعد موافقتي</span>
            <span className="text-sm text-slate-600">يبقى الحساب معلّقاً حتى تقبله من «طلبات التسجيل».</span>
          </span>
        </label>
        <p className="border-t border-slate-100 pt-3 text-sm text-slate-500">التغيير يسري على الحسابات الجديدة فقط، ولا يؤثر على الحسابات الحالية.</p>
      </section>

      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="text-lg font-bold">الدفع والحصص</h3>
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            className="mt-1.5 h-4 w-4"
            checked={q.data.requirePaymentForClasses}
            disabled={save.isPending}
            onChange={(e) => save.mutate({ requirePaymentForClasses: e.target.checked })}
          />
          <span>
            <span className="block font-semibold">اشتراط سداد الشهر لدخول الحصص</span>
            <span className="text-sm text-slate-600">
              عند التفعيل لا يفتح رابط الحصة ولا يُسجَّل حضور الطالب إلا إذا اعتمدتَ دفعة شهر الحصة لمجموعته. المجموعات المجانية لا تتأثر. وهو مطفأ افتراضياً.
            </span>
          </span>
        </label>
      </section>

      <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="text-lg font-bold">من يرى ماذا؟</h3>
        <p className="text-sm leading-7 text-slate-600">
          تحدّد ذلك لكل كورس من نافذة «تعديل الكورس»:
        </p>
        <ul className="list-disc space-y-1 ps-6 text-sm leading-7 text-slate-700">
          <li><strong>للجميع:</strong> يظهر في الصفحة الرئيسية لأي زائر بلا حساب (الدروس فقط، والمرفقات تحتاج حساباً).</li>
          <li><strong>لكل الطلاب المسجّلين:</strong> يراه أي طالب لديه حساب.</li>
          <li><strong>للمشتركين فقط:</strong> يراه من سجّلته أنت في الكورس.</li>
        </ul>
        <p className="text-sm text-slate-500">الواجبات والاختبارات والحصص المباشرة والمدفوعات تبقى دائماً لأصحابها فقط (أعضاء المجموعة أو المشتركون).</p>
      </section>
    </div>
  );
}
