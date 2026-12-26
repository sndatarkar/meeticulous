// skinParts — the plain scaffolding shared by the newer /for skins (therapists,
// tutors, photographers): headings, the service link, the CTA, the FAQ frame and
// the pricing → about → guides tail. No shapes live here; each skin draws its own.

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Reveal from '../../components/home/Reveal';
import PageGuides from '../../components/common/PageGuides';
import PageByline from '../../components/common/PageByline';
import ForFaqIntro from '../../components/common/ForFaqIntro';
import { V2Pricing, V2About } from './v2Sections';

export const INK = 'var(--v2-ink)';
export const ACCENT = 'var(--v2-accent)';
export const CTA = 'var(--v2-accent-cta)';
export const WASH = 'var(--v2-wash)';
export const LINE = 'color-mix(in srgb, var(--v2-ink) 14%, transparent)';
export const SOFT = 'color-mix(in srgb, var(--v2-accent) 18%, white)';
export const BORDER = 'border-2 border-[color:color-mix(in_srgb,var(--v2-ink)_14%,transparent)]';

export function SectionHead({ title, accent, lead, center = false }) {
  return (
    <div className={`max-w-2xl ${center ? 'mx-auto text-center' : ''}`}>
      <h2 className="font-heading text-[clamp(1.7rem,3.3vw,2.4rem)] font-extrabold leading-tight tracking-[-0.02em]" style={{ color: INK }}>
        {title}{accent ? <> <span style={{ color: 'var(--v2-accent-ink)' }}>{accent}</span></> : null}
      </h2>
      {lead && <p className="mt-4 text-[15.5px] leading-relaxed text-black/60">{lead}</p>}
    </div>
  );
}

/* Every service card is a link to host signup. */
export function ServiceLink({ to, title, className = '', style, children }) {
  return (
    <Link to={to} aria-label={`${title} — create your page`} className={`text-[color:var(--v2-ink)] hover:no-underline ${className}`} style={style}>
      {children}
    </Link>
  );
}

export function CreatePageCta({ to }) {
  return (
    <Reveal delay={0.1} className="mt-12 text-center">
      <Link to={to} className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white hover:no-underline" style={{ background: CTA }}>
        Create your page <ArrowRight size={16} />
      </Link>
    </Reveal>
  );
}

/* Height-animated answer; hidden answers are out of the accessibility tree. */
export function Answer({ id, label, open, children }) {
  return (
    <div
      id={id} role="region" aria-label={label} aria-hidden={!open}
      className="grid motion-reduce:transition-none" style={{ gridTemplateRows: open ? '1fr' : '0fr', transition: 'grid-template-rows 220ms var(--ease-out)' }}
    >
      <div className="overflow-hidden">{children}</div>
    </div>
  );
}

/* Pricing → about → guides → FAQ. `renderFaq(item, isOpen, toggle, id)` draws one
   question; one is open at a time. `tight` is the smaller size. */
export function SkinTail({ data, wrap, routeStart, PricingDecor, pricingClass, cardClass, idPrefix, renderFaq, faqClass = 'space-y-3', tight = false }) {
  const [open, setOpen] = useState(-1);
  return (
    <>
      <V2Pricing routeStart={routeStart} Decor={PricingDecor} decorFeatured cardClass={pricingClass} lift={false} tight={tight} />
      <V2About wrap={wrap} label={data.label} background={WASH} cardClass={cardClass} cardsOnLeft tight={tight} />
      {/* Guides sit directly above the FAQ, as on the bespoke /for pages. */}
      <PageByline />
      <PageGuides />
      <section id="faq" className={`px-5 sm:px-8 ${tight ? 'py-12 lg:py-16' : 'py-20 lg:py-28'}`}>
        <div className="mx-auto grid max-w-6xl items-start gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <div className="text-center lg:sticky lg:top-28 lg:text-left lg:[&_.text-center]:text-left lg:[&_.mx-auto]:mx-0">
            <SectionHead title="Frequently asked questions." center />
            <ForFaqIntro accent="var(--v2-accent-ink)" />
          </div>
          <div className={`min-w-0 ${faqClass}`}>
            {data.faq.map((f, i) => (
              <div key={f.q}>{renderFaq(f, open === i, () => setOpen(open === i ? -1 : i), `${idPrefix}-faq-${i}`)}</div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
