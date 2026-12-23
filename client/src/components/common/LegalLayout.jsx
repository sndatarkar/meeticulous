import { Link } from 'react-router-dom';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import Seo from './Seo';
import { SITE_URL } from '../../utils/seo';
import { ogCard } from '../../config/ogImages';

/**
 * Shared chrome for the legal pages (/terms, /privacy, /refund). Keeps the three
 * documents visually consistent and cross-linked. The canonical text lives inline
 * in each page component (Terms.jsx, Privacy.jsx, Refund.jsx).
 */

// Effective date for the commercial legal set (/terms, /guest-terms, /refund, host pair).
// Set to the go-live date of the marketplace model (v4): the host is the seller, the
// contract is host↔guest, and Meeticulous invoices only its own fee + commission. Change
// this ONE constant to shift the effective date across all the pages that import it.
export const MARKETPLACE_EFFECTIVE = '7 August 2026';

// '28 November 2026' → '2026-11-28' (the page's own "Last updated" text, so schema and
// the visible date can never disagree). Locale-free; '' when it doesn't parse.
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
export const legalIsoDate = (text) => {
  const m = String(text || '').trim().match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  const mi = m ? MONTHS.indexOf(m[2].toLowerCase()) : -1;
  return mi < 0 ? '' : `${m[3]}-${String(mi + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
};

// WebPage node for a legal document: dateModified = its "Last updated" date.
export const legalPageJsonLd = ({ title, url, description, updated }) => {
  const iso = legalIsoDate(updated);
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    '@id': `${url}#webpage`,
    url,
    name: title,
    ...(description ? { description } : {}),
    ...(iso ? { dateModified: iso } : {}),
    inLanguage: 'en-IN',
    isPartOf: { '@id': `${SITE_URL}/#website` },
    publisher: { '@id': `${SITE_URL}/#organization` },
  };
};

export const Section = ({ title, children }) => (
  <section className="mb-7 last:mb-0">
    <h2 className="text-[15px] font-semibold mb-2 text-ink">{title}</h2>
    <div className="text-sm text-gray-600 leading-relaxed space-y-2.5">{children}</div>
  </section>
);

const POLICIES = [
  { to: '/terms',           label: 'Terms of Use' },
  { to: '/privacy',         label: 'Privacy Policy' },
  { to: '/guest-terms',     label: 'Guest Booking Terms' },
  { to: '/refund',          label: 'Refund & Cancellation' },
  { to: '/host-agreement',  label: 'Host Agreement' },
  { to: '/host-fees',       label: 'Host Fee Schedule' },
];

export default function LegalLayout({
  title,
  updated = '20 June 2026',
  // `effective` defaults to `updated`. The commercial legal set may carry a future
  // effective date (see MARKETPLACE_EFFECTIVE) when it describes how the platform will
  // operate once a pricing/model change ships — a legal page that contradicts how the
  // product actually behaves today is worse than no page at all.
  effective,
  current,
  intro,
  description,
  robots, // e.g. 'noindex' for a page that is not public yet
  children,
}) {
  useDocumentMeta({ title: `${title} | Meeticulous` });
  const canonical = current ? `${SITE_URL}${current}` : undefined;
  const metaDescription = description || `${title} for Meeticulous — appointment booking infrastructure for independent professionals in India.`;

  return (
    <div className="min-h-screen" style={{ background: "#F8FAFC" }}>
    <Seo
      title={`${title} | Meeticulous`}
      description={metaDescription}
      canonical={canonical}
      {...(robots ? { robots } : {})}
      image={current ? ogCard(current.replace(/^\//, '')) : undefined}
      jsonLd={canonical ? legalPageJsonLd({ title, url: canonical, description: metaDescription, updated }) : undefined}
    />
    <div className="app-container py-8 sm:py-12">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-2xl sm:text-3xl font-bold mb-1 text-ink">{title}</h1>
        <p className="text-xs text-gray-400 mb-6">Last updated: <time dateTime={legalIsoDate(updated) || undefined}>{updated}</time> &middot; Effective: {effective || updated}</p>

        {/* Cross-links between the three documents */}
        <nav className="flex flex-wrap gap-2 mb-7" aria-label="Legal documents">
          {POLICIES.map((p) => (
            <Link
              key={p.to}
              to={p.to}
              className={`inline-flex items-center px-3 py-1 rounded-full border text-xs transition-colors hover:no-underline ${
                current === p.to
                  ? 'bg-primary/10 border-primary/30 text-primary font-semibold'
                  : 'border-gray-200 text-gray-500 hover:text-primary hover:border-primary/30'
              }`}
            >
              {p.label}
            </Link>
          ))}
        </nav>

        <div className="page-card p-6 sm:p-8">
          {intro && (
            <div className="text-sm text-gray-600 leading-relaxed space-y-2.5 mb-7 pb-7 border-b border-gray-100">
              {intro}
            </div>
          )}
          {children}
        </div>

        <p className="mt-6 text-center text-xs text-gray-400">
          Operated by Rajmudra Media LLP
        </p>
      </div>
    </div>
    </div>
  );
}
