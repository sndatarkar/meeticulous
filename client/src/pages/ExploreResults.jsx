/**
 * ExploreResults.jsx — results of the Explore hub.
 * Route: /explore/services?q=&category=&service=&city=&mode=&price=&page=
 *
 * The address is the source of truth (utils/exploreUrl.js), so every view can be
 * shared. Ranking, filtering and fallbacks all happen in GET /api/explore.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { X } from 'lucide-react';
import ExploreSearch from '../components/explore/ExploreSearch';
import ServiceGrid, { LoadError } from '../components/explore/ServiceGrid';
import Pagination from '../components/guest/Pagination';
import Seo from '../components/common/Seo';
import { useAuth } from '../context/AuthContext';
import { ogCard } from '../config/ogImages';
import { SITE_URL, breadcrumbJsonLd, collectionPageJsonLd } from '../utils/seo';
import { exploreHref, hasSearch, readFilters } from '../utils/exploreUrl';
import { getExploreServices } from '../services/api';

const TYPE = 'services';
const PATH = `/explore/${TYPE}`;
const PAGE_SIZE = 12;
const MORE_SIZE = 8;
const NO_FACETS = { professions: [], cities: [] };
const TITLE = 'Book 1:1 Services Online or In Person — Meeticulous';
const DESCRIPTION = 'Browse 1:1 sessions with mentors, consultants and coaches. Filter by profession, city and price, then book in minutes.';

// Results that are not what was asked for say so.
function fallbackNote(match, q, { city, mode }) {
  const where = [mode === 'offline' ? 'in person' : mode, city && `in ${city}`].filter(Boolean).join(' ');
  if (match === 'partial') return `No exact match for “${q}”. Showing the closest matches.`;
  if (match === 'relaxed_topic') return `No “${q}” services ${where} yet. Here’s everything else ${where}.`;
  if (match === 'relaxed_location') return `No services in ${city} yet. Showing online services you can book from anywhere.`;
  return '';
}

export default function ExploreResults() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const filters = useMemo(() => readFilters(params), [params]);
  const key = JSON.stringify(filters);
  const searching = hasSearch(filters);

  const [result, setResult] = useState(null); // the last good API answer
  const [status, setStatus] = useState('loading'); // 'loading' | 'ready' | 'error'
  const [attempt, setAttempt] = useState(0);
  const [more, setMore] = useState([]);
  const settledKey = useRef(null);

  const go = (patch, { replace = false } = {}) => {
    const next = { ...filters, page: 1, ...patch };
    // New words are a new search: don't keep it inside the one service a directory link chose.
    if (next.q !== filters.q) next.service = '';
    const href = exploreHref(TYPE, next, params);
    if (href === exploreHref(TYPE, filters, params)) { window.scrollTo(0, 0); return; } // no duplicate step for Back
    // A filter refines what is on screen, so the docked bar and the place in the list stay.
    navigate(href, { replace, state: replace ? { keepScroll: true } : undefined });
  };

  useEffect(() => {
    // Only the address was tidied (see below): the results on screen already answer it.
    if (settledKey.current === key) { settledKey.current = null; return undefined; }
    const controller = new AbortController();
    const { q, category, service, city, mode, price, page } = filters;
    setStatus('loading');
    getExploreServices({ q, category, service, city, mode, price, page, limit: PAGE_SIZE }, { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        // Too many requests from this network answers 200 with nothing in it: that is not "no matches".
        if (data.meta?.rateLimited) { setResult(null); setStatus('error'); return; }
        // A page past the end (an old or edited link): show the last real one.
        const { total, totalPages } = data.meta || {};
        if (total > 0 && totalPages && page > totalPages) {
          navigate(exploreHref(TYPE, { ...filters, page: totalPages }, params), { replace: true });
          return;
        }
        setResult(data);
        setStatus('ready');
        // "yoga in Nagpur" → search "yoga", City "Nagpur". Replaced, not pushed, so Back still
        // leaves the page, and not fetched again, so one search is logged once.
        const { parsed, applied } = data.filters || {};
        if (typeof parsed?.rest === 'string' && applied && (parsed.location || ['online', 'offline'].includes(parsed.mode))) {
          const tidy = { ...filters, q: parsed.rest, city: applied.city || '', mode: applied.mode || '' };
          const tidyKey = JSON.stringify(tidy);
          if (tidyKey !== key) {
            settledKey.current = tidyKey;
            navigate(exploreHref(TYPE, tidy, params), { replace: true, state: { keepScroll: true } });
          }
        }
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setResult(null);
        setStatus('error');
      });
    return () => controller.abort();
    // `key` stands for filters; params and navigate only matter when it changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);

  // The start page offers a row based on this.
  useEffect(() => {
    const { q, category, city, mode } = filters;
    if (!(q || category || city)) return;
    const last = Object.fromEntries(Object.entries({ q, category, city, mode }).filter(([, value]) => value));
    try {
      sessionStorage.setItem(`meeticulous:explore-search:${user?.id || 'guest'}`, JSON.stringify(last));
    } catch {
      // Search still works when browser storage is off.
    }
  }, [filters, user?.id]);

  const services = result?.services || [];
  const meta = result?.meta || {};
  const ready = status === 'ready';
  const lastPage = filters.page >= (meta.totalPages || 0);
  const showMore = searching && ready && lastPage;

  // A short list should not be a dead end.
  useEffect(() => {
    if (!showMore) { setMore([]); return undefined; }
    const controller = new AbortController();
    getExploreServices({ page: 1, limit: PAGE_SIZE, log: 0 }, { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setMore(data.services || []); })
      .catch(() => {});
    return () => controller.abort();
  }, [showMore, key]);
  const shown = new Set(services.map(service => service.id));
  const extra = more.filter(service => !shown.has(service.id)).slice(0, MORE_SIZE);

  const heading = filters.q ? `Services for “${filters.q}”` : searching ? 'Matching services' : 'All services';
  // Only directory links (/services/<profession>) set this one, so it has no box of its own.
  const serviceName = filters.service.replace(/-/g, ' ');
  const { parsed, applied } = result?.filters || {};
  const asked = { city: applied?.city || parsed?.location || filters.city, mode: applied?.mode || parsed?.mode || filters.mode };
  const note = ready && services.length ? fallbackNote(meta.match, filters.q, asked) : '';
  const count = meta.total ?? services.length;
  const countText = status === 'error' ? 'Search is unavailable for a moment'
    : !result ? 'Searching…'
      : `${count} service${count === 1 ? '' : 's'} found${asked.city && !note ? ` in ${asked.city}` : ''}`;

  // Searched, filtered and paged views are thin copies of this page, and Google flagged such
  // views as soft 404s before: only the plain page, with something on it, is indexable.
  const noindex = searching || filters.page > 1 || (ready && services.length === 0);

  return (
    <div className="min-h-screen bg-[var(--bg-surface)]">
      <Seo
        title={TITLE}
        description={DESCRIPTION}
        image={ogCard('explore')}
        canonical={`${SITE_URL}${PATH}`}
        robots={noindex ? 'noindex, follow' : undefined}
        jsonLd={[
          collectionPageJsonLd({ name: TITLE, description: DESCRIPTION, url: PATH }),
          breadcrumbJsonLd({ items: [{ name: 'Home', path: '/' }, { name: 'Explore', path: '/explore' }, { name: 'Services', path: PATH }] }),
        ]}
      />

      <div className="mx-auto w-[calc(100%-var(--space-7))] max-w-7xl pb-[var(--space-11)] pt-[var(--space-6)] sm:w-[calc(100%-var(--space-9))]">
        <div className="mx-auto max-w-5xl">
          <ExploreSearch type={TYPE} filters={filters} facets={result?.facets || NO_FACETS}
            onSearch={q => go({ q })}
            onFilter={patch => go(patch, { replace: true })} />
        </div>

        <div className="mb-[var(--space-6)] mt-[var(--space-8)] flex flex-wrap items-end justify-between gap-x-[var(--space-6)] gap-y-[var(--space-2)]">
          <div className="min-w-0">
            <h1 className="m-0 break-words font-heading text-[length:var(--text-h3)] leading-tight text-[var(--fg-heading)]">{heading}</h1>
            <p className="m-0 mt-[var(--space-1)] text-sm text-[var(--fg-2)]" aria-live="polite">{countText}</p>
          </div>
          {searching && (
            <button type="button" onClick={() => navigate(exploreHref(TYPE, {}, params))}
              className="min-h-[var(--control-m)] text-[length:var(--text-body-s)] font-semibold text-[var(--fg-brand)] underline-offset-4 hover:underline">
              Clear search and filters
            </button>
          )}
        </div>

        {filters.service && (
          <button type="button" aria-label={`Remove filter: ${serviceName}`} onClick={() => go({ service: '' }, { replace: true })}
            className="mb-[var(--space-6)] inline-flex min-h-[var(--control-m)] items-center gap-[var(--space-3)] rounded-full border border-[var(--border-2)] px-[var(--space-5)] text-[length:var(--text-body-s)] font-medium text-[var(--fg-1)] hover:bg-[var(--bg-page)]">
            {serviceName}
            <X size={16} aria-hidden="true" />
          </button>
        )}

        {note && (
          <p role="status" className="m-0 mb-[var(--space-6)] rounded-md bg-[var(--bg-blush)] px-[var(--space-5)] py-[var(--space-4)] text-sm text-[var(--fg-1)]">{note}</p>
        )}

        {status === 'error' ? <LoadError onRetry={() => setAttempt(current => current + 1)} />
          : ready && services.length === 0 ? (
            <div className="rounded-xl bg-[var(--bg-page)] px-[var(--space-6)] py-[var(--space-11)] text-center">
              <p className="m-0 font-heading text-xl font-bold text-[var(--fg-heading)]">No services match yet</p>
              <p className="m-0 mt-[var(--space-2)] text-sm text-[var(--fg-2)]">
                {searching ? 'Try fewer words, or clear a filter.' : 'New services are added often. Please check again soon.'}
              </p>
            </div>
          ) : (
            <ServiceGrid services={services} loading={!result} dim={status === 'loading'} count={PAGE_SIZE}
              rankOffset={(filters.page - 1) * PAGE_SIZE} />
          )}

        {ready && meta.totalPages > 1 && (
          <Pagination page={filters.page} totalPages={meta.totalPages} hrefFor={page => exploreHref(TYPE, { ...filters, page }, params)} />
        )}

        {showMore && extra.length > 0 && (
          <section aria-labelledby="explore-more" className="mt-[var(--space-11)]">
            <h2 id="explore-more" className="m-0 mb-[var(--space-6)] font-heading text-[length:var(--text-h4)] text-[var(--fg-heading)]">More services to explore</h2>
            <ServiceGrid services={extra} rankOffset={services.length} />
          </section>
        )}
      </div>
    </div>
  );
}
