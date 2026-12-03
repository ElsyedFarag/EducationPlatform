export const PAGE_SIZE = 20;

/** Previous / next pager. Renders nothing when everything fits on one page. */
export function Pagination({
  page,
  total,
  pageSize = PAGE_SIZE,
  onPage,
}: {
  page: number;
  total: number;
  pageSize?: number;
  onPage: (p: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const btn =
    "rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <nav className="flex items-center justify-between gap-3 text-sm text-slate-600" aria-label="التنقل بين الصفحات">
      <span>
        {from.toLocaleString("en-US")}–{to.toLocaleString("en-US")} من {total.toLocaleString("en-US")}
      </span>
      <span className="flex items-center gap-2">
        <button type="button" className={btn} disabled={page <= 1} onClick={() => onPage(page - 1)}>
          السابق
        </button>
        <span>
          {page.toLocaleString("en-US")} / {pages.toLocaleString("en-US")}
        </span>
        <button type="button" className={btn} disabled={page >= pages} onClick={() => onPage(page + 1)}>
          التالي
        </button>
      </span>
    </nav>
  );
}
