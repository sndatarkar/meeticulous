// therapistSkin — the "quiet room" body for /for/therapists (design.skin 'therapist').
//   · hero: two armchairs under a lamp; pick a session and a private time
//   · services: speech bubbles · steps: a short conversation
//   · real impact: figures on lit lampshades · testimonials: armchairs
//   · with/without: crowded bubbles against one clear exchange
//   · pricing: appointment cards with a bookmark ribbon
//   · FAQ: the question is a bubble, the answer is the reply
// No hover lift. Colours only from --v2-* (ocean blue).

import { useState } from 'react';
import {
  ArrowRight, Check, X, Lock, Plus, Minus, Link2, CreditCard, Armchair,
  CalendarCheck, Wallet, ShieldCheck, BellRing, Video, NotebookPen, CalendarClock, FileCheck,
} from 'lucide-react';
import Reveal from '../../components/home/Reveal';
import { V2Integrations } from './v2Sections';
import { INK, ACCENT, CTA, WASH, LINE, SOFT, BORDER, SectionHead, ServiceLink, CreatePageCta, Answer, SkinTail } from './skinParts';

const SERVICE_ICONS = [CalendarCheck, Wallet, ShieldCheck, BellRing, Video, NotebookPen, CalendarClock, FileCheck];
const STEP_ICONS = [Link2, CreditCard, Armchair];
const CARD = `rounded-2xl ${BORDER}`;

/* The tail of a speech bubble; `right` flips it to the other speaker. */
function Tail({ color, right = false }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 28 18" className={`absolute top-full -mt-px h-[13px] w-5 ${right ? 'right-6 -scale-x-100' : 'left-6'}`} fill={color}>
      <path d="M0 0h26C24 9 15 16 3 18 7 12 6 5 0 0Z" />
    </svg>
  );
}

function Chair({ x, tone, seat }) {
  return (
    <g transform={`translate(${x} 58)`}>
      <path d="M10 82v8M58 82v8" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <rect x="8" width="52" height="66" rx="20" fill={tone} />
      <rect x="14" y="44" width="40" height="24" rx="10" fill={seat} />
      <rect y="34" width="17" height="50" rx="8.5" fill={tone} /><rect x="51" y="34" width="17" height="50" rx="8.5" fill={tone} />
      <rect x="6" y="64" width="56" height="20" rx="8" fill={tone} />
    </g>
  );
}

/* ── Hero: the room, then the session and time ── */
const TIMES = [{ t: '10:00', open: true }, { t: '11:30', open: false }, { t: '15:00', open: true }, { t: '18:00', open: true }];

