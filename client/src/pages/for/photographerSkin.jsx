// photographerSkin — the "gallery wall" body for /for/photographers (design.skin
// 'photographer'). The hero keeps its photo.
//   · services: plain cards, a small print on each · steps: a camera dial, three settings
//   · integrations: album corners · real impact: figures in lens apertures
//   · testimonials: instant prints on a line · with/without: blurred vs sharp
//   · pricing: photo-lab envelopes · FAQ: an aperture that opens
// (Photo Studios owns the film strip, contact sheet and viewfinder; none here.)
// No hover lift. Colours only from --v2-* (studio magenta).

import { Check, X, Link2, CreditCard, Camera } from 'lucide-react';
import Reveal from '../../components/home/Reveal';
import { V2Integrations } from './v2Sections';
import { INK, ACCENT, CTA, WASH, LINE, SOFT, BORDER, SectionHead, ServiceLink, CreatePageCta, Answer, SkinTail } from './skinParts';

const STEP_ICONS = [Link2, CreditCard, Camera];
const CARD = `rounded-2xl ${BORDER}`;
const MID = 'color-mix(in srgb, var(--v2-accent) 55%, white)';

/* Eight small prints, flat shapes in the page's own tones. */
const PRINTS = [
  <><circle cx="122" cy="26" r="13" fill={ACCENT} /><path d="M0 90 46 38l30 30 26-24 58 46Z" fill={CTA} /><path d="M0 90 30 66l30 24Z" fill={INK} /></>, // landscape
  <><circle cx="80" cy="38" r="18" fill={CTA} /><path d="M40 90c2-22 18-30 40-30s38 8 40 30Z" fill={INK} /></>, // portrait
  <><circle cx="68" cy="50" r="22" fill="none" stroke={CTA} strokeWidth="6" /><circle cx="94" cy="50" r="22" fill="none" stroke={INK} strokeWidth="6" /><path d="m94 14 8 8-8 9-8-9Z" fill={ACCENT} /></>, // wedding
  <><path d="M0 72h160v18H0Z" fill={MID} /><path d="M58 32h44v42H58Z" fill={CTA} /><path d="M70 20h20v12H70Z" fill={INK} /><path d="M66 46h28v14H66Z" fill="var(--mt-white)" /></>, // product
  <><circle cx="56" cy="38" r="14" fill={INK} /><circle cx="102" cy="34" r="14" fill={CTA} /><path d="M26 90c0-22 14-32 30-32s28 10 30 32Z" fill={INK} /><path d="M72 90c0-24 14-36 30-36s30 12 30 36Z" fill={CTA} /></>, // couple
  <><path d="M12 90V44h26v46ZM44 90V22h30v68ZM80 90V54h24v36ZM110 90V34h34v56Z" fill={INK} /><path d="M52 32h6v8h-6ZM62 48h6v8h-6ZM118 44h6v8h-6ZM130 60h6v8h-6Z" fill={ACCENT} /></>, // city
  <><path d="M80 90V52" stroke={INK} strokeWidth="5" /><path d="M80 80q-22 2-26-14 22-2 26 14Z" fill={INK} /><g fill={CTA}><circle cx="80" cy="22" r="11" /><circle cx="64" cy="34" r="11" /><circle cx="96" cy="34" r="11" /><circle cx="70" cy="50" r="11" /><circle cx="90" cy="50" r="11" /></g><circle cx="80" cy="37" r="9" fill={ACCENT} /></>, // flower
  <><path d="M0 70q40-18 80 0t80 0v20H0Z" fill={CTA} /><path d="M78 16v40H44Z" fill={INK} /><path d="M84 26v30h26Z" fill={ACCENT} /><path d="M40 60h76l-10 12H50Z" fill={INK} /></>, // sea
];
function Print({ i, className = 'h-28', blur = false }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" className={`block w-full ${className}`} style={{ background: SOFT, filter: blur ? 'blur(7px) saturate(0.35)' : undefined }}>{PRINTS[i % PRINTS.length]}</svg>
  );
}

