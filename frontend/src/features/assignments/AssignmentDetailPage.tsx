import { useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Spinner } from "@/components/ui";
import { ActiveBadge, DataTable } from "@/components/DataTable";
import { listCourses } from "@/features/courses/api";
import { formatSize } from "@/features/courses/labels";
import { listGroups } from "@/features/groups/api";
import { formatClassTime } from "@/features/liveclasses/time";
import { errorMessage } from "@/utils/errors";
import {
  deleteAssignment,
  deleteAssignmentAttachment,
  downloadAssignmentAttachment,
  getAssignment,
  setAssignmentPublished,
  uploadAssignmentAttachment,
} from "./api";
import { AssignmentForm } from "./AssignmentForm";
import { GradeDialog } from "./GradeDialog";
import { SubmissionBadge, formatScore } from "./SubmissionBadge";
import { confirmDialog } from "@/components/Confirm";

export function AssignmentDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [gradingId, setGradingId] = useState<string | null>(null);

  const q = useQuery({ queryKey: ["assignment", id], queryFn: () => getAssignment(id), enabled: !!id });
  const groups = useQuery({ queryKey: ["groups", "", "", "", ""], queryFn: () => listGroups({}), enabled: editing });
  const courses = useQuery({ queryKey: ["courses", "all"], queryFn: () => listCourses({}), enabled: editing });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["assignment", id] });
    void qc.invalidateQueries({ queryKey: ["assignments"] });
  };

  const publish = useMutation({
    mutationFn: (v: boolean) => setAssignmentPublished(id, v),
    onSuccess: () => {
      setError(null);
      refresh();
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const upload = useMutation({
    mutationFn: (f: File) => uploadAssignmentAttachment(id, f),
    onSuccess: () => {
      setError(null);
      refresh();
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const removeAtt = useMutation({
    mutationFn: (attId: string) => deleteAssignmentAttachment(attId),
    onSuccess: () => {
      setError(null);
      refresh();
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: () => deleteAssignment(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["assignments"] });
      navigate("/admin/assignments");
    },
    onError: (e) => setError(errorMessage(e)),
  });

  if (q.isPending) return <Spinner />;
  if (q.isError) {
    return (
      <div className="space-y-3">
        <Alert>الواجب غير موجود.</Alert>
        <Link to="/admin/assignments" className="text-indigo-600 hover:underline">
          العودة للواجبات
        </Link>
      </div>
    );
  }

  const a = q.data;
  const submitted = a.submissions.filter((s) => s.status !== "Assigned").length;

  return (
    <div className="space-y-6">
      <Link to="/admin/assignments" className="text-sm text-indigo-600 hover:underline">
        → الواجبات
      </Link>

      <section className="card space-y-3 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold">{a.title}</h2>
            <p className="text-sm text-slate-500">{a.groupName ?? a.courseTitle}</p>
          </div>
          <ActiveBadge active={a.isPublished} on="منشور" off="مسودة" />
        </div>

        <dl className="grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-slate-500">موعد التسليم</dt>
            <dd className="font-semibold">{formatClassTime(a.dueAt)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">الدرجة العظمى</dt>
            <dd className="font-semibold">{formatScore(a.maxScore)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">التسليمات</dt>
            <dd className="font-semibold" dir="ltr">
              {submitted} / {a.submissions.length}
            </dd>
          </div>
        </dl>

        {a.description && <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm">{a.description}</p>}

        {error && <Alert>{error}</Alert>}

        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={() => setEditing(true)}>
            تعديل
          </Button>
          <Button variant={a.isPublished ? "ghost" : "success"} disabled={publish.isPending} onClick={() => publish.mutate(!a.isPublished)}>
            {a.isPublished ? "إلغاء النشر" : "نشر للطلاب"}
          </Button>
          <Button
            variant="danger"
            disabled={remove.isPending}
            onClick={() => {
              void confirmDialog("سيتم حذف الواجب وكل التسليمات والدرجات المرتبطة به نهائياً. هل أنت متأكد؟").then((ok) => {
                if (ok) remove.mutate();
              });
            }}
          >
            حذف
          </Button>
        </div>
      </section>

      <section className="card space-y-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-bold">مرفقات الواجب</h3>
          <div>
            <input
              ref={fileInput}
              type="file"
              className="hidden"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg,.txt"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) upload.mutate(f);
                e.target.value = "";
              }}
            />
            <Button variant="ghost" disabled={upload.isPending} onClick={() => fileInput.current?.click()}>
              {upload.isPending ? "جارٍ الرفع..." : "+ رفع ملف"}
            </Button>
          </div>
        </div>
        {a.attachments.length === 0 ? (
          <p className="text-sm text-slate-500">لا توجد مرفقات.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {a.attachments.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span className="min-w-0 truncate" dir="ltr">
                  {f.fileName} <span className="text-xs text-slate-400">({formatSize(f.sizeBytes)})</span>
                </span>
                <div className="flex gap-2">
                  <Button variant="ghost" onClick={() => downloadAssignmentAttachment(f).catch((e: unknown) => setError(errorMessage(e)))}>
                    تنزيل
                  </Button>
                  <Button
                    variant="danger"
                    disabled={removeAtt.isPending}
                    onClick={() => {
                      void confirmDialog(`حذف الملف «${f.fileName}»؟`).then((ok) => {
                        if (ok) removeAtt.mutate(f.id);
                      });
                    }}
                  >
                    حذف
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-bold">تسليمات الطلاب</h3>
        {a.submissions.length === 0 ? (
          <div className="card p-6 text-center text-slate-500">لا يوجد طلاب في هذه الجهة بعد</div>
        ) : (
          <DataTable headers={["الطالب", "الحالة", "وقت التسليم", "الدرجة", ""]}>
            {a.submissions.map((s) => (
              <tr key={s.studentId}>
                <td className="px-4 py-3 font-semibold">{s.studentName}</td>
                <td className="px-4 py-3">
                  <SubmissionBadge status={s.status} />
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-xs">{s.submittedAt ? formatClassTime(s.submittedAt) : "—"}</td>
                <td className="px-4 py-3" dir="ltr">
                  {s.score === null ? "—" : `${formatScore(s.score)} / ${formatScore(a.maxScore)}`}
                </td>
                <td className="px-4 py-3">
                  {s.status !== "Assigned" && (
                    <button onClick={() => setGradingId(s.studentId)} className="font-semibold text-indigo-600 hover:underline">
                      {s.status === "Graded" ? "مراجعة" : "تصحيح"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </DataTable>
        )}
      </section>

      {editing && (
        <AssignmentForm assignment={a} groups={groups.data ?? []} courses={courses.data ?? []} onClose={() => setEditing(false)} />
      )}
      {gradingId && <GradeDialog assignmentId={id} studentId={gradingId} onClose={() => setGradingId(null)} />}
    </div>
  );
}
