// Small Cold Calling building blocks on the admin tokens (adm-*), so they follow
// the admin light/dark theme. Shapes follow the Cold Calling mockups
// (https://claude.ai/artifact/TZ4MH6vEMDvs6Zg5Zr2Joh). dashboard/ui's Tabs /
// SegmentedControl are host-side (fixed gray palette) and don't theme in admin.
import Ic from '../../../components/admin/Ic';
import { IC } from '../../../components/admin/adminNav';
import { DEFAULT_THEME_COLOR } from '../../../utils/themeUtils';

/** options: [{ value, label, count? }] */
export function Chips({ options, value, onChange, label }) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex max-w-full gap-0.5 overflow-x-auto rounded-sm border adm-border bg-[var(--adm-hover)] p-0.5">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button key={o.value} type="button" role="tab" aria-selected={on} onClick={() => onChange(o.value)}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xs px-3 py-1.5 text-[12px] transition-colors adm-focus sm:!min-h-0 ${on ? 'adm-card font-semibold adm-t1' : 'border border-transparent font-medium adm-t2 hover:text-[color:var(--adm-text-1)]'}`}>
            {o.label}{o.count != null && <span className="tabular-nums adm-t3">{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** tabs: [{ value, label }] */
export function TabBar({ tabs, value, onChange }) {
  return (
    <div role="tablist" className="flex flex-wrap gap-5 border-b adm-border">
      {tabs.map((t) => {
        const on = t.value === value;
        return (
          <button key={t.value} type="button" role="tab" aria-selected={on} onClick={() => onChange(t.value)}
            className={`!min-h-0 -mb-px py-2 text-[13px] font-semibold border-b-2 transition-colors ${on ? 'border-[color:var(--adm-accent)] text-maroon' : 'border-transparent adm-t3 hover:text-[color:var(--adm-text-1)]'}`}>
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

export function SectionTitle({ children, right }) {
  return (
    <div className="flex items-center justify-between gap-3 mb-3">
      <h2 className="!mb-0 text-base leading-6 font-bold adm-t1">{children}</h2>
      {right}
    </div>
  );
}

// Number card: label, icon tile and big value, then an optional change. Same look as ui/StatCard.
export function Kpi({ icon, value, label, sub, delta, tone = 'orange' }) {
  const tile = {
    orange: 'adm-badge-info', red: 'adm-badge-danger', green: 'adm-badge-ok',
    blue: 'adm-badge-info', gray: 'adm-chip adm-t2', amber: 'adm-badge-warn',
  }[tone];
  return (
    <div className="adm-card h-full min-w-0 rounded-md p-4">
      <p className="text-[13px] adm-t2">{label}</p>
      <div className="mt-2 flex items-center gap-2.5">
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-sm ${tile}`}><Ic d={IC[icon] || IC.grid} size={16} /></span>
        <span className="font-display text-2xl leading-none font-bold tabular-nums adm-t1">{value}</span>
      </div>
      {(delta || sub) && <p className="mt-2 text-[12px]">{delta && <span className={delta.startsWith('↓') ? 'text-[color:var(--adm-danger)] font-semibold' : 'text-[color:var(--adm-ok)] font-semibold'}>{delta} </span>}<span className="adm-t3">{sub}</span></p>}
    </div>
  );
}

// The "Today 12 / 60 · Connected · Interested · Signed up" strip from the mockups.
export function TodayStrip({ today, totals, compact = false }) {
  if (!today) return null;
  const rate = today.calls ? Math.round((today.connected / today.calls) * 100) : 0;
  const cells = [
    ['Today', <>{today.calls} <span className="adm-t3 font-medium">/ {today.target}</span></>],
    ['Connected', <>{today.connected}{today.calls ? <span className="adm-t3 font-medium"> ({rate}%)</span> : null}</>],
    ['Interested', today.interested],
    ['Signed up', totals?.signedUp ?? 0],
  ];
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 rounded-sm border adm-border bg-[var(--adm-card)] ${compact ? 'px-3 py-1.5' : 'px-4 py-2'}`}>
      {cells.map(([l, v]) => (
        <div key={l} className="leading-tight"><div className="text-[12px] adm-t3">{l}</div><div className="text-[14px] font-bold adm-t1">{v}</div></div>
      ))}
    </div>
  );
}

export function Bar({ value, color = DEFAULT_THEME_COLOR }) {
  return <div className="h-2 rounded-full adm-chip overflow-hidden"><div className="h-2 rounded-full" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} /></div>;
}

export const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
export const delta = (now, before) => {
  if (now == null || before == null || (!now && !before)) return null;
  if (!before) return `↑ ${now}`;
  const d = Math.round(((now - before) / before) * 100);
  return `${d >= 0 ? '↑' : '↓'} ${Math.abs(d)}%`;
};
