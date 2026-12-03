import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, Button } from "@/components/ui";
import { Modal } from "@/components/Modal";
import { formatDate, formatDateTime } from "@/utils/format";
import { errorMessage } from "@/utils/errors";
import { approvePayment, downloadPaymentReceipt, rejectPayment, viewPaymentReceipt, type Payment } from "./api";
import { PaymentStatusBadge, formatMoney, formatMonth } from "./PaymentBadge";

export function ReviewDialog({ payment: p, onClose }: { payment: Payment; onClose: () => void }) {
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");

  const done = () => {
    void qc.invalidateQueries({ queryKey: ["payments"] });
    void qc.invalidateQueries({ queryKey: ["payment-summary"] });
    void qc.invalidateQueries({ queryKey: ["payment-report"] });
    onClose();
  };

  const approve = useMutation({ mutationFn: () => approvePayment(p.id), onSuccess: done, onError: (e) => setError(errorMessage(e)) });
  const reject = useMutation({ mutationFn: () => rejectPayment(p.id, reason.trim()), onSuccess: done, onError: (e) => setError(errorMessage(e)) });

  const rows: [string, string][] = [
    ["الطالب", p.studentName],
    ["الجهة", p.groupName ?? p.courseTitle ?? "—"],
    ...(p.periodMonth ? ([["الشهر", formatMonth(p.periodMonth)]] as [string, string][]) : []),
    ["المبلغ", formatMoney(p.amount)],
    ["تاريخ التحويل", formatDate(p.transferDate)],
    ["رقم العملية", p.referenceNumber ?? "—"],
    ["أُرسلت", formatDateTime(p.createdAt)],
  ];

  return (
    <Modal title="مراجعة الدفعة" onClose={onClose}>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <PaymentStatusBadge status={p.status} />
          {p.isManual && <span className="text-xs text-slate-500">مسجّلة يدوياً</span>}
        </div>

        <dl className="grid grid-cols-3 gap-y-2 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="col-span-3 grid grid-cols-3">
              <dt className="text-slate-500">{k}</dt>
              <dd className="col-span-2 font-semibold">{v}</dd>
            </div>
          ))}
        </dl>

        {p.note && <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm">{p.note}</p>}
        {p.status === "Rejected" && p.rejectionReason && <Alert>سبب الرفض: {p.rejectionReason}</Alert>}

        {p.receiptFileName ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" onClick={() => viewPaymentReceipt(p.id).catch((e: unknown) => setError(errorMessage(e)))}>
              عرض الإيصال
            </Button>
            <Button variant="ghost" onClick={() => downloadPaymentReceipt(p.id, p.receiptFileName!).catch((e: unknown) => setError(errorMessage(e)))}>
              تنزيل
            </Button>
          </div>
        ) : (
          <p className="text-sm text-slate-500">لا يوجد إيصال (دفعة مسجّلة يدوياً).</p>
        )}

        {error && <Alert>{error}</Alert>}

        {p.status === "Pending" &&
          (rejecting ? (
            <div className="space-y-2 border-t border-slate-100 pt-3">
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-slate-700">سبب الرفض (يظهر للطالب)</span>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:border-indigo-600 focus:ring-indigo-600/25"
                />
              </label>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setRejecting(false)}>
                  تراجع
                </Button>
                <Button variant="danger" disabled={reject.isPending || reason.trim() === ""} onClick={() => reject.mutate()}>
                  {reject.isPending ? "جارٍ الرفض..." : "تأكيد الرفض"}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <Button variant="danger" onClick={() => setRejecting(true)}>
                رفض
              </Button>
              <Button variant="success" disabled={approve.isPending} onClick={() => approve.mutate()}>
                {approve.isPending ? "جارٍ الاعتماد..." : "اعتماد الدفعة"}
              </Button>
            </div>
          ))}
      </div>
    </Modal>
  );
}
