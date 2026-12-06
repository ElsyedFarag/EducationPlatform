import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Spinner } from "@/components/ui";
import { Modal } from "@/components/Modal";
import { SelectField } from "@/components/Select";
import { subjectsApi } from "@/features/academic/api";
import { errorMessage } from "@/utils/errors";
import { addQuestionsFromBank, listBank } from "./api";

/** Pick questions from the bank and copy them into the quiz. */
export function PickFromBankDialog({ quizId, onClose }: { quizId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [subjectId, setSubjectId] = useState("");
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const subjects = useQuery({ queryKey: ["subjects"], queryFn: () => subjectsApi.list() });
  const list = useQuery({
    queryKey: ["question-bank", subjectId, search],
    queryFn: () => listBank({ subjectId: subjectId || undefined, search: search.trim() || undefined }),
  });

  const add = useMutation({
    mutationFn: () => addQuestionsFromBank(quizId, picked),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["quiz", quizId] });
      void qc.invalidateQueries({ queryKey: ["quizzes"] });
      onClose();
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <Modal title="إضافة من بنك الأسئلة" onClose={onClose} wide>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField label="المادة" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            <option value="">كل المواد</option>
            {(subjects.data ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </SelectField>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-slate-700">بحث</span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/25"
            />
          </label>
        </div>

        {error && <Alert>{error}</Alert>}
        {list.isPending ? (
          <Spinner />
        ) : list.isError ? (
          <Alert>تعذر تحميل البنك</Alert>
        ) : list.data.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">لا توجد أسئلة مطابقة. أضف أسئلة من صفحة «بنك الأسئلة».</p>
        ) : (
          <ul className="max-h-[50vh] space-y-2 overflow-y-auto pe-1">
            {list.data.map((q) => (
              <li key={q.id}>
                <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${picked.includes(q.id) ? "border-indigo-400 bg-indigo-50" : "border-slate-200 hover:border-slate-300"}`}>
                  <input type="checkbox" className="mt-1 h-4 w-4" checked={picked.includes(q.id)} onChange={() => toggle(q.id)} />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{q.text}</span>
                    <span className="text-xs text-slate-500">
                      {q.subjectName ?? "بدون مادة"} · {q.points} درجة · {q.type === "TrueFalse" ? "صح/خطأ" : q.type === "Essay" ? "مقالي" : `${q.options.length} اختيارات`}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <span className="text-sm text-slate-500">{picked.length > 0 ? `المحدد: ${picked.length}` : "اختر سؤالاً أو أكثر"}</span>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>
              إلغاء
            </Button>
            <Button disabled={picked.length === 0 || add.isPending} onClick={() => add.mutate()}>
              {add.isPending ? "جارٍ الإضافة..." : "إضافة للاختبار"}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
