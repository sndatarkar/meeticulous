// yogaSkin — the "sunrise studio" body for /for/yoga-instructors.
//
// ProfessionLandingV2 renders these sections (everything between the hero and
// the footer) when a page's design sets `skin: 'yoga'`, and swaps the hero's
// generic booking card for <SunriseMock />. Same data and CTAs as the shared
// template; every component is drawn from the studio:
//   · hero: a sun that climbs its arc to the time you pick
//   · services: mats side by side, one end still rolled, a pose on each
//   · steps: three breathing circles on one flowing line
//   · integrations: river stones
//   · real impact: figures at the heart of a lotus
//   · testimonials: arched studio windows with a low sun
//   · with/without: a tangled line against an even breath
//   · pricing: arch-topped studio passes
//   · FAQ: a lotus that opens with the answer
// No hover lift anywhere. Colours only from --v2-* (forest and lime).

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, X, Link2, CreditCard, Flower2 } from 'lucide-react';
import Reveal from '../../components/home/Reveal';
import PageGuides from '../../components/common/PageGuides';
import PageByline from '../../components/common/PageByline';
import ForFaqIntro from '../../components/common/ForFaqIntro';
import { V2Integrations, V2Pricing, V2About } from './v2Sections';
import './yogaSkin.css';

const INK = 'var(--v2-ink)';
const ACCENT = 'var(--v2-accent)';
const CTA = 'var(--v2-accent-cta)';
const LINE = 'color-mix(in srgb, var(--v2-ink) 14%, transparent)';
const SOFT = 'color-mix(in srgb, var(--v2-accent) 22%, white)';
const BORDER = 'border-2 border-[color:color-mix(in_srgb,var(--v2-ink)_14%,transparent)]';
const STEP_ICONS = [Link2, CreditCard, Flower2];

function SectionHead({ title, accent, lead, center = false }) {
  return (
    <div className={`max-w-2xl ${center ? 'mx-auto text-center' : ''}`}>
      <h2 className="font-heading text-[clamp(1.7rem,3.3vw,2.4rem)] font-extrabold leading-tight tracking-[-0.02em]" style={{ color: INK }}>
        {title}{accent ? <> <span style={{ color: 'var(--v2-accent-ink)' }}>{accent}</span></> : null}
      </h2>
      {lead && <p className="mt-3 text-[15.5px] leading-relaxed text-black/60">{lead}</p>}
    </div>
  );
}

/* Line-drawn poses: a head and a few strokes each. */
const POSES = [
  { head: [32, 13], d: 'M32 20v20M32 25 19 39M32 25l13 14M12 52q20-18 40 0M18 52h28' }, // seated
  { head: [32, 17], d: 'M32 24v35M32 29Q10 24 31 3M32 29Q54 24 33 3M32 39l15 5-14 7' }, // tree
  { head: [23, 46], d: 'M8 56 34 20 54 56' }, // downward dog
  { head: [32, 13], d: 'M32 20v17M10 26h44M32 37l-14 5v14M32 37l22 19' }, // warrior
  { head: [48, 20], d: 'M6 54h28q13-2 12-27M45 36l6 18' }, // cobra
  { head: [8, 50], d: 'M14 50 33 31l14-1v24h7M16 55h18' }, // bridge
  { head: [9, 25], d: 'M34 33 18 56M34 33l16 23M34 33 15 26M23 29V8M23 29l-3 21' }, // triangle
  { head: [41, 19], d: 'M20 58 28 38 34 58M28 38q0-9 7-14M34 25Q38 8 55 10M34 26q10 5 3 14' }, // side stretch
];
function Pose({ i }) {
  const p = POSES[i % POSES.length];
  return (
    <svg aria-hidden="true" viewBox="0 0 64 64" className="h-14 w-14" fill="none" stroke={INK} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
      <path d={p.d} /><circle cx={p.head[0]} cy={p.head[1]} r="4.6" fill={ACCENT} stroke="none" />
    </svg>
  );
}

