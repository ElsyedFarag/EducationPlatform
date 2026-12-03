import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, PageTitle, Spinner } from "@/components/ui";
import { confirmDialog } from "@/components/Confirm";
import { errorMessage } from "@/utils/errors";
import { deleteMyReview, getMyReview, saveMyReview, type ReviewStatus } from "./api";
import { StarInput } from "./Stars";

const STATUS_TEXT: Record<ReviewStatus, string> = {
  Pending: "بانتظار مراجعة المدرس",
  Approved: "منشور على الصفحة الرئيسية",
  Hidden: "غير منشور",
};

/** Used by students and parents alike: rate the teacher once, edit later. */
export function MyReviewPage() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["my-review"], queryFn: getMyReview });
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [allow, setAllow] = useState(true);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (q.data) {
      setRating(q.data.rating);
      setComment(q.data.comment ?? "");
      setAllow(q.data.allowPublish);
    }
  }, [q.data]);

  const save = useMutation({
    mutationFn: () => saveMyReview({ rating, comment: comment.trim() || undefined, allowPublish: allow }),
    onSuccess: (r) => {
      qc.setQueryData(["my-review"], r);
      setMsg({ tone: "success", text: "شكراً لك! وصل تقييمك للمدرس." });
    },
    onError: (e) => setMsg({ tone: "error", text: errorMessage(e) }),
  });
  const remove = useMutation({
    mutationFn: deleteMyReview,
    onSuccess: () => {
      qc.setQueryData(["my-review"], null);
      setRating(0);
      setComment("");
      setMsg({ tone: "success", text: "تم حذف تقييمك" });
    },
    onError: (e) => setMsg({ tone: "error", text: errorMessage(e) }),
  });

  if (q.isPending) return <Spinner />;
  if (q.isError) return <Alert>{errorMessage(q.error)}</Alert>;
  const mine = q.data;

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <PageTitle>تقييم المدرس</PageTitle>
      <p className="text-sm leading-7 text-slate-600">رأيك يساعد المدرس على التحسّن، ويساعد أسراً أخرى على الاختيار. اكتب بصدق.</p>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}

      {mine && (
        <p className="rounded-lg bg-slate-50 px-4 py-2 text-sm text-slate-600">
          حالة تقييمك: <b>{STATUS_TEXT[mine.status]}</b>
        </p>
      )}
      {mine?.teacherReply && (
        <p className="rounded-xl bg-indigo-50 p-4 text-sm leading-7 text-indigo-900">
          <b>ردّ المدرس: </b>
          {mine.teacherReply}
        </p>
      )}

      <form
        className="card space-y-4 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          setMsg(null);
          if (rating < 1) return setMsg({ tone: "error", text: "اختر عدد النجوم أولاً" });
          save.mutate();
        }}
      >
        <div>
          <p className="mb-1 text-sm font-semibold text-slate-700">كيف تقيّم تجربتك؟</p>
          <StarInput value={rating} onChange={setRating} />
        </div>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-slate-700">تعليقك (اختياري)</span>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={600}
            rows={4}
            placeholder="ما الذي أعجبك؟ وما الذي تتمنى تحسينه؟"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none transition hover:border-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/25"
          />
          <span className="mt-1 block text-end text-xs text-slate-400">{comment.length}/600</span>
        </label>
        <label className="flex cursor-pointer items-start gap-2 text-sm text-slate-700">
          <input type="checkbox" className="mt-1 h-4 w-4 accent-indigo-600" checked={allow} onChange={(e) => setAllow(e.target.checked)} />
          <span>
            أسمح بنشر تقييمي في الصفحة الرئيسية باسمي المختصر (الاسم الأول وحرف فقط).
            <span className="mt-0.5 block text-xs text-slate-500">إن لم تفعّل هذا الخيار يراه المدرس وحده.</span>
          </span>
        </label>
        <p className="text-xs text-slate-500">عند تعديل تقييمك يعود للمراجعة من جديد.</p>
        <div className="flex flex-wrap justify-between gap-2">
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? "جارٍ الحفظ…" : mine ? "تحديث تقييمي" : "إرسال التقييم"}
          </Button>
          {mine && (
            <Button
              type="button"
              variant="ghost"
              disabled={remove.isPending}
              onClick={async () => {
                if (await confirmDialog({ message: "حذف تقييمك نهائياً؟", confirmLabel: "حذف", danger: true })) remove.mutate();
              }}
            >
              حذف تقييمي
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