/* Hexagonal iris: `hole` is the opening's radius inside a 100-unit lens. */
const hex = (r) => [0, 1, 2, 3, 4, 5].map((n) => [100 + r * Math.cos((n * Math.PI) / 3), 100 + r * Math.sin((n * Math.PI) / 3)]);
function Iris({ hole, stroke, blade }) {
  const inner = hex(hole);
  const rim = [0, 1, 2, 3, 4, 5].map((n) => { const a = (n * Math.PI) / 3 + 0.95; return [100 + 84 * Math.cos(a), 100 + 84 * Math.sin(a)]; });
  return (
    <>
      <circle cx="100" cy="100" r="84" fill={blade} stroke={stroke} strokeWidth="4" />
      <g stroke={stroke} strokeWidth="3" strokeLinejoin="round">
        {inner.map(([x, y], n) => <path key={n} d={`M${x} ${y}L${rim[n][0]} ${rim[n][1]}`} />)}
      </g>
      <polygon points={inner.map((p) => p.join(',')).join(' ')} fill="var(--iris-hole)" stroke={stroke} strokeWidth="3" strokeLinejoin="round" />
    </>
  );
}

/* A mode dial turned to one of three settings. */
function Dial({ at, icon: Icon }) {
  return (
    <span className="relative flex h-[120px] w-[120px] flex-shrink-0 items-center justify-center">
      <svg aria-hidden="true" viewBox="0 0 144 144" className="absolute inset-0 h-full w-full" fill="none">
        <circle cx="72" cy="72" r="64" stroke={INK} strokeWidth="9" strokeDasharray="4 3.04" />
        <circle cx="72" cy="72" r="58" fill={INK} />
        {[0, 1, 2].map((n) => {
          const a = ((-150 + n * 60) * Math.PI) / 180;
          return <circle key={n} cx={72 + 47 * Math.cos(a)} cy={72 + 47 * Math.sin(a)} r={n === at ? 6.5 : 3.5} fill={n === at ? ACCENT : 'color-mix(in srgb, var(--mt-white) 50%, transparent)'} />;
        })}
      </svg>
      <span className="relative mt-2.5 flex h-[54px] w-[54px] items-center justify-center rounded-full bg-white" style={{ color: CTA }}><Icon size={22} aria-hidden="true" /></span>
    </span>
  );
}

/* Paper corners that hold a print in an album. */
function AlbumCorners() {
  const c = 'pointer-events-none absolute h-5 w-5';
  const style = (clipPath) => ({ clipPath, background: SOFT });
  return (
    <span aria-hidden="true">
      <span className={`${c} left-0 top-0`} style={style('polygon(0 0,100% 0,0 100%)')} /><span className={`${c} right-0 top-0`} style={style('polygon(0 0,100% 0,100% 100%)')} />
      <span className={`${c} bottom-0 left-0`} style={style('polygon(0 0,100% 100%,0 100%)')} /><span className={`${c} bottom-0 right-0`} style={style('polygon(100% 0,100% 100%,0 100%)')} />
    </span>
  );
}

