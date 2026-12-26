// fitnessSkin — the "gym floor" body for /for/fitness.
//
// ProfessionLandingV2 renders these sections (everything between the hero and
// the footer) when a page's design sets `skin: 'fitness'`, and swaps the hero's
// generic booking card for <WorkoutMock />. Same data and CTAs as the shared
// template; every component is drawn from the gym:
//   · hero: a workout card with a barbell-shaped booking bar
//   · services: a bank of locker doors
//   · steps: three plates loaded on one bar (the bar stands upright on mobile)
//   · integrations: kit on a rack
//   · real impact: stopwatch dials on a rubber floor
//   · testimonials: training-log pages with ticked sets
//   · with/without: two workout logs, one missed and one complete
//   · pricing: membership cards with a lanyard slot
//   · FAQ: a plate per question, filled when it is open
// No hover lift anywhere. Colours only from --v2-* (orange on burnt brown).

import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Check, X, Plus, Minus, Link2, CreditCard, Dumbbell, Timer, Wallet,
  CalendarCheck, BellRing, CalendarClock, ShieldCheck, FileCheck, Video,
} from 'lucide-react';
import Reveal from '../../components/home/Reveal';
import PageGuides from '../../components/common/PageGuides';
import PageByline from '../../components/common/PageByline';
import ForFaqIntro from '../../components/common/ForFaqIntro';
import { V2Integrations, V2Pricing, V2About } from './v2Sections';

const INK = 'var(--v2-ink)';
const ACCENT = 'var(--v2-accent)';
const CTA = 'var(--v2-accent-cta)';
const LINE = 'color-mix(in srgb, var(--v2-ink) 14%, transparent)';
const CARD = 'rounded-2xl border-2 border-[color:color-mix(in_srgb,var(--v2-ink)_14%,transparent)]';
const LOCKER_ICONS = [CalendarCheck, Wallet, BellRing, CalendarClock, Dumbbell, Video, FileCheck, ShieldCheck];
const STEP_ICONS = [Link2, CreditCard, Timer];

/* Rubber gym flooring: a dark mat with fine flecks. */
export const RUBBER_FLOOR = {
  backgroundImage:
    'radial-gradient(color-mix(in srgb, var(--v2-accent) 26%, transparent) 1.2px, transparent 1.6px), radial-gradient(color-mix(in srgb, var(--mt-white) 9%, transparent) 1px, transparent 1.4px), radial-gradient(color-mix(in srgb, var(--mt-white) 6%, transparent) 1.5px, transparent 1.9px)',
  backgroundSize: '53px 47px, 31px 37px, 43px 29px',
  backgroundPosition: '7px 11px, 19px 5px, 29px 21px',
};

/* A weight plate seen from the front, with something in its hub. */
function Plate({ size = 72, filled = false, children }) {
  return (
    <span
      className="relative flex flex-shrink-0 items-center justify-center rounded-full border-[3px]"
      style={{ width: size, height: size, borderColor: INK, background: filled ? CTA : INK, color: 'var(--mt-white)' }}
    >
      <span aria-hidden="true" className="absolute inset-[9%] rounded-full border border-white/35" />
      <span className="relative">{children}</span>
    </span>
  );
}

/* Plates seen side-on, biggest nearest the grip. */
function SidePlates({ heights, flip = false, color = INK, width = 'w-2.5' }) {
  return (
    <span aria-hidden="true" className={`flex flex-shrink-0 items-center gap-[3px] ${flip ? 'flex-row-reverse' : ''}`}>
      <span className="h-2 w-2.5 rounded-full" style={{ background: color }} />
      {heights.map((h) => <span key={h} className={`${width} rounded-full`} style={{ height: h, background: color }} />)}
    </span>
  );
}

function SectionHead({ title, accent, lead, center = false }) {
  return (
    <div className={`max-w-2xl ${center ? 'mx-auto text-center' : ''}`}>
      <h2 className="font-heading text-[clamp(1.7rem,3.3vw,2.4rem)] font-extrabold leading-tight tracking-[-0.02em]" style={{ color: INK }}>
        {title}{accent ? <> <span style={{ color: 'var(--v2-accent-ink)' }}>{accent}</span></> : null}
      </h2>
      {lead && <p className="mt-4 text-[15.5px] leading-relaxed text-black/60">{lead}</p>}
    </div>
  );
}

