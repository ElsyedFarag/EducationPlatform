import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Alert, Button, Spinner, EmptyState, PageTitle } from "@/components/ui";
import { ActiveBadge, DataTable } from "@/components/DataTable";
import { SelectField } from "@/components/Select";
import { listCourses } from "@/features/courses/api";
import { listGroups } from "@/features/groups/api";
import { listQuizzes } from "./api";
import { fmtPts } from "./QuizBadge";
import { QuizForm } from "./QuizForm";

export function QuizzesPage() {
  const [groupId, setGroupId] = useState("");
  const [courseId, setCourseId] = useState("");
  // "?liveClassId=..." (from a class page) opens the form for a quiz after that class.
  const [params, setParams] = useSearchParams();
  const fromClass = params.get("liveClassId") ?? undefined;
  const [creating, setCreating] = useState(!!fromClass);
  const closeForm = () => {
    setCreating(false);
    if (fromClass) setParams({}, { replace: true });
  };

  const groups = useQuery({ queryKey: ["groups", "", "", "", ""], queryFn: () => listGroups({}) });
  const courses = useQuery({ queryKey: ["courses", "all"], queryFn: () => listCourses({}) });
  const items = useQuery({
    queryKey: ["quizzes", groupId, courseId],
    queryFn: () => listQuizzes({ groupId: groupId || undefined, courseId: courseId || undefined }),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <PageTitle>الاختبارات</PageTitle>
        <Button onClick={() => setCreating(true)}>+ إضافة اختبار</Button>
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
        <Alert>تعذر تحميل الاختبارات.</Alert>
      ) : items.data.length === 0 ? (
        <EmptyState title="لا توجد اختبارات" />
      ) : (
        <DataTable headers={["الاختبار", "الجهة", "الأسئلة", "الدرجة", "المحاولات", "المسلِّمون", "الحالة", ""]}>
          {items.data.map((q) => (
            <tr key={q.id}>
              <td className="px-4 py-3 font-semibold">{q.title}</td>
              <td className="px-4 py-3">
                {q.targetLabel}
                {q.liveClassLabel && <div className="text-xs text-slate-500">بعد حصة: {q.liveClassLabel}</div>}
              </td>
              <td className="px-4 py-3">{q.questionsCount}</td>
              <td className="px-4 py-3">{fmtPts(q.totalPoints)}</td>
              <td className="px-4 py-3">{q.maxAttempts}</td>
              <td className="px-4 py-3" dir="ltr">
                {q.attemptedCount} / {q.totalStudents}
                {q.pendingReviewCount > 0 && (
                  <div className="text-xs font-semibold text-amber-700" dir="rtl">
                    {q.pendingReviewCount} بانتظار التصحيح
                  </div>
                )}
              </td>
              <td className="px-4 py-3">
                <ActiveBadge active={q.isPublished} on="منشور" off="مسودة" />
              </td>
              <td className="px-4 py-3">
                <Link to={`/admin/quizzes/${q.id}`} className="font-semibold text-indigo-600 hover:underline">
                  إدارة
                </Link>
              </td>
            </tr>
          ))}
        </DataTable>
      )}

      {creating && (
        <QuizForm groups={groups.data ?? []} courses={courses.data ?? []} initialLiveClassId={fromClass} onClose={closeForm} />
      )}
    </div>
  );
}
