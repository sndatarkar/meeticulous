// client/src/components/admin/ui/AnalyticsChart.jsx
// The big chart: pick a period, switch line / pie / table, turn lines on and off,
// compare with the previous period, and compare two lines.
// series: [{ key, label, unit: 'currency'|'count', mode: 'sum'|'latest' }]
// parts:  keys of the lines that add up to one total. The pie is only offered for those,
//         so a total is never drawn next to its own parts.
// rows:   one per day (see chartMath). Every figure shown is worked out from these rows.
import { useMemo, useState } from 'react';
import Btn from './Btn';
import Card from './Card';
import Tabs from './Tabs';
import Donut, { SERIES_COLORS } from './Donut';
import LineChart from './LineChart';
import { ChartSkeleton } from './Skeleton';
import { RANGES, addDays, bucketRows, fmtDay, fmtValue, summarise, todayIst, totalOf, windowOf } from './chartMath';

const VIEWS = [['line', 'Line'], ['pie', 'Pie'], ['table', 'Table']];
const FIELD = 'h-9 !w-auto !py-0 sm:!min-h-0 rounded-sm border adm-border bg-[var(--adm-bg)] px-2.5 text-[12px] adm-t1 adm-focus';

const Change = ({ value }) => (value == null ? null : (
  <span className="text-[12px] font-semibold tabular-nums" style={{ color: value >= 0 ? 'var(--adm-ok)' : 'var(--adm-danger)' }}>
    {value >= 0 ? '↑' : '↓'} {Math.abs(value).toFixed(1)}%
  </span>
));

