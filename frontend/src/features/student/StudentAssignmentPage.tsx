import { useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Spinner } from "@/components/ui";
import {
  downloadMyAssignmentAttachment,
  downloadMySubmissionFile,
  getMyAssignment,
  submitAssignment,
  type FileInfo,
  type StudentAssignment,
} from "@/features/assignments/api";
import { SubmissionBadge, formatScore } from "@/features/assignments/SubmissionBadge";
import { formatSize } from "@/features/courses/labels";
import { formatClassTime } from "@/features/liveclasses/time";
import { errorMessage } from "@/utils/errors";

const MAX_FILES = 5;
const MAX_BYTES = 15 * 1024 * 1024;
const ALLOWED = [".pdf", ".doc", ".docx", ".ppt", ".pptx", ".xls", ".xlsx", ".png", ".jpg", ".jpeg", ".txt"];

export function StudentAssignmentPage() {
  const { id = "" } = useParams();
  const q = useQuery({ queryKey: ["student-assignment", id], queryFn: () => getMyAssignment(id), enabled: !!id });
  const [saved, setSaved] = useState(false);

  if (q.isPending) return <Spinner />;
  if (q.isError) {
    return (
      <div className="space-y-3">
        <Alert>هذا الواجب غير متاح لك.</Alert>
        <Link to="/student/assignments" className="text-indigo-600 hover:underline">
          العودة للواجبات
        </Link>
      </div>
    );
  }

  const a = q.data;
  const graded = a.status === "Graded";

  return (
    <div className="space-y-6">
      <Link to="/student/assignments" className="text-sm text-indigo-600 hover:underline">
        → الواجبات
      </Link>

      <section className="card space-y-3 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold">{a.title}</h2>
            {a.subjectOrCourse && <p className="text-sm text-slate-500">{a.subjectOrCourse}</p>}
          </div>
          <SubmissionBadge status={a.status} />
        </div>
        <p className="text-sm">
          <span className="text-slate-500">موعد التسليم: </span>
          <b>{formatClassTime(a.dueAt)}</b>
          <span className="text-slate-500"> · الدرجة العظمى: </span>
          <b>{formatScore(a.maxScore)}</b>
        </p>
        {/* Plain text only (React escapes it). */}
        {a.description && <p className="whitespace-pre-wrap leading-8 text-slate-800">{a.description}</p>}
        <AttachmentList files={a.attachments} title="ملفات الواجب" onDownload={downloadMyAssignmentAttachment} />
      </section>

      {graded && a.submission && (
        <section className="space-y-2 rounded-xl bg-emerald-50 p-5 ring-1 ring-emerald-200">
          <h3 className="font-bold text-emerald-900">النتيجة</h3>
          <div className="text-3xl font-bold text-emerald-700" dir="ltr">
            {a.submission.score === null ? "—" : `${formatScore(a.submission.score)} / ${formatScore(a.maxScore)}`}
          </div>
          {a.submission.feedback && (
            <div>
              <div className="text-sm font-semibold text-emerald-900">ملاحظات المدرس</div>
              <p className="whitespace-pre-wrap text-sm text-emerald-950">{a.submission.feedback}</p>
            </div>
          )}
        </section>
      )}

      {a.submission && !a.canEdit && <SubmissionView a={a} />}
      {saved && <Alert tone="success">تم حفظ التسليم بنجاح.</Alert>}
      {(a.canSubmit || a.canEdit) && (
        <SubmitForm key={a.submission?.submittedAt ?? "new"} a={a} onSaved={() => setSaved(true)} onEdit={() => setSaved(false)} />
      )}
      {a.submission && !graded && !a.canEdit && (
        <Alert tone="warning">انتهى موعد التسليم، لا يمكن تعديل التسليم الآن.</Alert>
      )}
    </div>
  );
}

