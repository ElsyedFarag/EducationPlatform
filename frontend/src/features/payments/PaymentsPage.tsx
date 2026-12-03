import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Alert, Button, Field, Spinner, EmptyState, PageTitle } from "@/components/ui";
import { DataTable } from "@/components/DataTable";
import { SelectField } from "@/components/Select";
import { listCourses } from "@/features/courses/api";
import { listGroups } from "@/features/groups/api";
import { saudiMonth } from "@/features/liveclasses/time";
import { formatDate } from "@/utils/format";
import { PAGE_SIZE, Pagination } from "@/components/Pagination";
import { getGroupReport, getPaymentSummary, pagePayments, type Payment, type PaymentStatus } from "./api";
import { ManualPaymentDialog } from "./ManualPaymentDialog";
import { CoverageBadge, PaymentStatusBadge, formatMoney, formatMonth } from "./PaymentBadge";
import { ReviewDialog } from "./ReviewDialog";

export function PaymentsPage() {
  const [tab, setTab] = useState<"list" | "report">("list");
  const [manual, setManual] = useState(false);

  const groups = useQuery({ queryKey: ["groups", "", "", "", ""], queryFn: () => listGroups({}) });
  const courses = useQuery({ queryKey: ["courses", "all"], queryFn: () => listCourses({}) });
  const summary = useQuery({ queryKey: ["payment-summary"], queryFn: getPaymentSummary });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <PageTitle>المدفوعات</PageTitle>
        <Button onClick={() => setManual(true)}>+ تسجيل دفعة يدوية</Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="card p-4">
          <div className="text-sm text-slate-500">بانتظار المراجعة</div>
          <div className="text-2xl font-bold text-amber-700">{summary.data?.pendingCount ?? "—"}</div>
        </div>
        <div className="card p-4">
          <div className="text-sm text-slate-500">المعتمد هذا الشهر</div>
          <div className="text-2xl font-bold text-emerald-700">{summary.data ? formatMoney(summary.data.approvedThisMonth) : "—"}</div>
        </div>
      </div>

      <div className="flex gap-2">
        {(
          [
            ["list", "الدفعات"],
            ["report", "تقرير المجموعة الشهري"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${tab === k ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "list" ? <ListTab groups={groups.data ?? []} courses={courses.data ?? []} /> : <ReportTab groups={groups.data ?? []} />}

      {manual && <ManualPaymentDialog groups={groups.data ?? []} courses={courses.data ?? []} onClose={() => setManual(false)} />}
    </div>
  );
}

function ListTab({ groups, courses }: { groups: { id: string; name: string }[]; courses: { id: string; title: string }[] }) {
  const [status, setStatus] = useState<PaymentStatus | "">("Pending");
  const [groupId, setGroupId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [month, setMonth] = useState("");
  const [selected, setSelected] = useState<Payment | null>(null);
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [status, groupId, courseId, month]);

  const q = useQuery({
    queryKey: ["payments", status, groupId, courseId, month, page],
    queryFn: () =>
      pagePayments(
        { status: status || undefined, groupId: groupId || undefined, courseId: courseId || undefined, month: month || undefined },
        page,
        PAGE_SIZE,
      ),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-4">
        <SelectField label="الحالة" value={status} onChange={(e) => setStatus(e.target.value as PaymentStatus | "")}>
          <option value="">كل الحالات</option>
          <option value="Pending">قيد المراجعة</option>
          <option value="Approved">معتمدة</option>
          <option value="Rejected">مرفوضة</option>
        </SelectField>
        <SelectField label="المجموعة" value={groupId} onChange={(e) => setGroupId(e.target.value)}>
          <option value="">كل المجموعات</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </SelectField>
        <SelectField label="الكورس" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
          <option value="">كل الكورسات</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </SelectField>
        <Field label="الشهر" type="month" dir="ltr" value={month} onChange={(e) => setMonth(e.target.value)} />
      </div>

      {q.isPending ? (
        <Spinner />
      ) : q.isError ? (
        <Alert>تعذر تحميل الدفعات.</Alert>
      ) : q.data.items.length === 0 ? (
        <EmptyState title="لا توجد دفعات" />
      ) : (
        <DataTable headers={["الطالب", "الجهة", "الشهر", "المبلغ", "تاريخ التحويل", "الحالة", ""]}>
          {q.data.items.map((p) => (
            <tr key={p.id}>
              <td className="px-4 py-3 font-semibold">{p.studentName}</td>
              <td className="px-4 py-3">{p.groupName ?? p.courseTitle ?? "—"}</td>
              <td className="px-4 py-3">{p.periodMonth ? formatMonth(p.periodMonth) : "—"}</td>
              <td className="whitespace-nowrap px-4 py-3">{formatMoney(p.amount)}</td>
              <td className="whitespace-nowrap px-4 py-3 text-xs">{formatDate(p.transferDate)}</td>
              <td className="px-4 py-3">
                <PaymentStatusBadge status={p.status} />
              </td>
              <td className="px-4 py-3">
                <button onClick={() => setSelected(p)} className="font-semibold text-indigo-600 hover:underline">
                  {p.status === "Pending" ? "مراجعة" : "تفاصيل"}
                </button>
              </td>
            </tr>
          ))}
        </DataTable>
      )}
      {q.data && <Pagination page={page} total={q.data.total} onPage={setPage} />}

      {selected && <ReviewDialog payment={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

function ReportTab({ groups }: { groups: { id: string; name: string }[] }) {
  const [groupId, setGroupId] = useState("");
  const [month, setMonth] = useState(saudiMonth());

  const q = useQuery({
    queryKey: ["payment-report", groupId, month],
    queryFn: () => getGroupReport(groupId, month),
    enabled: groupId !== "" && /^\d{4}-\d{2}$/.test(month),
  });

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2">
        <SelectField label="المجموعة" value={groupId} onChange={(e) => setGroupId(e.target.value)}>
          <option value="">— اختر المجموعة —</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </SelectField>
        <Field label="الشهر" type="month" dir="ltr" value={month} onChange={(e) => setMonth(e.target.value)} />
      </div>

      {groupId === "" ? (
        <EmptyState title="اختر مجموعة لعرض حالة الدفع" />
      ) : q.isPending ? (
        <Spinner />
      ) : q.isError ? (
        <Alert>تعذر تحميل التقرير.</Alert>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="card p-3">
              <div className="text-2xl font-bold text-emerald-700">{q.data.paidCount}</div>
              <div className="text-xs text-slate-500">مدفوع</div>
            </div>
            <div className="card p-3">
              <div className="text-2xl font-bold text-amber-700">{q.data.pendingCount}</div>
              <div className="text-xs text-slate-500">قيد المراجعة</div>
            </div>
            <div className="card p-3">
              <div className="text-2xl font-bold text-red-700">{q.data.unpaidCount}</div>
              <div className="text-xs text-slate-500">غير مدفوع</div>
            </div>
          </div>
          <p className="text-sm text-slate-500">
            {q.data.groupName} · {formatMonth(q.data.month)} · سعر المجموعة: {formatMoney(q.data.price)}
          </p>
          {q.data.rows.length === 0 ? (
            <div className="card p-6 text-center text-slate-500">لا يوجد طلاب في المجموعة</div>
          ) : (
            <DataTable headers={["الطالب", "الحالة", "المبلغ المعتمد"]}>
              {q.data.rows.map((r) => (
                <tr key={r.studentId}>
                  <td className="px-4 py-3 font-semibold">{r.studentName}</td>
                  <td className="px-4 py-3">
                    <CoverageBadge coverage={r.coverage} />
                  </td>
                  <td className="px-4 py-3">{r.paidAmount > 0 ? formatMoney(r.paidAmount) : "—"}</td>
                </tr>
              ))}
            </DataTable>
          )}
        </>
      )}
    </div>
  );
}