const AnalyticsChart = ({ title, subtitle, series: defs, parts, rows, loading = false, error = false, onRetry, note, emptyText = 'Nothing recorded in this period.', className = '' }) => {
  const today = todayIst();
  const [range, setRange] = useState('30d');
  const [custom, setCustom] = useState({ from: addDays(today, -29), to: today });
  const [view, setView] = useState('line');
  const [off, setOff] = useState([]);
  const [showPrev, setShowPrev] = useState(false);
  const [pair, setPair] = useState([0, 1]);
  const [unit, setUnit] = useState(defs[0]?.unit || 'count'); // money and counts never share one axis

  const series = useMemo(() => defs.map((s, i) => ({ unit: 'count', mode: 'sum', ...s, color: s.color || SERIES_COLORS[i % SERIES_COLORS.length] })), [defs]);
  const win = windowOf(range, today, custom);
  const sum = useMemo(() => summarise(rows || [], series, { from: win.from, to: win.to }), [rows, series, win.from, win.to]);
  const shown = series.filter((s) => s.unit === unit && !off.includes(s.key));
  const points = useMemo(() => bucketRows(sum.now, series), [sum, series]);
  const prevPoints = useMemo(() => bucketRows(sum.prev, series), [sum, series]);
  const last = points[points.length - 1];
  const empty = !sum.now.some((r) => series.some((s) => Number(r[s.key])));

  const toggle = (s) => {
    if (s.unit !== unit) { setUnit(s.unit); setOff((o) => o.filter((k) => k !== s.key)); return; }
    setOff((o) => (o.includes(s.key) ? o.filter((k) => k !== s.key) : shown.length > 1 ? [...o, s.key] : o));
  };
  const a = sum.totals[pair[0]];
  const b = sum.totals[pair[1]] || a;
  const canCompare = series.length > 1 && a.unit === b.unit;

  let body;
  if (loading) body = <ChartSkeleton />;
  else if (error) {
    body = (
      <div role="alert" className="py-12 text-center text-[13px] adm-t2">
        <p>Could not load this chart.</p>
        {onRetry && <Btn size="sm" variant="outline" className="mt-3" onClick={onRetry}>Try again</Btn>}
      </div>
    );
  } else {
    body = (
      <>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b adm-border pb-4">
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:gap-3">
            {sum.totals.map((s) => {
              const on = s.unit === unit && !off.includes(s.key);
              return (
                <button key={s.key} type="button" aria-pressed={on} onClick={() => toggle(s)}
                  className={`relative min-w-0 overflow-hidden rounded-md border adm-border py-2 pl-5 pr-3 text-left transition-opacity adm-focus sm:min-w-[140px] ${on ? 'bg-[var(--adm-bg)]' : 'opacity-60'}`}>
                  <span aria-hidden="true" className="absolute inset-y-0 left-0 w-2" style={{ background: on ? s.color : 'transparent' }} />
                  <span className="block truncate text-[12px] font-medium adm-t2">{s.label}</span>
                  <span className="mt-0.5 flex items-baseline gap-1.5">
                    <span className="font-display text-lg font-bold adm-t1 tabular-nums">{fmtValue(s.total, s.unit, true)}</span>
                    <Change value={s.change} />
                  </span>
                </button>
              );
            })}
          </div>
          {view === 'line' && sum.hasPrev && (
            <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] adm-t2">
              <input type="checkbox" checked={showPrev} onChange={(e) => setShowPrev(e.target.checked)} className="h-4 !min-h-0 !w-4 accent-[var(--mt-maroon)]" />
              Compare previous
            </label>
          )}
        </div>

        {empty ? <p className="py-14 text-center text-[13px] adm-t3">{emptyText}</p>
          : view === 'line' ? (
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_152px]">
              <LineChart points={points} series={shown} prev={showPrev && sum.hasPrev ? prevPoints : null} />
              {/* The newest value of each line, named, so no line is told apart by colour alone. */}
              <dl className="hidden content-start gap-2 border-l adm-border pl-4 lg:grid">
                {shown.map((s) => (
                  <div key={s.key} className="relative overflow-hidden rounded-sm border adm-border bg-[var(--adm-bg)] py-1.5 pl-5 pr-2.5 text-[12px]">
                    <span aria-hidden="true" className="absolute inset-y-0 left-0 w-2" style={{ background: s.color }} />
                    <dt className="font-semibold leading-snug adm-t1">{s.label}</dt>
                    <dd className="adm-t3 tabular-nums">{fmtValue(last[s.key], s.unit, true)}</dd>
                  </div>
                ))}
                <p className="text-[12px] adm-t3">{last.to !== last.date ? `${fmtDay(last.date)} – ${fmtDay(last.to)}` : `On ${fmtDay(last.date)}`}</p>
              </dl>
            </div>
          )
            : view === 'pie'
              ? <Donut size={200} unit={unit} items={series.filter((s) => parts.includes(s.key)).map((s) => ({ label: s.label, value: Math.max(0, totalOf(sum.now, s)), color: s.color }))} />
              : (
                <div className="max-h-[360px] overflow-auto">
                  <table className="adm-table w-full text-left text-[12px]">
                    <thead className="sticky top-0"><tr>
                      <th className="px-3 py-2.5 font-semibold adm-t2">Date</th>
                      {shown.map((s) => <th key={s.key} className="px-3 py-2.5 text-right font-semibold adm-t2">{s.label}</th>)}
                    </tr></thead>
                    <tbody>{[...points].reverse().map((p) => (
                      <tr key={p.date}>
                        <td className="whitespace-nowrap px-3 py-2 adm-t1">{fmtDay(p.date, true)}{p.to !== p.date ? ` – ${fmtDay(p.to, true)}` : ''}</td>
                        {shown.map((s) => <td key={s.key} className="px-3 py-2 text-right adm-t2 tabular-nums">{fmtValue(p[s.key], s.unit)}</td>)}
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              )}

        {series.length > 1 && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t adm-border pt-4 text-[12px] adm-t2">
            <span className="font-medium">Compare</span>
            {[0, 1].map((slot) => (
              <select key={slot} aria-label={slot ? 'Second line' : 'First line'} className={FIELD} value={pair[slot]}
                onChange={(e) => setPair((p) => p.map((v, i) => (i === slot ? Number(e.target.value) : v)))}>
                {series.map((s, i) => <option key={s.key} value={i}>{s.label}</option>)}
              </select>
            ))}
            {canCompare ? (
              <>
                <span>Difference <strong className="adm-t1 tabular-nums">{fmtValue(a.total - b.total, a.unit, true)}</strong></span>
                {parts?.includes(a.key) && parts.includes(b.key) && <span>Share <strong className="adm-t1 tabular-nums">{a.total + b.total > 0 ? `${((a.total / (a.total + b.total)) * 100).toFixed(1)}%` : '—'}</strong></span>}
                <span>Ratio <strong className="adm-t1 tabular-nums">{b.total > 0 ? `${(a.total / b.total).toFixed(2)}×` : '—'}</strong></span>
              </>
            ) : <span className="adm-t3">Money and counts can't be compared.</span>}
          </div>
        )}
      </>
    );
  }

  return (
    <Card className={`mb-5 space-y-4 ${className}`}>
      <div className="space-y-3">
        <div className="min-w-0">
          <h2 className="!mb-0 text-[17px] leading-6 font-bold adm-t1">{title}</h2>
          <p className="mt-0.5 text-[12px] adm-t3">{subtitle && `${subtitle} · `}{fmtDay(win.from, true)} – {fmtDay(win.to, true)}</p>
        </div>
        <div className="flex max-w-full flex-wrap gap-2">
          <Tabs label="Period" options={RANGES} value={range} onChange={setRange} />
          <Tabs label="Chart view" options={VIEWS.filter(([k]) => parts || k !== 'pie')} value={view} onChange={setView} />
        </div>
      </div>
      {range === 'custom' && (
        <div className="flex flex-wrap items-center gap-3 text-[12px] adm-t2">
          <label className="inline-flex items-center gap-2">From <input type="date" max={today} value={custom.from} onChange={(e) => e.target.value && setCustom((c) => ({ ...c, from: e.target.value }))} className={FIELD} /></label>
          <label className="inline-flex items-center gap-2">To <input type="date" max={today} value={custom.to} onChange={(e) => e.target.value && setCustom((c) => ({ ...c, to: e.target.value }))} className={FIELD} /></label>
        </div>
      )}
      {body}
      {note && <p className="text-[12px] adm-t3">{note}</p>}
    </Card>
  );
};
export default AnalyticsChart;
