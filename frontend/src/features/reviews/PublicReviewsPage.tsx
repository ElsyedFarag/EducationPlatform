import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Alert, Spinner } from "@/components/ui";
import { listPublicReviews, publicReviewsSummary } from "./api";
import { ReviewCard } from "./ReviewCard";
import { Distribution, Stars } from "./Stars";

export function PublicReviewsPage() {
  const [stars, setStars] = useState<number | undefined>();
  const summary = useQuery({ queryKey: ["public-reviews-summary"], queryFn: publicReviewsSummary, retry: false });
  const list = useQuery({ queryKey: ["public-reviews", stars ?? 0, 100], queryFn: () => listPublicReviews(stars, 100), retry: false });
  return (
    <div className="space-y-5">
      <Link to="/" className="text-sm text-indigo-600 hover:underline">
        → الرئيسية
      </Link>
      <h1 className="text-2xl font-bold text-slate-900">التقييمات</h1>
      {summary.data && summary.data.count > 0 && (
        <div className="card flex flex-wrap items-center gap-6 p-5">
          <div className="text-center">
            <p className="text-5xl font-bold">{summary.data.average.toLocaleString("ar-SA-u-nu-latn", { minimumFractionDigits: 1 })}</p>
            <Stars value={summary.data.average} className="mt-1" />
            <p className="mt-1 text-sm text-slate-500">من {summary.data.count} تقييماً</p>
          </div>
          <div className="w-60 max-w-full flex-1">
            <Distribution distribution={summary.data.distribution} count={summary.data.count} active={stars} onPick={(n) => setStars((cur) => (cur === n ? undefined : n))} />
            <p className="mt-2 text-xs text-slate-400">اضغط على عدد النجوم لتصفية التقييمات.</p>
          </div>
        </div>
      )}
      {list.isPending && <Spinner />}
      {list.isError && <Alert>تعذر تحميل التقييمات</Alert>}
      {list.data?.length === 0 && <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500">لا توجد تقييمات منشورة{stars ? " بهذا العدد من النجوم" : " بعد"}.</p>}
      <div className="grid gap-4 sm:grid-cols-2">{list.data?.map((r) => <ReviewCard key={r.id} r={r} />)}</div>
    </div>
  );
}
