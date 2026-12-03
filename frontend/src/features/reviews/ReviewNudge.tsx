import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { getMyReview } from "./api";

const KEY = "nibras-review-nudge";
const QUIET_DAYS = 30;

const dismissedRecently = () => {
  try {
    const t = Number(localStorage.getItem(KEY));
    return t > 0 && Date.now() - t < QUIET_DAYS * 86_400_000;
  } catch {
    return false;
  }
};

/** A small card on the student / parent home inviting a review. Gone once they review or tap "later" (30 days). */
export function ReviewNudge({ to }: { to: string }) {
  const q = useQuery({ queryKey: ["my-review"], queryFn: getMyReview, retry: false });
  const [hidden, setHidden] = useState(dismissedRecently);
  if (hidden || !q.isSuccess || q.data !== null) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
      <p className="text-sm font-medium text-amber-900">كيف تجد تجربتك على المنصة؟ رأيك يهمّنا.</p>
      <div className="flex gap-2">
        <Link to={to} className="rounded-lg bg-amber-500 px-3 py-1.5 text-sm font-semibold text-white hover:bg-amber-600">
          قيّم الآن
        </Link>
        <button
          type="button"
          onClick={() => {
            try {
              localStorage.setItem(KEY, String(Date.now()));
            } catch {
              /* ignore */
            }
            setHidden(true);
          }}
          className="rounded-lg px-3 py-1.5 text-sm font-semibold text-amber-800 hover:bg-amber-100"
        >
          لاحقاً
        </button>
      </div>
    </div>
  );
}
