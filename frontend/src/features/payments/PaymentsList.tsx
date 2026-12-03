import type { ReactNode } from "react";
import { formatDate } from "@/utils/format";
import type { StudentPayment } from "./api";
import { PaymentStatusBadge, formatMoney, formatMonth } from "./PaymentBadge";

/// Shared by the student page and the parent's read-only view. `actions` renders per-payment buttons (student only).
export function PaymentsList({
  items,
  empty,
  actions,
}: {
  items: StudentPayment[];
  empty: string;
  actions?: (p: StudentPayment) => ReactNode;
}) {
  if (items.length === 0) {
    return <div className="card p-6 text-center text-slate-500">{empty}</div>;
  }
  return (
    <ul className="card divide-y divide-slate-100">
      {items.map((p) => (
        <li key={p.id} className="space-y-1 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="font-semibold">{p.groupName ?? p.courseTitle}</span>
              {p.periodMonth && <span className="text-slate-500"> · {formatMonth(p.periodMonth)}</span>}
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm font-bold">{formatMoney(p.amount)}</span>
              <PaymentStatusBadge status={p.status} />
            </div>
          </div>
          <div className="text-xs text-slate-500">
            تاريخ التحويل: {formatDate(p.transferDate)}
            {p.referenceNumber ? ` · رقم العملية: ${p.referenceNumber}` : ""}
          </div>
          {p.status === "Rejected" && p.rejectionReason && (
            <div className="text-sm text-red-700">سبب الرفض: {p.rejectionReason}</div>
          )}
          {actions && <div className="flex gap-2 pt-1">{actions(p)}</div>}
        </li>
      ))}
    </ul>
  );
}