function AttachmentList({ files, title, onDownload }: { files: FileInfo[]; title: string; onDownload: (f: FileInfo) => Promise<void> }) {
  const [error, setError] = useState<string | null>(null);
  if (files.length === 0) return null;
  return (
    <div className="space-y-2 border-t border-slate-100 pt-3">
      <h3 className="font-bold">{title}</h3>
      {error && <Alert>{error}</Alert>}
      <ul className="divide-y divide-slate-100">
        {files.map((f) => (
          <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
            <span className="min-w-0 truncate" dir="ltr">
              {f.fileName} <span className="text-xs text-slate-400">({formatSize(f.sizeBytes)})</span>
            </span>
            <Button variant="ghost" onClick={() => onDownload(f).catch((e: unknown) => setError(errorMessage(e)))}>
              تنزيل
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SubmissionView({ a }: { a: StudentAssignment }) {
  const s = a.submission!;
  return (
    <section className="card space-y-3 p-5">
      <h3 className="font-bold">تسليمي</h3>
      <p className="text-sm text-slate-500">
        سُلِّم: {formatClassTime(s.submittedAt)}
        {s.isLate && <span className="text-amber-700"> (بعد الموعد)</span>}
      </p>
      {s.textAnswer && <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm">{s.textAnswer}</p>}
      <AttachmentList files={s.files} title="ملفاتي" onDownload={downloadMySubmissionFile} />
    </section>
  );
}

function SubmitForm({ a, onSaved, onEdit }: { a: StudentAssignment; onSaved: () => void; onEdit: () => void }) {
  const qc = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(a.submission?.textAnswer ?? "");
  const [kept, setKept] = useState<FileInfo[]>(a.submission?.files ?? []);
  const [picked, setPicked] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);

  const editing = !!a.submission;
  const total = kept.length + picked.length;
  const isPastDue = new Date(a.dueAt).getTime() < Date.now();

  const send = useMutation({
    mutationFn: () => submitAssignment(a.id, { textAnswer: text, keepFileIds: kept.map((f) => f.id), files: picked }),
    onSuccess: (res) => {
      qc.setQueryData(["student-assignment", a.id], res);
      void qc.invalidateQueries({ queryKey: ["student-assignments"] });
      onSaved();
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const next = [...picked];
    for (const f of Array.from(list)) {
      const ext = f.name.slice(f.name.lastIndexOf(".")).toLowerCase();
      if (!ALLOWED.includes(ext)) return setError(`نوع الملف «${f.name}» غير مسموح`);
      if (f.size > MAX_BYTES) return setError(`حجم «${f.name}» يتجاوز 15 ميجابايت`);
      if (kept.length + next.length >= MAX_FILES) return setError(`الحد الأقصى ${MAX_FILES} ملفات`);
      next.push(f);
    }
    setError(null);
    setPicked(next);
  };

  const empty = text.trim() === "" && total === 0;

  return (
    <section className="card space-y-4 p-5">
      <h3 className="font-bold">{editing ? "تعديل التسليم" : "تسليم الواجب"}</h3>

      {isPastDue && !editing && (
        <Alert tone="warning">انتهى موعد التسليم. يمكنك التسليم الآن لكنه سيُسجَّل كمتأخر.</Alert>
      )}

      <label className="block">
        <span className="mb-1 block text-sm font-semibold text-slate-700">الإجابة (اختياري إذا أرفقت ملفاً)</span>
        <textarea
          rows={6}
          maxLength={10000}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            onEdit();
          }}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:border-indigo-600 focus:ring-indigo-600/25"
        />
      </label>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-slate-700">
            الملفات ({total}/{MAX_FILES})
          </span>
          <div>
            <input
              ref={fileInput}
              type="file"
              multiple
              className="hidden"
              accept={ALLOWED.join(",")}
              onChange={(e) => {
                addFiles(e.target.files);
                onEdit();
                e.target.value = "";
              }}
            />
            <Button type="button" variant="ghost" disabled={total >= MAX_FILES} onClick={() => fileInput.current?.click()}>
              + إرفاق ملف
            </Button>
          </div>
        </div>
        <p className="text-xs text-slate-400">PDF / Word / PowerPoint / Excel / PNG / JPG / TXT — حتى 15 ميجابايت للملف.</p>

        {(kept.length > 0 || picked.length > 0) && (
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 shadow-sm">
            {kept.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                <span className="min-w-0 truncate" dir="ltr">
                  {f.fileName} <span className="text-xs text-slate-400">({formatSize(f.sizeBytes)})</span>
                </span>
                <button type="button" className="text-red-600 hover:underline" onClick={() => setKept(kept.filter((k) => k.id !== f.id))}>
                  إزالة
                </button>
              </li>
            ))}
            {picked.map((f, i) => (
              <li key={`${f.name}-${i}`} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                <span className="min-w-0 truncate" dir="ltr">
                  {f.name} <span className="text-xs text-slate-400">({formatSize(f.size)}) · جديد</span>
                </span>
                <button type="button" className="text-red-600 hover:underline" onClick={() => setPicked(picked.filter((_, j) => j !== i))}>
                  إزالة
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {error && <Alert>{error}</Alert>}

      <div className="flex justify-end">
        <Button
          disabled={send.isPending || empty}
          onClick={() => {
            setError(null);
            send.mutate();
          }}
        >
          {send.isPending ? "جارٍ الإرسال..." : editing ? "حفظ التعديل" : "تسليم"}
        </Button>
      </div>
    </section>
  );
}
