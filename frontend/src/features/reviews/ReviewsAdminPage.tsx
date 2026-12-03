import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, PageTitle, Spinner } from "@/components/ui";
import { Modal } from "@/components/Modal";
import { confirmDialog } from "@/components/Confirm";
import { errorMessage } from "@/utils/errors";
import { formatDateTime } from "@/utils/format";
import { deleteReview, listReviews, replyToReview, reviewsSummary, setReviewStatus, type AdminReview, type ReviewStatus } from "./api";
import { Distribution, Stars } from "./Stars";

const TABS: { key: ReviewStatus; label: string }[] = [
  { key: "Pending", label: "بانتظار المراجعة" },
  { key: "Approved", label: "منشورة" },
  { key: "Hidden", label: "مخفية" },
];
const ROLE = { Student: "طالب", Parent: "ولي أمر" } as const;

export function ReviewsAdminPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<ReviewStatus>("Pending");
  const [replying, setReplying] = useState<AdminReview | null>(null);
  const [error, setError] = useState<string | null>(null);

  const summary = useQuery({ queryKey: ["reviews-summary"], queryFn: reviewsSummary });
  const list = useQuery({ queryKey: ["reviews", tab], queryFn: () => listReviews(tab) });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["reviews"] });
    void qc.invalidateQueries({ queryKey: ["reviews-summary"] });
    void qc.invalidateQueries({ queryKey: ["public-reviews"] });
    void qc.invalidateQueries({ queryKey: ["public-reviews-summary"] });
  };
  const status = useMutation({ mutationFn: (v: { id: string; s: ReviewStatus }) => setReviewStatus(v.id, v.s), onSuccess: () => { setError(null); refresh(); }, onError: (e) => setError(errorMessage(e)) });
  const remove = useMutation({ mutationFn: deleteReview, onSuccess: refresh, onError: (e) => setError(errorMessage(e)) });

  const s = summary.data;
  const trend = s && s.last30Average != null && s.previous30Average != null ? Math.round((s.last30Average - s.previous30Average) * 10) / 10 : null;

  return (
    <div className="space-y-5">
      <PageTitle>التقييمات</PageTitle>
      {error && <Alert>{error}</Alert>}

      {summary.isPending && <Spinner />}
      {s && (
        <section className="card flex flex-wrap items-center gap-6 p-5">
          <div className="text-center">
            <p className="text-4xl font-bold">{s.all.count ? s.all.average.toFixed(1) : "—"}</p>
            <Stars value={s.all.average} className="mt-1" />
            <p className="mt-1 text-sm text-slate-500">{s.all.count} تقييماً</p>
          </div>
          <div className="w-56 max-w-full flex-1">
            <Distribution distribution={s.all.distribution} count={s.all.count} />
          </div>
          <dl className="space-y-1 text-sm">
            <div>
              <dt className="inline text-slate-500">آخر 30 يوماً: </dt>
              <dd className="inline font-semibold">{s.last30Count ? `${s.last30Average} (${s.last30Count})` : "لا تقييمات"}</dd>
            </div>
            {trend !== null && (
              <div className={trend >= 0 ? "text-emerald-700" : "text-red-700"}>{trend === 0 ? "مستقر عن الشهر السابق" : trend > 0 ? `تحسّن ${trend} عن الشهر السابق` : `تراجع ${Math.abs(trend)} عن الشهر السابق`}</div>
            )}
            <div>
              <dt className="inline text-slate-500">بانتظار المراجعة: </dt>
              <dd className="inline font-semibold">{s.pending}</dd>
            </div>
          </dl>
        </section>
      )}
      <p className="text-xs text-slate-500">الأرقام أعلاه تشمل الجديدة والمنشورة، ولا تشمل المخفية. التقييم لا يظهر للزوار إلا بعد نشرك له، وبشرط أن يكون صاحبه سمح بنشره.</p>

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${tab === t.key ? "bg-indigo-600 text-white" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>
            {t.label}
            {t.key === "Pending" && s && s.pending > 0 ? ` (${s.pending})` : ""}
          </button>
        ))}
      </div>

      {list.isPending && <Spinner />}
      {list.data?.length === 0 && <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">لا توجد تقييمات هنا.</p>}
      <ul className="space-y-3">
        {list.data?.map((r) => (
          <li key={r.id} className="card space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <Stars value={r.rating} />
                <span className="text-sm font-bold text-slate-900">{r.displayName}</span>
                <span className="text-xs text-slate-500">{ROLE[r.authorRole]}</span>
              </div>
              <span className="text-xs text-slate-400">{formatDateTime(r.updatedAt)}</span>
            </div>
            <p className="leading-7 text-slate-700">{r.comment ?? <span className="text-slate-400">بدون تعليق</span>}</p>
            {r.teacherReply && <p className="rounded-lg bg-indigo-50 p-3 text-sm text-indigo-900"><b>ردّك: </b>{r.teacherReply}</p>}
            {!r.allowPublish && <p className="text-xs text-amber-700">صاحب التقييم لم يسمح بنشره، يراه المدرس وحده.</p>}
            <div className="flex flex-wrap gap-2">
              {r.status !== "Approved" && (
                <Button variant="success" disabled={!r.allowPublish || status.isPending} onClick={() => status.mutate({ id: r.id, s: "Approved" })}>
                  نشر
                </Button>
              )}
              {r.status !== "Hidden" && (
                <Button variant="ghost" disabled={status.isPending} onClick={() => status.mutate({ id: r.id, s: "Hidden" })}>
                  إخفاء
                </Button>
              )}
              <Button variant="ghost" onClick={() => setReplying(r)}>{r.teacherReply ? "تعديل الرد" : "ردّ"}</Button>
              <Button
                variant="danger"
                onClick={async () => {
                  if (await confirmDialog({ message: "حذف هذا التقييم نهائياً؟ الأفضل إخفاؤه إن لم يكن مسيئاً.", confirmLabel: "حذف", danger: true })) remove.mutate(r.id);
                }}
              >
                حذف
              </Button>
            </div>
          </li>
        ))}
      </ul>

      {replying && <ReplyDialog review={replying} onClose={() => setReplying(null)} onSaved={() => { setReplying(null); refresh(); }} />}
    </div>
  );
}

function ReplyDialog({ review, onClose, onSaved }: { review: AdminReview; onClose: () => void; onSaved: () => void }) {
  const [text, setText] = useState(review.teacherReply ?? "");
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({ mutationFn: () => replyToReview(review.id, text.trim()), onSuccess: onSaved, onError: (e) => setError(errorMessage(e)) });
  return (
    <Modal title={`الرد على ${review.displayName}`} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        {error && <Alert>{error}</Alert>}
        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">{review.comment ?? "بدون تعليق"}</p>
        <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={500} rows={4} placeholder="اشكره، أو وضّح، أو اذكر ما ستفعله. اترك الحقل فارغاً لحذف الرد." className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/25" />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>إلغاء</Button>
          <Button type="submit" disabled={save.isPending}>{save.isPending ? "جارٍ الحفظ…" : "حفظ الرد"}</Button>
        </div>
      </form>
    </Modal>
  );
}