export function QuietRoomMock({ mock }) {
  const [active, setActive] = useState(0);
  const [time, setTime] = useState('10:00');
  if (!mock) return null;
  const cur = mock.services[active];
  return (
    <div className="mx-auto w-full max-w-md overflow-hidden rounded-3xl bg-white text-[color:var(--v2-ink)]">
      <svg aria-hidden="true" viewBox="0 0 340 158" className="block w-full" fill="none" style={{ background: WASH }}>
        <path d="M150 46h40l46 102H104Z" fill={SOFT} />
        <path d="M170 0v24" stroke={INK} strokeWidth="3" /><path d="M156 24h28l12 24h-52Z" fill={ACCENT} />
        <Chair x={42} tone={CTA} seat={SOFT} /><Chair x={230} tone={INK} seat={SOFT} />
        <path d="M148 112h44M170 112v34M156 147h28" stroke={INK} strokeWidth="4" strokeLinecap="round" />
        <path d="M162 98h14v7a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5Z" fill={CTA} />
        <path d="M0 148h340v10H0Z" fill={SOFT} />
      </svg>
      <div className="p-5 sm:p-6">
        <div className="text-[16px] font-bold">{mock.brand}</div>
        <div className="text-[12.5px] text-black/60">{mock.tag}</div>
        <div className="mt-4 space-y-2">
          {mock.services.map((s, i) => (
            <button
              key={s.name} type="button" onClick={() => setActive(i)} aria-pressed={active === i}
              className="flex w-full items-center gap-3 rounded-lg px-4 py-2.5 text-left transition-colors" style={{ background: active === i ? SOFT : WASH }}
            >
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold">{s.name}</span>
                <span className="block text-[12px] text-black/65">{s.meta}</span>
              </span>
              <span className="text-[14px] font-extrabold">{s.price}</span>
              <span className="flex h-5 w-5 items-center justify-center rounded-full border-2" style={active === i ? { background: CTA, borderColor: CTA, color: 'var(--mt-white)' } : { borderColor: LINE }}>{active === i && <Check size={12} />}</span>
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-4 gap-2">
          {TIMES.map((s) => (
            <button
              key={s.t} type="button" disabled={!s.open} onClick={() => setTime(s.t)} aria-pressed={time === s.t}
              className={`rounded-full border-2 py-1.5 text-[12.5px] font-bold transition-colors ${s.open ? '' : 'cursor-not-allowed line-through'}`}
              style={!s.open ? { borderColor: 'transparent', background: 'color-mix(in srgb, var(--v2-ink) 5%, transparent)', color: 'var(--page-muted)' } : time === s.t ? { background: INK, borderColor: INK, color: 'var(--mt-white)' } : { borderColor: LINE }}
            >
              {s.t}
            </button>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between gap-3 rounded-full py-3 pl-5 pr-4 text-[13.5px] font-bold text-white" style={{ background: CTA }}>
          <span className="inline-flex items-center gap-2 whitespace-nowrap"><Lock size={14} /> {time} · {cur.price}</span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap">Book privately <ArrowRight size={14} /></span>
        </div>
      </div>
    </div>
  );
}

/* A lit table lamp with the figure on its shade. */
function Lamp({ children }) {
  return (
    <div className="relative mx-auto h-[112px] w-[121px]">
      <svg aria-hidden="true" viewBox="0 0 190 176" className="absolute inset-0 h-full w-full" fill="none">
        <ellipse cx="95" cy="70" rx="94" ry="68" fill="color-mix(in srgb, var(--v2-accent) 20%, transparent)" />
        <path d="M95 112v46M66 166q29-18 58 0Z" stroke={ACCENT} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill={ACCENT} />
        <path d="M52 26q43-10 86 0l28 82q-71 14-142 0Z" fill="var(--mt-white)" stroke={ACCENT} strokeWidth="4" strokeLinejoin="round" />
      </svg>
      <span className="absolute inset-x-0 top-[16px] flex h-[56px] items-center justify-center font-heading text-[19px] font-extrabold" style={{ color: INK }}>{children}</span>
    </div>
  );
}

/* Bookmark ribbon hanging into an appointment card. */
function Ribbon() {
  return <svg aria-hidden="true" viewBox="0 0 26 46" className="pointer-events-none absolute left-1/2 top-0 h-[32px] w-[18px] -translate-x-1/2" fill={CTA}><path d="M0 0h26v46L13 36 0 46Z" /></svg>;
}

/* Everyone talking at once, or two people taking turns. */
function Talk({ clear }) {
  const grey = 'color-mix(in srgb, var(--v2-ink) 10%, transparent)';
  return (
    <svg aria-hidden="true" viewBox="0 0 300 96" className="h-12 w-[150px] flex-shrink-0" fill="none">
      {clear ? (
        <>
          <path d="M14 6h128a12 12 0 0 1 12 12v20a12 12 0 0 1-12 12H34L18 60l2-10h-6A12 12 0 0 1 2 38V18A12 12 0 0 1 14 6Z" fill={SOFT} />
          <path d="M22 22h104M22 34h68" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <path d="M178 40h108a12 12 0 0 1 12 12v18a12 12 0 0 1-12 12h-6l2 10-16-10h-88a12 12 0 0 1-12-12V52a12 12 0 0 1 12-12Z" fill={CTA} />
          <path d="M206 61l8 8 15-16" stroke="var(--mt-white)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M242 61h34" stroke="var(--mt-white)" strokeWidth="4" strokeLinecap="round" />
        </>
      ) : [[4, 8, 96], [62, 26, 104], [132, 4, 92], [28, 52, 88], [106, 50, 110], [196, 34, 98]].map(([x, y, w]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
          <rect width={w} height="36" rx="12" fill={grey} stroke="color-mix(in srgb, var(--v2-ink) 30%, transparent)" strokeWidth="2" />
          <path d={`M14 14h${w - 32}M14 23h${w - 54}`} stroke="color-mix(in srgb, var(--v2-ink) 34%, transparent)" strokeWidth="3" strokeLinecap="round" />
        </g>
      ))}
    </svg>
  );
}

export default function TherapistSections({ data, wrap, Counter, routeStart }) {
  const { stats, flow, whatYouGet, beforeAfter, testimonials } = data;
  return (
    <>
      {/* ════════ SERVICES — speech bubbles ════════ */}
      <section className="px-5 py-12 sm:px-8 lg:py-16">
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title={whatYouGet.title} accent={whatYouGet.accent} lead={whatYouGet.lead} />
          <div className="mt-8 grid auto-rows-fr grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-4 lg:grid-cols-4">
            {whatYouGet.items.map((it, i) => {
              const Icon = SERVICE_ICONS[i % SERVICE_ICONS.length];
              const tone = i % 2 ? SOFT : WASH;
              return (
                <Reveal key={it.title} delay={(i % 4) * 0.05} className="h-full">
                  <ServiceLink to={routeStart} title={it.title} className="relative block h-full rounded-2xl p-4 transition-[filter] duration-200 hover:brightness-[0.97]" style={{ background: tone }}>
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white" style={{ color: CTA }}><Icon size={17} aria-hidden="true" /></span>
                    <h3 className="font-heading text-[15px] font-bold leading-snug" style={{ margin: '10px 0 0' }}>{it.title}</h3>
                    <p className="mt-1 text-[13px] leading-relaxed text-black/65">{it.desc}</p>
                    <Tail color={tone} right={i % 2 === 1} />
                  </ServiceLink>
                </Reveal>
              );
            })}
          </div>
          <CreatePageCta to={routeStart} />
        </div>
      </section>

      {/* ════════ STEPS — a short conversation ════════ */}
      <section className="px-5 py-12 sm:px-8 lg:py-16" style={{ background: WASH }}>
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title={flow.title} center />
          <ol className="mx-auto mt-8 max-w-2xl space-y-6" style={{ listStyle: 'none', marginBottom: 0, padding: 0 }}>
            {flow.steps.map((st, i) => {
              const Icon = STEP_ICONS[i % STEP_ICONS.length];
              const right = i % 2 === 1;
              return (
                <Reveal as="li" key={st.title} delay={i * 0.07} className={`flex ${right ? 'justify-end' : ''}`}>
                  <div className="relative flex w-[92%] items-start gap-3 rounded-2xl p-4 sm:w-[74%]" style={right ? { background: CTA, color: 'var(--mt-white)' } : { background: 'var(--mt-white)', color: INK }}>
                    <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full" style={right ? { background: 'var(--mt-white)', color: CTA } : { background: SOFT, color: INK }}><Icon size={17} aria-hidden="true" /></span>
                    <div>
                      <h3 className="font-heading text-[16px] font-bold leading-snug" style={{ margin: 0 }}>{st.title}</h3>
                      <p className={`mt-1 text-[13.5px] leading-relaxed ${right ? 'text-white/90' : 'text-black/65'}`}>{st.desc}</p>
                    </div>
                    <Tail color={right ? CTA : 'var(--mt-white)'} right={right} />
                  </div>
                </Reveal>
              );
            })}
          </ol>
        </div>
      </section>

      {/* ════════ INTEGRATIONS ════════ */}
      <V2Integrations wrap={wrap} cardClass={`${CARD} rounded-bl-sm`} lift={false} tight />

      {/* ════════ REAL IMPACT — lit lamps ════════ */}
      <section className="px-5 py-10 sm:px-8 lg:py-12" style={{ background: 'var(--v2-dark)' }}>
        <div className={`mx-auto grid ${wrap} grid-cols-2 gap-x-4 gap-y-7 lg:grid-cols-4`}>
          {stats.map((s) => (
            <Reveal key={s.label} className="text-center">
              <Lamp><Counter to={s.to} prefix={s.prefix || ''} suffix={s.suffix || ''} /></Lamp>
              <p className="mx-auto mt-2.5 max-w-[15rem] text-[13px] leading-snug text-white/80">{s.label}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ════════ TESTIMONIALS — armchairs ════════ */}
      <section className="px-5 py-12 sm:px-8 lg:py-16">
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title="Less admin," accent="more listening." lead="What hosts across professions say." center />
          <div className="mt-8 grid gap-x-7 gap-y-7 md:grid-cols-3">
            {testimonials.map((t, i) => {
              const tone = i % 2 ? INK : CTA;
              return (
                <Reveal key={t.name} delay={i * 0.06} className="h-full pb-4">
                  <figure className="relative flex h-full flex-col rounded-3xl px-7 pt-5" style={{ margin: 0, background: SOFT }}>
                    <blockquote className="flex-1 pb-4 text-center text-[14px] font-medium leading-relaxed" style={{ margin: 0, color: INK }}>“{t.quote}”</blockquote>
                    <figcaption className="mb-3.5 rounded-lg bg-white px-3 py-2.5 text-center">
                      <div className="text-[14px] font-bold" style={{ color: INK }}>{t.name}</div>
                      <div className="text-[12.5px] text-black/60">{t.role}</div>
                    </figcaption>
                    {/* arms and feet */}
                    <span aria-hidden="true" className="absolute -left-2 bottom-0 h-20 w-6 rounded-full" style={{ background: tone }} />
                    <span aria-hidden="true" className="absolute -right-2 bottom-0 h-20 w-6 rounded-full" style={{ background: tone }} />
                    <span aria-hidden="true" className="absolute -bottom-2 left-2.5 h-4 w-2 rounded-full" style={{ background: tone }} />
                    <span aria-hidden="true" className="absolute -bottom-2 right-2.5 h-4 w-2 rounded-full" style={{ background: tone }} />
                  </figure>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ════════ WITH / WITHOUT — crowded bubbles, one clear exchange ════════ */}
      <section className="px-5 py-12 sm:px-8 lg:py-16" style={{ background: WASH }}>
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title={beforeAfter.title} accent={beforeAfter.accent} lead={beforeAfter.lead} />
          <div className="mx-auto mt-8 grid gap-4 md:grid-cols-2">
            {[{ title: 'Without a booking link', list: beforeAfter.before, clear: false }, { title: 'With Meeticulous', list: beforeAfter.after, clear: true }].map((side, i) => (
              <Reveal key={side.title} delay={i * 0.08} className="h-full rounded-3xl border-2 bg-white p-5 sm:p-6" style={{ borderColor: side.clear ? CTA : LINE }}>
                <div className="flex items-center gap-4">
                  <Talk clear={side.clear} />
                  <h3 className="font-heading text-[18px] font-bold leading-snug" style={{ margin: 0, color: side.clear ? INK : 'var(--page-muted)' }}>{side.title}</h3>
                </div>
                <ul className="mt-4 space-y-2" style={{ listStyle: 'none', marginBottom: 0, paddingLeft: 0 }}>
                  {side.list.map((x) => (
                    <li key={x} className={`flex items-start gap-3 text-[14px] leading-relaxed ${side.clear ? 'text-black/80' : 'text-black/60'}`}>
                      {side.clear ? <Check size={17} aria-hidden="true" className="mt-0.5 flex-shrink-0" style={{ color: CTA }} /> : <X size={17} aria-hidden="true" className="mt-0.5 flex-shrink-0" />}
                      {x}
                    </li>
                  ))}
                </ul>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <SkinTail
        data={data} wrap={wrap} routeStart={routeStart} idPrefix="th" cardClass={CARD}
        PricingDecor={Ribbon} pricingClass={`${CARD} pt-11`} faqClass="space-y-2" tight
        renderFaq={(f, open, toggle, id) => (
          <>
            <h3 style={{ margin: 0 }}>
              <button type="button" onClick={toggle} aria-expanded={open} aria-controls={id} className="flex w-full items-center gap-4 rounded-2xl rounded-bl-sm px-5 py-3 text-left transition-colors duration-200" style={{ background: open ? SOFT : WASH }}>
                <span className="flex-1 font-heading text-[15px] font-bold" style={{ color: INK }}>{f.q}</span>
                <span aria-hidden="true" className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-white" style={{ color: CTA }}>{open ? <Minus size={15} /> : <Plus size={15} />}</span>
              </button>
            </h3>
            <Answer id={id} label={f.q} open={open}>
              <p className="ml-6 mt-2 rounded-2xl rounded-br-sm px-5 py-4 text-[14.5px] leading-relaxed text-white sm:ml-14 sm:px-6" style={{ background: CTA }}>{f.a}</p>
            </Answer>
          </>
        )}
      />
    </>
  );
}