/* Flap of a photo-lab envelope. */
function EnvelopeFlap() {
  return (
    <svg aria-hidden="true" viewBox="0 0 400 64" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 top-0 h-16 w-full" fill={WASH}>
      <path d="M0 0h400L216 58q-16 8-32 0Z" stroke={LINE} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export default function PhotographerSections({ data, wrap, Counter, routeStart }) {
  const { stats, flow, whatYouGet, beforeAfter, testimonials } = data;
  return (
    <>
      {/* ════════ SERVICES — a small print per card ════════ */}
      <section className="px-5 py-14 sm:px-8 lg:py-16" style={{ background: WASH }}>
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title={whatYouGet.title} accent={whatYouGet.accent} lead={whatYouGet.lead} />
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:auto-rows-fr lg:grid-cols-4">
            {whatYouGet.items.map((it, i) => (
              <Reveal key={it.title} delay={(i % 4) * 0.05} className="h-full">
                <ServiceLink to={routeStart} title={it.title} className="flex h-full flex-col rounded-xl bg-white p-5 transition-colors duration-200 hover:bg-[color:color-mix(in_srgb,var(--v2-accent)_18%,white)]">
                  <span className="block w-20 overflow-hidden" style={{ borderRadius: 'var(--radius-input)' }}><Print i={i} className="h-12" /></span>
                  <h3 className="font-heading text-[16px] font-bold leading-snug" style={{ margin: '14px 0 0' }}>{it.title}</h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-black/60">{it.desc}</p>
                </ServiceLink>
              </Reveal>
            ))}
          </div>
          <div className="[&>div]:!mt-8"><CreatePageCta to={routeStart} /></div>
        </div>
      </section>

      {/* ════════ STEPS — one dial, three settings ════════ */}
      <section className="px-5 py-14 sm:px-8 lg:py-16">
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title={flow.title} center />
          <ol className="mx-auto mt-9 grid max-w-5xl gap-9 md:grid-cols-3 md:gap-8" style={{ listStyle: 'none', marginBottom: 0, padding: 0 }}>
            {flow.steps.map((st, i) => (
              <Reveal as="li" key={st.title} delay={i * 0.07} className="flex flex-col items-center text-center">
                <Dial at={i} icon={STEP_ICONS[i % STEP_ICONS.length]} />
                <h3 className="font-heading text-[18px] font-bold leading-snug" style={{ margin: '14px 0 0', color: INK }}>{st.title}</h3>
                <p className="mt-1.5 max-w-xs text-[14px] leading-relaxed text-black/65">{st.desc}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ════════ INTEGRATIONS — album corners ════════ */}
      <V2Integrations wrap={wrap} Decor={AlbumCorners} cardClass={`${CARD} overflow-hidden px-4 py-3.5`} lift={false} tight />

      {/* ════════ REAL IMPACT — through the lens ════════ */}
      <section className="px-5 py-12 sm:px-8 lg:py-14" style={{ background: 'var(--v2-dark)' }}>
        <div className={`mx-auto grid ${wrap} grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6`}>
          {stats.map((s) => (
            <Reveal key={s.label} className="text-center">
              <div className="relative mx-auto h-[160px] w-[160px]">
                <svg aria-hidden="true" viewBox="10 10 180 180" className="absolute inset-0 h-full w-full" style={{ '--iris-hole': 'var(--v2-dark)' }}><Iris hole={58} stroke={ACCENT} blade="color-mix(in srgb, var(--v2-accent) 22%, var(--v2-dark))" /></svg>
                <span className={`absolute inset-0 flex items-center justify-center whitespace-nowrap font-heading font-extrabold text-white ${`${s.prefix || ''}${s.to}${s.suffix || ''}`.length > 7 ? 'text-[15px]' : 'text-xl'}`}><Counter to={s.to} prefix={s.prefix || ''} suffix={s.suffix || ''} /></span>
              </div>
              <p className="mx-auto mt-3 max-w-[15rem] text-[13.5px] leading-snug text-white/80">{s.label}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ════════ TESTIMONIALS — instant prints on a line ════════ */}
      <section className="px-5 py-14 sm:px-8 lg:py-16">
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title="Fewer DMs," accent="more shoots." lead="What hosts across professions say." center />
          <div className="relative mt-8 grid gap-x-6 gap-y-8 md:grid-cols-3">
            <span aria-hidden="true" className="absolute inset-x-0 top-3 hidden border-t-2 md:block" style={{ borderColor: INK }} />
            {testimonials.map((t, i) => (
              <Reveal key={t.name} delay={i * 0.06} className="relative h-full pt-7">
                <span aria-hidden="true" className="absolute left-1/2 top-0 z-10 h-11 w-3.5 -translate-x-1/2 rounded-full" style={{ background: CTA }} />
                <figure className={`flex h-full flex-col rounded-md bg-white p-3 ${BORDER} ${['-rotate-1', 'rotate-1', '-rotate-1'][i % 3]}`} style={{ margin: 0 }}>
                  <blockquote className="flex flex-1 items-center px-5 py-6 text-[15px] font-medium leading-relaxed text-white" style={{ margin: 0, background: INK, borderRadius: 'var(--radius-input)' }}>“{t.quote}”</blockquote>
                  <figcaption className="px-2 pb-2 pt-3.5">
                    <div className="text-[14px] font-bold" style={{ color: INK }}>{t.name}</div>
                    <div className="text-[12.5px] text-black/60">{t.role}</div>
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ════════ WITH / WITHOUT — out of focus, then sharp ════════ */}
      <section className="px-5 py-14 sm:px-8 lg:py-16" style={{ background: WASH }}>
        <div className={`mx-auto ${wrap}`}>
          <SectionHead title={beforeAfter.title} accent={beforeAfter.accent} lead={beforeAfter.lead} />
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {[{ title: 'Without a booking link', list: beforeAfter.before, sharp: false }, { title: 'With Meeticulous', list: beforeAfter.after, sharp: true }].map((side, i) => (
              <Reveal key={side.title} delay={i * 0.08} className="h-full rounded-2xl border-2 bg-white p-5 sm:p-6" style={{ borderColor: side.sharp ? CTA : LINE }}>
                <div className="flex items-center gap-4">
                  <span className="block w-32 flex-shrink-0 overflow-hidden" style={{ borderRadius: 'var(--radius-input)' }}><Print i={0} className="h-[72px]" blur={!side.sharp} /></span>
                  <h3 className="font-heading text-[19px] font-bold leading-snug" style={{ margin: 0, color: side.sharp ? INK : 'var(--page-muted)' }}>{side.title}</h3>
                </div>
                <ul className="mt-4 space-y-2.5" style={{ listStyle: 'none', marginBottom: 0, paddingLeft: 0 }}>
                  {side.list.map((x) => (
                    <li key={x} className={`flex items-start gap-3 text-[14.5px] leading-relaxed ${side.sharp ? 'text-black/80' : 'text-black/60'}`}>
                      {side.sharp ? <Check size={17} aria-hidden="true" className="mt-0.5 flex-shrink-0" style={{ color: CTA }} /> : <X size={17} aria-hidden="true" className="mt-0.5 flex-shrink-0" />}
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
        data={data} wrap={wrap} routeStart={routeStart} idPrefix="ph" cardClass={CARD}
        PricingDecor={EnvelopeFlap} pricingClass={`${CARD} overflow-hidden pt-20`} faqClass="" tight
        renderFaq={(f, open, toggle, id) => (
          <div className="border-b-2" style={{ borderColor: LINE }}>
            <h3 style={{ margin: 0 }}>
              <button type="button" onClick={toggle} aria-expanded={open} aria-controls={id} className="flex w-full items-center gap-4 py-3 text-left">
                <svg aria-hidden="true" viewBox="10 10 180 180" className="h-9 w-9 flex-shrink-0" style={{ '--iris-hole': open ? ACCENT : 'var(--mt-white)' }}><Iris hole={open ? 56 : 20} stroke="var(--mt-white)" blade={INK} /></svg>
                <span className="flex-1 font-heading text-[15.5px] font-bold" style={{ color: INK }}>{f.q}</span>
              </button>
            </h3>
            <Answer id={id} label={f.q} open={open}><p className="pb-4 pl-[52px] pr-2 text-[14.5px] leading-relaxed text-black/65">{f.a}</p></Answer>
          </div>
        )}
      />
    </>
  );
}
