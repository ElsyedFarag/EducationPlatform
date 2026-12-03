import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, PageTitle, Spinner } from "@/components/ui";
import { useSite } from "@/features/landing/siteConfig";
import { errorMessage } from "@/utils/errors";
import { getMyConsent, listMyHonor, setMyConsent } from "./api";
import { CATEGORY_LABEL, CATEGORY_TONE, formatAwardDate } from "./labels";
import { downloadCertificate, shareCertificate } from "./certificate";

/** The student's own awards, certificates, and the switch that allows their name on the public board. */
export function MyHonorPage() {
  const qc = useQueryClient();
  const site = useSite();
  const awards = useQuery({ queryKey: ["my-honor"], queryFn: listMyHonor });
  const consent = useQuery({ queryKey: ["my-honor-consent"], queryFn: getMyConsent });
  const [error, setError] = useState<string | null>(null);

  const toggle = useMutation({
    mutationFn: (allow: boolean) => setMyConsent(allow),
    onSuccess: (r) => qc.setQueryData(["my-honor-consent"], r),
    onError: (e) => setError(errorMessage(e)),
  });
  useEffect(() => setError(null), [consent.data]);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageTitle>تكريماتي</PageTitle>
      {error && <Alert>{error}</Alert>}

      {awards.isPending && <Spinner />}
      {awards.data?.length === 0 && <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500">لم تُكرَّم بعد. استمر في الاجتهاد، فمعلمك يراقب تقدّمك.</p>}
      <ul className="space-y-3">
        {awards.data?.map((a) => {
          const c = { studentName: a.studentName, title: a.title, category: a.category, awardedOn: a.awardedOn, teacherName: site.teacherName };
          return (
            <li key={a.id} className="card space-y-3 p-4">
              <div>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${CATEGORY_TONE[a.category]}`}>{CATEGORY_LABEL[a.category]}</span>
                <p className="mt-2 font-bold text-slate-900">{a.title}</p>
                <p className="text-xs text-slate-500">{formatAwardDate(a.awardedOn)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="ghost" onClick={() => void downloadCertificate(c)}>تحميل الشهادة</Button>
                <Button variant="ghost" onClick={() => void shareCertificate(c)}>مشاركة</Button>
              </div>
            </li>
          );
        })}
      </ul>

      {consent.data && (
        <section className="card space-y-2 p-4">
          <label className="flex cursor-pointer items-start gap-3 text-sm text-slate-700">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 accent-indigo-600"
              checked={consent.data.consent}
              disabled={toggle.isPending}
              onChange={(e) => toggle.mutate(e.target.checked)}
            />
            <span>
              أسمح بظهور اسمي الأول في «لوحة الشرف» بالصفحة الرئيسية عند تكريمي.
              <span className="mt-1 block text-xs text-slate-500">فعّلها بعد موافقة ولي أمرك. يمكنك إيقافها في أي وقت فيختفي اسمك فوراً.</span>
            </span>
          </label>
        </section>
      )}
    </div>
  );
}
