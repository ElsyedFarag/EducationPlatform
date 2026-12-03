import type { PaymentCoverage, PaymentStatus } from "./api";

const STATUS: Record<PaymentStatus, { text: string; cls: string }> = {
  Pending: { text: "قيد المراجعة", cls: "bg-amber-100 text-amber-800" },
  Approved: { text: "معتمدة", cls: "bg-emerald-100 text-emerald-800" },
  Rejected: { text: "مرفوضة", cls: "bg-red-100 text-red-800" },
};

const COVERAGE: Record<PaymentCoverage, { text: string; cls: string }> = {
  Paid: { text: "مدفوع", cls: "bg-emerald-100 text-emerald-800" },
  Pending: { text: "قيد المراجعة", cls: "bg-amber-100 text-amber-800" },
  Unpaid: { text: "غير مدفوع", cls: "bg-red-100 text-red-800" },
};

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const s = STATUS[status];
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${s.cls}`}>{s.text}</span>;
}

export function CoverageBadge({ coverage }: { coverage: PaymentCoverage }) {
  const s = COVERAGE[coverage];
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${s.cls}`}>{s.text}</span>;
}

export const formatMoney = (n: number) => `${Number(n.toFixed(2)).toLocaleString("en-US")} ر.س`;

/** "2026-12" -> "ديسمبر 2026" (Gregorian). */
export function formatMonth(ym: string): string {
  return new Date(`${ym}-01T00:00:00Z`).toLocaleDateString("ar-SA-u-ca-gregory", { timeZone: "UTC", month: "long", year: "numeric" });
}
