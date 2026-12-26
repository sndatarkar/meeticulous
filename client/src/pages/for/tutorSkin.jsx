// tutorSkin — the "blackboard" body for /for/tutors (design.skin 'tutor').
//   · hero: a blackboard timetable in chalk; pick a class and a time
//   · services: subject flashcards · steps: a worked sum above a ruler
//   · real impact: chalk-circled figures · testimonials: notes on a pinboard
//   · with/without: a crossed-out sum against a clean one
//   · pricing: library cards · FAQ: quiz cards
// (Educators owns the notebook, report card and red pen; none are used here.)
// No hover lift. Colours only from --v2-* (ink indigo).

import { Fragment, useState } from 'react';
import {
  ArrowRight, Check, X, HelpCircle, Link2, CreditCard, GraduationCap,
  Calculator, FlaskConical, Languages, Globe, Atom, BookOpen, Shapes, Music,
} from 'lucide-react';
import Reveal from '../../components/home/Reveal';
import { V2Integrations } from './v2Sections';
import { INK, CTA, WASH, LINE, SOFT, BORDER, SectionHead, ServiceLink, CreatePageCta, Answer, SkinTail } from './skinParts';

const SUBJECTS = [Calculator, FlaskConical, Languages, Globe, Atom, BookOpen, Shapes, Music];
const STEP_ICONS = [Link2, CreditCard, GraduationCap];
const CARD = `rounded-2xl ${BORDER}`;
const CHALK = 'color-mix(in srgb, var(--mt-white) 85%, transparent)';

/* ── Hero: the blackboard ── */
const TIMES = [{ t: '16:00', open: true }, { t: '17:00', open: true }, { t: '18:00', open: false }, { t: '19:00', open: true }];

