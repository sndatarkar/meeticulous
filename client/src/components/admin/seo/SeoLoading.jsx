// client/src/components/admin/seo/SeoLoading.jsx
// Loading and failed states for every SEO view. Each skeleton has the shape of what is
// coming (same cards, same columns); screen readers hear what is loading.
import { Card, Skeleton, StatCardSkeleton, ChartSkeleton, Table, Btn } from '../ui';

function Loading({ label, children }) {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true">{children}</div>
    </div>
  );
}

// Cell widths vary by row so the block reads as text, not stripes.
const W = ['w-4/5', 'w-3/5', 'w-11/12', 'w-2/3', 'w-3/4'];

/** @param heads [{ label, right?, two? }]  two = a title over a smaller line (first column). */
export function TableLoading({ label, heads, rows = 8 }) {
  const columns = heads.map((h, c) => ({
    key: h.label,
    label: h.label,
    className: h.right ? 'text-right' : '',
    render: (i) => (h.two
      ? <div className="w-[220px] max-w-full space-y-2"><Skeleton className={`h-3.5 ${W[i % 5]}`} /><Skeleton className={`h-2.5 ${W[(i + 2) % 5]}`} /></div>
      : <Skeleton className={`h-3.5 ${c === 0 ? 'w-12' : h.right ? 'ml-auto w-9' : W[(i + c) % 5]}`} />),
  }));
  return <Loading label={label}><Table columns={columns} rows={Array.from({ length: rows }, (_, i) => i)} rowKey={(i) => i} /></Loading>;
}

export function DashboardLoading() {
  return (
    <Loading label="Loading the SEO overview">
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-4 xl:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <StatCardSkeleton key={i} />)}</div>
        <Card className="space-y-4"><Skeleton className="h-4 w-48" /><ChartSkeleton /></Card>
        <Card className="space-y-5">
          <Skeleton className="h-4 w-36" />
          {[0, 1, 2].map((i) => (
            <div key={i}>
              <Skeleton className={`mb-3 h-3.5 ${i === 1 ? 'w-2/5' : 'w-1/2'}`} />
              <div className="flex flex-wrap gap-1.5">{['w-32', 'w-44', 'w-28', 'w-36'].map((w) => <Skeleton key={w} className={`h-7 ${w}`} />)}</div>
            </div>
          ))}
        </Card>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Card key={i} className="!p-4"><Skeleton className="mb-3 h-3.5 w-2/3" /><Skeleton className="h-4 w-4/5" /></Card>)}</div>
      </div>
    </Loading>
  );
}

// Dots joined to a hub: the shape of the link network.
const DOTS = [[50, 50, 9], [26, 28, 5], [74, 26, 6], [20, 62, 5], [38, 80, 4], [66, 78, 6], [84, 56, 5], [50, 16, 4]];
export function NetworkLoading() {
  return (
    <Loading label="Drawing the link network">
      <div className="adm-card mb-4 flex flex-wrap gap-2 rounded-md p-3">{['w-32', 'w-36', 'w-24'].map((w) => <Skeleton key={w} className={`h-8 ${w}`} />)}<Skeleton className="ml-auto h-8 w-40" /></div>
      <Card className="overflow-hidden !p-0">
        <svg viewBox="0 0 100 100" className="block w-full animate-pulse" style={{ height: '68vh', minHeight: 460 }}>
          {DOTS.slice(1).map(([x, y]) => <line key={`${x}-${y}`} x1="50" y1="50" x2={x} y2={y} stroke="var(--adm-skeleton)" strokeWidth="0.5" />)}
          {DOTS.map(([x, y, r]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r * 0.6} fill="var(--adm-skeleton)" />)}
        </svg>
      </Card>
    </Loading>
  );
}

/** A failed load must never look like "there is no data". */
export function LoadFailed({ what, onRetry }) {
  return (
    <Card role="alert" className="py-10 text-center">
      <p className="mb-1 text-[15px] font-semibold adm-t1">{what} didn’t load</p>
      <p className="mb-4 text-[13px] adm-t3">This is a loading problem, not missing data.</p>
      <Btn size="sm" variant="outline" icon="refresh" onClick={onRetry}>Try again</Btn>
    </Card>
  );
}
