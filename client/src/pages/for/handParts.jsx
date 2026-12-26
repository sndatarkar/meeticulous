// handParts — plain scaffolding for the hand-built /for pages that use the --ca-*
// palette (pediatricians, ENT, ophthalmologists, physiotherapists, nutritionists,
// veterinarians, lawyers …). Layout and behaviour only: every shape a visitor sees
// is passed in by the page, so no two pages end up looking alike.
// (skinParts.jsx is the same idea for the --v2-* template pages.)

import { Link } from 'react-router-dom';
import { ArrowRight, Check, X } from 'lucide-react';
import Reveal from '../../components/home/Reveal';
import ToolLogo from './toolLogos';

export const HAIR = 'color-mix(in srgb, var(--ca-ink) 13%, transparent)';
export const TINT = 'color-mix(in srgb, var(--ca-primary) 14%, white)';
export const PALE = 'color-mix(in srgb, var(--ca-primary) 7%, white)';
export const MIDTONE = 'color-mix(in srgb, var(--ca-primary) 45%, white)';
const START = '/become-a-host';

/* Service cards, each one a link to host signup, and the "Create your page" button. */
export function ServiceCards({ items, children, grid = 'gap-5 sm:grid-cols-2 lg:grid-cols-3', linkClass = '', cols = 3 }) {
  return (
    <>
      <div className={`mt-12 grid ${grid}`}>
        {items.map((s, i) => (
          <Reveal key={s.label} delay={(i % cols) * 0.05} className="h-full">
            <Link to={START} aria-label={`${s.label} — create your page`} className={`group flex h-full flex-col text-[color:var(--ca-ink)] hover:no-underline ${linkClass}`}>{children(s, i)}</Link>
          </Reveal>
        ))}
      </div>
      <Reveal delay={0.1} className="mt-12 text-center">
        <Link to={START} className="inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold text-white hover:no-underline" style={{ background: 'var(--ca-primary)' }}>
          Create your page <ArrowRight size={15} />
        </Link>
      </Reveal>
    </>
  );
}

/* Numbered steps under a row of drawings. `base` is the line they stand on. */
export function StepScene({ steps, art, base = null, cols = 'sm:grid-cols-2 lg:grid-cols-4', grid = 'gap-x-6', artClass = 'h-[150px]' }) {
  return (
    <ol className={`relative mt-12 grid gap-y-12 ${cols} ${grid}`} style={{ listStyle: 'none', marginBottom: 0, paddingLeft: 0 }}>
      {steps.map((s, i) => (
        <Reveal as="li" key={s.title} delay={i * 0.07} className="text-center">
          <div aria-hidden="true" className={`flex items-end justify-center ${artClass}`}>{art(i, s)}</div>
          {base}
          <h3 className="mt-6 px-2 font-heading text-[17px] font-bold text-[color:var(--ca-ink)]">{i + 1}. {s.title}</h3>
          <p className="mx-auto mt-1.5 max-w-xs px-2 text-sm leading-relaxed text-neutral-600">{s.desc}</p>
        </Reveal>
      ))}
    </ol>
  );
}

/* Four figures; `figure(value, i)` draws the object that carries the number. */
export function StatRow({ metrics, figure, dark = false, className = 'mt-12' }) {
  return (
    <div className={`grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-4 ${className}`}>
      {metrics.map((m, i) => (
        <Reveal key={m.l} delay={(i % 4) * 0.06} className="text-center">
          {figure(m.v, i)}
          <div className={`mt-4 font-heading text-[15px] font-bold ${dark ? 'text-white' : 'text-[color:var(--ca-ink)]'}`}>{m.l}</div>
          {m.note && <p className={`mx-auto mt-1.5 max-w-[16rem] text-[13px] leading-relaxed ${dark ? 'text-white/80' : 'text-neutral-600'}`}>{m.note}</p>}
        </Reveal>
      ))}
    </div>
  );
}

/* Manual way against Meeticulous. Rows are strings or { title, desc }. `compact`
   sets the drawing beside the title and tightens the rows. */
export function ComparePair({ old, now, oldTitle = 'The manual way', nowTitle = 'With Meeticulous', art, compact = false }) {
  const side = (list, good, title) => (
    <Reveal key={title} delay={good ? 0.08 : 0} className={`h-full rounded-3xl border-2 bg-white ${compact ? 'p-5 sm:p-6' : 'p-7 sm:p-8'}`} style={{ borderColor: good ? 'var(--ca-primary)' : HAIR }}>
      <div className={compact ? 'flex items-center gap-4' : ''}>
        {art && <div aria-hidden="true" className={compact ? 'flex-shrink-0' : 'flex h-32 items-end'}>{art(good)}</div>}
        <h3 className={`${art && !compact ? 'mt-5 ' : ''}font-heading text-[19px] font-bold ${good ? 'text-[color:var(--ca-ink)]' : 'text-neutral-600'}`} style={compact ? { marginBottom: 0 } : undefined}>{title}</h3>
      </div>
      <ul className={compact ? 'mt-4 space-y-2.5' : 'mt-5 space-y-3.5'}>
        {list.map((r) => {
          const row = typeof r === 'string' ? { title: r } : r;
          return (
            <li key={row.title} className={`flex items-start gap-3 text-[14.5px] leading-relaxed ${good ? 'text-[color:var(--ca-ink)]' : 'text-neutral-600'}`}>
              {good ? <Check size={17} className="mt-0.5 flex-shrink-0" style={{ color: 'var(--ca-primary)' }} /> : <X size={17} className="mt-0.5 flex-shrink-0 text-neutral-500" />}
              <span><span className={row.desc ? 'font-semibold' : ''}>{row.title}</span>{row.desc && <span className="mt-0.5 block text-[13.5px] text-neutral-600">{row.desc}</span>}</span>
            </li>
          );
        })}
      </ul>
    </Reveal>
  );
  return <div className={`${compact ? 'mt-8 gap-4' : 'mt-12 gap-5'} grid md:grid-cols-2`}>{side(old, false, oldTitle)}{side(now, true, nowTitle)}</div>;
}

/* A tool's real logo at a given pixel size. */
export function ToolMark({ t, size = 24 }) {
  return t.logo
    ? <img src={t.logo} alt="" loading="lazy" width={size} height={size} className="object-contain" style={{ width: size, height: size }} />
    : <ToolLogo name={t.icon} size={size} />;
}

/* Name and role under a quote, with the host's note where there is one. */
export function Person({ t, className = '' }) {
  return (
    <figcaption className={className}>
      {t.note && <p className="mb-2 text-xs opacity-70">{t.note}</p>}
      <div className="text-[14px] font-bold text-[color:var(--ca-ink)]">{t.name}</div>
      <div className="text-[12.5px] text-neutral-600">{t.role} · {t.company}</div>
    </figcaption>
  );
}
