import { apiUrl } from "@/services/http";
import { CATEGORY_LABEL, CATEGORY_TONE, formatAwardDate } from "./labels";
import type { PublicHonor } from "./api";

/** One student on the public board: picture (or first letter), short name, stage and the reason. */
export function HonorCard({ h }: { h: PublicHonor }) {
  return (
    <article className="card flex flex-col items-center gap-3 p-5 text-center">
      <span className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-indigo-100 text-3xl font-bold text-indigo-700 ring-4 ring-amber-200">
        {h.photoUrl ? <img src={apiUrl(h.photoUrl)} alt="" loading="lazy" className="h-full w-full object-cover" /> : h.displayName.charAt(0)}
      </span>
      <div>
        <h3 className="text-lg font-bold text-slate-900">{h.displayName}</h3>
        {h.stage && <p className="text-sm text-slate-500">المرحلة {h.stage}</p>}
      </div>
      <span className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ${CATEGORY_TONE[h.category]}`}>{CATEGORY_LABEL[h.category]}</span>
      <p className="text-sm leading-7 text-slate-700">{h.title}</p>
      <p className="mt-auto text-xs text-slate-400">{formatAwardDate(h.awardedOn)}</p>
    </article>
  );
}
