import { COURSE_ACCESS_LABEL } from "./labels";
import { useDeferredValue, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Alert, Button, Spinner, EmptyState, PageTitle } from "@/components/ui";
import { ActiveBadge, DataTable } from "@/components/DataTable";
import { SelectField } from "@/components/Select";
import { gradesApi, subjectsApi } from "@/features/academic/api";
import { formatDate } from "@/utils/format";
import { PAGE_SIZE, Pagination } from "@/components/Pagination";
import { pageCourses } from "./api";
import { CourseForm } from "./CourseForm";

export function CoursesPage() {
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search.trim());
  const [gradeId, setGradeId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [published, setPublished] = useState<"" | "true" | "false">("");
  const [creating, setCreating] = useState(false);
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [deferredSearch, gradeId, subjectId, published]);

  const grades = useQuery({ queryKey: ["grades"], queryFn: () => gradesApi.list() });
  const subjects = useQuery({ queryKey: ["subjects"], queryFn: () => subjectsApi.list() });
  const courses = useQuery({
    queryKey: ["courses", deferredSearch, gradeId, subjectId, published, page],
    queryFn: () =>
      pageCourses(
        {
          search: deferredSearch || undefined,
          gradeId: gradeId || undefined,
          subjectId: subjectId || undefined,
          published: published === "" ? undefined : published === "true",
        },
        page,
        PAGE_SIZE,
      ),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <PageTitle>الكورسات</PageTitle>
        <Button onClick={() => setCreating(true)}>+ إضافة كورس</Button>
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-slate-700">بحث</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="اسم الكورس"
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
        <SelectField label="النشر" value={published} onChange={(e) => setPublished(e.target.value as "" | "true" | "false")}>
          <option value="">الكل</option>
          <option value="true">منشور</option>
          <option value="false">مسودة / مخفي</option>
        </SelectField>
      </div>

      {courses.isPending ? (
        <Spinner />
      ) : courses.isError ? (
        <Alert>تعذر تحميل الكورسات. تأكد من تشغيل الـ API.</Alert>
      ) : courses.data.items.length === 0 ? (
        <EmptyState title="لا توجد كورسات مطابقة" />
      ) : (
        <DataTable headers={["الكورس", "الصف", "المادة", "الفترة", "الوحدات / الدروس", "المسجلون", "الحالة", ""]}>
          {courses.data.items.map((c) => (
            <tr key={c.id}>
              <td className="px-4 py-3 font-semibold">{c.title}</td>
              <td className="px-4 py-3">{c.gradeName}</td>
              <td className="px-4 py-3">{c.subjectName}</td>
              <td className="px-4 py-3 text-xs">
                {c.startDate || c.endDate
                  ? `${c.startDate ? formatDate(c.startDate) : "…"} ← ${c.endDate ? formatDate(c.endDate) : "…"}`
                  : "—"}
              </td>
              <td className="px-4 py-3">
                {c.modulesCount} / {c.lessonsCount}
              </td>
              <td className="px-4 py-3">{c.enrolledCount}</td>
              <td className="px-4 py-3">
                <ActiveBadge active={c.isPublished} on="منشور" off="مسودة" />
                {c.isPublished && c.access !== "Enrolled" && (
                  <span className="ms-2 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">{COURSE_ACCESS_LABEL[c.access]}</span>
                )}
              </td>
              <td className="px-4 py-3">
                <Link to={`/admin/courses/${c.id}`} className="font-semibold text-indigo-600 hover:underline">
                  إدارة
                </Link>
              </td>
            </tr>
          ))}
        </DataTable>
      )}

      {courses.data && <Pagination page={page} total={courses.data.total} onPage={setPage} />}

      {creating && (
        <CourseForm grades={grades.data ?? []} subjects={subjects.data ?? []} onClose={() => setCreating(false)} />
      )}
    </div>
  );
}
