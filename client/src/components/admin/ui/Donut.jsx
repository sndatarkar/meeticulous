// client/src/components/admin/ui/Donut.jsx
// Share of a whole. items: [{ label, value, color? }]. Only pass parts of one total:
// a date or an unrelated count is not a share of anything.
import { useState } from 'react';
import { fmtValue } from './chartMath';

export const SERIES_COLORS = ['var(--adm-chart-1)', 'var(--adm-chart-2)', 'var(--adm-chart-3)', 'var(--adm-chart-4)', 'var(--adm-chart-5)'];

const R = 42;
const C = 2 * Math.PI * R;

const Donut = ({ items, unit = 'count', size = 128 }) => {
  const [on, setOn] = useState(null);
  const parts = items.filter((i) => i.value > 0).map((i, n) => ({ ...i, color: i.color || SERIES_COLORS[n % SERIES_COLORS.length] }));
  const total = parts.reduce((t, i) => t + i.value, 0);
  if (!total) return <p className="py-6 text-center text-[12px] adm-t3">Nothing to compare yet.</p>;
  let at = 0;
  const sel = parts.find((p) => p.label === on);
  const pct = (v) => `${((v / total) * 100).toFixed(1)}%`;
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
          {parts.map((p) => {
            const len = (p.value / total) * C;
            const gap = parts.length > 1 ? 1 : 0;
            const el = (
              <circle key={p.label} cx="50" cy="50" r={R} fill="none" stroke={p.color} strokeWidth="14"
                strokeDasharray={`${Math.max(0.5, len - gap)} ${C}`} strokeDashoffset={-at} opacity={on && on !== p.label ? 0.3 : 1} />
            );
            at += len;
            return el;
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
          <span className="max-w-full truncate text-[12px] adm-t3">{sel ? sel.label : 'Total'}</span>
          <span className="text-[13px] font-bold adm-t1 tabular-nums">{sel ? pct(sel.value) : fmtValue(total, unit, true)}</span>
        </div>
      </div>
      <ul className="w-full min-w-0 flex-1 space-y-1.5">
        {parts.map((p) => (
          <li key={p.label}>
            <button type="button" aria-pressed={on === p.label} onClick={() => setOn(on === p.label ? null : p.label)}
              className={`flex w-full items-center gap-2.5 rounded-sm border adm-border px-2.5 py-2 text-left text-[12px] transition-colors adm-focus ${on === p.label ? 'bg-[var(--adm-hover)]' : 'adm-hoverable'}`}>
              <span aria-hidden="true" className="h-3 w-3 flex-shrink-0 rounded-[4px]" style={{ background: p.color }} />
              <span className="min-w-0 flex-1 truncate font-medium adm-t1">{p.label}</span>
              <span className="font-semibold adm-t1 tabular-nums">{fmtValue(p.value, unit, true)}</span>
              <span className="w-12 text-right adm-t3 tabular-nums">{pct(p.value)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};
export default Donut;
