import { Stars } from "./Stars";
import type { PublicReview } from "./api";

const ROLE = { Student: "طالب", Parent: "ولي أمر" } as const;

export function ReviewCard({ r }: { r: PublicReview }) {
  return (
    <article className="card flex h-full flex-col gap-3 p-5">
      <Stars value={r.rating} />
      {r.comment ? <p className="leading-8 text-slate-700">{r.comment}</p> : <p className="text-sm text-slate-400">بدون تعليق</p>}
      {r.teacherReply && (
        <p className="rounded-lg bg-indigo-50 p-3 text-sm leading-7 text-indigo-900">
          <b>ردّ المدرس: </b>
          {r.teacherReply}
        </p>
      )}
      <p className="mt-auto text-sm text-slate-500">
        <b className="text-slate-800">{r.displayName}</b> · {ROLE[r.authorRole]}
      </p>
    </article>
  );
}
