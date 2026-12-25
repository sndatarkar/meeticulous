// client/src/components/admin/ui/DetailPanel.jsx
// The wide panel that slides in from the right when a number card or a row is pressed.
// Call openDetail({...}) anywhere in the admin; <DetailHost /> (once, in AdminLayout) shows it.
//
// detail: {
//   title, subtitle, icon, badge, badgeTone, value, caption, description,
//   fields:  [{ label, value, tone }]             what is known about it
//   share:   { title, unit, items:[{label,value}] } parts of ONE total
//   trend:   { rows, series }                      daily rows, see chartMath
//   notes:   [string]
//   actions: [{ label, to | onClick, variant }]    last one is the main button
//   load:    async () => partial detail            fetched on open, with a skeleton
//   content: node                                  anything a page needs of its own
// }
// Only real figures belong here. Leave out what the API does not return.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Ic from '../Ic';
import { IC } from '../adminNav';
import Btn from './Btn';
import Badge from './Badge';
import Donut, { SERIES_COLORS } from './Donut';
import LineChart from './LineChart';
import Tabs from './Tabs';
import { PanelSkeleton } from './Skeleton';
import { bucketRows, fmtValue, summarise, todayIst, windowOf } from './chartMath';

let show = null;
export const openDetail = (detail) => show?.(detail);
export const closeDetail = () => show?.(null);

const TONE = { ok: 'var(--adm-ok)', danger: 'var(--adm-danger)', warn: 'var(--adm-warn)', info: 'var(--adm-accent)' };

const Section = ({ title, right, children }) => (
  <section className="adm-card rounded-md p-4">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h3 className="!mb-0 text-[14px] leading-5 font-bold adm-t1">{title}</h3>{right}
    </div>
    {children}
  </section>
);

const Trend = ({ trend }) => {
  const [range, setRange] = useState('30d');
  const series = useMemo(() => trend.series.map((s, i) => ({ unit: 'count', mode: 'sum', ...s, color: SERIES_COLORS[i % SERIES_COLORS.length] })), [trend.series]);
  const win = windowOf(range, todayIst());
  const sum = summarise(trend.rows || [], series, win);
  const points = bucketRows(sum.now, series);
  return (
    <Section title="Trend" right={<Tabs label="Trend period" options={[['7d', '7d'], ['30d', '30d'], ['90d', '90d']]} value={range} onChange={setRange} />}>
      <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] adm-t2">
        {sum.totals.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />{s.label}
            <strong className="adm-t1 tabular-nums">{fmtValue(s.total, s.unit, true)}</strong>
          </span>
        ))}
      </div>
      {points.some((p) => series.some((s) => Number(p[s.key])))
        ? <LineChart points={points} series={series} height={240} />
        : <p className="py-10 text-center text-[12px] adm-t3">Nothing recorded in this period.</p>}
    </Section>
  );
};

const Compare = ({ items, unit }) => {
  const [pair, setPair] = useState([0, 1]);
  const [a, b] = pair.map((i) => items[i] || items[0]);
  const both = a.value + b.value;
  return (
    <Section title="Compare two parts">
      <div className="grid gap-3 sm:grid-cols-2">
        {[0, 1].map((slot) => (
          <select key={slot} aria-label={slot ? 'Second part' : 'First part'} value={pair[slot]}
            onChange={(e) => setPair((p) => p.map((v, i) => (i === slot ? Number(e.target.value) : v)))}
            className="h-9 w-full rounded-[var(--radius-input)] border adm-border bg-[var(--adm-bg)] px-2.5 text-[13px] adm-t1 adm-focus">
            {items.map((it, i) => <option key={it.label} value={i}>{it.label}</option>)}
          </select>
        ))}
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-3 text-[12px]">
        {[['Difference', fmtValue(a.value - b.value, unit)], ['Share of the two', both > 0 ? `${((a.value / both) * 100).toFixed(1)}%` : '—'], ['Ratio', b.value > 0 ? `${(a.value / b.value).toFixed(2)}×` : '—']]
          .map(([k, v]) => <div key={k}><dt className="adm-t3">{k}</dt><dd className="mt-0.5 text-[14px] font-bold adm-t1 tabular-nums">{v}</dd></div>)}
      </dl>
    </Section>
  );
};

