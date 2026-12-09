import { Link, useLocation } from 'react-router-dom';
import { FOUNDER, reviewedOn, formatReviewDate } from '../../data/pageReviews';

/**
 * "Reviewed by Shubham Datarkar, Founder · Updated 9 Dec 2026" (audit M-1).
 *
 * The visible half of the founder byline; the JSON-LD half is reviewByline() in
 * utils/seo.js. Every page whose schema carries the byline renders this, so the
 * structured data matches what a reader sees. Date: data/pageReviews.js, or
 * `date` (ISO yyyy-mm-dd) for pages with their own record (help docs).
 * Default: a full-width strip above the page's Guides/FAQ. `inline`: just the
 * line, for pages that place it inside their own column (glossary, help docs).
 * Always renders (never null): it sits on prerendered pages.
 */
export default function PageByline({ date, inline = false, className = inline ? 'mt-3' : 'bg-canvas' }) {
  const { pathname } = useLocation();
  const iso = date || reviewedOn(pathname);
  const line = (
    <p className={`font-sans text-[13px] leading-relaxed text-ink/70 ${inline ? className : 'mx-auto max-w-6xl'}`}>
      Reviewed by{' '}
      <Link to={FOUNDER.path} className="font-semibold text-maroon hover:underline">
        {FOUNDER.name}
      </Link>
      , {FOUNDER.jobTitle} <span aria-hidden="true">·</span> Updated{' '}
      <time dateTime={iso}>{formatReviewDate(iso)}</time>
    </p>
  );
  if (inline) return line;
  return <div className={`px-5 pt-10 sm:px-8 ${className}`}>{line}</div>;
}
