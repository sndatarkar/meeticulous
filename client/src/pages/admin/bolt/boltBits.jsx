// boltBits.jsx — the card grid and small helpers the Tithi support pages share.
import { Skeleton } from '../../../components/admin/ui';

export const fmtDate = (s) => (s ? new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '');
// Search over rows that are already loaded.
export const hit = (query, ...texts) => texts.some((t) => String(t || '').toLowerCase().includes(query.trim().toLowerCase()));

const GRID = 'grid gap-3 sm:grid-cols-2 xl:grid-cols-3';
export const CardGrid = ({ rows, pager, children }) => (rows.length === 0
  ? <p className="adm-card rounded-md px-4 py-12 text-center text-[13px] adm-t3">Nothing matches. Try another word or tab.</p>
  : (
    <div className="space-y-3">
      <div className={GRID}>{rows.map((r) => <article key={r.id} className="adm-card flex min-w-0 flex-col rounded-md p-4">{children(r)}</article>)}</div>
      <div className="adm-card overflow-hidden rounded-md [&>div]:border-t-0">{pager}</div>
    </div>
  ));

export const CardGridSkeleton = () => (
  <div role="status" aria-busy="true">
    <span className="sr-only">Loading…</span>
    <Skeleton className="mb-4 h-[62px] !rounded-md" />
    <div className={GRID}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="adm-card space-y-3 rounded-md p-4">
          <Skeleton className="h-5 w-28" /><Skeleton className="h-3.5 w-full" /><Skeleton className="h-3.5 w-3/4" /><Skeleton className="ml-auto h-8 w-24" />
        </div>
      ))}
    </div>
  </div>
);
