import { useState } from "react";
import { Alert, Button, PageTitle } from "@/components/ui";
import { errorMessage } from "@/utils/errors";
import { exportCsv, type ExportKind } from "./api";

const REPORTS: { kind: ExportKind; title: string; hint: string; ranged: boolean }[] = [
  { kind: "payments", title: "المدفوعات", hint: "كل الدفعات بحالتها ومبالغها، ويمكن تحديد فترة بتاريخ التحويل.", ranged: true },
  { kind: "attendance", title: "الحضور", hint: "سجل حضور وغياب كل طالب في كل حصة، ويمكن تحديد فترة.", ranged: true },
  { kind: "students", title: "الطلاب", hint: "بيانات الطلاب وحالة حساباتهم.", ranged: false },
  { kind: "grades", title: "درجات الواجبات", hint: "درجة كل طالب في كل واجب مع حالة التسليم.", ranged: false },
];

export function ReportsPage() {
  const [range, setRange] = useState({ from: "", to: "" });
  const [busy, setBusy] = useState<ExportKind | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (kind: ExportKind, ranged: boolean) => {
    setError(null);
    setBusy(kind);
    try {
      await exportCsv(kind, ranged ? range : undefined);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const input = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";

  return (
    <div className="space-y-5">
      <div>
        <PageTitle>التقارير والتصدير</PageTitle>
        <p className="mt-1 text-sm text-slate-600">تُنزَّل الملفات بصيغة CSV وتُفتح مباشرة في Excel بالعربية.</p>
      </div>
      {error && <Alert>{error}</Alert>}

      <div className="card flex flex-wrap items-end gap-4 p-4">
        <label className="text-sm text-slate-700">
          من تاريخ
          <input type="date" className={`${input} mt-1 block`} value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} />
        </label>
        <label className="text-sm text-slate-700">
          إلى تاريخ
          <input type="date" className={`${input} mt-1 block`} value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} />
        </label>
        <p className="text-xs text-slate-500">الفترة تنطبق على تقريري المدفوعات والحضور فقط.</p>
      </div>

      <ul className="grid gap-4 sm:grid-cols-2">
        {REPORTS.map((r) => (
          <li key={r.kind} className="card flex flex-col justify-between gap-4 p-5">
            <div>
              <h3 className="font-bold text-slate-900">{r.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{r.hint}</p>
            </div>
            <Button type="button" onClick={() => run(r.kind, r.ranged)} disabled={busy !== null}>
              {busy === r.kind ? "جارٍ التجهيز..." : "تنزيل CSV"}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
