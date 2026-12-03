import { useDeferredValue, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Alert, Button, Spinner, EmptyState, PageTitle } from "@/components/ui";
import { DataTable } from "@/components/DataTable";
import { PAGE_SIZE, Pagination } from "@/components/Pagination";
import { SelectField } from "@/components/Select";
import { StatusBadge } from "@/components/StatusBadge";
import { gradesApi, yearsApi } from "@/features/academic/api";
import type { AccountStatus } from "@/features/registrations/api";
import { pageStudents } from "./api";
import { StudentForm } from "./StudentForm";

export function StudentsPage() {
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search.trim());
  const [gradeId, setGradeId] = useState("");
  const [status, setStatus] = useState<AccountStatus | "">("");
  const [creating, setCreating] = useState(false);
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [deferredSearch, gradeId, status]);

  const grades = useQuery({ queryKey: ["grades"], queryFn: () => gradesApi.list() });
  const years = useQuery({ queryKey: ["academic-years"], queryFn: () => yearsApi.list() });
  const students = useQuery({
    queryKey: ["students", deferredSearch, gradeId, status, page],
    queryFn: () =>
      pageStudents(
        { search: deferredSearch || undefined, gradeId: gradeId || undefined, status: status || undefined },
        page,
        PAGE_SIZE,
      ),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <PageTitle>الطلاب</PageTitle>
        <Button onClick={() => setCreating(true)}>+ إضافة طالب</Button>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-slate-700">بحث</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="الاسم أو البريد أو الجوال"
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
        <SelectField label="الحالة" value={status} onChange={(e) => setStatus(e.target.value as AccountStatus | "")}>
          <option value="">كل الحالات</option>
          <option value="Approved">نشط</option>
          <option value="Pending">بانتظار المراجعة</option>
          <option value="Suspended">موقوف</option>
          <option value="Rejected">مرفوض</option>
        </SelectField>
      </div>

      {students.isPending ? (
        <Spinner />
      ) : students.isError ? (
        <Alert>تعذر تحميل الطلاب. تأكد من تشغيل الـ API.</Alert>
      ) : students.data.items.length === 0 ? (
        <EmptyState title="لا يوجد طلاب مطابقون" />
      ) : (
        <DataTable headers={["الاسم", "البريد", "الجوال", "الصف", "الحالة", "أولياء الأمور", ""]}>
          {students.data.items.map((s) => (
            <tr key={s.id}>
              <td className="px-4 py-3 font-semibold">{s.fullName}</td>
              <td className="px-4 py-3" dir="ltr">{s.email}</td>
              <td className="px-4 py-3" dir="ltr">{s.phoneNumber ?? "—"}</td>
              <td className="px-4 py-3">{s.gradeName ?? "—"}</td>
              <td className="px-4 py-3"><StatusBadge status={s.status} /></td>
              <td className="px-4 py-3">{s.parentsCount}</td>
              <td className="px-4 py-3">
                <Link to={`/admin/students/${s.id}`} className="font-semibold text-indigo-600 hover:underline">
                  عرض الملف
                </Link>
              </td>
            </tr>
          ))}
        </DataTable>
      )}
      {students.data && <Pagination page={page} total={students.data.total} onPage={setPage} />}

      {creating && (
        <StudentForm grades={grades.data ?? []} years={years.data ?? []} onClose={() => setCreating(false)} />
      )}
    </div>
  );
}
