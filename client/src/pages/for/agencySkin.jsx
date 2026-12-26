// agencySkin — the "studio board" body for /for/agencies (design.skin 'agency').
//   · hero: a three-column board; the call you pick moves its card across
//   · services: sticky notes · steps: artboards joined by connectors
//   · real impact: colour swatches · testimonials: comment pins on a canvas
//   · with/without: a long email thread against one tidy card
//   · pricing: selected artboards · FAQ: a layers panel
// No hover lift. Colours only from --v2-* (deep cyan).

import { Fragment, useState } from 'react';
import {
  ArrowRight, ArrowDown, Check, X, Layers, ChevronRight, Link2, CreditCard, Presentation,
  CalendarCheck, Wallet, BellRing, Target, CalendarClock, Video, FileCheck, ShieldCheck,
} from 'lucide-react';
import Reveal from '../../components/home/Reveal';
import { V2Integrations } from './v2Sections';
import { INK, ACCENT, CTA, WASH, LINE, SOFT, BORDER, SectionHead, ServiceLink, CreatePageCta, Answer, SkinTail } from './skinParts';

const SERVICE_ICONS = [CalendarCheck, Wallet, BellRing, Target, CalendarClock, Video, FileCheck, ShieldCheck];
const STEP_ICONS = [Link2, CreditCard, Presentation];
const CARD = `rounded-2xl ${BORDER}`;
const MID = 'color-mix(in srgb, var(--v2-accent) 38%, white)';
const DOTS = { backgroundImage: 'radial-gradient(color-mix(in srgb, var(--v2-ink) 18%, transparent) 1.4px, transparent 1.6px)', backgroundSize: '22px 22px' };

/* ── Hero: the board ── */
const COLUMNS = ['Enquiry', 'Booked', 'Paid'];
const TIMES = [{ t: '11:00', open: true }, { t: '12:30', open: false }, { t: '15:00', open: true }, { t: '16:30', open: true }];