/* A lotus; petals fold together when closed. */
const PETAL = 'M32 10C42 22 42 38 32 50 22 38 22 22 32 10Z';
function Lotus({ open = true, className = 'h-9 w-9', fill = 'none' }) {
  const k = open ? 1 : 0.5; // closed: a three-petal bud
  return (
    <svg aria-hidden="true" viewBox="0 0 64 58" className={className} fill={fill} stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round">
      {[-68, 68, -36, 36, 0].map((a) => <path key={a} d={PETAL} className="yoga-petal" style={{ transform: `rotate(${a * k}deg)`, opacity: open || Math.abs(a) < 60 ? 1 : 0 }} />)}
    </svg>
  );
}

/* ── Hero: pick a class and a time; the sun climbs to that hour ── */
const TIMES = [{ t: '6:00', deg: 18, open: true }, { t: '7:00', deg: 42, open: true }, { t: '8:00', deg: 66, open: false }, { t: '17:00', deg: 138, open: true }, { t: '18:00', deg: 162, open: true }];

export function SunriseMock({ mock }) {
  const [active, setActive] = useState(0);
  const [time, setTime] = useState('7:00');
  if (!mock) return null;
  const cur = mock.services[active];
  return (
    <div className="mx-auto w-full max-w-md overflow-hidden rounded-3xl bg-white text-[color:var(--v2-ink)]">
      <div style={{ background: 'var(--v2-wash)' }}>
        <svg aria-hidden="true" viewBox="0 0 320 152" className="block w-full" fill="none">
          <path d="M50 140a110 110 0 0 1 220 0" stroke={LINE} strokeWidth="2" strokeDasharray="2 8" strokeLinecap="round" />
          <g className="yoga-sun" style={{ transform: `rotate(${TIMES.find((x) => x.t === time).deg}deg)` }}>
            <circle cx="50" cy="140" r="26" fill={SOFT} /><circle cx="50" cy="140" r="16" fill={ACCENT} />
          </g>
          <path d="M0 140q60-26 120-6t110-4 90 8v14H0Z" fill={INK} />
        </svg>
      </div>
      <div className="p-5 sm:p-6">
        <div className="text-[16px] font-bold">{mock.brand}</div>
        <div className="text-[12.5px] text-black/60">{mock.tag}</div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {mock.services.map((s, i) => (
            <button
              key={s.name} type="button" onClick={() => setActive(i)} aria-pressed={active === i}
              className="rounded-lg border-2 px-4 py-3 text-left transition-colors"
              style={active === i ? { borderColor: CTA, background: 'var(--v2-wash)' } : { borderColor: LINE }}
            >
              <span className="block text-[13.5px] font-semibold leading-snug">{s.name}</span>
              <span className="mt-0.5 block text-[12px] text-black/60">{s.meta}</span>
              <span className="mt-1.5 block text-[14px] font-extrabold">{s.price}</span>
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-5 gap-1.5">
          {TIMES.map((s) => (
            <button
              key={s.t} type="button" disabled={!s.open} onClick={() => setTime(s.t)} aria-pressed={time === s.t}
              className={`rounded-full py-2 text-[12px] font-bold transition-colors ${s.open ? '' : 'cursor-not-allowed line-through'}`}
              style={!s.open ? { background: 'rgba(0,0,0,0.05)', color: 'rgba(0,0,0,0.55)' } : time === s.t ? { background: INK, color: '#fff' } : { background: SOFT }}
            >
              {s.t}
            </button>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between gap-3 rounded-full py-3 pl-5 pr-4 text-[13.5px] font-bold text-white" style={{ background: CTA }}>
          <span className="truncate">{time} · {cur.price}</span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap">Book class <ArrowRight size={14} /></span>
        </div>
      </div>
    </div>
  );
}

/* The end of a mat that is still rolled up. */
function MatRoll({ tone }) {
  return (
    <span aria-hidden="true" className="absolute -left-1 -right-1 -top-3 flex h-7 items-center justify-end rounded-full" style={{ background: tone }}>
      <svg viewBox="0 0 28 28" className="h-7 w-7" fill="none" stroke="rgba(255,255,255,0.8)" strokeWidth="2" strokeLinecap="round">
        <path d="M14 14a2 2 0 0 1 3 2 4.5 4.5 0 0 1-8-1 7 7 0 0 1 12-5 9.5 9.5 0 0 1-3 13" />
      </svg>
    </span>
  );
}

/* Figure at the heart of a lotus. */
function LotusFigure({ children }) {
  return (
    <div className="relative mx-auto h-[150px] w-[210px]">
      <svg aria-hidden="true" viewBox="0 0 210 150" className="absolute inset-0 h-full w-full" fill="none" stroke={ACCENT} strokeWidth="2.5" strokeLinejoin="round">
        {[-84, 84, -56, 56, -28, 28, 0].map((a) => <path key={a} d="M105 4c17 17 20 36 14 56h-28c-6-20-3-39 14-56Z" transform={`rotate(${a} 105 102)`} fill="var(--v2-dark)" />)}
        <circle cx="105" cy="102" r="46" fill="var(--v2-dark)" />
      </svg>
      <span className="absolute inset-x-0 top-[56px] flex h-[92px] items-center justify-center font-heading text-[28px] font-extrabold text-white">{children}</span>
    </div>
  );
}

/* Lotus stamped at the top of a studio pass. */
function PassDecor() {
  return <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-7 -translate-x-1/2" style={{ color: CTA }}><Lotus className="h-11 w-12" fill="var(--v2-wash)" /></span>;
}

/* ── FAQ: the lotus opens with the answer ── */
function LotusFaq({ items }) {
  const [open, setOpen] = useState(-1);
  return (
    <div className="space-y-2.5">
      {items.map((f, i) => {
        const isOpen = open === i;
        return (
          <div key={f.q} className="rounded-3xl transition-colors duration-200" style={{ background: isOpen ? SOFT : 'var(--v2-wash)' }}>
            <h3 style={{ margin: 0 }}>
              <button type="button" onClick={() => setOpen(isOpen ? -1 : i)} aria-expanded={isOpen} aria-controls={`yoga-faq-${i}`} className="flex w-full items-center gap-4 rounded-3xl px-5 py-3 text-left sm:px-6">
                <span className="flex-1 font-heading text-[15.5px] font-bold" style={{ color: INK }}>{f.q}</span>
                <span className="flex-shrink-0" style={{ color: 'var(--v2-accent-ink)' }}><Lotus open={isOpen} /></span>
              </button>
            </h3>
            <div
              id={`yoga-faq-${i}`} role="region" aria-label={f.q} aria-hidden={!isOpen}
              className="grid motion-reduce:transition-none" style={{ gridTemplateRows: isOpen ? '1fr' : '0fr', transition: 'grid-template-rows 220ms var(--ease-out)' }}
            >
              <div className="overflow-hidden"><p className="px-5 pb-5 text-[14.5px] leading-relaxed text-black/70 sm:px-6">{f.a}</p></div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

const TANGLE = 'M0 40C50 40 60 8 92 20s-30 56-52 36 40-54 78-34-14 62-40 40 46-64 84-34-8 60-34 38 44-62 84-32-16 58-38 34 46-52 80-28 30 0 66 0';
const BREATH = 'M0 40q20-32 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0';

export default function YogaSections({ data, wrap, Counter, routeStart }) {
  const { stats, flow, whatYouGet, beforeAfter, testimonials, faq } = data;
  const mats = [CTA, INK, 'color-mix(in srgb, var(--v2-ink) 72%, var(--v2-accent))'];
  return (
    <div className="yoga-body">
      {/* ════════ SERVICES — mats side by side ════════ */}
      <section className="px-5 py-14 sm:px-8 lg:py-16">
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title={whatYouGet.title} accent={whatYouGet.accent} lead={whatYouGet.lead} />
          <div className="mt-11 grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:auto-rows-fr lg:grid-cols-4">
            {whatYouGet.items.map((it, i) => (
              <Reveal key={it.title} delay={(i % 4) * 0.05} className="h-full">
                <Link
                  to={routeStart} aria-label={`${it.title} — create your page`}
                  className="relative flex h-full flex-col rounded-b-md bg-[color:var(--v2-wash)] px-5 pb-8 pt-7 text-[color:var(--v2-ink)] transition-colors duration-200 hover:bg-[color:color-mix(in_srgb,var(--v2-accent)_22%,white)] hover:no-underline"
                >
                  <MatRoll tone={mats[i % 3]} />
                  <Pose i={i} />
                  <h3 className="font-heading text-[16px] font-bold leading-snug" style={{ margin: '12px 0 0' }}>{it.title}</h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-black/65">{it.desc}</p>
                  {/* stitched foot of the mat */}
                  <span aria-hidden="true" className="absolute inset-x-5 bottom-4 border-t-2 border-dashed" style={{ borderColor: LINE }} />
                </Link>
              </Reveal>
            ))}
          </div>
          <Reveal delay={0.1} className="mt-9 text-center">
            <Link to={routeStart} className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white hover:no-underline" style={{ background: CTA }}>
              Create your page <ArrowRight size={16} />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ════════ STEPS — inhale, hold, exhale ════════ */}
      <section className="px-5 py-14 sm:px-8 lg:py-16" style={{ background: 'var(--v2-wash)' }}>
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title={flow.title} center />
          <div className="relative mx-auto mt-10 max-w-5xl">
            <svg aria-hidden="true" viewBox="0 0 600 40" preserveAspectRatio="none" className="absolute inset-x-0 top-[32px] hidden h-10 w-full md:block" fill="none">
              <path d="M0 20Q50-14 100 20T200 20 300 20 400 20 500 20 600 20" stroke={CTA} strokeWidth="3" vectorEffect="non-scaling-stroke" />
            </svg>
            <svg aria-hidden="true" viewBox="0 0 40 600" preserveAspectRatio="none" className="absolute left-[28px] top-0 h-[calc(100%-6rem)] w-10 md:hidden" fill="none">
              <path d="M20 0Q-14 50 20 100T20 200 20 300 20 400 20 500 20 600" stroke={CTA} strokeWidth="3" vectorEffect="non-scaling-stroke" />
            </svg>
            <ol className="relative grid gap-9 md:grid-cols-3 md:gap-8" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {flow.steps.map((st, i) => {
                const Icon = STEP_ICONS[i % STEP_ICONS.length];
                return (
                  <Reveal as="li" key={st.title} delay={i * 0.07} className="flex items-start gap-5 md:flex-col md:gap-4 md:items-center md:text-center">
                    {/* the breath: rings open, fill, then let go */}
                    <span className="flex h-24 w-24 flex-shrink-0 items-center justify-center rounded-full md:h-[104px] md:w-[104px]" style={{ background: i === 1 ? CTA : SOFT }}>
                      <span className="flex h-[74%] w-[74%] items-center justify-center rounded-full" style={{ background: i === 1 ? INK : '#fff', color: i === 1 ? '#fff' : INK }}>
                        <Icon size={28} aria-hidden="true" />
                      </span>
                    </span>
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

      {/* ════════ INTEGRATIONS — river stones ════════ */}
      <V2Integrations wrap={wrap} cardClass={`yoga-stone ${BORDER} px-6 py-5`} lift={false} />

      {/* ════════ REAL IMPACT — lotus figures ════════ */}
      <section className="px-5 py-12 sm:px-8 lg:py-14" style={{ background: 'var(--v2-dark)' }}>
        <div className={`mx-auto grid ${wrap} grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6`}>
          {stats.map((s) => (
            <Reveal key={s.label} className="text-center">
              <LotusFigure><Counter to={s.to} prefix={s.prefix || ''} suffix={s.suffix || ''} /></LotusFigure>
              <p className="mx-auto mt-3 max-w-[15rem] text-[13.5px] leading-snug text-white/80">{s.label}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ════════ TESTIMONIALS — studio windows ════════ */}
      <section className="px-5 py-14 sm:px-8 lg:py-16">
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title="Fewer messages," accent="more mat time." lead="What hosts across professions say." center />
          <div className="mt-9 grid gap-6 md:grid-cols-3">
            {testimonials.map((t, i) => (
              <Reveal key={t.name} delay={i * 0.06} className="h-full">
                <figure className={`yoga-arch mx-auto flex h-full max-w-sm flex-col overflow-hidden bg-white ${BORDER}`} style={{ margin: '0 auto' }}>
                  <svg aria-hidden="true" viewBox="0 0 300 170" preserveAspectRatio="xMidYMax slice" className="block h-[144px] w-full flex-shrink-0" style={{ background: 'var(--v2-wash)' }} fill="none">
                    <circle cx={[110, 150, 190][i % 3]} cy="122" r="48" fill={SOFT} />
                    <circle cx={[110, 150, 190][i % 3]} cy="122" r="30" fill={ACCENT} />
                    <path d="M0 136q70-30 150-6t150-8v48H0Z" fill="color-mix(in srgb, var(--v2-ink) 72%, var(--v2-accent))" />
                    <path d="M0 152q90-20 170-2t130-4v24H0Z" fill={INK} />
                    <path d="M150 0v170" stroke="#fff" strokeWidth="5" />
                  </svg>
                  <blockquote className="flex-1 px-6 pt-5 text-center text-[15.5px] font-medium leading-relaxed" style={{ margin: 0, color: INK }}>“{t.quote}”</blockquote>
                  <figcaption className="px-6 pb-6 pt-4 text-center">
                    <div className="text-[14px] font-bold" style={{ color: INK }}>{t.name}</div>
                    <div className="text-[12.5px] text-black/60">{t.role}</div>
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ════════ WITH / WITHOUT — tangled line, even breath ════════ */}
      <section className="px-5 py-14 sm:px-8 lg:py-16" style={{ background: 'var(--v2-wash)' }}>
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title={beforeAfter.title} accent={beforeAfter.accent} lead={beforeAfter.lead} />
          <div className="mt-9 grid gap-5 md:grid-cols-2">
            {[{ title: 'Without a booking link', list: beforeAfter.before, calm: false }, { title: 'With Meeticulous', list: beforeAfter.after, calm: true }].map((side, i) => (
              <Reveal key={side.title} delay={i * 0.08} className="h-full rounded-3xl border-2 bg-white p-6 sm:p-7" style={{ borderColor: side.calm ? CTA : LINE }}>
                <svg aria-hidden="true" viewBox="0 0 320 80" preserveAspectRatio="xMinYMid meet" className="h-12 w-full" fill="none" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d={side.calm ? BREATH : TANGLE} stroke={side.calm ? CTA : 'rgba(0,0,0,0.32)'} />
                </svg>
                <h3 className="font-heading text-[19px] font-bold" style={{ margin: '12px 0 0', color: side.calm ? INK : 'rgba(0,0,0,0.65)' }}>{side.title}</h3>
                <ul className="mt-4 space-y-2.5" style={{ listStyle: 'none', marginBottom: 0, paddingLeft: 0 }}>
                  {side.list.map((x) => (
                    <li key={x} className={`flex items-start gap-3 text-[14.5px] leading-relaxed ${side.calm ? 'text-black/80' : 'text-black/60'}`}>
                      <span aria-hidden="true" className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full" style={side.calm ? { background: CTA, color: '#fff' } : { background: 'rgba(0,0,0,0.07)' }}>
                        {side.calm ? <Check size={13} /> : <X size={13} />}
                      </span>
                      {x}
                    </li>
                  ))}
                </ul>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ════════ PRICING — arch-topped studio passes ════════ */}
      <V2Pricing routeStart={routeStart} Decor={PassDecor} decorFeatured cardClass={`yoga-pass ${BORDER} pt-20`} lift={false} />

      {/* ════════ ABOUT ════════ */}
      <V2About wrap={wrap} label={data.label} background="var(--v2-wash)" cardClass={`rounded-2xl ${BORDER}`} cardsOnLeft />

      {/* Guides sit directly above the FAQ, as on the bespoke /for pages. */}
      <PageByline />
      <PageGuides />

      {/* ════════ FAQ — a lotus per question ════════ */}
      <section id="faq" className="px-5 py-14 sm:px-8 lg:py-16">
        <div className="mx-auto grid max-w-6xl items-start gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <div className="text-center lg:sticky lg:top-28 lg:text-left lg:[&_.text-center]:text-left lg:[&_.mx-auto]:mx-0">
            <SectionHead title="Frequently asked questions." center />
            <ForFaqIntro accent="var(--v2-accent-ink)" />
          </div>
          <div className="min-w-0"><LotusFaq items={faq} /></div>
        </div>
      </section>
    </div>
  );
}
