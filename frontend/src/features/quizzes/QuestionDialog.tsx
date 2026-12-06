import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Field } from "@/components/ui";
import { Modal } from "@/components/Modal";
import { SelectField } from "@/components/Select";
import { errorMessage } from "@/utils/errors";
import { addQuestion, updateQuestion, type QuestionInput, type QuestionType, type QuizQuestion } from "./api";

const TF_OPTIONS = ["صح", "خطأ"];

type BankMode = {
  subjects: { id: string; name: string }[];
  onSubmit: (body: QuestionInput & { subjectId?: string }) => Promise<unknown>;
};
type Props = {
  quizId?: string;
  question?: Pick<QuizQuestion, "id" | "text" | "type" | "points" | "options"> & { subjectId?: string | null };
  onClose: () => void;
  /** When set, the dialog edits a question-bank entry instead of a quiz question. */
  bank?: BankMode;
};

export function QuestionDialog({ quizId = "", question, onClose, bank }: Props) {
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState(question?.text ?? "");
  const [type, setType] = useState<QuestionType>(question?.type ?? "MultipleChoice");
  const [points, setPoints] = useState(String(question?.points ?? 1));
  const [options, setOptions] = useState<string[]>(
    question && question.options.length > 0 ? question.options.map((o) => o.text) : ["", "", "", ""],
  );
  const [subjectId, setSubjectId] = useState(question?.subjectId ?? "");
  const [correct, setCorrect] = useState(question ? Math.max(0, question.options.findIndex((o) => o.isCorrect)) : 0);

  const changeType = (t: QuestionType) => {
    setType(t);
    if (t === "Essay") return; // the options stay (hidden) in case the teacher switches back
    if (t === "TrueFalse") {
      setOptions(TF_OPTIONS);
      setCorrect(0);
    } else if (options.length === 2 && options[0] === TF_OPTIONS[0]) {
      setOptions(["", "", "", ""]);
      setCorrect(0);
    }
  };

  const save = useMutation({
    mutationFn: () => {
      const body = {
        text: text.trim(),
        type,
        points: Number(points),
        options: type === "Essay" ? [] : options.map((t, i) => ({ text: t.trim(), isCorrect: i === correct })),
      };
      if (bank) return bank.onSubmit({ ...body, subjectId: subjectId || undefined });
      return question ? updateQuestion(question.id, body) : addQuestion(quizId, body);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["quiz", quizId] });
      void qc.invalidateQueries({ queryKey: ["quizzes"] });
      void qc.invalidateQueries({ queryKey: ["question-bank"] });
      onClose();
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const pointsNum = Number(points);
  const valid = text.trim() !== "" && pointsNum >= 0.5 && pointsNum <= 100 && (type === "Essay" || options.every((o) => o.trim() !== ""));

  return (
    <Modal title={bank ? (question ? "تعديل سؤال في البنك" : "سؤال جديد في البنك") : question ? "تعديل السؤال" : "إضافة سؤال"} onClose={onClose} wide>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return setError("اكتب نص السؤال وكل الاختيارات، والدرجة بين 0.5 و 100");
          setError(null);
          save.mutate();
        }}
      >
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-slate-700">نص السؤال</span>
          <textarea
            rows={3}
            maxLength={1000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:border-indigo-600 focus:ring-indigo-600/25"
          />
        </label>

        {bank && (
          <SelectField label="المادة (اختياري)" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            <option value="">بدون مادة</option>
            {bank.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </SelectField>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="نوع السؤال" value={type} onChange={(e) => changeType(e.target.value as QuestionType)}>
            <option value="MultipleChoice">اختيار من متعدد</option>
            <option value="TrueFalse">صح / خطأ</option>
            <option value="Essay">مقالي (يصحّحه المدرس)</option>
          </SelectField>
          <Field label="الدرجة" type="number" step="0.5" min="0.5" dir="ltr" value={points} onChange={(e) => setPoints(e.target.value)} />
        </div>

        {type === "Essay" ? (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
            يكتب الطالب إجابته نصاً، وتصحّحها أنت من «نتائج الطلاب». لا تظهر الدرجة النهائية للطالب حتى تنتهي من التصحيح.
          </p>
        ) : (
        <div className="space-y-2">
          <div className="text-sm font-semibold text-slate-700">الاختيارات (حدّد الإجابة الصحيحة)</div>
          {options.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                type="radio"
                name="correct"
                className="h-4 w-4"
                checked={correct === i}
                onChange={() => setCorrect(i)}
                aria-label={`الاختيار ${i + 1} هو الصحيح`}
              />
              {type === "TrueFalse" ? (
                <span className="flex-1 rounded-lg bg-slate-50 px-3 py-2">{o}</span>
              ) : (
                <input
                  value={o}
                  maxLength={300}
                  onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))}
                  placeholder={`الاختيار ${i + 1}`}
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:border-indigo-600 focus:ring-indigo-600/25"
                />
              )}
              {type === "MultipleChoice" && options.length > 2 && (
                <button
                  type="button"
                  className="text-red-600 hover:underline"
                  onClick={() => {
                    setOptions(options.filter((_, j) => j !== i));
                    setCorrect((c) => (c === i ? 0 : c > i ? c - 1 : c));
                  }}
                >
                  حذف
                </button>
              )}
            </div>
          ))}
          {type === "MultipleChoice" && options.length < 6 && (
            <Button type="button" variant="ghost" onClick={() => setOptions([...options, ""])}>
              + إضافة اختيار
            </Button>
          )}
        </div>
        )}

        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? "جارٍ الحفظ..." : "حفظ"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
