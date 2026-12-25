// client/src/components/admin/ui/Skeleton.jsx
const Skeleton = ({ className = '' }) => (
  <div className={`animate-pulse rounded-lg bg-[var(--adm-skeleton)] ${className}`} />
);
export default Skeleton;

const Loading = ({ className = '', children }) => (
  <div role="status" aria-busy="true" className={className}>
    <span className="sr-only">Loading…</span>
    {children}
  </div>
);
const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));

// Drop-in for "Loading…" text: a few shimmering rows, announced to screen readers.
export const SkeletonRows = ({ rows = 3, className = '' }) => (
  <Loading className={`space-y-3 py-2 ${className}`}>
    {times(rows, (i) => <Skeleton key={i} className={`h-10 ${i === rows - 1 ? 'w-2/3' : 'w-full'}`} />)}
  </Loading>
);

// The shapes below match the finished part, so nothing jumps when the data arrives.
export const StatCardSkeleton = () => (
  <div className="adm-card flex min-h-[126px] flex-col justify-between rounded-md p-4 sm:min-h-[144px] sm:p-5">
    <Skeleton className="h-3.5 w-24" />
    <div>
      <div className="flex items-center gap-3">
        <Skeleton className="h-9 w-9 !rounded-sm sm:h-11 sm:w-11" />
        <Skeleton className="h-7 w-20" />
      </div>
      <Skeleton className="mt-3 h-3 w-28" />
    </div>
  </div>
);

export const TableSkeleton = ({ rows = 6, cols = 5 }) => (
  <Loading className="adm-card overflow-hidden rounded-md">
    <div className="adm-th flex gap-4 border-b adm-border px-5 py-3.5">{times(cols, (i) => <Skeleton key={i} className="h-3 flex-1" />)}</div>
    {times(rows, (r) => (
      <div key={r} className="flex items-center gap-4 border-b adm-border px-5 py-4 last:border-0">
        {times(cols, (i) => <div key={i} className="flex-1"><Skeleton className={`h-3.5 ${i ? 'w-3/5' : 'w-4/5'}`} /></div>)}
      </div>
    ))}
  </Loading>
);

export const ChartSkeleton = ({ height = 260 }) => (
  <Loading className="space-y-4">
    <div className="flex flex-wrap gap-3">{times(3, (i) => <Skeleton key={i} className="h-14 w-36 !rounded-md" />)}</div>
    <div className="flex items-end gap-2" style={{ height }}>
      {[38, 52, 46, 60, 55, 70, 64, 78, 72, 86, 80, 92].map((h) => <div key={h} className="flex-1" style={{ height: `${h}%` }}><Skeleton className="h-full w-full !rounded-sm" /></div>)}
    </div>
  </Loading>
);

export const PanelSkeleton = () => (
  <Loading className="grid gap-4 xl:grid-cols-12">
    <div className="space-y-4 xl:col-span-7"><Skeleton className="h-72 w-full !rounded-md" /><Skeleton className="h-28 w-full !rounded-md" /></div>
    <div className="space-y-4 xl:col-span-5"><Skeleton className="h-40 w-full !rounded-md" /><Skeleton className="h-56 w-full !rounded-md" /></div>
  </Loading>
);
