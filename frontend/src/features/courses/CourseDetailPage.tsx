import { COURSE_ACCESS_LABEL } from "./labels";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Spinner } from "@/components/ui";
import { ActiveBadge } from "@/components/DataTable";
import { gradesApi, subjectsApi } from "@/features/academic/api";
import { ApiError } from "@/services/http";
import { errorMessage } from "@/utils/errors";
import { formatDate } from "@/utils/format";
import { deleteCourse, getCourse, setCoursePublished } from "./api";
import { ContentTab } from "./ContentTab";
import { CourseForm } from "./CourseForm";
import { EnrollmentsTab } from "./EnrollmentsTab";
import { confirmDialog } from "@/components/Confirm";

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-0.5 font-semibold">{value}</div>
    </div>
  );
}

export function CourseDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"content" | "students">("content");
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const course = useQuery({ queryKey: ["course", id], queryFn: () => getCourse(id), enabled: !!id });
  const grades = useQuery({ queryKey: ["grades"], queryFn: () => gradesApi.list() });
  const subjects = useQuery({ queryKey: ["subjects"], queryFn: () => subjectsApi.list() });

  const togglePublish = useMutation({
    mutationFn: (value: boolean) => setCoursePublished(id, value),
    onSuccess: () => {
      setError(null);
      void qc.invalidateQueries({ queryKey: ["course", id] });
      void qc.invalidateQueries({ queryKey: ["courses"] });
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const del = useMutation({
    mutationFn: () => deleteCourse(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["courses"] });
      navigate("/admin/courses", { replace: true });
    },
    onError: (e) => setError(errorMessage(e)),
  });

  if (course.isPending) return <Spinner />;
  if (course.isError) {
    const notFound = course.error instanceof ApiError && course.error.status === 404;
    return (
      <div className="space-y-3">
        <Alert>{notFound ? "الكورس غير موجود" : "تعذر تحميل بيانات الكورس"}</Alert>
        <Link to="/admin/courses" className="text-indigo-600 hover:underline">
          العودة لقائمة الكورسات
        </Link>
      </div>
    );
  }

  const c = course.data;
  const lessonsCount = c.modules.reduce((n, m) => n + m.lessons.length, 0);

  return (
    <div className="space-y-6">
      <Link to="/admin/courses" className="text-sm text-indigo-600 hover:underline">
        → قائمة الكورسات
      </Link>

      <section className="card space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-xl font-bold">{c.title}</h2>
            <ActiveBadge active={c.isPublished} on="منشور" off="مسودة / مخفي" />
            <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">{COURSE_ACCESS_LABEL[c.access]}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant={c.isPublished ? "ghost" : "success"}
              disabled={togglePublish.isPending}
              onClick={() => togglePublish.mutate(!c.isPublished)}
            >
              {c.isPublished ? "إخفاء الكورس" : "نشر الكورس"}
            </Button>
            <Button variant="ghost" onClick={() => setEditing(true)}>
              تعديل
            </Button>
            <Button
              variant="danger"
              disabled={del.isPending}
              onClick={() => {
                void confirmDialog(`حذف الكورس "${c.title}" بكل وحداته ودروسه ومرفقاته وتسجيلات طلابه؟`).then((ok) => {
                  if (ok) del.mutate();
                });
              }}
            >
              حذف
            </Button>
          </div>
        </div>

        {error && <Alert>{error}</Alert>}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Info label="الصف" value={c.gradeName} />
          <Info label="المادة" value={c.subjectName} />
          <Info label="المسجلون" value={String(c.enrolledCount)} />
          <Info label="الوحدات / الدروس" value={`${c.modules.length} / ${lessonsCount}`} />
          <Info label="البداية" value={c.startDate ? formatDate(c.startDate) : "—"} />
          <Info label="النهاية" value={c.endDate ? formatDate(c.endDate) : "—"} />
        </div>

        {c.description && <p className="whitespace-pre-wrap text-sm text-slate-700">{c.description}</p>}
      </section>

      <div className="flex gap-2">
        {(
          [
            ["content", "المحتوى"],
            ["students", "الطلاب المسجلون"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${
              tab === key ? "bg-indigo-600 text-white" : "bg-white text-slate-600 border border-slate-200 shadow-sm hover:bg-slate-50"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "content" ? <ContentTab course={c} /> : <EnrollmentsTab course={c} />}

      {editing && (
        <CourseForm course={c} grades={grades.data ?? []} subjects={subjects.data ?? []} onClose={() => setEditing(false)} />
      )}
    </div>
  );
}
