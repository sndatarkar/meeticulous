// client/src/components/admin/ui/Pager.jsx
// "Showing 1–5 of 22" + rows per page + page numbers, under a table.
// Server-paged lists pass page/total/pageSize and leave out onPageSize when the API
// has a fixed page size. Lists that are already loaded in full use usePaged().
import { useState } from 'react';
import Ic from '../Ic';
import { IC } from '../adminNav';

export const pageNumbers = (page, pages) => {
  if (pages <= 5) return Array.from({ length: pages }, (_, i) => i + 1);
  const near = [page - 1, page, page + 1].filter((n) => n > 1 && n < pages);
  const out = [1];
  if (near[0] > 2) out.push('…');
  out.push(...near);
  if (near[near.length - 1] < pages - 1) out.push('… ');
  out.push(pages);
  return out;
};

// resetKey: whatever narrows the list (search text, tab, filter). When it changes the list
// starts again at page 1; reloading the same list after an action keeps the page.
export const usePaged = (items = [], initial = 10, resetKey) => {
  const [page, setPage] = useState(1);
  const [seen, setSeen] = useState(resetKey);
  if (seen !== resetKey) { setSeen(resetKey); setPage(1); }
  const [pageSize, setSize] = useState(initial);
  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const safe = Math.min(page, pages); // a filter can shorten the list under the current page
  return {
    rows: items.slice((safe - 1) * pageSize, safe * pageSize),
    pager: { page: safe, pageSize, total: items.length, onPage: setPage, onPageSize: (n) => { setSize(n); setPage(1); } },
  };
};

const BTN = 'inline-flex h-8 min-w-8 sm:!min-h-0 items-center justify-center gap-1 rounded-sm border adm-border px-2.5 text-[12px] font-medium transition-colors adm-focus disabled:pointer-events-none disabled:opacity-40';

const Pager = ({ page, total, pageSize, onPage, onPageSize, noun = 'rows', sizes = [5, 10, 20, 50], disabled = false }) => {
  if (!total) return null;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = (page - 1) * pageSize + 1;
  const n = (v) => Number(v).toLocaleString('en-IN');
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t adm-border adm-th px-4 py-3 text-[12px] adm-t2 sm:px-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="tabular-nums">Showing <strong className="font-semibold adm-t1">{n(from)}–{n(Math.min(total, page * pageSize))}</strong> of <strong className="font-semibold adm-t1">{n(total)}</strong> {noun}</span>
        {onPageSize && (
          <label className="inline-flex items-center gap-1.5">Rows:
            <select value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))}
              className="h-8 !w-auto !py-0 sm:!min-h-0 rounded-sm border adm-border bg-[var(--adm-card)] px-2 text-[12px] adm-t1 adm-focus">
              {[...new Set([...sizes, pageSize])].sort((a, b) => a - b).map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
        )}
      </div>
      <nav aria-label={`Pages of ${noun}`} className="flex items-center gap-1">
        <button type="button" className={`${BTN} adm-card adm-t1`} disabled={disabled || page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
          <Ic d={IC.chevL} size={12} />Prev
        </button>
        {pageNumbers(page, pages).map((p) => (typeof p === 'string'
          ? <span key={p} className="px-1 adm-t3">…</span>
          : (
            <button key={p} type="button" disabled={disabled} aria-current={p === page ? 'page' : undefined} onClick={() => onPage(p)}
              className={`${BTN} hidden tabular-nums sm:inline-flex ${p === page ? '!border-[var(--mt-maroon)] bg-[var(--mt-maroon)] text-white' : 'adm-card adm-t2'}`}>{p}</button>
          )))}
        <button type="button" className={`${BTN} adm-card adm-t1`} disabled={disabled || page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page">
          Next<Ic d={IC.chevR} size={12} />
        </button>
      </nav>
    </div>
  );
};
export default Pager;
