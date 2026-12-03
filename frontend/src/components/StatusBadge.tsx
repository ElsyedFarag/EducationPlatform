import type { AccountStatus } from "@/features/registrations/api";

const MAP: Record<AccountStatus, { text: string; cls: string }> = {
  Pending: { text: "بانتظار المراجعة", cls: "bg-amber-100 text-amber-800" },
  Approved: { text: "نشط", cls: "bg-emerald-100 text-emerald-800" },
  Rejected: { text: "مرفوض", cls: "bg-red-100 text-red-800" },
  Suspended: { text: "موقوف", cls: "bg-slate-200 text-slate-700" },
};

export function StatusBadge({ status }: { status: AccountStatus }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${MAP[status].cls}`}>
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {MAP[status].text}
    </span>
  );
}