export function BlackboardMock({ mock }) {
  const [active, setActive] = useState(0);
  const [time, setTime] = useState('17:00');
  if (!mock) return null;
  const cur = mock.services[active];
  return (
    <div className="mx-auto w-full max-w-md">
      <div className="rounded-2xl border-[10px] border-white p-5 text-white sm:p-6" style={{ background: 'var(--v2-dark)' }}>
        <div className="flex items-start justify-between gap-3 border-b-2 border-dashed pb-4" style={{ borderColor: 'color-mix(in srgb, var(--mt-white) 40%, transparent)' }}>
          <div className="min-w-0">
            <div className="text-[17px] font-bold">{mock.brand}</div>
            <div className="text-[12.5px] text-white/75">{mock.tag}</div>
          </div>
          <svg aria-hidden="true" viewBox="0 0 64 44" className="h-11 w-16 flex-shrink-0" fill="none" stroke={CHALK} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 38h50L6 6ZM6 30h8v8" /><path d="M40 38a16 16 0 0 0-3-12" />
          </svg>
        </div>
        <div className="mt-4 text-[13px] font-semibold text-white/75">Pick a class</div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {mock.services.map((s, i) => (
            <button
              key={s.name} type="button" onClick={() => setActive(i)} aria-pressed={active === i}
              className={`rounded-md border-2 px-3.5 py-3 text-left transition-colors ${active === i ? '' : 'border-dashed'}`}
              style={active === i ? { borderColor: 'var(--mt-white)', background: 'color-mix(in srgb, var(--mt-white) 14%, transparent)' } : { borderColor: 'color-mix(in srgb, var(--mt-white) 40%, transparent)' }}
            >
              <span className="block text-[13.5px] font-semibold leading-snug">{s.name}</span>
              <span className="mt-0.5 block text-[12px] text-white/75">{s.meta}</span>
              <span className="mt-1.5 block text-[14.5px] font-extrabold">{s.price}</span>
            </button>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-4 rounded-full border-2 border-dashed p-1" style={{ borderColor: 'color-mix(in srgb, var(--mt-white) 40%, transparent)' }}>
          {TIMES.map((s) => (
            <button
              key={s.t} type="button" disabled={!s.open} onClick={() => setTime(s.t)} aria-pressed={time === s.t}
              className={`rounded-full py-2 text-[12.5px] font-bold transition-colors ${s.open ? '' : 'cursor-not-allowed line-through'}`}
              style={time === s.t ? { background: 'var(--mt-white)', color: INK } : { color: s.open ? 'var(--mt-white)' : 'color-mix(in srgb, var(--mt-white) 60%, transparent)' }}
            >
              {s.t}
            </button>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between gap-3 rounded-full bg-white py-3 pl-5 pr-4 text-[13.5px] font-bold" style={{ color: INK }}>
          <span>{time} · {cur.price}</span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap">Book class <ArrowRight size={14} /></span>
        </div>
      </div>
      {/* chalk tray */}
      <div aria-hidden="true" className="mx-6 flex h-4 items-start gap-3 rounded-b-full bg-white px-8">
        <span className="-mt-1.5 h-2 w-9 rounded-full" style={{ background: SOFT }} />
        <span className="-mt-1.5 h-2 w-6 rounded-full" style={{ background: 'var(--v2-accent)' }} />
      </div>
    </div>
  );
}

/* A figure ringed twice in chalk. */
function ChalkRing({ small, children }) {
  return (
    <div className="relative mx-auto h-[120px] w-[210px]">
      <svg aria-hidden="true" viewBox="0 0 210 120" className="absolute inset-0 h-full w-full" fill="none" stroke={CHALK} strokeWidth="3" strokeLinecap="round">
        <path d="M34 34C62 8 150 4 184 34s12 66-50 76S14 98 12 64 58 16 116 12" /><path d="M150 14c40 10 56 40 40 64" opacity="0.5" />
      </svg>
      <span className={`absolute inset-0 flex items-center justify-center whitespace-nowrap font-heading font-extrabold text-white ${small ? 'text-2xl' : 'text-3xl'}`}>{children}</span>
    </div>
  );
}

/* Ruled header of a library card, with its punched hole. */
function LibraryDecor() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 flex h-12 items-center justify-center border-b-2" style={{ background: WASH, borderColor: LINE }}>
      <span className="absolute inset-x-6 top-1/2 border-t-2" style={{ borderColor: LINE }} />
      <span className="relative h-5 w-5 rounded-full border-2 bg-white" style={{ borderColor: LINE }} />
    </span>
  );
}

const TICKS = {
  backgroundImage: `repeating-linear-gradient(90deg, ${INK} 0 2px, transparent 2px 60px), repeating-linear-gradient(90deg, color-mix(in srgb, var(--v2-ink) 55%, transparent) 0 1.5px, transparent 1.5px 12px)`,
  backgroundSize: '100% 60%, 100% 34%', backgroundRepeat: 'no-repeat',
};

export default function TutorSections({ data, wrap, Counter, routeStart }) {
  const { stats, flow, whatYouGet, beforeAfter, testimonials } = data;
  return (
    <>
      {/* ════════ SERVICES — subject flashcards ════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28">
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title={whatYouGet.title} accent={whatYouGet.accent} lead={whatYouGet.lead} />
          <div className="mt-12 grid auto-rows-fr gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {whatYouGet.items.map((it, i) => {
              const Icon = SUBJECTS[i % SUBJECTS.length];
              return (
                <Reveal key={it.title} delay={(i % 4) * 0.05} className="relative h-full">
                  {/* the next card in the deck */}
                  <span aria-hidden="true" className={`absolute inset-0 rounded-lg ${i % 2 ? '-rotate-2' : 'rotate-2'}`} style={{ background: SOFT }} />
                  <ServiceLink to={routeStart} title={it.title} className={`relative flex h-full flex-col rounded-lg bg-white transition-colors duration-200 hover:bg-[color:var(--v2-wash)] ${BORDER}`}>
                    <span className="flex h-24 items-center justify-center border-b-2" style={{ borderColor: LINE, color: CTA }}><Icon size={44} strokeWidth={1.6} aria-hidden="true" /></span>
                    <span className="block flex-1 p-5">
                      <h3 className="font-heading text-[16px] font-bold leading-snug" style={{ margin: 0 }}>{it.title}</h3>
                      <p className="mt-2 text-[13.5px] leading-relaxed text-black/60">{it.desc}</p>
                    </span>
                  </ServiceLink>
                </Reveal>
              );
            })}
          </div>
          <CreatePageCta to={routeStart} />
        </div>
      </section>

      {/* ════════ STEPS — a worked sum ════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: WASH }}>
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title={flow.title} center />
          <div className="mt-12 flex flex-col items-stretch gap-4 lg:flex-row lg:items-center">
            {flow.steps.map((st, i) => {
              const Icon = STEP_ICONS[i % STEP_ICONS.length];
              const answer = i === flow.steps.length - 1;
              return (
                <Fragment key={st.title}>
                  {i > 0 && <span aria-hidden="true" className="text-center font-heading text-4xl font-extrabold leading-none" style={{ color: CTA }}>{answer ? '=' : '+'}</span>}
                  <Reveal delay={i * 0.07} className="flex-1 self-stretch rounded-2xl p-7" style={answer ? { background: INK, color: 'var(--mt-white)' } : { background: 'var(--mt-white)', color: INK }}>
                    <Icon size={28} aria-hidden="true" style={{ color: answer ? 'var(--mt-white)' : CTA }} />
                    <h3 className="font-heading text-[18px] font-bold leading-snug" style={{ margin: '16px 0 0' }}>{st.title}</h3>
                    <p className={`mt-2 text-[14px] leading-relaxed ${answer ? 'text-white/85' : 'text-black/65'}`}>{st.desc}</p>
                  </Reveal>
                </Fragment>
              );
            })}
          </div>
          {/* ruler */}
          <div aria-hidden="true" className="mt-10 h-11 rounded-lg border-2 bg-white px-6" style={{ borderColor: INK }}><div className="h-full" style={TICKS} /></div>
        </div>
      </section>

      {/* ════════ INTEGRATIONS ════════ */}
      <V2Integrations wrap={wrap} cardClass={`${CARD} border-dashed`} lift={false} />

      {/* ════════ REAL IMPACT — chalk on the board ════════ */}
      <section className="px-5 py-16 sm:px-8 lg:py-20" style={{ background: 'var(--v2-dark)' }}>
        <div className={`mx-auto grid ${wrap} grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6`}>
          {stats.map((s) => (
            <Reveal key={s.label} className="text-center">
              <ChalkRing small={`${s.prefix || ''}${s.to}${s.suffix || ''}`.length > 7}><Counter to={s.to} prefix={s.prefix || ''} suffix={s.suffix || ''} /></ChalkRing>
              <p className="mx-auto mt-4 max-w-[15rem] text-[13.5px] leading-snug text-white/80">{s.label}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ════════ TESTIMONIALS — notes on a pinboard ════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28">
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title="Fewer messages," accent="more lessons." lead="What hosts across professions say." />
          <div className="mt-12 grid gap-x-7 gap-y-10 rounded-3xl border-[10px] p-6 pt-10 sm:p-10 md:grid-cols-3" style={{ background: SOFT, borderColor: INK }}>
            {testimonials.map((t, i) => (
              <Reveal key={t.name} delay={i * 0.06} className="h-full">
                <figure className={`relative flex h-full flex-col rounded-md bg-white p-6 pt-9 ${['-rotate-1', 'rotate-1', '-rotate-1'][i % 3]}`} style={{ margin: 0 }}>
                  <span aria-hidden="true" className="absolute -top-2.5 left-1/2 h-5 w-5 -translate-x-1/2 rounded-full border-4" style={{ background: 'var(--mt-white)', borderColor: CTA }} />
                  <blockquote className="flex-1 text-[15.5px] font-medium leading-relaxed" style={{ margin: 0, color: INK }}>“{t.quote}”</blockquote>
                  <figcaption className="mt-6">
                    <div className="text-[14px] font-bold" style={{ color: INK }}>{t.name}</div>
                    <div className="text-[12.5px] text-black/60">{t.role}</div>
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ════════ WITH / WITHOUT — crossed out, then solved ════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: WASH }}>
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title={beforeAfter.title} accent={beforeAfter.accent} lead={beforeAfter.lead} />
          <div className="mt-12 grid gap-5 md:grid-cols-2">
            {[{ title: 'Without a booking link', list: beforeAfter.before, solved: false }, { title: 'With Meeticulous', list: beforeAfter.after, solved: true }].map((side, i) => (
              <Reveal key={side.title} delay={i * 0.08} className="h-full overflow-hidden rounded-3xl border-2 bg-white" style={{ borderColor: side.solved ? CTA : LINE }}>
                <div aria-hidden="true" className="flex h-24 items-center gap-5 px-7 font-heading text-2xl font-extrabold sm:px-8" style={side.solved ? { background: INK, color: 'var(--mt-white)' } : { background: 'color-mix(in srgb, var(--v2-ink) 5%, transparent)', color: 'var(--page-muted)' }}>
                  {side.solved ? <><span>12 × 4 = 48</span><Check size={30} strokeWidth={3} /></> : <><s>= 46</s><s>= 52</s><s>= 44</s><span>= ?</span></>}
                </div>
                <div className="p-7 sm:p-8">
                  <h3 className="font-heading text-[19px] font-bold" style={{ margin: 0, color: side.solved ? INK : 'var(--page-muted)' }}>{side.title}</h3>
                  <ul className="mt-5 space-y-3.5" style={{ listStyle: 'none', marginBottom: 0, paddingLeft: 0 }}>
                    {side.list.map((x) => (
                      <li key={x} className={`flex items-start gap-3 text-[14.5px] leading-relaxed ${side.solved ? 'text-black/80' : 'text-black/60'}`}>
                        {side.solved ? <Check size={17} aria-hidden="true" className="mt-0.5 flex-shrink-0" style={{ color: CTA }} /> : <X size={17} aria-hidden="true" className="mt-0.5 flex-shrink-0" />}
                        {x}
                      </li>
                    ))}
                  </ul>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <SkinTail
        data={data} wrap={wrap} routeStart={routeStart} idPrefix="tu" cardClass={CARD}
        PricingDecor={LibraryDecor} pricingClass={`${CARD} overflow-hidden pt-20`}
        renderFaq={(f, open, toggle, id) => (
          <div className="rounded-lg border-2 transition-colors duration-200" style={{ borderColor: open ? CTA : LINE, background: open ? WASH : 'var(--mt-white)' }}>
            <h3 style={{ margin: 0 }}>
              <button type="button" onClick={toggle} aria-expanded={open} aria-controls={id} className="flex w-full items-center gap-4 rounded-lg px-5 py-4 text-left">
                <span aria-hidden="true" className="flex h-9 w-9 flex-shrink-0 items-center justify-center" style={{ borderRadius: 'var(--radius-input)', background: open ? CTA : SOFT, color: open ? 'var(--mt-white)' : INK }}>{open ? <Check size={18} /> : <HelpCircle size={18} />}</span>
                <span className="flex-1 font-heading text-[15.5px] font-bold" style={{ color: INK }}>{f.q}</span>
              </button>
            </h3>
            <Answer id={id} label={f.q} open={open}><p className="pb-5 pl-[72px] pr-5 text-[14.5px] leading-relaxed text-black/70">{f.a}</p></Answer>
          </div>
        )}
      />
    </>
  );
}
