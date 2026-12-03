const STAR = "M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8L12 2.5z";

/** Read-only stars; supports a fractional value such as 4.6. */
export function Stars({ value, size = 18, className = "" }: { value: number; size?: number; className?: string }) {
  return (
    <span className={`inline-flex gap-0.5 ${className}`} role="img" aria-label={`${value} من 5`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - (i - 1)));
        return (
          <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden>
            <defs>
              <linearGradient id={`s${i}-${Math.round(fill * 100)}`} x1="1" x2="0">
                <stop offset={`${fill * 100}%`} stopColor="#f5b83d" />
                <stop offset={`${fill * 100}%`} stopColor="#e2e8f0" />
              </linearGradient>
            </defs>
            <path d={STAR} fill={`url(#s${i}-${Math.round(fill * 100)})`} />
          </svg>
        );
      })}
    </span>
  );
}

/** Clickable stars for the review form (keyboard accessible as radio buttons). */
export function StarInput({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const LABELS = ["", "ضعيف", "مقبول", "جيد", "جيد جداً", "ممتاز"];
  return (
    <div>
      <div role="radiogroup" aria-label="التقييم" className="flex gap-1" dir="rtl">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} من 5`}
            onClick={() => onChange(n)}
            className="rounded p-0.5 transition hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600"
          >
            <svg width="40" height="40" viewBox="0 0 24 24" aria-hidden>
              <path d={STAR} fill={n <= value ? "#f5b83d" : "#e2e8f0"} />
            </svg>
          </button>
        ))}
      </div>
      <p className="mt-1 h-5 text-sm text-slate-500">{LABELS[value] ?? ""}</p>
    </div>
  );
}

export function Distribution({ distribution, count, onPick, active }: { distribution: number[]; count: number; onPick?: (n: number) => void; active?: number }) {
  return (
    <ul className="space-y-1.5">
      {[5, 4, 3, 2, 1].map((n) => {
        const c = distribution[n - 1] ?? 0;
        const pct = count ? (c / count) * 100 : 0;
        const row = (
          <>
            <span className="w-6 text-sm text-slate-600">{n}★</span>
            <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
              <span className="block h-full rounded-full bg-amber-400" style={{ width: `${pct}%` }} />
            </span>
            <span className="w-8 text-end text-xs text-slate-500">{c}</span>
          </>
        );
        return (
          <li key={n}>
            {onPick ? (
              <button type="button" onClick={() => onPick(n)} className={`flex w-full items-center gap-2 rounded-md px-1 py-0.5 hover:bg-slate-50 ${active === n ? "bg-amber-50" : ""}`}>
                {row}
              </button>
            ) : (
              <div className="flex items-center gap-2">{row}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
