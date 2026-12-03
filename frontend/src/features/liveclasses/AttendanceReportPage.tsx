import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert, Field, Spinner, EmptyState, PageTitle } from "@/components/ui";
import { DataTable } from "@/components/DataTable";
import { SelectField } from "@/components/Select";
import { listGroups } from "@/features/groups/api";
import { getAttendanceReport } from "./api";
import { saudiMonth } from "./time";

export function AttendanceReportPage() {
  const [month, setMonth] = useState(saudiMonth());
  const [groupId, setGroupId] = useState("");

  const groups = useQuery({ queryKey: ["groups", "", "", "", ""], queryFn: () => listGroups({}) });
  const report = useQuery({
    queryKey: ["attendance-report", month, groupId],
    queryFn: () => getAttendanceReport(month, groupId || undefined),
    enabled: /^\d{4}-\d{2}$/.test(month),
  });

  return (
    <div className="space-y-4">
      <PageTitle>تقرير الحضور الشهري</PageTitle>

      <div className="grid gap-3 sm:grid-cols-2 md:max-w-xl">
        <Field label="الشهر" type="month" dir="ltr" value={month} onChange={(e) => setMonth(e.target.value)} />
        <SelectField label="المجموعة" value={groupId} onChange={(e) => setGroupId(e.target.value)}>
          <option value="">كل المجموعات</option>
          {(groups.data ?? []).map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </SelectField>
      </div>

      {report.isPending ? (
        <Spinner />
      ) : report.isError ? (
        <Alert>تعذر تحميل التقرير.</Alert>
      ) : (
        <>
          <p className="text-sm text-slate-600">
            عدد الحصص (غير الملغاة) في هذا الشهر: <span className="font-semibold">{report.data.classesCount}</span>
          </p>
          {report.data.rows.length === 0 ? (
            <EmptyState title="لا توجد بيانات لهذا الشهر" />
          ) : (
            <DataTable headers={["الطالب", "حاضر", "غائب", "متأخر", "بعذر", "نسبة الحضور"]}>
              {report.data.rows.map((r) => (
                <tr key={r.studentId}>
                  <td className="px-4 py-3 font-semibold">{r.fullName}</td>
                  <td className="px-4 py-3">{r.present}</td>
                  <td className="px-4 py-3">{r.absent}</td>
                  <td className="px-4 py-3">{r.late}</td>
                  <td className="px-4 py-3">{r.excused}</td>
                  <td className="px-4 py-3" dir="ltr">
                    {r.ratePercent === null ? (
                      "—"
                    ) : (
                      <span className={`font-semibold ${r.ratePercent < 75 ? "text-red-600" : "text-emerald-700"}`}>{r.ratePercent}%</span>
                    )}
                  </td>
                </tr>
              ))}
            </DataTable>
          )}
          <p className="text-xs text-slate-500">
            نسبة الحضور = (حاضر + متأخر) ÷ (حاضر + متأخر + غائب). الغياب بعذر لا يُحتسب ضد الطالب، والحصص التي لم يُسجل حضورها لا تدخل في النسبة.
          </p>
        </>
      )}
    </div>
  );
}