export function DetailHost() {
  const [base, setBase] = useState(null);
  const [extra, setExtra] = useState(null);
  const [state, setState] = useState('ready'); // ready | loading | error
  const ref = useRef(null);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    show = (d) => { setExtra(null); setState(d?.load ? 'loading' : 'ready'); setBase(d); };
    const mine = show;
    return () => { if (show === mine) show = null; };
  }, []);

  useEffect(() => { setBase(null); }, [pathname]);

  useEffect(() => {
    const d = ref.current;
    if (!base || !d) return undefined;
    if (!d.open) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
    if (!base.load) return undefined;
    // `live` drops a slow answer for a panel that is no longer the open one.
    let live = true;
    Promise.resolve().then(base.load)
      .then((more) => { if (live) { setExtra(more); setState('ready'); } })
      .catch(() => { if (live) setState('error'); });
    return () => { live = false; };
  }, [base]);

  if (!base) return null;
  const d = { ...base, ...(extra || {}) };
  const close = () => setBase(null);
  const share = (d.share?.items || []).filter((i) => i.value > 0);
  const left = d.trend || share.length > 1;
  const tone = d.badgeTone || 'neutral';

  return (
    <dialog ref={ref} aria-label={d.title} onCancel={(e) => { e.preventDefault(); close(); }}
      onClick={(e) => { if (e.target === ref.current) close(); }}
      className="adm-panel adm-canvas fixed inset-y-0 left-auto right-0 m-0 h-[100dvh] max-h-none w-full max-w-none p-0 sm:w-[92vw] lg:w-[88vw] xl:w-[80vw]">
      <div className="flex h-full flex-col">
        <header className="flex flex-shrink-0 items-center justify-between gap-4 border-b adm-border bg-[var(--adm-card)] px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="adm-badge-info grid h-10 w-10 flex-shrink-0 place-items-center rounded-sm sm:h-11 sm:w-11"><Ic d={IC[d.icon] || IC.grid} size={19} /></span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="!mb-0 text-lg leading-6 font-bold adm-t1 sm:text-xl">{d.title}</h2>
                {d.badge && <Badge tone={tone}>{d.badge}</Badge>}
              </div>
              {d.subtitle && <p className="mt-0.5 truncate text-[12px] adm-t3">{d.subtitle}</p>}
            </div>
          </div>
          <div className="flex flex-shrink-0 items-center gap-3">
            {d.value != null && (
              <div className="hidden border-r adm-border pr-4 text-right sm:block">
                <p className="font-display text-2xl leading-none font-bold adm-t1 tabular-nums">{d.value}</p>
                {d.caption && <p className="mt-1 text-[12px] adm-t3">{d.caption}</p>}
              </div>
            )}
            <button type="button" onClick={close} aria-label="Close" className="grid h-10 w-10 place-items-center rounded-sm adm-t2 adm-hoverable adm-focus"><Ic d={IC.x} size={18} /></button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          {d.value != null && <p className="mb-3 font-display text-2xl font-bold adm-t1 tabular-nums sm:hidden">{d.value}</p>}
          {d.description && <p className="mb-4 max-w-[80ch] text-[13px] leading-relaxed adm-t2">{d.description}</p>}
          {state === 'loading' ? <PanelSkeleton /> : (
            <>
              {state === 'error' && (
                <div role="alert" className="adm-badge-danger mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md px-4 py-3 text-[13px]">
                  Could not load all the details.
                  <Btn size="sm" variant="outline" onClick={() => { setState('loading'); setBase({ ...base }); }}>Try again</Btn>
                </div>
              )}
              <div className={`grid items-start gap-4 ${left ? 'xl:grid-cols-12' : 'max-w-4xl'}`}>
                {left && (
                  <div className="min-w-0 space-y-4 xl:col-span-7">
                    {d.trend && <Trend trend={d.trend} />}
                    {share.length > 1 && <Compare items={share} unit={d.share.unit} />}
                  </div>
                )}
                <div className={`min-w-0 space-y-4 ${left ? 'xl:col-span-5' : ''}`}>
                  {share.length > 1 && <Section title={d.share.title || 'Share'}><Donut items={share} unit={d.share.unit} /></Section>}
                  {d.fields?.length > 0 && (
                    <Section title="Details">
                      <dl className={d.fields.length > 5 ? 'grid gap-x-6 sm:grid-cols-2' : ''}>
                        {d.fields.map((f) => (
                          <div key={f.label} className="flex items-baseline justify-between gap-4 border-b adm-border py-2 text-[13px]">
                            <dt className="adm-t2">{f.label}</dt>
                            <dd className="min-w-0 break-words text-right font-semibold adm-t1 tabular-nums" style={f.tone ? { color: TONE[f.tone] } : undefined}>{f.value ?? '—'}</dd>
                          </div>
                        ))}
                      </dl>
                    </Section>
                  )}
                  {d.content}
                  {d.notes?.length > 0 && (
                    <Section title="Good to know">
                      <ul className="list-disc space-y-1.5 pl-4 text-[13px] leading-relaxed adm-t2 marker:text-[color:var(--adm-accent)]">{d.notes.map((n) => <li key={n}>{n}</li>)}</ul>
                    </Section>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        <footer className="flex flex-shrink-0 flex-wrap items-center justify-end gap-2 border-t adm-border bg-[var(--adm-card)] px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
          <Btn variant="outline" size="sm" onClick={close}>Close</Btn>
          {(d.actions || []).map((a, i, all) => (
            <Btn key={a.label} size="sm" variant={a.variant || (i === all.length - 1 ? 'primary' : 'outline')}
              onClick={() => { close(); if (a.to) navigate(a.to); else a.onClick?.(); }}>{a.label}</Btn>
          ))}
        </footer>
      </div>
    </dialog>
  );
}
