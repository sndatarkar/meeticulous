// eventSkin — the "celebration" body for /for/events (design.skin 'event').
//   · hero: an invitation rising from its envelope, bunting above
//   · services: place cards · steps: a string of festoon lights
//   · real impact: table-number stands · testimonials: an open guest book
//   · with/without: a scattered seating plan against a set one
//   · pricing: event passes with a tear-off stub · FAQ: envelopes that open
// No hover lift. Colours only from --v2-* (celebration purple).

import { useState } from 'react';
import {
  ArrowRight, Check, X, Mail, MailOpen, Link2, CreditCard, PartyPopper,
  CakeSlice, Flower2, Music, Lightbulb, Gem, Gift, UtensilsCrossed, Camera,
} from 'lucide-react';
import Reveal from '../../components/home/Reveal';
import { V2Integrations } from './v2Sections';
import { INK, ACCENT, CTA, WASH, LINE, SOFT, BORDER, SectionHead, ServiceLink, CreatePageCta, Answer, SkinTail } from './skinParts';

const SERVICE_ICONS = [CakeSlice, Flower2, Music, Lightbulb, Gem, Gift, UtensilsCrossed, Camera];
const STEP_ICONS = [Link2, CreditCard, PartyPopper];
const CARD = `rounded-2xl ${BORDER}`;

/* Flags on a sagging string. */
function Bunting({ className = '' }) {
  const tones = [ACCENT, 'var(--mt-white)', SOFT];
  return (
    <svg aria-hidden="true" viewBox="0 0 440 62" className={className} fill="none">
      <path d="M0 4q220 62 440 0" stroke="var(--mt-white)" strokeWidth="2.5" />
      {Array.from({ length: 11 }, (_, i) => {
        const x = 20 + i * 40;
        const y = 4 + 31 * (1 - ((x - 220) / 220) ** 2);
        return <path key={x} d={`M${x - 14} ${y - 1}h28L${x} ${y + 27}Z`} fill={tones[i % 3]} stroke={tones[i % 3]} strokeWidth="3" strokeLinejoin="round" />;
      })}
    </svg>
  );
}

/* ── Hero: the invitation ── */
const DATES = [{ d: '12 Feb', open: true }, { d: '13 Feb', open: false }, { d: '14 Feb', open: true }, { d: '20 Feb', open: true }];

