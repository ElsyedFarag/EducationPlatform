import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Field } from "@/components/ui";
import { Modal } from "@/components/Modal";
import { SelectField } from "@/components/Select";
import { generateClasses, type GenerateClassesResult } from "@/features/liveclasses/api";
import { errorMessage } from "@/utils/errors";
import type { TeachingMode } from "./api";

/** Creates the group's upcoming classes from its weekly slots (existing ones are skipped, overlaps are reported). */
export function GenerateClassesDialog({ groupId, mode, onClose }: { groupId: string; mode: TeachingMode; onClose: () => void }) {
  const qc = useQueryClient();
  const [weeks, setWeeks] = useState("4");
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GenerateClassesResult | null>(null);

  const run = useMutation({
    mutationFn: () => generateClasses({ groupId, weeks: Number(weeks), meetingUrl: url.trim() || undefined }),
    onSuccess: (r) => {
      setError(null);
      setResult(r);
      void qc.invalidateQueries({ queryKey: ["live-classes"] });
    },
    onError: (e) => setError(errorMessage(e)),
  });

  return (
    <Modal title="إنشاء الحصص القادمة" onClose={onClose}>
      {result ? (
        <div className="space-y-4">
          <Alert tone={result.created > 0 ? "success" : "warning"}>
            {result.created > 0 ? `تم إنشاء ${result.created} حصة.` : "لم تُنشأ أي حصة جديدة."}
            {result.alreadyExisted > 0 && ` ${result.alreadyExisted} حصة كانت موجودة مسبقاً فتم تخطيها.`}
            {result.conflicts > 0 && ` ${result.conflicts} موعد يتعارض مع حصص أخرى فتم تخطيه.`}
          </Alert>
          <div className="flex justify-end">
            <Button onClick={onClose}>تم</Button>
          </div>
        </div>
      ) : (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            run.mutate();
          }}
        >
          <p className="text-sm leading-7 text-slate-600">
            ننشئ حصصاً من المواعيد الأسبوعية للمجموعة، ونضيف إليها طلابها الحاليين. تستطيع تعديل أي حصة أو إلغاءها بعد ذلك.
          </p>
          {error && <Alert>{error}</Alert>}
          <SelectField label="المدة" value={weeks} onChange={(e) => setWeeks(e.target.value)}>
            {[1, 2, 4, 6, 8].map((n) => (
              <option key={n} value={n}>
                {n === 1 ? "الأسبوع القادم" : `${n} أسابيع`}
              </option>
            ))}
          </SelectField>
          {mode !== "InPerson" && (
            <Field label="رابط الاجتماع لكل الحصص (اختياري)" type="url" dir="ltr" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} />
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              إلغاء
            </Button>
            <Button type="submit" disabled={run.isPending}>
              {run.isPending ? "جارٍ الإنشاء..." : "إنشاء الحصص"}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
