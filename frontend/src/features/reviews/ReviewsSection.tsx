import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { listPublicReviews, publicReviewsSummary } from "./api";
import { ReviewCard } from "./ReviewCard";
import { Distribution, Stars } from "./Stars";

/** Home-page section: the average, the star breakdown and a row of approved reviews. Hidden until one is approved. */
export function ReviewsSection() {
  const summary = useQuery({ queryKey: ["public-reviews-summary"], queryFn: publicReviewsSummary, retry: false, staleTime: 5 * 60_000 });
  const list = useQuery({ queryKey: ["public-reviews", 0, 8], queryFn: () => listPublicReviews(undefined, 8), retry: false, staleTime: 5 * 60_000 });
  if (!summary.data || summary.data.count === 0 || !list.data?.length) return null;
  const s = summary.data;
  return (
    <section id="reviews" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16">
      <div className="mb-8 grid items-center gap-6 md:grid-cols-[auto_1fr]">
        <div className="max-w-md">
          <h2 className="text-3xl font-bold">ماذا يقولون عنّا</h2>
          <p className="mt-2 text-slate-600">آراء حقيقية من طلاب وأولياء أمور على المنصة.</p>
        </div>
        <div className="flex flex-wrap items-center gap-6 md:justify-end">
          <div className="text-center">
            <p className="text-5xl font-bold text-slate-900">{s.average.toLocaleString("ar-SA-u-nu-latn", { minimumFractionDigits: 1 })}</p>
            <Stars value={s.average} size={20} className="mt-1" />
            <p className="mt-1 text-sm text-slate-500">من {s.count} تقييماً</p>
          </div>
          <div className="w-48 max-w-full">
            <Distribution distribution={s.distribution} count={s.count} />
          </div>
        </div>
      </div>

      {/* One row that scrolls sideways on a phone, a grid on larger screens. */}
      <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-3 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
        {list.data.map((r) => (
          <div key={r.id} className="w-72 shrink-0 snap-start sm:w-auto">
            <ReviewCard r={r} />
          </div>
        ))}
      </div>
      <div className="mt-4 text-center">
        <Link to="/reviews" className="text-sm font-semibold text-indigo-700 hover:underline">
          كل التقييمات ←
        </Link>
      </div>
    </section>
  );
}
