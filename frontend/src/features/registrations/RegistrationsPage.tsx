import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Spinner, EmptyState, PageTitle } from "@/components/ui";
import { ApiError } from "@/services/http";
import { Modal } from "@/components/Modal";
import { formatDateTime } from "@/utils/format";
import { confirmDialog } from "@/components/Confirm";
import {
  approveRegistration,
  listRegistrations,
  reactivateAccount,
  rejectRegistration,
  suspendAccount,
  type AccountStatus,
  type Registration,
} from "./api";

type Tab = AccountStatus | "All";

const TABS: { key: Tab; label: string }[] = [
  { key: "Pending", label: "بانتظار المراجعة" },
  { key: "Approved", label: "المقبولون" },
  { key: "Rejected", label: "المرفوضون" },
  { key: "Suspended", label: "الموقوفون" },
  { key: "All", label: "الكل" },
];

const STATUS_LABEL: Record<AccountStatus, { text: string; cls: string }> = {
  Pending: { text: "بانتظار المراجعة", cls: "bg-amber-100 text-amber-800" },
  Approved: { text: "مقبول", cls: "bg-emerald-100 text-emerald-800" },
  Rejected: { text: "مرفوض", cls: "bg-red-100 text-red-800" },
  Suspended: { text: "موقوف", cls: "bg-slate-200 text-slate-700" },
};

export function RegistrationsPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>("Pending");
  const [search, setSearch] = useState("");
  const [rejecting, setRejecting] = useState<Registration | null>(null);
  const [reason, setReason] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["registrations", tab],
    queryFn: () => listRegistrations(tab === "All" ? undefined : tab),
  });

  const action = useMutation({
    mutationFn: (fn: () => Promise<void>) => fn(),
    onSuccess: () => {
      setActionError(null);
      setRejecting(null);
      setReason("");
      void qc.invalidateQueries({ queryKey: ["registrations"] });
    },
    onError: (e) => setActionError(e instanceof ApiError ? e.message : "تعذر تنفيذ العملية"),
  });

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const data = query.data ?? [];
    if (!q) return data;
    return data.filter((r) =>
      [r.fullName, r.email, r.phoneNumber ?? ""].some((v) => v.toLowerCase().includes(q)),
    );
  }, [query.data, search]);

  const confirmSuspend = async (r: Registration) => {
    if (await confirmDialog({ message: `هل تريد إيقاف حساب "${r.fullName}"؟ سيتم إنهاء جلساته فوراً.`, confirmLabel: "نعم، إيقاف" })) {
      action.mutate(() => suspendAccount(r.userId));
    }
  };

  return (
    <div className="space-y-4">
      <PageTitle>طلبات التسجيل والحسابات</PageTitle>

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${
              tab === t.key ? "bg-indigo-600 text-white" : "bg-white text-slate-600 border border-slate-200 shadow-sm hover:bg-slate-50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="بحث بالاسم أو البريد أو الجوال"
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none focus:ring-2 focus:border-indigo-600 focus:ring-indigo-600/25 md:max-w-sm"
      />

      {actionError && <Alert>{actionError}</Alert>}

      {query.isPending ? (
        <Spinner />
      ) : query.isError ? (
        <Alert>تعذر تحميل البيانات. تأكد من تشغيل الـ API ثم أعد المحاولة.</Alert>
      ) : rows.length === 0 ? (
        <EmptyState title="لا توجد نتائج" />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-start text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                {["الاسم", "البريد", "الجوال", "تاريخ الطلب", "الحالة", "إجراءات"].map((h) => (
                  <th key={h} className="px-4 py-3 text-start font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.userId}>
                  <td className="px-4 py-3 font-semibold">{r.fullName}</td>
                  <td className="px-4 py-3" dir="ltr">{r.email}</td>
                  <td className="px-4 py-3" dir="ltr">{r.phoneNumber ?? "—"}</td>
                  <td className="whitespace-nowrap px-4 py-3">{formatDateTime(r.createdAt)}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_LABEL[r.status].cls}`}>
                      {STATUS_LABEL[r.status].text}
                    </span>
                    {r.status === "Rejected" && r.rejectionReason && (
                      <div className="mt-1 text-xs text-slate-500">السبب: {r.rejectionReason}</div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      {(r.status === "Pending" || r.status === "Rejected") && (
                        <Button variant="success" disabled={action.isPending} onClick={() => action.mutate(() => approveRegistration(r.userId))}>
                          قبول
                        </Button>
                      )}
                      {r.status === "Pending" && (
                        <Button variant="danger" disabled={action.isPending} onClick={() => setRejecting(r)}>
                          رفض
                        </Button>
                      )}
                      {r.status === "Approved" && (
                        <Button variant="ghost" disabled={action.isPending} onClick={() => void confirmSuspend(r)}>
                          إيقاف
                        </Button>
                      )}
                      {r.status === "Suspended" && (
                        <Button variant="success" disabled={action.isPending} onClick={() => action.mutate(() => reactivateAccount(r.userId))}>
                          إعادة تفعيل
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {rejecting && (
        <Modal title={`رفض طلب "${rejecting.fullName}"`} onClose={() => setRejecting(null)}>
          <div className="space-y-4">
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-slate-700">سبب الرفض (اختياري)</span>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={500}
                rows={3}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:border-indigo-600 focus:ring-indigo-600/25"
              />
            </label>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setRejecting(null)}>
                إلغاء
              </Button>
              <Button
                variant="danger"
                disabled={action.isPending}
                onClick={() => action.mutate(() => rejectRegistration(rejecting.userId, reason.trim()))}
              >
                تأكيد الرفض
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
