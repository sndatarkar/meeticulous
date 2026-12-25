// client/src/components/admin/ui/Tabs.jsx
// The boxed switch used for views, filters and date ranges.
// options: [[value, label, count?]]. With `to(value)` the options are links to pages.
import { Link } from 'react-router-dom';

const Tabs = ({ options, value, onChange, to, label, className = '' }) => {
  const cls = (on) => `inline-flex items-center gap-1.5 whitespace-nowrap rounded-xs px-3 py-1.5 sm:!min-h-0 text-[12px] font-medium transition-colors adm-focus ${on ? 'adm-card adm-t1 font-semibold' : 'border border-transparent adm-t2 hover:text-[color:var(--adm-text-1)]'}`;
  const body = (lbl, count) => (
    <>{lbl}{count != null && <span className="tabular-nums adm-t3">{Number(count).toLocaleString('en-IN')}</span>}</>
  );
  return (
    <div role={to ? 'navigation' : 'group'} aria-label={label}
      className={`inline-flex max-w-full gap-0.5 overflow-x-auto rounded-sm border adm-border bg-[var(--adm-hover)] p-0.5 ${className}`}>
      {options.map(([k, lbl, count]) => (to
        ? <Link key={k} to={to(k)} aria-current={value === k ? 'page' : undefined} className={cls(value === k)}>{body(lbl, count)}</Link>
        : <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)} className={cls(value === k)}>{body(lbl, count)}</button>
      ))}
    </div>
  );
};
export default Tabs;