export function InvitationMock({ mock }) {
  const [active, setActive] = useState(0);
  const [date, setDate] = useState('14 Feb');
  if (!mock) return null;
  const cur = mock.services[active];
  return (
    <div className="mx-auto w-full max-w-md text-[color:var(--v2-ink)]">
      <Bunting className="block w-full" />
      <div className="relative mx-6 -mb-24 mt-3 rounded-2xl bg-white px-5 pb-32 pt-5 sm:px-6">
        <div className="text-center">
          <div className="text-[17px] font-bold">{mock.brand}</div>
          <div className="text-[12.5px] text-black/60">{mock.tag}</div>
          <span aria-hidden="true" className="mx-auto mt-3 flex w-40 items-center gap-3" style={{ color: ACCENT }}><span className="h-0.5 flex-1 bg-current" /><Flower2 size={16} /><span className="h-0.5 flex-1 bg-current" /></span>
        </div>
        <div className="mt-4 space-y-2">
          {mock.services.map((s, i) => (
            <button
              key={s.name} type="button" onClick={() => setActive(i)} aria-pressed={active === i}
              className="flex w-full items-center justify-between gap-3 rounded-lg border-2 px-4 py-2.5 text-left transition-colors" style={active === i ? { borderColor: CTA, background: WASH } : { borderColor: LINE }}
            >
              <span><span className="block text-[13.5px] font-semibold">{s.name}</span><span className="block text-[12px] text-black/60">{s.meta}</span></span>
              <span className="text-[14px] font-extrabold">{s.price}</span>
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-4 gap-1.5">
          {DATES.map((s) => (
            <button
              key={s.d} type="button" disabled={!s.open} onClick={() => setDate(s.d)} aria-pressed={date === s.d}
              className={`rounded-full py-2 text-[12px] font-bold transition-colors ${s.open ? '' : 'cursor-not-allowed line-through'}`}
              style={!s.open ? { background: 'color-mix(in srgb, var(--v2-ink) 5%, transparent)', color: 'var(--page-muted)' } : date === s.d ? { background: INK, color: 'var(--mt-white)' } : { background: SOFT }}
            >
              {s.d}
            </button>
          ))}
        </div>
      </div>
      {/* the envelope it came in */}
      <div className="relative h-[136px]">
        <svg aria-hidden="true" viewBox="0 0 440 136" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" fill="none">
          <path d="M0 8q0-8 8-4l200 56q12 4 24 0L432 4q8-4 8 4v112q0 16-16 16H16q-16 0-16-16Z" fill={CTA} />
        </svg>
        <div className="absolute inset-x-6 bottom-5 flex items-center justify-between text-[14px] font-bold text-white">
          <span>{date} · {cur.price}</span>
          <span className="inline-flex items-center gap-1">Reserve <ArrowRight size={15} /></span>
        </div>
      </div>
    </div>
  );
}

/* Festoon bulb with its glow. */
function Bulb({ icon: Icon }) {
  return (
    <span className="relative flex flex-shrink-0 flex-col items-center">
      <span aria-hidden="true" className="h-5 w-6 rounded-t-lg" style={{ background: INK }} />
      <span className="-mt-1 flex h-[88px] w-[88px] items-center justify-center rounded-full border-[10px]" style={{ background: 'var(--mt-white)', borderColor: SOFT, color: CTA }}><Icon size={28} aria-hidden="true" /></span>
    </span>
  );
}

/* Seats around three tables: set neatly, or not at all. */
function Seating({ set }) {
  const tables = set ? [[56, 48], [160, 48], [264, 48]] : [[50, 38], [112, 62], [236, 42]];
  const stray = [[14, 22], [92, 14], [150, 28], [168, 84], [196, 16], [290, 78], [306, 26], [26, 82], [204, 74], [272, 10], [138, 8], [70, 90]];
  const seat = set ? CTA : 'color-mix(in srgb, var(--v2-ink) 32%, transparent)';
  return (
    <svg aria-hidden="true" viewBox="0 0 320 96" className="h-24 w-full max-w-[320px]">
      {tables.map(([x, y]) => <circle key={x} cx={x} cy={y} r="22" fill={set ? SOFT : 'color-mix(in srgb, var(--v2-ink) 10%, transparent)'} stroke={set ? CTA : 'color-mix(in srgb, var(--v2-ink) 28%, transparent)'} strokeWidth="2.5" />)}
      {set
        ? tables.flatMap(([x, y]) => Array.from({ length: 8 }, (_, n) => { const a = (n * Math.PI) / 4; return <circle key={`${x}-${n}`} cx={x + 36 * Math.cos(a)} cy={y + 36 * Math.sin(a)} r="6" fill={seat} />; }))
        : stray.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="6" fill={seat} />)}
    </svg>
  );
}

/* Tear-off stub of a pass: perforation plus two punched notches. */
function StubDecor() {
  const notch = 'absolute top-[42px] h-6 w-6 rounded-full border-2 bg-white';
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0">
      <PartyPopper size={22} className="absolute left-1/2 top-4 -translate-x-1/2" style={{ color: CTA }} />
      <span className="absolute inset-x-5 top-[53px] border-t-2 border-dashed" style={{ borderColor: LINE }} />
      <span className={`${notch} -left-[13px]`} style={{ borderColor: LINE, clipPath: 'inset(0 0 0 11px)' }} />
      <span className={`${notch} -right-[13px]`} style={{ borderColor: LINE, clipPath: 'inset(0 11px 0 0)' }} />
    </span>
  );
}

export default function EventSections({ data, wrap, Counter, routeStart }) {
  const { stats, flow, whatYouGet, beforeAfter, testimonials } = data;
  return (
    <>
      {/* ════════ SERVICES — place cards ════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28">
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title={whatYouGet.title} accent={whatYouGet.accent} lead={whatYouGet.lead} />
          <div className="mt-12 grid gap-x-5 gap-y-9 sm:auto-rows-fr sm:grid-cols-2 lg:grid-cols-4">
            {whatYouGet.items.map((it, i) => {
              const Icon = SERVICE_ICONS[i % SERVICE_ICONS.length];
              return (
                <Reveal key={it.title} delay={(i % 4) * 0.05} className="flex h-full flex-col">
                  {/* the back of the folded card */}
                  <span aria-hidden="true" className="block h-5" style={{ background: SOFT, clipPath: 'polygon(7% 0, 93% 0, 100% 100%, 0 100%)' }} />
                  <ServiceLink to={routeStart} title={it.title} className={`flex flex-1 flex-col items-center rounded-b-lg bg-white px-5 pb-7 pt-6 text-center transition-colors duration-200 hover:bg-[color:var(--v2-wash)] ${BORDER}`}>
                    <span aria-hidden="true" className="flex w-full items-center gap-3" style={{ color: CTA }}><span className="h-0.5 flex-1" style={{ background: LINE }} /><Icon size={28} /><span className="h-0.5 flex-1" style={{ background: LINE }} /></span>
                    <h3 className="font-heading text-[16px] font-bold leading-snug" style={{ margin: '16px 0 0' }}>{it.title}</h3>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-black/60">{it.desc}</p>
                  </ServiceLink>
                </Reveal>
              );
            })}
          </div>
          <CreatePageCta to={routeStart} />
        </div>
      </section>

      {/* ════════ STEPS — festoon lights ════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: WASH }}>
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title={flow.title} center />
          <div className="relative mx-auto mt-12 max-w-5xl">
            <svg aria-hidden="true" viewBox="0 0 600 44" preserveAspectRatio="none" className="absolute inset-x-0 top-0 hidden h-11 w-full md:block" fill="none">
              <path d="M0 2q100 76 200 0 100 76 200 0 100 76 200 0" stroke={INK} strokeWidth="3" vectorEffect="non-scaling-stroke" />
            </svg>
            <span aria-hidden="true" className="absolute bottom-24 left-[42px] top-0 w-[3px] md:hidden" style={{ background: INK }} />
            <ol className="relative grid gap-10 md:grid-cols-3 md:gap-8 md:pt-9" style={{ listStyle: 'none', margin: 0, paddingLeft: 0, paddingBottom: 0 }}>
              {flow.steps.map((st, i) => (
                <Reveal as="li" key={st.title} delay={i * 0.07} className="flex items-start gap-5 md:flex-col md:items-center md:text-center">
                  <Bulb icon={STEP_ICONS[i % STEP_ICONS.length]} />
                  <div className="pt-5 md:pt-0">
                    <h3 className="font-heading text-[18px] font-bold leading-snug" style={{ margin: 0, color: INK }}>{st.title}</h3>
                    <p className="mt-2 max-w-xs text-[14px] leading-relaxed text-black/65">{st.desc}</p>
                  </div>
                </Reveal>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* ════════ INTEGRATIONS ════════ */}
      <V2Integrations wrap={wrap} cardClass={`${CARD} border-double border-4`} lift={false} />

      {/* ════════ REAL IMPACT — table numbers ════════ */}
      <section className="px-5 py-16 sm:px-8 lg:py-20" style={{ background: 'var(--v2-dark)' }}>
        <div className={`mx-auto grid ${wrap} grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6`}>
          {stats.map((s) => (
            <Reveal key={s.label} className="flex flex-col items-center text-center">
              <span className="flex h-[158px] w-[136px] rounded-lg bg-white p-1.5">
                <span className={`flex h-full w-full flex-col items-center justify-center gap-2 whitespace-nowrap rounded-md border-2 font-heading font-extrabold ${`${s.prefix || ''}${s.to}${s.suffix || ''}`.length > 7 ? 'text-lg' : 'text-2xl'}`} style={{ borderColor: ACCENT, color: INK }}><Flower2 size={22} aria-hidden="true" style={{ color: CTA }} /><Counter to={s.to} prefix={s.prefix || ''} suffix={s.suffix || ''} /></span>
              </span>
              {/* a slotted wooden block holds the card */}
              <span aria-hidden="true" className="-mt-1.5 h-5 w-[88px] rounded-full" style={{ background: ACCENT }} />
              <p className="mt-5 max-w-[15rem] text-[13.5px] leading-snug text-white/80">{s.label}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ════════ TESTIMONIALS — the guest book ════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28">
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title="Fewer calls," accent="more celebrations." lead="What hosts across professions say." center />
          <div className="relative mt-12 rounded-2xl p-3 sm:p-4" style={{ background: INK }}>
            <svg aria-hidden="true" viewBox="0 0 26 60" className="absolute -bottom-9 right-14 h-[60px] w-[26px]" fill={ACCENT}><path d="M0 0h26v60L13 49 0 60Z" /></svg>
            <div className="relative grid overflow-hidden rounded-lg bg-white md:grid-cols-3">
              {testimonials.map((t, i) => (
                <Reveal key={t.name} delay={i * 0.06} className={`h-full ${i ? 'border-t-2 border-dashed md:border-l-2 md:border-t-0' : ''}`} style={{ borderColor: LINE }}>
                  <figure className="flex h-full flex-col p-7 sm:p-8" style={{ margin: 0 }}>
                    <Flower2 size={22} aria-hidden="true" style={{ color: CTA }} />
                    <blockquote className="mt-4 flex-1 text-[15.5px] font-medium leading-relaxed" style={{ marginLeft: 0, marginRight: 0, marginBottom: 0, color: INK }}>“{t.quote}”</blockquote>
                    <figcaption className="mt-6 border-t-2 pt-4" style={{ borderColor: ACCENT }}>
                      <div className="text-[14px] font-bold" style={{ color: INK }}>{t.name}</div>
                      <div className="text-[12.5px] text-black/60">{t.role}</div>
                    </figcaption>
                  </figure>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ════════ WITH / WITHOUT — the seating plan ════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: WASH }}>
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title={beforeAfter.title} accent={beforeAfter.accent} lead={beforeAfter.lead} />
          <div className="mt-12 grid gap-5 md:grid-cols-2">
            {[{ title: 'Without a booking link', list: beforeAfter.before, set: false }, { title: 'With Meeticulous', list: beforeAfter.after, set: true }].map((side, i) => (
              <Reveal key={side.title} delay={i * 0.08} className="h-full rounded-3xl border-2 bg-white p-7 sm:p-8" style={{ borderColor: side.set ? CTA : LINE }}>
                <Seating set={side.set} />
                <h3 className="font-heading text-[19px] font-bold" style={{ margin: '20px 0 0', color: side.set ? INK : 'var(--page-muted)' }}>{side.title}</h3>
                <ul className="mt-5 space-y-3.5" style={{ listStyle: 'none', marginBottom: 0, paddingLeft: 0 }}>
                  {side.list.map((x) => (
                    <li key={x} className={`flex items-start gap-3 text-[14.5px] leading-relaxed ${side.set ? 'text-black/80' : 'text-black/60'}`}>
                      {side.set ? <Check size={17} aria-hidden="true" className="mt-0.5 flex-shrink-0" style={{ color: CTA }} /> : <X size={17} aria-hidden="true" className="mt-0.5 flex-shrink-0" />}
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
        data={data} wrap={wrap} routeStart={routeStart} idPrefix="ev" cardClass={CARD}
        PricingDecor={StubDecor} pricingClass={`${CARD} pt-20`}
        renderFaq={(f, open, toggle, id) => (
          <div className="rounded-lg border-2 transition-colors duration-200" style={{ borderColor: open ? CTA : LINE, background: open ? WASH : 'var(--mt-white)' }}>
            <h3 style={{ margin: 0 }}>
              <button type="button" onClick={toggle} aria-expanded={open} aria-controls={id} className="flex w-full items-center gap-4 rounded-lg px-5 py-4 text-left">
                <span aria-hidden="true" className="flex-shrink-0" style={{ color: CTA }}>{open ? <MailOpen size={28} /> : <Mail size={28} />}</span>
                <span className="flex-1 font-heading text-[15.5px] font-bold" style={{ color: INK }}>{f.q}</span>
              </button>
            </h3>
            <Answer id={id} label={f.q} open={open}><p className="pb-5 pl-16 pr-5 text-[14.5px] leading-relaxed text-black/70">{f.a}</p></Answer>
          </div>
        )}
      />
    </>
  );
}
