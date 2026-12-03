import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Alert, Button, Field, PageTitle, Spinner } from "@/components/ui";
import { confirmDialog } from "@/components/Confirm";
import { gradesApi } from "@/features/academic/api";
import { listGroups } from "@/features/groups/api";
import { listCourses } from "@/features/courses/api";
import { errorMessage } from "@/utils/errors";
import { previewBroadcast, sendBroadcast, type BroadcastCounts, type BroadcastTarget } from "./api";

const TARGETS: { key: BroadcastTarget; label: string; hint: string }[] = [
  { key: "all", label: "كل الطلاب", hint: "جميع الطلاب المقبولين على المنصة" },
  { key: "groups", label: "مجموعات", hint: "طلاب مجموعة أو أكثر" },
  { key: "courses", label: "كورسات", hint: "المسجّلون في كورس أو أكثر" },
  { key: "grade", label: "صف دراسي", hint: "كل طلاب صف معيّن" },
];

/** The teacher writes one message and chooses who receives it. It arrives as a notification inside the platform. */
export function BroadcastPage() {
  const [target, setTarget] = useState<BroadcastTarget>("all");
  const [ids, setIds] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [parents, setParents] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<BroadcastCounts | null>(null);

  const groups = useQuery({ queryKey: ["groups", "broadcast"], queryFn: () => listGroups({ status: "Active" }), enabled: target === "groups" });
  const courses = useQuery({ queryKey: ["courses", "broadcast"], queryFn: () => listCourses({}), enabled: target === "courses" });
  const grades = useQuery({ queryKey: ["grades", "broadcast"], queryFn: () => gradesApi.list(), enabled: target === "grade" });

  const req = { target, targetIds: target === "all" ? [] : ids, title: title.trim(), body: body.trim() || undefined, includeParents: parents };
  const ready = target === "all" || ids.length > 0;

  const preview = useQuery({
    queryKey: ["broadcast-preview", target, ids, parents],
    queryFn: () => previewBroadcast(req),
    enabled: ready,
    retry: false,
  });

  const send = useMutation({
    mutationFn: () => sendBroadcast(req),
    onSuccess: (r) => {
      setSent(r);
      setError(null);
      setTitle("");
      setBody("");
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const pick = (t: BroadcastTarget) => {
    setTarget(t);
    setIds([]);
    setSent(null);
  };
  const toggle = (id: string) => {
    setSent(null);
    // A grade is a single choice; groups and courses allow several.
    setIds((cur) => (target === "grade" ? [id] : cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  };

  const options: { id: string; label: string }[] =
    target === "groups"
      ? (groups.data ?? []).map((g) => ({ id: g.id, label: `${g.name} (${g.studentsCount} طالب)` }))
      : target === "courses"
        ? (courses.data ?? []).map((c) => ({ id: c.id, label: c.title }))
        : target === "grade"
          ? (grades.data ?? []).filter((g) => g.isActive).map((g) => ({ id: g.id, label: g.stage ? `${g.stage} - ${g.name}` : g.name }))
          : [];
  const loadingOptions = groups.isLoading || courses.isLoading || grades.isLoading;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim()) return setError("اكتب عنوان الرسالة");
    if (!ready) return setError("اختر الجمهور أولاً");
    const n = preview.data;
    const who = n ? `${n.students} طالب${parents && n.parents ? ` و${n.parents} ولي أمر` : ""}` : "الجمهور المحدد";
    if (!(await confirmDialog({ title: "إرسال الرسالة؟", message: `ستصل الرسالة إلى ${who}. لا يمكن سحبها بعد الإرسال.`, confirmLabel: "إرسال" }))) return;
    send.mutate();
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageTitle>رسالة جماعية</PageTitle>
      <p className="text-sm leading-7 text-slate-600">اكتب رسالة واحدة وأرسلها لكل الطلاب أو لمجموعة أو كورس أو صف. تصلهم كإشعار داخل المنصة.</p>

      {sent && (
        <Alert tone="success">
          تم الإرسال إلى {sent.students} طالب{sent.parents > 0 && ` و${sent.parents} ولي أمر`}.
        </Alert>
      )}
      {error && <Alert>{error}</Alert>}

      <form onSubmit={(e) => void submit(e)} className="card space-y-5 p-5">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-slate-700">إلى من؟</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {TARGETS.map((t) => (
              <button
                key={t.key}
                type="button"
                title={t.hint}
                aria-pressed={target === t.key}
                onClick={() => pick(t.key)}
                className={`rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                  target === t.key ? "border-indigo-600 bg-indigo-50 text-indigo-700" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">{TARGETS.find((t) => t.key === target)?.hint}</p>
        </fieldset>

        {target !== "all" && (
          <div>
            {loadingOptions ? (
              <Spinner />
            ) : options.length === 0 ? (
              <p className="text-sm text-slate-500">لا توجد خيارات متاحة.</p>
            ) : (
              <ul className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
                {options.map((o) => (
                  <li key={o.id}>
                    <label className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-slate-50">
                      <input
                        type={target === "grade" ? "radio" : "checkbox"}
                        name="audience"
                        checked={ids.includes(o.id)}
                        onChange={() => toggle(o.id)}
                        className="h-4 w-4 accent-indigo-600"
                      />
                      {o.label}
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <Field label="العنوان" value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} placeholder="مثال: تغيير موعد حصة الأحد" />
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-slate-700">نص الرسالة (اختياري)</span>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={500}
            rows={4}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none transition hover:border-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/25"
          />
          <span className="mt-1 block text-end text-xs text-slate-400">{body.length}/500</span>
        </label>

        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={parents} onChange={(e) => setParents(e.target.checked)} className="h-4 w-4 accent-indigo-600" />
          أرسلها لأولياء أمورهم أيضاً
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="text-sm text-slate-600" aria-live="polite">
            {!ready
              ? "اختر الجمهور"
              : preview.isLoading
                ? "نحسب عدد المستلمين…"
                : preview.data
                  ? `ستصل إلى ${preview.data.students} طالب${parents && preview.data.parents ? ` و${preview.data.parents} ولي أمر` : ""}`
                  : preview.isError
                    ? errorMessage(preview.error)
                    : ""}
          </p>
          <Button type="submit" disabled={send.isPending || !ready || !preview.data}>
            {send.isPending ? "جارٍ الإرسال…" : "إرسال"}
          </Button>
        </div>
      </form>
    </div>
  );
}
