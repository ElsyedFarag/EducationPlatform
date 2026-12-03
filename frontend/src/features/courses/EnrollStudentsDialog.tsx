import { useDeferredValue, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Spinner } from "@/components/ui";
import { Modal } from "@/components/Modal";
import { listStudents } from "@/features/students/api";
import { errorMessage } from "@/utils/errors";
import { enrollStudents, type CourseDetail, type EnrolledStudent } from "./api";

export function EnrollStudentsDialog({
  course,
  enrolled,
  onClose,
}: {
  course: CourseDetail;
  enrolled: EnrolledStudent[];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const deferred = useDeferredValue(search.trim());
  const [sameGrade, setSameGrade] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const already = new Set(enrolled.map((s) => s.id));

  // Only active (approved) students can be enrolled.
  const students = useQuery({
    queryKey: ["students", deferred, sameGrade ? course.gradeId : "", "Approved"],
    queryFn: () =>
      listStudents({ search: deferred || undefined, gradeId: sameGrade ? course.gradeId : undefined, status: "Approved" }),
    placeholderData: keepPreviousData,
  });

  const save = useMutation({
    mutationFn: () => enrollStudents(course.id, [...selected]),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["course-students", course.id] });
      void qc.invalidateQueries({ queryKey: ["course", course.id] });
      void qc.invalidateQueries({ queryKey: ["courses"] });
      onClose();
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const available = (students.data ?? []).filter((s) => !already.has(s.id));

  return (
    <Modal title={`تسجيل طلاب في ${course.title}`} onClose={onClose}>
      <div className="space-y-4">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="بحث بالاسم أو البريد أو الجوال"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:border-indigo-600 focus:ring-indigo-600/25"
        />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4" checked={sameGrade} onChange={(e) => setSameGrade(e.target.checked)} />
          عرض طلاب {course.gradeName} فقط
        </label>

        {students.isPending ? (
          <Spinner />
        ) : students.isError ? (
          <Alert>تعذر تحميل الطلاب.</Alert>
        ) : available.length === 0 ? (
          <p className="text-sm text-slate-500">لا يوجد طلاب متاحون للتسجيل.</p>
        ) : (
          <div className="max-h-64 space-y-1 overflow-y-auto">
            {available.map((s) => (
              <label key={s.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50">
                <input type="checkbox" className="h-4 w-4" checked={selected.has(s.id)} onChange={() => toggle(s.id)} />
                <span className="font-semibold">{s.fullName}</span>
                <span className="text-xs text-slate-500">{s.gradeName ?? ""}</span>
              </label>
            ))}
          </div>
        )}

        {error && <Alert>{error}</Alert>}
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm text-slate-600">المحدد: {selected.size}</span>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>
              إلغاء
            </Button>
            <Button disabled={selected.size === 0 || save.isPending} onClick={() => save.mutate()}>
              {save.isPending ? "جارٍ التسجيل..." : "تسجيل"}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
