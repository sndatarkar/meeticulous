// InfoPage — shared frame for the plain "how it works" pages: /security, /features
// and /features/cancellations-and-refunds. Breadcrumb, headline, sections, questions,
// one closing action. Each page passes only its own words, so the three never drift.
// Kit rules: cream + blush grounds, one ee thread per page (behind the headline).
import { Link } from 'react-router-dom';
import Seo from './Seo';
import { ogCard } from '../../config/ogImages';
import { SITE_URL, breadcrumbJsonLd, faqJsonLd, marketingEntityJsonLd } from '../../utils/seo';

const WRAP = 'mx-auto max-w-5xl';
const LINK = 'font-semibold text-maroon underline underline-offset-2';

export const TextLink = ({ to, children }) => <Link to={to} className={LINK}>{children}</Link>;

/** One titled band. `tint` puts it on blush instead of cream. */
export function InfoSection({ id, title, lead, tint = false, children }) {
  return (
    <section aria-labelledby={id} className={`px-5 py-12 sm:px-8 sm:py-16 ${tint ? 'bg-blush' : ''}`}>
      <div className={WRAP}>
        <h2 id={id} className="max-w-3xl font-display text-2xl font-extrabold tracking-[-0.03em] text-ink sm:text-4xl">{title}</h2>
        {lead && <p className="mt-3 max-w-2xl text-base leading-relaxed text-ink/80 sm:text-lg">{lead}</p>}
        <div className="mt-8">{children}</div>
      </div>
    </section>
  );
}

export default function InfoPage({ path, crumbs = [], crumb, og, title, description, heading, accent, lead, illo, faqs, extraJsonLd = [], cta, children }) {
  const trail = [{ name: 'Home', path: '/' }, ...crumbs];
  return (
    <div className="bg-canvas text-ink">
      <Seo
        title={title}
        description={description}
        canonical={`${SITE_URL}${path}`}
        image={ogCard(og)}
        jsonLd={[
          marketingEntityJsonLd(path),
          breadcrumbJsonLd({ items: [...trail, { name: crumb, path }] }),
          faqJsonLd({ faqs }),
          ...extraJsonLd,
        ]}
      />

      <section className="relative overflow-hidden px-5 pb-12 pt-12 sm:px-8 sm:pb-16 sm:pt-16" aria-labelledby="page-title">
        <img src="/brand/ds/02-ee/mt-ee-thread-pink.svg" alt="" aria-hidden="true" width="820" height="101"
          className="pointer-events-none absolute -right-40 bottom-0 hidden w-[820px] max-w-none opacity-60 lg:block" />
        <div className={`${WRAP} relative grid items-center gap-8 lg:grid-cols-[1.5fr_1fr]`}>
          <div>
            <nav aria-label="Breadcrumb" className="mb-5 text-sm">
              <ol className="flex flex-wrap gap-2">
                {trail.map((t) => <li key={t.path}><Link to={t.path}>{t.name}</Link> <span aria-hidden="true">/</span></li>)}
                <li aria-current="page" className="font-semibold">{crumb}</li>
              </ol>
            </nav>
            <h1 id="page-title" className="font-display text-4xl font-extrabold leading-[1.05] tracking-[-0.035em] text-maroon sm:text-6xl">
              {heading} <span className="font-serif font-normal italic tracking-normal">{accent}</span>
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed">{lead}</p>
          </div>
          <img src={`/brand/ds/04-illustrations/mt-illo-${illo}-light.svg`} alt="" aria-hidden="true" className="mx-auto hidden w-full max-w-xs lg:block" />
        </div>
      </section>

      {children}

      <InfoSection id="questions" title="Questions">
        <dl className="max-w-3xl divide-y divide-ink/10 border-y border-ink/10">
          {faqs.map((f) => (
            <div key={f.q} className="py-5">
              <dt className="font-semibold">{f.q}</dt>
              <dd className="mt-2 leading-relaxed text-ink/80">{f.a}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-10 flex flex-wrap items-center gap-4">
          <Link to={cta.to} className="mt-btn mt-btn--primary hover:no-underline">{cta.label}</Link>
          {cta.more}
        </div>
      </InfoSection>
    </div>
  );
}
