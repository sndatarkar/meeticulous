// client/src/components/admin/ui/Skeleton.jsx
const Skeleton = ({ className = '' }) => (
  <div className={`animate-pulse rounded-lg bg-[var(--adm-skeleton)] ${className}`} />
);
export default Skeleton;

// Drop-in for "Loading…" text: a few shimmering rows, announced to screen readers.
export const SkeletonRows = ({ rows = 3, className = '' }) => (
  <div role="status" aria-busy="true" className={`space-y-3 py-2 ${className}`}>
    <span className="sr-only">Loading…</span>
    {Array.from({ length: rows }, (_, i) => (
      <Skeleton key={i} className={`h-10 ${i === rows - 1 ? 'w-2/3' : 'w-full'}`} />
    ))}
  </div>
);
