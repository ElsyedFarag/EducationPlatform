import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Spinner } from "@/components/ui";
import { startQuiz, submitQuiz, type TakeQuiz } from "@/features/quizzes/api";
import { fmtPts } from "@/features/quizzes/QuizBadge";
import { errorMessage } from "@/utils/errors";
import { confirmDialog } from "@/components/Confirm";

const pad = (n: number) => String(n).padStart(2, "0");
function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

export function TakeQuizPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();

  // Starting is idempotent on the server: if an attempt is already running it is resumed (also after a page refresh).
  const take = useQuery({
    queryKey: ["quiz-take", id],
    queryFn: () => startQuiz(id),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    enabled: !!id,
  });

  if (take.isPending) return <Spinner />;
  if (take.isError) {
    return (
      <div className="space-y-3">
        <Alert>{errorMessage(take.error)}</Alert>
        <Link to={`/student/quizzes/${id}`} className="text-indigo-600 hover:underline">
          العودة للاختبار
        </Link>
      </div>
    );
  }

  return <Attempt data={take.data} onDone={(attemptId) => {
    void qc.invalidateQueries({ queryKey: ["student-quizzes"] });
    void qc.invalidateQueries({ queryKey: ["student-quiz", id] });
    qc.removeQueries({ queryKey: ["quiz-take", id] });
    navigate(`/student/quiz-attempts/${attemptId}`, { replace: true });
  }} />;
}

function Attempt({ data, onDone }: { data: TakeQuiz; onDone: (attemptId: string) => void }) {
  const [answers, setAnswers] = useState<Record<string, string | null>>({});
  // Essay drafts survive a page refresh (kept on this device only, cleared after submitting).
  const draftKey = `quiz-essays:${data.attemptId}`;
  const [texts, setTexts] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(localStorage.getItem(draftKey) ?? "{}") as Record<string, string>;
    } catch {
      return {};
    }
  });
  const setText = (qid: string, v: string) =>
    setTexts((prev) => {
      const next = { ...prev, [qid]: v };
      try {
        localStorage.setItem(draftKey, JSON.stringify(next));
      } catch {
        /* storage full or disabled: the answer is still in memory */
      }
      return next;
    });
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const sent = useRef(false);
  const deadline = data.deadlineAt ? new Date(data.deadlineAt).getTime() : null;

  const send = useMutation({
    mutationFn: () =>
      submitQuiz(
        data.attemptId,
        data.questions.map((q) =>
          q.type === "Essay"
            ? { questionId: q.id, optionId: null, text: (texts[q.id] ?? "").trim() || undefined }
            : { questionId: q.id, optionId: answers[q.id] ?? null },
        ),
      ),
    onSuccess: () => {
      try {
        localStorage.removeItem(draftKey);
      } catch {
        /* ignore */
      }
      onDone(data.attemptId);
    },
    onError: (e) => {
      sent.current = false;
      setError(errorMessage(e));
    },
  });

  const submit = useCallback(() => {
    if (sent.current) return;
    sent.current = true;
    send.mutate();
  }, [send]);

  // Countdown. When time is up the answers given so far are submitted automatically.
  useEffect(() => {
    if (deadline === null) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [deadline]);

  useEffect(() => {
    if (deadline !== null && now >= deadline) submit();
  }, [now, deadline, submit]);

  const remaining = deadline === null ? null : deadline - now;
  const answered = data.questions.filter((q) => (q.type === "Essay" ? (texts[q.id] ?? "").trim() !== "" : answers[q.id])).length;

  return (
    <div className="space-y-5">
      <div className="card sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="font-bold">{data.title}</h2>
          <p className="text-xs text-slate-500">
            أُجيب على {answered} من {data.questions.length}
          </p>
        </div>
        {remaining !== null && (
          <div className={`text-xl font-bold ${remaining < 60_000 ? "text-red-600" : "text-indigo-700"}`} dir="ltr" role="timer">
            {clock(remaining)}
          </div>
        )}
      </div>

      <ol className="space-y-4">
        {data.questions.map((q, i) => (
          <li key={q.id} className="card space-y-3 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="font-semibold">
                {i + 1}. {q.text}
              </div>
              <span className="text-xs text-slate-500">{fmtPts(q.points)} درجة</span>
            </div>
            {q.type === "Essay" ? (
              <div className="space-y-1">
                <textarea
                  rows={6}
                  maxLength={5000}
                  value={texts[q.id] ?? ""}
                  onChange={(e) => setText(q.id, e.target.value)}
                  placeholder="اكتب إجابتك هنا"
                  aria-label={`إجابة السؤال ${i + 1}`}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 leading-7 outline-none focus:ring-2 focus:border-indigo-600 focus:ring-indigo-600/25"
                />
                <p className="text-xs text-slate-500" dir="ltr">{(texts[q.id] ?? "").length} / 5000</p>
              </div>
            ) : (
            <div className="space-y-2">
              {q.options.map((o) => (
                <label
                  key={o.id}
                  className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 ring-1 ${
                    answers[q.id] === o.id ? "bg-indigo-50 ring-indigo-300" : "ring-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <input
                    type="radio"
                    name={q.id}
                    className="h-4 w-4"
                    checked={answers[q.id] === o.id}
                    onChange={() => setAnswers({ ...answers, [q.id]: o.id })}
                  />
                  <span>{o.text}</span>
                </label>
              ))}
            </div>
            )}
          </li>
        ))}
      </ol>

      {error && <Alert>{error}</Alert>}

      <div className="flex justify-end">
        <Button
          variant="success"
          disabled={send.isPending}
          onClick={() => void (async () => {
            const missing = data.questions.length - answered;
            if (missing > 0 && !(await confirmDialog({
              title: "أسئلة بدون إجابة",
              message: `لديك ${missing} سؤال بدون إجابة. هل تريد التسليم؟`,
              confirmLabel: "سلّم الاختبار",
              cancelLabel: "عودة للأسئلة",
              danger: false,
            }))) return;
            submit();
          })()}
        >
          {send.isPending ? "جارٍ التسليم..." : "تسليم الاختبار"}
        </Button>
      </div>
    </div>
  );
}