export function StudioBoardMock({ mock }) {
  const [active, setActive] = useState(0);
  const [time, setTime] = useState('11:00');
  if (!mock) return null;
  const cur = mock.services[active];
  const column = active + 1; // a free call is booked; a paid session is booked and paid
  return (
    <div className="mx-auto w-full max-w-md rounded-2xl bg-white p-5 text-[color:var(--v2-ink)] sm:p-6">
      <div className="text-[16px] font-bold">{mock.brand}</div>
      <div className="text-[12.5px] text-black/60">{mock.tag}</div>

      <div className="relative mt-4 grid grid-cols-3 gap-2">
        {COLUMNS.map((c, i) => (
          <div key={c} className="h-[136px] rounded-md p-2.5" style={{ background: WASH }}>
            <div className="flex items-center gap-1.5 text-[12px] font-bold"><span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: [MID, ACCENT, CTA][i] }} />{c}</div>
            <span aria-hidden="true" className="mt-[74px] block h-6 rounded-full" style={{ background: SOFT }} />
          </div>
        ))}
        {/* the card that moves */}
        <div
          className="absolute left-0 top-9 px-1.5 motion-reduce:transition-none"
          style={{ width: 'calc((100% - 16px) / 3)', transform: `translateX(calc(${column} * (100% + 8px)))`, transition: 'transform var(--dur-slow, 360ms) var(--ease-out)' }}
        >
          <div className="rounded-md border-2 bg-white px-2 py-2" style={{ borderColor: CTA }}>
            <div className="truncate text-[11.5px] font-bold leading-tight">{active ? 'Strategy' : 'Discovery'}</div>
            <div className="mt-0.5 text-[11.5px] text-black/65">{time}</div>
          </div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {mock.services.map((s, i) => (
          <button
            key={s.name} type="button" onClick={() => setActive(i)} aria-pressed={active === i}
            className="rounded-md border-2 px-3.5 py-2.5 text-left transition-colors" style={active === i ? { borderColor: CTA, background: WASH } : { borderColor: LINE }}
          >
            <span className="block text-[13px] font-semibold leading-snug">{s.name}</span>
            <span className="block text-[12px] text-black/60">{s.meta}</span>
            <span className="mt-1 block text-[14px] font-extrabold">{s.price}</span>
          </button>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-4 gap-1.5">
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
      <div className="mt-4 flex items-center justify-between rounded-full py-3 pl-5 pr-4 text-[13.5px] font-bold text-white" style={{ background: CTA }}>
        <span>{time} · {cur.price}</span>
        <span className="inline-flex items-center gap-1">Book call <ArrowRight size={14} /></span>
      </div>
    </div>
  );
}

/* Selection handles on the corners of an artboard. */
function Handles() {
  const h = 'absolute h-3 w-3 border-2 bg-white';
  return (
    <span aria-hidden="true" className="pointer-events-none">
      {['-left-[7px] -top-[7px]', '-right-[7px] -top-[7px]', '-bottom-[7px] -left-[7px]', '-bottom-[7px] -right-[7px]'].map((c) => <span key={c} className={`${h} ${c}`} style={{ borderColor: CTA, borderRadius: 3 }} />)}
    </span>
  );
}

/* A thread nobody can follow, or one card. */
function Inbox({ tidy }) {
  if (tidy) {
    return (
      <div aria-hidden="true" className="flex h-32 items-center">
        <div className="flex w-full max-w-[280px] items-center gap-3 rounded-lg px-4 py-4 text-white" style={{ background: CTA }}>
          <CalendarCheck size={26} /><span className="flex-1 text-[14px] font-bold">Discovery call, 11:00</span><Check size={20} strokeWidth={3} />
        </div>
      </div>
    );
  }
  return (
    <div aria-hidden="true" className="h-32 space-y-1.5 text-[12px] font-semibold text-black/55">
      {['Does Thursday work?', 'Re: Does Thursday work?', 'Re: Re: Friday instead?', 'Re: Re: Re: Who’s joining?'].map((t, i) => (
        <div key={t} className="truncate rounded-full border-2 px-3 py-[3px]" style={{ marginLeft: i * 18, maxWidth: 250, borderColor: 'rgba(0,0,0,0.16)', background: 'rgba(0,0,0,0.04)' }}>{t}</div>
      ))}
    </div>
  );
}

export default function AgencySections({ data, wrap, Counter, routeStart }) {
  const { stats, flow, whatYouGet, beforeAfter, testimonials } = data;
  const notes = [SOFT, MID, WASH, 'color-mix(in srgb, var(--v2-accent) 28%, white)'];
  const swatches = [{ bg: ACCENT, fg: INK }, { bg: CTA, fg: '#fff' }, { bg: MID, fg: INK }, { bg: 'color-mix(in srgb, var(--v2-accent-cta) 55%, var(--v2-ink))', fg: '#fff' }];
  return (
    <>
      {/* ════════ SERVICES — sticky notes ════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28">
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title={whatYouGet.title} accent={whatYouGet.accent} lead={whatYouGet.lead} />
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:auto-rows-fr lg:grid-cols-4">
            {whatYouGet.items.map((it, i) => {
              const Icon = SERVICE_ICONS[i % SERVICE_ICONS.length];
              return (
                <Reveal key={it.title} delay={(i % 4) * 0.05} className={`h-full ${['-rotate-1', 'rotate-1', 'rotate-0', '-rotate-1'][i % 4]}`}>
                  <ServiceLink to={routeStart} title={it.title} className="relative block h-full min-h-[228px] overflow-hidden rounded-md p-6 pb-10 transition-[filter] duration-200 hover:brightness-[0.97]" style={{ background: notes[(i + (i > 3 ? 1 : 0)) % 4] }}>
                    <Icon size={26} aria-hidden="true" style={{ color: 'color-mix(in srgb, var(--v2-accent-cta) 70%, var(--v2-ink))' }} />
                    <h3 className="font-heading text-[16.5px] font-bold leading-snug" style={{ margin: '16px 0 0' }}>{it.title}</h3>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-black/70">{it.desc}</p>
                    {/* the corner that never sticks */}
                    <span aria-hidden="true" className="absolute bottom-0 right-0 h-9 w-9 bg-white" style={{ clipPath: 'polygon(100% 0, 100% 100%, 0 100%)' }} />
                    <span aria-hidden="true" className="absolute bottom-0 right-0 h-9 w-9" style={{ clipPath: 'polygon(0 0, 100% 0, 0 100%)', background: 'color-mix(in srgb, var(--v2-accent-cta) 45%, white)' }} />
                  </ServiceLink>
                </Reveal>
              );
            })}
          </div>
          <CreatePageCta to={routeStart} />
        </div>
      </section>

      {/* ════════ STEPS — artboards and connectors ════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28" style={{ backgroundColor: WASH, ...DOTS }}>
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title={flow.title} center />
          <div className="mt-14 flex flex-col items-stretch gap-5 lg:flex-row lg:items-center">
            {flow.steps.map((st, i) => {
              const Icon = STEP_ICONS[i % STEP_ICONS.length];
              return (
                <Fragment key={st.title}>
                  {i > 0 && (
                    <span aria-hidden="true" className="flex items-center justify-center" style={{ color: CTA }}>
                      <ArrowDown size={26} className="lg:hidden" />
                      <svg viewBox="0 0 56 24" className="hidden h-6 w-14 lg:block" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="5" cy="12" r="3.5" /><path d="M9 12h42M43 4l8 8-8 8" /></svg>
                    </span>
                  )}
                  <Reveal delay={i * 0.07} className="relative flex-1 self-stretch border-2 bg-white p-7" style={{ borderColor: CTA, borderRadius: 'var(--radius-input)' }}>
                    <Handles />
                    <span className="flex h-24 items-center justify-center rounded-md" style={{ background: SOFT, color: CTA }}><Icon size={34} aria-hidden="true" /></span>
                    <h3 className="font-heading text-[18px] font-bold leading-snug" style={{ margin: '20px 0 0', color: INK }}>{st.title}</h3>
                    <p className="mt-2 text-[14px] leading-relaxed text-black/65">{st.desc}</p>
                  </Reveal>
                </Fragment>
              );
            })}
          </div>
        </div>
      </section>

      {/* ════════ INTEGRATIONS ════════ */}
      <V2Integrations wrap={wrap} cardClass={`rounded-md ${BORDER}`} lift={false} />

      {/* ════════ REAL IMPACT — colour swatches ════════ */}
      <section className="px-5 py-16 sm:px-8 lg:py-20" style={{ background: 'var(--v2-dark)' }}>
        <div className={`mx-auto grid ${wrap} grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4`}>
          {stats.map((s, i) => (
            <Reveal key={s.label} className="flex h-full flex-col overflow-hidden rounded-md bg-white">
              <span className="flex h-36 items-end whitespace-nowrap p-5 font-heading text-[clamp(1.9rem,2.8vw,2.4rem)] font-extrabold leading-none" style={{ background: swatches[i % 4].bg, color: swatches[i % 4].fg }}><Counter to={s.to} prefix={s.prefix || ''} suffix={s.suffix || ''} /></span>
              <p className="flex-1 px-5 py-4 text-[13.5px] font-medium leading-snug" style={{ margin: 0, color: INK }}>{s.label}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ════════ TESTIMONIALS — comment pins ════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28">
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title="Fewer threads," accent="more pitches." lead="What hosts across professions say." />
          <div className={`mt-12 grid gap-x-6 gap-y-10 rounded-3xl p-6 pt-8 sm:p-10 md:grid-cols-3 ${BORDER}`} style={DOTS}>
            {testimonials.map((t, i) => (
              <Reveal key={t.name} delay={i * 0.06} className={`h-full ${i === 1 ? 'md:translate-y-5' : ''}`}>
                <figure className="flex h-full flex-col" style={{ margin: 0 }}>
                  <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center rounded-full rounded-bl-sm text-[15px] font-bold text-white" style={{ background: i === 1 ? INK : CTA }}>{t.name.replace(/^(Ar|Dr)\. /, '').charAt(0)}</span>
                  <div className={`ml-5 mt-3 flex flex-1 flex-col rounded-2xl bg-white p-6 ${BORDER}`}>
                    <blockquote className="flex-1 text-[15.5px] font-medium leading-relaxed" style={{ margin: 0, color: INK }}>“{t.quote}”</blockquote>
                    <figcaption className="mt-5">
                      <div className="text-[14px] font-bold" style={{ color: INK }}>{t.name}</div>
                      <div className="text-[12.5px] text-black/60">{t.role}</div>
                    </figcaption>
                  </div>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ════════ WITH / WITHOUT — the thread, the card ════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: WASH }}>
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title={beforeAfter.title} accent={beforeAfter.accent} lead={beforeAfter.lead} />
          <div className="mt-12 grid gap-5 md:grid-cols-2">
            {[{ title: 'Without a booking link', list: beforeAfter.before, tidy: false }, { title: 'With Meeticulous', list: beforeAfter.after, tidy: true }].map((side, i) => (
              <Reveal key={side.title} delay={i * 0.08} className="h-full rounded-2xl border-2 bg-white p-7 sm:p-8" style={{ borderColor: side.tidy ? CTA : LINE }}>
                <Inbox tidy={side.tidy} />
                <h3 className="font-heading text-[19px] font-bold" style={{ margin: '20px 0 0', color: side.tidy ? INK : 'rgba(0,0,0,0.65)' }}>{side.title}</h3>
                <ul className="mt-5 space-y-3.5" style={{ listStyle: 'none', marginBottom: 0, paddingLeft: 0 }}>
                  {side.list.map((x) => (
                    <li key={x} className={`flex items-start gap-3 text-[14.5px] leading-relaxed ${side.tidy ? 'text-black/80' : 'text-black/60'}`}>
                      {side.tidy ? <Check size={17} aria-hidden="true" className="mt-0.5 flex-shrink-0" style={{ color: CTA }} /> : <X size={17} aria-hidden="true" className="mt-0.5 flex-shrink-0" />}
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
        data={data} wrap={wrap} routeStart={routeStart} idPrefix="ag" cardClass={CARD}
        PricingDecor={Handles} pricingClass={`${BORDER} [border-radius:var(--radius-input)] shadow-[12px_12px_0_0_color-mix(in_srgb,var(--v2-accent)_18%,white)]`}
        faqClass={`overflow-hidden rounded-2xl ${BORDER}`}
        renderFaq={(f, open, toggle, id) => (
          <div className="border-b-2" style={{ borderColor: LINE, marginBottom: -2, background: open ? WASH : '#fff' }}>
            <h3 style={{ margin: 0 }}>
              <button type="button" onClick={toggle} aria-expanded={open} aria-controls={id} className="flex w-full items-center gap-3 px-5 py-4 text-left">
                <ChevronRight size={18} aria-hidden="true" className="flex-shrink-0 transition-transform duration-200 motion-reduce:transition-none" style={{ color: CTA, transform: open ? 'rotate(90deg)' : 'none' }} />
                <Layers size={20} aria-hidden="true" className="flex-shrink-0" style={{ color: open ? CTA : 'rgba(0,0,0,0.5)' }} />
                <span className="flex-1 font-heading text-[15.5px] font-bold" style={{ color: INK }}>{f.q}</span>
              </button>
            </h3>
            <Answer id={id} label={f.q} open={open}><p className="pb-5 pl-[74px] pr-5 text-[14.5px] leading-relaxed text-black/70">{f.a}</p></Answer>
          </div>
        )}
      />
    </>
  );
}
