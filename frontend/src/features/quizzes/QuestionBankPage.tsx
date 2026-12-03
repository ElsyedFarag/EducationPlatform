import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, EmptyState, PageTitle, Spinner } from "@/components/ui";
import { confirmDialog } from "@/components/Confirm";
import { SelectField } from "@/components/Select";
import { subjectsApi } from "@/features/academic/api";
import { errorMessage } from "@/utils/errors";
import { createBankQuestion, deleteBankQuestion, listBank, updateBankQuestion, type BankQuestion } from "./api";
import { QuestionDialog } from "./QuestionDialog";

export function QuestionBankPage() {
  const qc = useQueryClient();
  const [subjectId, setSubjectId] = useState("");
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<{ question?: BankQuestion } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const subjects = useQuery({ queryKey: ["subjects"], queryFn: () => subjectsApi.list() });
  const list = useQuery({
    queryKey: ["question-bank", subjectId, search],
    queryFn: () => listBank({ subjectId: subjectId || undefined, search: search.trim() || undefined }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteBankQuestion(id),
    onSuccess: () => {
      setError(null);
      void qc.invalidateQueries({ queryKey: ["question-bank"] });
    },
    onError: (e) => setError(errorMessage(e)),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle>بنك الأسئلة</PageTitle>
        <Button onClick={() => setDialog({})}>+ سؤال جديد</Button>
      </div>
      <p className="text-sm text-slate-600">
        احفظ أسئلتك هنا مرة واحدة وأضفها لأي اختبار. تُنسخ الأسئلة إلى الاختبار، فتعديل البنك لاحقاً لا يغيّر اختبارات سبق إنشاؤها.
      </p>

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
          <span className="mb-1 block text-sm font-semibold text-slate-700">بحث في نص السؤال</span>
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
        <EmptyState title="البنك فارغ" hint="أضف سؤالاً جديداً، أو احفظ سؤالاً من أي اختبار بزر «حفظ في البنك».">
          <Button onClick={() => setDialog({})}>+ سؤال جديد</Button>
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {list.data.map((q) => (
            <li key={q.id} className="card space-y-2 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="font-semibold">{q.text}</div>
                <span className="text-xs text-slate-500">
                  {q.subjectName ?? "بدون مادة"} · {q.points} درجة
                </span>
              </div>
              <ul className="space-y-1 text-sm">
                {q.options.map((o) => (
                  <li key={o.id} className={`rounded-md px-3 py-1.5 ring-1 ${o.isCorrect ? "bg-emerald-50 text-emerald-900 ring-emerald-200" : "ring-slate-100"}`}>
                    {o.text}
                    {o.isCorrect && <span className="text-xs"> ✓</span>}
                  </li>
                ))}
              </ul>
              <div className="flex gap-3 text-sm">
                <button className="font-semibold text-indigo-600 hover:underline" onClick={() => setDialog({ question: q })}>
                  تعديل
                </button>
                <button
                  className="font-semibold text-red-600 hover:underline"
                  disabled={remove.isPending}
                  onClick={() => {
                    void confirmDialog("حذف السؤال من البنك؟ لن يتأثر أي اختبار استخدمه.").then((ok) => {
                      if (ok) remove.mutate(q.id);
                    });
                  }}
                >
                  حذف
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {dialog && (
        <QuestionDialog
          question={dialog.question}
          onClose={() => setDialog(null)}
          bank={{
            subjects: subjects.data ?? [],
            onSubmit: (body) => (dialog.question ? updateBankQuestion(dialog.question.id, body) : createBankQuestion(body)),
          }}
        />
      )}
    </div>
  );
}
