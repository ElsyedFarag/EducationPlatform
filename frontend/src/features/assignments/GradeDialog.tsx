import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Spinner } from "@/components/ui";
import { Modal } from "@/components/Modal";
import { formatSize } from "@/features/courses/labels";
import { formatClassTime } from "@/features/liveclasses/time";
import { errorMessage } from "@/utils/errors";
import { downloadSubmissionFile, getSubmission, gradeSubmission } from "./api";
import { SubmissionBadge, formatScore } from "./SubmissionBadge";

type Props = { assignmentId: string; studentId: string; onClose: () => void };

export function GradeDialog({ assignmentId, studentId, onClose }: Props) {
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [score, setScore] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const sub = useQuery({ queryKey: ["submission", assignmentId, studentId], queryFn: () => getSubmission(assignmentId, studentId) });

  const save = useMutation({
    mutationFn: (p: { score: number; feedback: string }) =>
      gradeSubmission(assignmentId, studentId, { score: p.score, feedback: p.feedback.trim() || undefined }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["assignment", assignmentId] });
      void qc.invalidateQueries({ queryKey: ["assignments"] });
      void qc.invalidateQueries({ queryKey: ["submission", assignmentId, studentId] });
      onClose();
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const body = () => {
    if (sub.isPending) return <Spinner />;
    if (sub.isError) return <Alert>تعذر تحميل التسليم.</Alert>;
    const s = sub.data;
    // Local edits take precedence; otherwise show what is already saved.
    const scoreValue = score ?? (s.score === null ? "" : String(s.score));
    const feedbackValue = feedback ?? s.feedback ?? "";
    const num = Number(scoreValue);
    const scoreInvalid = scoreValue.trim() === "" || Number.isNaN(num) || num < 0 || num > s.maxScore;

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-bold">{s.studentName}</h4>
          <SubmissionBadge status={s.status} />
        </div>
        {s.submittedAt && (
          <p className="text-sm text-slate-500">
            سُلِّم: {formatClassTime(s.submittedAt)}
            {s.isLate && <span className="text-amber-700"> (متأخر)</span>}
          </p>
        )}

        <div>
          <div className="mb-1 text-sm font-semibold text-slate-700">الإجابة النصية</div>
          {/* Plain text only (React escapes it). */}
          <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm">{s.textAnswer ?? "— لا توجد إجابة نصية —"}</p>
        </div>

        <div>
          <div className="mb-1 text-sm font-semibold text-slate-700">الملفات المرفقة</div>
          {s.files.length === 0 ? (
            <p className="text-sm text-slate-500">لا توجد ملفات.</p>
          ) : (
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 shadow-sm">
              {s.files.map((f) => (
                <li key={f.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                  <span className="min-w-0 truncate" dir="ltr">
                    {f.fileName} <span className="text-xs text-slate-400">({formatSize(f.sizeBytes)})</span>
                  </span>
                  <Button variant="ghost" onClick={() => downloadSubmissionFile(f).catch((e: unknown) => setError(errorMessage(e)))}>
                    تنزيل
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <form
          className="space-y-3 border-t border-slate-100 pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (scoreInvalid) return;
            setError(null);
            save.mutate({ score: num, feedback: feedbackValue });
          }}
        >
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-slate-700">الدرجة (من {formatScore(s.maxScore)})</span>
            <input
              type="number"
              step="0.5"
              min={0}
              max={s.maxScore}
              dir="ltr"
              value={scoreValue}
              onChange={(e) => setScore(e.target.value)}
              className="w-40 rounded-lg border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:border-indigo-600 focus:ring-indigo-600/25"
            />
            {scoreValue !== "" && scoreInvalid && (
              <span className="mt-1 block text-sm text-red-600">الدرجة يجب أن تكون بين 0 و {formatScore(s.maxScore)}</span>
            )}
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-slate-700">ملاحظات للطالب</span>
            <textarea
              rows={3}
              maxLength={4000}
              value={feedbackValue}
              onChange={(e) => setFeedback(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:border-indigo-600 focus:ring-indigo-600/25"
            />
          </label>
          {s.status === "Graded" && (
            <p className="text-xs text-slate-500">تم التصحيح مسبقاً — الحفظ سيحدّث الدرجة والملاحظات، ويظهران للطالب وولي الأمر.</p>
          )}
          {error && <Alert>{error}</Alert>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              إغلاق
            </Button>
            <Button type="submit" disabled={save.isPending || scoreInvalid}>
              {save.isPending ? "جارٍ الحفظ..." : "حفظ الدرجة"}
            </Button>
          </div>
        </form>
      </div>
    );
  };

  return (
    <Modal title="تصحيح التسليم" onClose={onClose} wide>
      {body()}
    </Modal>
  );
}
