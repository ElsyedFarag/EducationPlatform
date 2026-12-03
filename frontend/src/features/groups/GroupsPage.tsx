import { useDeferredValue, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Alert, Button, Spinner, EmptyState, PageTitle } from "@/components/ui";
import { ActiveBadge, DataTable } from "@/components/DataTable";
import { SelectField } from "@/components/Select";
import { gradesApi, subjectsApi } from "@/features/academic/api";
import { PAGE_SIZE, Pagination } from "@/components/Pagination";
import { pageGroups, type GroupStatus } from "./api";
import { GroupForm } from "./GroupForm";
import { formatSlot, MODE_LABEL } from "./labels";

export function GroupsPage() {
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search.trim());
  const [gradeId, setGradeId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [status, setStatus] = useState<GroupStatus | "">("");
  const [creating, setCreating] = useState(false);
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [deferredSearch, gradeId, subjectId, status]);

  const grades = useQuery({ queryKey: ["grades"], queryFn: () => gradesApi.list() });
  const subjects = useQuery({ queryKey: ["subjects"], queryFn: () => subjectsApi.list() });
  const groups = useQuery({
    queryKey: ["groups", deferredSearch, gradeId, subjectId, status, page],
    queryFn: () =>
      pageGroups(
        {
          search: deferredSearch || undefined,
          gradeId: gradeId || undefined,
          subjectId: subjectId || undefined,
          status: status || undefined,
        },
        page,
        PAGE_SIZE,
      ),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <PageTitle>المجموعات</PageTitle>
        <Button onClick={() => setCreating(true)}>+ إضافة مجموعة</Button>
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-slate-700">بحث</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="اسم المجموعة"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none focus:ring-2 focus:border-indigo-600 focus:ring-indigo-600/25"
          />
        </label>
        <SelectField label="الصف" value={gradeId} onChange={(e) => setGradeId(e.target.value)}>
          <option value="">كل الصفوف</option>
          {(grades.data ?? []).map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </SelectField>
        <SelectField label="المادة" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
          <option value="">كل المواد</option>
          {(subjects.data ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </SelectField>
        <SelectField label="الحالة" value={status} onChange={(e) => setStatus(e.target.value as GroupStatus | "")}>
          <option value="">كل الحالات</option>
          <option value="Active">نشطة</option>
          <option value="Inactive">غير نشطة</option>
        </SelectField>
      </div>

      {groups.isPending ? (
        <Spinner />
      ) : groups.isError ? (
        <Alert>تعذر تحميل المجموعات. تأكد من تشغيل الـ API.</Alert>
      ) : groups.data.items.length === 0 ? (
        <EmptyState title="لا توجد مجموعات مطابقة" />
      ) : (
        <DataTable headers={["المجموعة", "الصف", "المادة", "النوع", "الطلاب", "السعر", "المواعيد", "الحالة", ""]}>
          {groups.data.items.map((g) => (
            <tr key={g.id}>
              <td className="px-4 py-3 font-semibold">{g.name}</td>
              <td className="px-4 py-3">{g.gradeName}</td>
              <td className="px-4 py-3">{g.subjectName}</td>
              <td className="px-4 py-3">{MODE_LABEL[g.mode]}</td>
              <td className="px-4 py-3" dir="ltr">
                {g.studentsCount} / {g.maxStudents}
              </td>
              <td className="px-4 py-3" dir="ltr">{g.price.toFixed(2)}</td>
              <td className="px-4 py-3 text-xs">
                {g.slots.length === 0 ? "—" : g.slots.map((s, i) => <div key={i}>{formatSlot(s)}</div>)}
              </td>
              <td className="px-4 py-3">
                <ActiveBadge active={g.status === "Active"} on="نشطة" off="غير نشطة" />
              </td>
              <td className="px-4 py-3">
                <Link to={`/admin/groups/${g.id}`} className="font-semibold text-indigo-600 hover:underline">
                  إدارة
                </Link>
              </td>
            </tr>
          ))}
        </DataTable>
      )}

      {groups.data && <Pagination page={page} total={groups.data.total} onPage={setPage} />}

      {creating && (
        <GroupForm grades={grades.data ?? []} subjects={subjects.data ?? []} onClose={() => setCreating(false)} />
      )}
    </div>
  );
}
