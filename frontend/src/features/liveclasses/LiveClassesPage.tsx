import { useState } from "react";
import { Link } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Alert, Button, Field, Spinner, EmptyState, PageTitle } from "@/components/ui";
import { DataTable } from "@/components/DataTable";
import { SelectField } from "@/components/Select";
import { subjectsApi } from "@/features/academic/api";
import { listGroups } from "@/features/groups/api";
import { MODE_LABEL } from "@/features/groups/labels";
import { listLiveClasses, type LiveClassStatus } from "./api";
import { ClassStatusBadge } from "./Badges";
import { LiveClassForm } from "./LiveClassForm";
import { addDays, formatClassRange, saudiDayStartIso, saudiToday } from "./time";

export function LiveClassesPage() {
  const [from, setFrom] = useState(() => addDays(saudiToday(), -7));
  const [to, setTo] = useState(() => addDays(saudiToday(), 30));
  const [groupId, setGroupId] = useState("");
  const [status, setStatus] = useState<LiveClassStatus | "">("");
  const [creating, setCreating] = useState(false);

  const groups = useQuery({ queryKey: ["groups", "", "", "", ""], queryFn: () => listGroups({}) });
  const subjects = useQuery({ queryKey: ["subjects"], queryFn: () => subjectsApi.list() });

  const classes = useQuery({
    queryKey: ["live-classes", from, to, groupId, status],
    queryFn: () =>
      listLiveClasses({
        from: from ? saudiDayStartIso(from) : undefined,
        to: to ? saudiDayStartIso(addDays(to, 1)) : undefined, // "to" is inclusive
        groupId: groupId || undefined,
        status: status || undefined,
      }),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <PageTitle>الحصص المباشرة</PageTitle>
        <Button onClick={() => setCreating(true)}>+ إضافة حصة</Button>
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        <Field label="من تاريخ" type="date" dir="ltr" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Field label="إلى تاريخ" type="date" dir="ltr" value={to} onChange={(e) => setTo(e.target.value)} />
        <SelectField label="المجموعة" value={groupId} onChange={(e) => setGroupId(e.target.value)}>
          <option value="">كل المجموعات</option>
          {(groups.data ?? []).map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </SelectField>
        <SelectField label="الحالة" value={status} onChange={(e) => setStatus(e.target.value as LiveClassStatus | "")}>
          <option value="">كل الحالات</option>
          <option value="Scheduled">مجدولة</option>
          <option value="Completed">منتهية</option>
          <option value="Cancelled">ملغاة</option>
        </SelectField>
      </div>

      {classes.isPending ? (
        <Spinner />
      ) : classes.isError ? (
        <Alert>تعذر تحميل الحصص. تأكد من تشغيل الـ API.</Alert>
      ) : classes.data.length === 0 ? (
        <EmptyState title="لا توجد حصص في هذه الفترة" />
      ) : (
        <DataTable headers={["الموعد", "الحصة", "المجموعة", "النوع", "المشاركون", "الحضور المسجل", "الحالة", ""]}>
          {classes.data.map((c) => (
            <tr key={c.id}>
              <td className="whitespace-nowrap px-4 py-3 text-xs">{formatClassRange(c.startsAt, c.durationMinutes)}</td>
              <td className="px-4 py-3 font-semibold">{c.title ?? c.subjectName}</td>
              <td className="px-4 py-3">{c.groupName ?? "—"}</td>
              <td className="px-4 py-3">{MODE_LABEL[c.mode]}</td>
              <td className="px-4 py-3">{c.participantsCount}</td>
              <td className="px-4 py-3" dir="ltr">
                {c.recordedCount} / {c.participantsCount}
              </td>
              <td className="px-4 py-3">
                <ClassStatusBadge status={c.status} />
              </td>
              <td className="px-4 py-3">
                <Link to={`/admin/live-classes/${c.id}`} className="font-semibold text-indigo-600 hover:underline">
                  إدارة
                </Link>
              </td>
            </tr>
          ))}
        </DataTable>
      )}

      {creating && (
        <LiveClassForm groups={groups.data ?? []} subjects={subjects.data ?? []} onClose={() => setCreating(false)} />
      )}
    </div>
  );
}