/* ── Hero: a workout card — pick the session, pick the time, lift the bar ── */
const TIMES = [{ t: '6:00', open: true }, { t: '7:00', open: false }, { t: '8:00', open: true }, { t: '18:00', open: true }, { t: '19:00', open: false }];

export function WorkoutMock({ mock }) {
  const [active, setActive] = useState(0);
  const [time, setTime] = useState('6:00');
  if (!mock) return null;
  const cur = mock.services[active];
  return (
    <div className="mx-auto w-full max-w-md rounded-2xl bg-white p-5 text-[color:var(--v2-ink)] sm:p-6">
      <div className="flex items-center gap-3 border-b-2 pb-4" style={{ borderColor: LINE }}>
        <Plate size={52}><Dumbbell size={20} /></Plate>
        <div className="min-w-0">
          <div className="truncate text-[16px] font-bold">{mock.brand}</div>
          <div className="truncate text-[12.5px] text-black/60">{mock.tag}</div>
        </div>
      </div>

      <div className="mt-4 text-[13px] font-bold">Pick a session</div>
      <div className="mt-2 divide-y-2 divide-[color:color-mix(in_srgb,var(--v2-ink)_10%,transparent)]">
        {mock.services.map((s, i) => (
          <button
            key={s.name} type="button" onClick={() => setActive(i)} aria-pressed={active === i}
            className="flex w-full items-center gap-3 rounded-md px-2 py-3 text-left transition-colors hover:bg-[color:var(--v2-wash)]"
          >
            <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border-2" style={active === i ? { background: CTA, borderColor: CTA, color: 'var(--mt-white)' } : { borderColor: LINE }}>
              {active === i && <Check size={14} />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-semibold">{s.name}</span>
              <span className="block truncate text-[12px] text-black/60">{s.meta}</span>
            </span>
            <span className="text-[14px] font-extrabold">{s.price}</span>
          </button>
        ))}
      </div>

      <div className="mt-3 text-[13px] font-bold">Pick a time</div>
      <div className="mt-2 grid grid-cols-5 gap-2">
        {TIMES.map((s) => (
          <button
            key={s.t} type="button" disabled={!s.open} onClick={() => setTime(s.t)} aria-pressed={time === s.t}
            className={`aspect-square rounded-full border-[3px] text-[12px] font-bold transition-colors ${s.open ? '' : 'cursor-not-allowed line-through'}`}
            style={!s.open ? { borderColor: 'transparent', background: 'color-mix(in srgb, var(--v2-ink) 5%, transparent)', color: 'var(--page-muted)' }
              : time === s.t ? { borderColor: INK, background: INK, color: 'var(--mt-white)' } : { borderColor: LINE, background: 'var(--v2-wash)' }}
          >
            {s.t}
          </button>
        ))}
      </div>

      {/* the booking bar */}
      <div className="mt-5 flex items-center">
        <SidePlates heights={[34, 50, 64]} />
        <div className="flex h-11 min-w-0 flex-1 items-center justify-center gap-2 text-[13.5px] font-bold text-white" style={{ background: CTA }}>
          <span className="whitespace-nowrap">{time} · {cur.price}</span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap">Book <ArrowRight size={14} /></span>
        </div>
        <SidePlates heights={[34, 50, 64]} flip />
      </div>
    </div>
  );
}

/* Rack shelf under each tool: a rail with two uprights and one spare plate. */
function RackDecor() {
  return (
    <>
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-6 bottom-0 h-1.5 rounded-t-full" style={{ background: INK }} />
      <span aria-hidden="true" className="pointer-events-none absolute right-4 top-4 flex h-5 w-5 items-center justify-center rounded-full border-[3px]" style={{ borderColor: ACCENT }}>
        <span className="h-1 w-1 rounded-full" style={{ background: INK }} />
      </span>
    </>
  );
}

/* Lanyard slot punched through the top of a membership card. */
function LanyardDecor() {
  return <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-2.5 h-2.5 w-14 -translate-x-1/2 rounded-full border-2" style={{ borderColor: LINE, background: 'var(--v2-wash)' }} />;
}

/* ── A stopwatch face; `pct` is only how far round the hand's trail is drawn. ── */
const DIAL = [100, 72, 86, 42];
function Stopwatch({ pct, small = false, children }) {
  const r = 66;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative mx-auto h-[176px] w-[160px]">
      <svg aria-hidden="true" viewBox="0 0 160 176" className="absolute inset-0 h-full w-full" fill="none">
        <rect x="70" y="2" width="20" height="10" rx="4" fill={ACCENT} />
        <path d="M80 12v10M130 34l8-8" stroke={ACCENT} strokeWidth="6" strokeLinecap="round" />
        <circle cx="80" cy="98" r="74" stroke="color-mix(in srgb, var(--mt-white) 22%, transparent)" strokeWidth="3" />
        <circle cx="80" cy="98" r={r} stroke="color-mix(in srgb, var(--mt-white) 45%, transparent)" strokeWidth="5" strokeDasharray={`1.5 ${c / 60 - 1.5}`} />
        <circle cx="80" cy="98" r={r} stroke={ACCENT} strokeWidth="5" strokeDasharray={`${(c * pct) / 100} ${c}`} transform="rotate(-90 80 98)" />
      </svg>
      <span className={`absolute inset-x-0 top-[24px] flex h-[148px] items-center justify-center whitespace-nowrap font-heading font-extrabold text-white ${small ? 'text-lg' : 'text-2xl'}`}>{children}</span>
    </div>
  );
}

