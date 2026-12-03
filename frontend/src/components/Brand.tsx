export const APP_NAME = "نبراس";

export function Brand({ sub }: { sub?: string }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-lg font-bold text-white shadow-sm" aria-hidden>
        ن
        <span className="lamp absolute -end-1 -top-1 h-2.5 w-2.5 rounded-full bg-pencil ring-2 ring-white" />
      </span>
      <span className="leading-tight">
        <span className="block text-lg font-bold text-slate-900">{APP_NAME}</span>
        {sub && <span className="block text-xs text-slate-500">{sub}</span>}
      </span>
    </span>
  );
}
