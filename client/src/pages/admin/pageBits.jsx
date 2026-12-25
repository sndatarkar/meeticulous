// pageBits.jsx — small pieces shared by the money, GST, settings and security admin pages.
import { Btn, Card, Skeleton } from '../../components/admin/ui';

// Boxed input, the same look as the shared SearchBox.
export const FIELD = 'h-9 w-full sm:!min-h-0 rounded-sm border adm-border bg-[var(--adm-bg)] px-3 text-[13px] adm-t1 adm-focus';
export const H2 = '!mb-0 text-base leading-6 font-bold adm-t1';

export const Field = ({ label, className = '', children }) => (
  <label className={`flex min-w-0 flex-col gap-1 text-[12px] adm-t3 ${className}`}>{label}{children}</label>
);

// A failed load says so in words; it never leaves zeros behind.
export const LoadError = ({ children, onRetry }) => (
  <div role="alert" className="adm-badge-danger flex flex-wrap items-center justify-between gap-3 rounded-md px-4 py-3 text-[13px]">
    {children}
    {onRetry && <Btn size="sm" variant="outline" onClick={onRetry}>Try again</Btn>}
  </div>
);

// Shown under a table's heading row when it has no rows.
export const Empty = ({ children }) => <p className="px-4 py-12 text-center text-[13px] adm-t3">{children}</p>;

// Text search over rows that are already loaded. Server-paged lists must say it only covers this page.
export const matches = (row, query, keys) => {
  const q = query.trim().toLowerCase();
  return !q || keys.some((k) => String(row[k] ?? '').toLowerCase().includes(q));
};

// Same shape as a settings form: label, box, helper line.
export const FormSkeleton = ({ rows = 3 }) => (
  <Card>
    <div role="status" aria-label="Loading settings" className="space-y-6">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="space-y-2"><Skeleton className="h-3.5 w-32" /><Skeleton className="h-9 w-full !rounded-sm" /><Skeleton className="h-3 w-2/3" /></div>
      ))}
      <Skeleton className="h-10 w-full !rounded-sm" />
    </div>
  </Card>
);

// On/off switch for a settings form.
export const Switch = ({ on, label, onChange }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
    className={`relative w-12 !min-h-6 flex-shrink-0 rounded-full transition-colors adm-focus ${on ? 'bg-maroon' : 'bg-[var(--adm-text-3)]'}`}>
    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${on ? 'left-[26px]' : 'left-0.5'}`} />
  </button>
);