/* One set in a workout log. */
function SetRow({ n, done, children }) {
  return (
    <li className="flex items-start gap-4 border-t-2 py-4 first:border-t-0" style={{ borderColor: LINE }}>
      <span aria-hidden="true" className="w-11 flex-shrink-0 pt-0.5 text-[13px] font-bold" style={{ color: done ? 'var(--v2-accent-ink)' : 'var(--page-muted)' }}>Set {n}</span>
      <span className={`flex-1 text-[14.5px] leading-relaxed ${done ? 'text-black/80' : 'text-black/60'}`}>{children}</span>
      <span
        aria-hidden="true" className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-lg border-2"
        style={done ? { background: CTA, borderColor: CTA, color: 'var(--mt-white)', borderRadius: 'var(--radius-input)' } : { borderColor: 'color-mix(in srgb, var(--v2-ink) 30%, transparent)', color: 'var(--page-muted)', borderRadius: 'var(--radius-input)' }}
      >
        {done ? <Check size={15} /> : <X size={15} />}
      </span>
    </li>
  );
}

/* ── FAQ: each question has a plate that fills when it opens ── */
function PlateFaq({ items }) {
  const [open, setOpen] = useState(-1);
  return (
    <div className="border-y-2" style={{ borderColor: LINE }}>
      {items.map((f, i) => {
        const isOpen = open === i;
        return (
          <div key={f.q} className="border-t-2 first:border-t-0" style={{ borderColor: LINE }}>
            <h3 style={{ margin: 0 }}>
              <button
                type="button" onClick={() => setOpen(isOpen ? -1 : i)} aria-expanded={isOpen} aria-controls={`fit-faq-${i}`}
                className="flex w-full items-center gap-4 py-4 text-left"
              >
                <span
                  aria-hidden="true" className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border-[3px] transition-colors duration-200"
                  style={isOpen ? { background: CTA, borderColor: INK, color: 'var(--mt-white)' } : { background: 'var(--v2-wash)', borderColor: LINE, color: 'var(--v2-accent-ink)' }}
                >
                  {isOpen ? <Minus size={16} /> : <Plus size={16} />}
                </span>
                <span className="flex-1 font-heading text-[15.5px] font-bold" style={{ color: INK }}>{f.q}</span>
              </button>
            </h3>
            <div
              id={`fit-faq-${i}`} role="region" aria-label={f.q} aria-hidden={!isOpen}
              className="grid motion-reduce:transition-none" style={{ gridTemplateRows: isOpen ? '1fr' : '0fr', transition: 'grid-template-rows 220ms var(--ease-out)' }}
            >
              <div className="overflow-hidden"><p className="pb-5 pl-14 pr-2 text-[14.5px] leading-relaxed text-black/65">{f.a}</p></div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function FitnessSections({ data, wrap, Counter, routeStart }) {
  const { stats, flow, whatYouGet, beforeAfter, testimonials, faq } = data;
  return (
    <>
      {/* ════════ SERVICES — a bank of lockers ════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28">
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title={whatYouGet.title} accent={whatYouGet.accent} lead={whatYouGet.lead} />
          <div className="mt-12 grid gap-3 rounded-2xl p-3 sm:auto-rows-fr sm:grid-cols-2 lg:grid-cols-4" style={{ background: INK }}>
            {whatYouGet.items.map((it, i) => {
              const Icon = LOCKER_ICONS[i % LOCKER_ICONS.length];
              return (
                <Reveal key={it.title} delay={(i % 4) * 0.05} className="h-full">
                  <Link
                    to={routeStart} aria-label={`${it.title} — create your page`}
                    className="relative flex h-full flex-col rounded-md bg-white p-5 pr-8 text-[color:var(--v2-ink)] transition-colors duration-200 hover:bg-[color:var(--v2-wash)] hover:no-underline"
                  >
                    {/* vents + number plate */}
                    <span aria-hidden="true" className="flex items-start justify-between">
                      <span className="space-y-1.5">
                        {[0, 1, 2].map((v) => <span key={v} className="block h-1 w-14 rounded-full" style={{ background: LINE }} />)}
                      </span>
                      <span className="rounded-full px-2.5 py-0.5 text-[12px] font-bold" style={{ background: 'var(--v2-wash)', color: 'var(--v2-accent-ink)' }}>{String(i + 1).padStart(2, '0')}</span>
                    </span>
                    <Icon size={26} className="mt-6" style={{ color: CTA }} aria-hidden="true" />
                    <h3 className="font-heading text-[16px] font-bold leading-snug" style={{ margin: '14px 0 0' }}>{it.title}</h3>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-black/60">{it.desc}</p>
                    {/* door handle */}
                    <span aria-hidden="true" className="absolute right-3 top-1/2 h-10 w-1.5 rounded-full" style={{ background: CTA }} />
                  </Link>
                </Reveal>
              );
            })}
          </div>
          <Reveal delay={0.1} className="mt-10 text-center">
            <Link to={routeStart} className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white hover:no-underline" style={{ background: CTA }}>
              Create your page <ArrowRight size={16} />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ════════ STEPS — three plates on one bar ════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--v2-wash)' }}>
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title={flow.title} center />
          <div className="relative mx-auto mt-14 max-w-5xl">
            <span aria-hidden="true" className="absolute bottom-0 left-[41px] top-0 w-1.5 rounded-full md:bottom-auto md:left-0 md:right-0 md:top-[41px] md:h-1.5 md:w-auto" style={{ background: 'color-mix(in srgb, var(--v2-ink) 35%, var(--v2-wash))' }} />
            <ol className="relative grid gap-10 md:grid-cols-3 md:gap-8" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {flow.steps.map((st, i) => {
                const Icon = STEP_ICONS[i % STEP_ICONS.length];
                return (
                  <Reveal as="li" key={st.title} delay={i * 0.07} className="flex items-start gap-5 md:flex-col md:items-center md:text-center">
                    <Plate size={88} filled={i === 1}><Icon size={26} aria-hidden="true" /></Plate>
                    <div className="pt-2 md:pt-0">
                      <h3 className="font-heading text-[18px] font-bold leading-snug" style={{ margin: 0, color: INK }}>{st.title}</h3>
                      <p className="mt-2 max-w-xs text-[14px] leading-relaxed text-black/65">{st.desc}</p>
                    </div>
                  </Reveal>
                );
              })}
            </ol>
          </div>
        </div>
      </section>

      {/* ════════ INTEGRATIONS — kit on the rack ════════ */}
      <V2Integrations wrap={wrap} Decor={RackDecor} cardClass={`${CARD} overflow-hidden pb-8 pr-10`} lift={false} />

      {/* ════════ REAL IMPACT — stopwatches on the rubber floor ════════ */}
      <section className="px-5 py-16 sm:px-8 lg:py-20" style={{ backgroundColor: 'var(--v2-dark)', ...RUBBER_FLOOR }}>
        <div className={`mx-auto grid ${wrap} grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6`}>
          {stats.map((s, i) => (
            <Reveal key={s.label} className="text-center">
              <Stopwatch pct={DIAL[i % DIAL.length]} small={`${s.prefix || ''}${s.to}${s.suffix || ''}`.length > 7}><Counter to={s.to} prefix={s.prefix || ''} suffix={s.suffix || ''} /></Stopwatch>
              <p className="mx-auto mt-4 max-w-[15rem] text-[13.5px] leading-snug text-white/80">{s.label}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ════════ TESTIMONIALS — training-log pages ════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28">
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title="Less texting," accent="more training." lead="What hosts across professions say." />
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {testimonials.map((t, i) => (
              <Reveal key={t.name} delay={i * 0.06} className="h-full">
                <figure className={`flex h-full flex-col overflow-hidden bg-white ${CARD}`} style={{ margin: 0 }}>
                  <div aria-hidden="true" className="grid grid-cols-3 border-b-2" style={{ borderColor: LINE, background: 'var(--v2-wash)' }}>
                    {[1, 2, 3].map((n) => (
                      <span key={n} className="flex items-center justify-center gap-2 border-l-2 py-3 text-[12.5px] font-bold first:border-l-0" style={{ borderColor: LINE, color: 'var(--v2-accent-ink)' }}>
                        Set {n} <Check size={14} />
                      </span>
                    ))}
                  </div>
                  <blockquote className="flex-1 px-6 pt-6 text-[15.5px] font-medium leading-relaxed" style={{ margin: 0, color: INK }}>“{t.quote}”</blockquote>
                  <figcaption className="px-6 pb-6 pt-6">
                    <div className="text-[14px] font-bold" style={{ color: INK }}>{t.name}</div>
                    <div className="text-[12.5px] text-black/60">{t.role}</div>
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ════════ WITH / WITHOUT — two workout logs ════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--v2-wash)' }}>
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title={beforeAfter.title} accent={beforeAfter.accent} lead={beforeAfter.lead} />
          <div className="mt-12 grid gap-5 md:grid-cols-2">
            {[{ title: 'Without a booking link', list: beforeAfter.before, done: false }, { title: 'With Meeticulous', list: beforeAfter.after, done: true }].map((log, i) => (
              <Reveal key={log.title} delay={i * 0.08} className="h-full overflow-hidden rounded-2xl border-2 bg-white" style={{ borderColor: log.done ? INK : LINE }}>
                <h3
                  className="flex items-center gap-3 px-6 py-4 font-heading text-[18px] font-bold sm:px-7"
                  style={{ margin: 0, ...(log.done ? { background: INK, color: 'var(--mt-white)' } : { borderBottom: `2px solid ${LINE}`, color: 'var(--page-muted)' }) }}
                >
                  <Dumbbell size={20} aria-hidden="true" style={{ color: log.done ? ACCENT : 'inherit' }} />{log.title}
                </h3>
                <ul className="px-6 py-2 sm:px-7" style={{ listStyle: 'none', margin: 0 }}>
                  {log.list.map((x, n) => <SetRow key={x} n={n + 1} done={log.done}>{x}</SetRow>)}
                </ul>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ════════ PRICING — membership cards ════════ */}
      <V2Pricing routeStart={routeStart} Decor={LanyardDecor} decorFeatured cardClass={`${CARD} pt-10`} lift={false} />

      {/* ════════ ABOUT ════════ */}
      <V2About wrap={wrap} label={data.label} background="var(--v2-wash)" cardClass={CARD} cardsOnLeft />

      {/* Guides sit directly above the FAQ, as on the bespoke /for pages. */}
      <PageByline />
      <PageGuides />

      {/* ════════ FAQ — a plate per question ════════ */}
      <section id="faq" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto grid max-w-6xl items-start gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <div className="text-center lg:sticky lg:top-28 lg:text-left lg:[&_.text-center]:text-left lg:[&_.mx-auto]:mx-0">
            <SectionHead title="Frequently asked questions." center />
            <ForFaqIntro accent="var(--v2-accent-ink)" />
          </div>
          <div className="min-w-0"><PlateFaq items={faq} /></div>
        </div>
      </section>
    </>
  );
}
