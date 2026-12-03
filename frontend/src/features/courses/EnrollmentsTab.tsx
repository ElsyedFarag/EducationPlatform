import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Spinner, EmptyState } from "@/components/ui";
import { DataTable } from "@/components/DataTable";
import { SelectField } from "@/components/Select";
import { StatusBadge } from "@/components/StatusBadge";
import { listGroups } from "@/features/groups/api";
import { errorMessage } from "@/utils/errors";
import { formatDateTime } from "@/utils/format";
import { enrollGroup, listCourseStudents, unenrollStudent, type CourseDetail } from "./api";
import { EnrollStudentsDialog } from "./EnrollStudentsDialog";
import { confirmDialog } from "@/components/Confirm";

export function EnrollmentsTab({ course }: { course: CourseDetail }) {
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [groupId, setGroupId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const students = useQuery({ queryKey: ["course-students", course.id], queryFn: () => listCourseStudents(course.id) });
  const groups = useQuery({ queryKey: ["groups", "", "", "", ""], queryFn: () => listGroups({}) });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["course-students", course.id] });
    void qc.invalidateQueries({ queryKey: ["course", course.id] });
    void qc.invalidateQueries({ queryKey: ["courses"] });
  };

  const addGroup = useMutation({
    mutationFn: () => enrollGroup(course.id, groupId),
    onSuccess: () => {
      setError(null);
      setNotice("تم تسجيل الطلاب النشطين في المجموعة (مع تجاهل المسجلين مسبقاً).");
      setGroupId("");
      refresh();
    },
    onError: (e) => {
      setNotice(null);
      setError(errorMessage(e));
    },
  });

  const remove = useMutation({
    mutationFn: (studentId: string) => unenrollStudent(course.id, studentId),
    onSuccess: () => {
      setError(null);
      setNotice(null);
      refresh();
    },
    onError: (e) => setError(errorMessage(e)),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-bold">الطلاب المسجلون ({students.data?.length ?? course.enrolledCount})</h3>
        <Button onClick={() => setAdding(true)}>+ تسجيل طلاب</Button>
      </div>

      <div className="card flex flex-wrap items-end gap-2 p-4">
        <div className="min-w-56 flex-1">
          <SelectField label="تسجيل مجموعة كاملة" value={groupId} onChange={(e) => setGroupId(e.target.value)}>
            <option value="">— اختر المجموعة —</option>
            {(groups.data ?? []).map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} ({g.gradeName} · {g.studentsCount} طالب)
              </option>
            ))}
          </SelectField>
        </div>
        <Button disabled={!groupId || addGroup.isPending} onClick={() => addGroup.mutate()}>
          {addGroup.isPending ? "جارٍ التسجيل..." : "تسجيل المجموعة"}
        </Button>
      </div>

      {notice && <Alert tone="success">{notice}</Alert>}
      {error && <Alert>{error}</Alert>}

      {students.isPending ? (
        <Spinner />
      ) : students.isError ? (
        <Alert>تعذر تحميل الطلاب المسجلين.</Alert>
      ) : students.data.length === 0 ? (
        <EmptyState title="لا يوجد طلاب مسجلون. لن يرى أي طالب محتوى هذا الكورس قبل تسجيله فيه." />
      ) : (
        <DataTable headers={["الطالب", "البريد", "الصف", "الحالة", "تاريخ التسجيل", ""]}>
          {students.data.map((s) => (
            <tr key={s.id}>
              <td className="px-4 py-3 font-semibold">
                <Link to={`/admin/students/${s.id}`} className="text-indigo-600 hover:underline">
                  {s.fullName}
                </Link>
              </td>
              <td className="px-4 py-3" dir="ltr">{s.email}</td>
              <td className="px-4 py-3">{s.gradeName ?? "—"}</td>
              <td className="px-4 py-3"><StatusBadge status={s.status} /></td>
              <td className="whitespace-nowrap px-4 py-3">{formatDateTime(s.enrolledAt)}</td>
              <td className="px-4 py-3">
                <Button
                  variant="ghost"
                  disabled={remove.isPending}
                  onClick={() => {
                    void confirmDialog(`إلغاء تسجيل "${s.fullName}" من الكورس؟`).then((ok) => {
                      if (ok) remove.mutate(s.id);
                    });
                  }}
                >
                  إلغاء التسجيل
                </Button>
              </td>
            </tr>
          ))}
        </DataTable>
      )}

      {adding && <EnrollStudentsDialog course={course} enrolled={students.data ?? []} onClose={() => setAdding(false)} />}
    </div>
  );
}
