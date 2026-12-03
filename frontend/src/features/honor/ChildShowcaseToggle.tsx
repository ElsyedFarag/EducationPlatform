import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { errorMessage } from "@/utils/errors";
import { getChildConsent, setChildConsent } from "./api";

/** For the parent: may the child's first name appear on the public honor board? Off by default. */
export function ChildShowcaseToggle({ studentId }: { studentId: string }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["child-showcase", studentId], queryFn: () => getChildConsent(studentId) });
  const [error, setError] = useState<string | null>(null);
  const m = useMutation({
    mutationFn: (allow: boolean) => setChildConsent(studentId, allow),
    onSuccess: (r) => {
      setError(null);
      qc.setQueryData(["child-showcase", studentId], r);
    },
    onError: (e) => setError(errorMessage(e)),
  });
  if (!q.data) return null;
  return (
    <section className="card space-y-1 p-4">
      <label className="flex cursor-pointer items-start gap-3 text-sm text-slate-700">
        <input type="checkbox" className="mt-1 h-4 w-4 accent-indigo-600" checked={q.data.consent} disabled={m.isPending} onChange={(e) => m.mutate(e.target.checked)} />
        <span>
          أوافق على ظهور اسم ابني الأول في «لوحة الشرف» بالصفحة الرئيسية إذا كرّمه المدرس.
          <span className="mt-1 block text-xs text-slate-500">لا يظهر اسم العائلة أو أي بيانات تواصل، ويمكنك التراجع في أي وقت.</span>
        </span>
      </label>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </section>
  );
}
