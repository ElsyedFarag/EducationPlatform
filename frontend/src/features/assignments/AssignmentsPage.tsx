import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Alert, Button, Spinner, EmptyState, PageTitle } from "@/components/ui";
import { ActiveBadge, DataTable } from "@/components/DataTable";
import { SelectField } from "@/components/Select";
import { listCourses } from "@/features/courses/api";
import { listGroups } from "@/features/groups/api";
import { formatClassTime } from "@/features/liveclasses/time";
import { PAGE_SIZE, Pagination } from "@/components/Pagination";
import { pageAssignments } from "./api";
import { AssignmentForm } from "./AssignmentForm";

export function AssignmentsPage() {
  const [groupId, setGroupId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [creating, setCreating] = useState(false);
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [groupId, courseId]);

  const groups = useQuery({ queryKey: ["groups", "", "", "", ""], queryFn: () => listGroups({}) });
  const courses = useQuery({ queryKey: ["courses", "all"], queryFn: () => listCourses({}) });

  const items = useQuery({
    queryKey: ["assignments", groupId, courseId, page],
    queryFn: () => pageAssignments({ groupId: groupId || undefined, courseId: courseId || undefined }, page, PAGE_SIZE),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <PageTitle>الواجبات</PageTitle>
        <Button onClick={() => setCreating(true)}>+ إضافة واجب</Button>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <SelectField label="المجموعة" value={groupId} onChange={(e) => setGroupId(e.target.value)}>
          <option value="">كل المجموعات</option>
          {(groups.data ?? []).map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </SelectField>
        <SelectField label="الكورس" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
          <option value="">كل الكورسات</option>
          {(courses.data ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </SelectField>
      </div>

      {items.isPending ? (
        <Spinner />
      ) : items.isError ? (
        <Alert>تعذر تحميل الواجبات. تأكد من تشغيل الـ API.</Alert>
      ) : items.data.items.length === 0 ? (
        <EmptyState title="لا توجد واجبات" />
      ) : (
        <DataTable headers={["الواجب", "الجهة", "موعد التسليم", "التسليمات", "التصحيح", "الحالة", ""]}>
          {items.data.items.map((a) => (
            <tr key={a.id}>
              <td className="px-4 py-3 font-semibold">{a.title}</td>
              <td className="px-4 py-3">{a.groupName ?? a.courseTitle ?? "—"}</td>
              <td className="whitespace-nowrap px-4 py-3 text-xs">{formatClassTime(a.dueAt)}</td>
              <td className="px-4 py-3" dir="ltr">
                {a.submittedCount} / {a.totalStudents}
              </td>
              <td className="px-4 py-3" dir="ltr">
                {a.gradedCount} / {a.submittedCount}
              </td>
              <td className="px-4 py-3">
                <ActiveBadge active={a.isPublished} on="منشور" off="مسودة" />
              </td>
              <td className="px-4 py-3">
                <Link to={`/admin/assignments/${a.id}`} className="font-semibold text-indigo-600 hover:underline">
                  إدارة
                </Link>
              </td>
            </tr>
          ))}
        </DataTable>
      )}

      {items.data && <Pagination page={page} total={items.data.total} onPage={setPage} />}

      {creating && (
        <AssignmentForm groups={groups.data ?? []} courses={courses.data ?? []} onClose={() => setCreating(false)} />
      )}
    </div>
  );
}
