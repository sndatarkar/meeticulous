// client/src/components/admin/ui/LineChart.jsx
// The drawing only: axes, lines, dots and hover card, as plain SVG (no chart library).
// points: [{ date, to, [key]: n }] · series: [{ key, label, color, unit }]
// prev: the earlier period's points, drawn dashed on the same positions.
import { useEffect, useId, useRef, useState } from 'react';
import { fmtDay, fmtValue, niceMax } from './chartMath';

const PAD = { l: 54, r: 16, t: 14, b: 28 };
const TIP_W = 210;

const dayLabel = (p) => (p.to && p.to !== p.date ? `${fmtDay(p.date)} – ${fmtDay(p.to, true)}` : fmtDay(p.date, true));

const LineChart = ({ points, series, prev = null, height = 270 }) => {
  const box = useRef(null);
  const [W, setW] = useState(720);
  const [at, setAt] = useState(null);
  const id = useId().replace(/:/g, '');

  // Drawn at its real width, so axis text keeps its size on a phone.
  useEffect(() => {
    if (!box.current || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  const plotW = W - PAD.l - PAD.r;
  const plotH = height - PAD.t - PAD.b;
  const n = points.length;
  const values = [...points, ...(prev || [])].flatMap((p) => series.map((s) => Number(p[s.key]) || 0));
  const whole = !series[0]?.unit || series[0].unit === 'count';
  const top = niceMax(Math.max(0, ...values), whole);
  const low = Math.min(0, ...values) < 0 ? -niceMax(-Math.min(...values), whole) : 0;
  const x = (i) => PAD.l + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const y = (v) => PAD.t + plotH - ((v - low) / (top - low)) * plotH;
  const path = (rows, key) => rows.slice(0, n).map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(Number(p[key]) || 0).toFixed(1)}`).join(' ');
  const every = Math.max(1, Math.ceil((n * 62) / plotW));
  const unit = series[0]?.unit;
  const first = series[0];
  const active = at != null && at < n ? points[at] : null;

  const pick = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    setAt(Math.min(n - 1, Math.max(0, Math.round(((px - PAD.l) / plotW) * (n - 1)) || 0)));
  };
  const onKey = (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    setAt((i) => Math.min(n - 1, Math.max(0, (i ?? n) + (e.key === 'ArrowRight' ? 1 : -1))));
  };

  return (
    <div ref={box} className="relative">
      <svg viewBox={`0 0 ${W} ${height}`} className="block h-auto w-full rounded-sm adm-focus" role="img" tabIndex={0}
        aria-label={`${series.map((s) => s.label).join(', ')}, ${n ? `${dayLabel(points[0])} to ${dayLabel(points[n - 1])}` : 'no data'}`}
        onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setAt(null)} onKeyDown={onKey} onBlur={() => setAt(null)}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={first?.color} stopOpacity="0.18" />
            <stop offset="100%" stopColor={first?.color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f} className="adm-t3">
            <line x1={PAD.l} x2={W - PAD.r} y1={PAD.t + plotH * f} y2={PAD.t + plotH * f} stroke="var(--adm-border)" />
            <text x={PAD.l - 8} y={PAD.t + plotH * f + 4} textAnchor="end" fill="currentColor" style={{ fontSize: 12 }}>{fmtValue(top - (top - low) * f, unit, true)}</text>
          </g>
        ))}
        {points.map((p, i) => i % every === 0 && (
          <text key={p.date} x={x(i)} y={height - 8} textAnchor={i === 0 && n > 1 ? 'start' : 'middle'} className="adm-t3" fill="currentColor" style={{ fontSize: 12 }}>{fmtDay(p.date)}</text>
        ))}
        {first && n > 1 && <path d={`${path(points, first.key)} L${x(n - 1).toFixed(1)} ${y(low)} L${x(0).toFixed(1)} ${y(low)} Z`} fill={`url(#${id})`} />}
        {prev && series.map((s) => <path key={`${s.key}-prev`} d={path(prev, s.key)} fill="none" stroke={s.color} strokeWidth="1.75" strokeOpacity="0.5" strokeDasharray="4 4" />)}
        {active && <line x1={x(at)} x2={x(at)} y1={PAD.t} y2={PAD.t + plotH} stroke="var(--adm-text-3)" strokeOpacity="0.5" />}
        {series.map((s, si) => (
          <g key={s.key}>
            <path d={path(points, s.key)} fill="none" stroke={s.color} strokeWidth={si ? 2 : 2.75} strokeLinejoin="round" strokeLinecap="round" />
            {points.map((p, i) => <circle key={p.date} cx={x(i)} cy={y(Number(p[s.key]) || 0)} r={at === i ? 5 : 3} fill={s.color} stroke="var(--adm-card)" strokeWidth="1.5" />)}
          </g>
        ))}
      </svg>
      {active && (
        <div className="pointer-events-none absolute top-2 z-20 rounded-md bg-[var(--mt-ink)] px-3 py-2.5 text-[12px] text-white shadow-lg"
          style={{ width: TIP_W, left: Math.max(0, Math.min(W - TIP_W, x(at) > W / 2 ? x(at) - TIP_W - 14 : x(at) + 14)) }}>
          <p className="mb-1.5 border-b border-white/15 pb-1.5 font-semibold tabular-nums">{dayLabel(active)}</p>
          {series.map((s) => (
            <p key={s.key} className="flex items-center gap-2 py-0.5">
              <span aria-hidden="true" className="h-2 w-2 flex-shrink-0 rounded-full ring-1 ring-white/60" style={{ background: s.color }} />
              <span className="min-w-0 flex-1 truncate">{s.label}</span>
              <span className="font-semibold tabular-nums">{fmtValue(active[s.key], s.unit)}</span>
            </p>
          ))}
        </div>
      )}
    </div>
  );
};
export default LineChart;
