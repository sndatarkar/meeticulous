/**
 * ExploreResults.jsx — one results page of the Explore hub: services, hosts, courses or products.
 * Route: /explore/<type>?q=&category=&service=&city=&mode=&price=&kind=&page=
 *
 * The address is the source of truth (utils/exploreUrl.js), so every view can be
 * shared. Ranking, filtering and fallbacks all happen in GET /api/explore.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { X } from 'lucide-react';
import ExploreSearch from '../components/explore/ExploreSearch';
import ExploreTabs from '../components/explore/ExploreTabs';
import CardGrid, { LoadError } from '../components/explore/CardGrid';
import TrackedResults from '../components/explore/TrackedResults';
import Pagination from '../components/guest/Pagination';
import Seo from '../components/common/Seo';
import { useAuth } from '../context/AuthContext';
import { ogCard } from '../config/ogImages';
import { SITE_URL, breadcrumbJsonLd, collectionPageJsonLd, faqJsonLd, organizationJsonLd } from '../utils/seo';
import { EXPLORE_FAQS } from '../data/exploreFaqs';
import { OPEN_TYPES, TYPES } from '../config/exploreTypes';
import { exploreHref, hasSearch, readFilters, tabHref } from '../utils/exploreUrl';
import { holdAnswer, takeAnswer } from '../utils/exploreAnswer';
import { getExploreServices } from '../services/api';

const PAGE_SIZE = 12;
const MORE_SIZE = 8;
const NO_FACETS = { professions: [], cities: [], kinds: [] };
// Filters the API may find in the typed words, besides city and mode.
const READ_FROM_WORDS = ['price', 'category', 'service', 'kind'];
const itemsOf = data => data?.items || data?.services || [];

// Results that are not what was asked for say so.
function fallbackNote(match, q, { city, mode }, many) {
  const where = [mode === 'offline' ? 'in person' : mode, city && `in ${city}`].filter(Boolean).join(' ');
  if (match === 'partial') return `No exact match for “${q}”. Showing the closest matches.`;
  if (match === 'relaxed_topic') return `No “${q}” ${many} ${where} yet. Here’s everything else ${where}.`;
  if (match === 'relaxed_location') return `No ${many} in ${city} yet. Showing ${many === 'hosts' ? 'hosts you can book online' : 'online services you can book'} from anywhere.`;
  return '';
}

export default function ExploreResults({ type }) {
  const { label, one, many, title, description } = TYPES[type];
  const path = `/explore/${type}`;
  const { pathname, search, state } = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const filters = useMemo(() => readFilters(params), [params]);
  const key = `${type}:${JSON.stringify(filters)}`;
  const searching = hasSearch(filters, type);
  // Filters the last search set by its words ("free seo"). They belong to those words, so
  // they go when new words are searched. One the guest picks or changes is theirs and stays.
  const fromWords = (state?.read || []).filter(name => filters[name]);
  const remember = names => (names.length ? { read: names } : {});

  const [answer, setAnswer] = useState(null); // the last good API answer
  const [status, setStatus] = useState('loading'); // 'loading' | 'ready' | 'error'
  const [attempt, setAttempt] = useState(0);
  const [more, setMore] = useState([]);
  const settledKey = useRef(null);
  const asking = useRef(null); // what the answer on screen was asked for, before the address is tidied
  // The router keeps this component between tabs: an answer for another page is not ours to show.
  const result = answer && (answer.type || 'services') === type ? answer : null;

  const go = (patch, { replace = false } = {}) => {
    const next = { ...filters, page: 1, ...patch };
    // New words are a new search: don't keep it inside the one service a directory link chose.
    const newWords = next.q !== filters.q;
    if (newWords) {
      next.service = '';
      next.plain = ''; // belonged to the old words
      for (const name of fromWords) if (!(name in patch)) next[name] = '';
    }
    const href = exploreHref(type, next, params);
    if (href === exploreHref(type, filters, params)) { window.scrollTo(0, 0); return; } // no duplicate step for Back
    // A filter refines what is on screen, so the docked bar and the place in the list stay.
    // New words may fit another page better, so the API is asked to choose. A filter never moves the guest.
    const moveTo = newWords && next.q ? { choose: true } : undefined;
    navigate(href, { replace, state: replace ? { keepScroll: true, ...remember(newWords ? [] : fromWords.filter(name => !(name in patch))) } : moveTo });
  };

  useEffect(() => {
    // Only the address was tidied (see below): the results on screen already answer it.
    if (settledKey.current === key) { settledKey.current = null; return undefined; }
    const controller = new AbortController();
    const choose = Boolean(state?.choose);
    const settle = data => {
      // Too many requests from this network answers 200 with nothing in it: that is not "no matches".
      if (data.meta?.rateLimited) { setAnswer(null); setStatus('error'); return; }
      if (choose && OPEN_TYPES.includes(data.type) && data.type !== type) {
        // Replaced, so Back returns to the page the guest searched from.
        const href = tabHref(data.type, filters, params);
        holdAnswer(href, data);
        navigate(href, { replace: true });
        return;
      }
      // An API older than this page ignores `type` and sends services: that is not our answer.
      if ((data.type || 'services') !== type) { setAnswer(null); setStatus('error'); return; }
      // A page past the end (an old or edited link): show the last real one.
      const { total, totalPages } = data.meta || {};
      if (total > 0 && totalPages && filters.page > totalPages) {
        navigate(exploreHref(type, { ...filters, page: totalPages }, params), { replace: true });
        return;
      }
      asking.current = filters;
      setAnswer(data);
      setStatus('ready');
      // "free yoga in Nagpur" → search "yoga", Price "Free", City "Nagpur". Replaced, not pushed, so
      // Back still leaves the page, and not fetched again, so one search is logged once.
      const { parsed, applied } = data.filters || {};
      const read = READ_FROM_WORDS.filter(name => applied?.[name] !== undefined && applied[name] !== filters[name]);
      if (typeof parsed?.rest === 'string' && applied && (parsed.location || ['online', 'offline'].includes(parsed.mode) || read.length)) {
        const tidy = {
          ...filters, ...Object.fromEntries(read.map(name => [name, applied[name]])),
          q: parsed.rest, city: applied.city || filters.city, mode: applied.mode || filters.mode,
        };
        const tidyKey = `${type}:${JSON.stringify(tidy)}`;
        if (tidyKey !== key) {
          settledKey.current = tidyKey;
          const set = read.filter(name => applied[name]);
          navigate(exploreHref(type, tidy, params), { replace: true, state: { keepScroll: true, ...remember([...new Set([...fromWords, ...set])]) } });
        }
      }
    };

    const held = takeAnswer(pathname + search);
    if (held) { settle(held); return undefined; }
    const { q, category, service, city, mode, price, kind, plain, page } = filters;
    setStatus('loading');
    getExploreServices({
      type: choose ? 'auto' : type, ...(choose ? { prefer: type } : {}),
      q, category, service, city, mode, price, kind, ...(plain ? { plain } : {}), page, limit: PAGE_SIZE,
    }, { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) settle(data); })
      .catch(() => {
        if (controller.signal.aborted) return;
        setAnswer(null);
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

  const items = itemsOf(result);
  const { q: query = '', page: viewPage = 1, ...viewFilters } = asking.current || {};
  const meta = result?.meta || {};
  const ready = status === 'ready' && Boolean(result);
  const lastPage = filters.page >= (meta.totalPages || 0);
  const showMore = searching && ready && lastPage;

  // A short list should not be a dead end.
  useEffect(() => {
    if (!showMore) { setMore([]); return undefined; }
    const controller = new AbortController();
    getExploreServices({ type, page: 1, limit: PAGE_SIZE, log: 0 }, { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setMore(itemsOf(data)); })
      .catch(() => {});
    return () => controller.abort();
  }, [showMore, key, type]);
  const shown = new Set(items.map(item => item.id));
  const extra = more.filter(item => !shown.has(item.id)).slice(0, MORE_SIZE);

  const profession = filters.category && answer?.facets?.professions?.find(item => item.slug === filters.category)?.label;
  const heading = filters.q ? `${label} for “${filters.q}”` : profession ? `${profession} ${many}` : searching ? `Matching ${many}` : `All ${many}`;
  // Only directory links (/services/<profession>) set this one, so it has no box of its own.
  const serviceName = filters.service.replace(/-/g, ' ');
  const { parsed, applied } = result?.filters || {};
  const asked = { city: applied?.city || parsed?.location || filters.city, mode: applied?.mode || parsed?.mode || filters.mode };
  const note = ready && items.length ? fallbackNote(meta.match, filters.q, asked, many) : '';
  // Typing errors are fixed openly: say what was searched instead.
  const corrected = ready && items.length && !meta.match?.startsWith('relaxed') ? meta.corrected || '' : '';
  const count = meta.total ?? items.length;
  const inCity = asked.city && !note && TYPES[type].filters.includes('city') ? ` in ${asked.city}` : '';
  const countText = status === 'error' ? 'Search is unavailable for a moment'
    : !result ? 'Searching…'
      // The note already says these are not matches.
      : meta.match?.startsWith('relaxed') ? ''
        : `${count} ${count === 1 ? one : many} found${inCity}`;
  const counts = answer?.meta?.counts;
  const elsewhere = OPEN_TYPES.filter(name => name !== type && counts?.[name] > 0);

  // Searched, filtered and paged views are thin copies of this page, and Google flagged such
  // views as soft 404s before: only the plain page, with something on it, is indexable.
  const { page: pageNumber, ...controls } = filters;
  const noindex = Object.values(controls).some(Boolean) || pageNumber > 1 || (ready && items.length === 0);

  const help = EXPLORE_FAQS[type];

  return (
    <div className="min-h-screen bg-[var(--bg-surface)]">
      <Seo
        title={title}
        description={description}
        image={ogCard('explore')}
        canonical={`${SITE_URL}${path}`}
        robots={noindex ? 'noindex, follow' : undefined}
        jsonLd={[
          collectionPageJsonLd({ name: title, description, url: path }),
          breadcrumbJsonLd({ items: [{ name: 'Home', path: '/' }, { name: 'Explore', path: '/explore' }, { name: label, path }] }),
          organizationJsonLd(),
          // Schema only where the reader sees the questions.
          !noindex && faqJsonLd({ faqs: help.faqs }),
        ].filter(Boolean)}
      />

      <div className="mx-auto w-[calc(100%-var(--space-7))] max-w-7xl pb-[var(--space-11)] pt-[var(--space-6)] sm:w-[calc(100%-var(--space-9))]">
        <ExploreSearch type={type} filters={filters} facets={answer?.facets || NO_FACETS}
          onSearch={q => go({ q })}
          onFilter={patch => go(patch, { replace: true })} />
        <div className="mt-[var(--space-6)]">
          <ExploreTabs type={type} filters={filters} counts={counts} extra={params} state={remember(fromWords)} />
        </div>

        <div className="mb-[var(--space-6)] mt-[var(--space-8)] flex flex-wrap items-end justify-between gap-x-[var(--space-6)] gap-y-[var(--space-2)]">
          <div className="min-w-0">
            <h1 className="m-0 break-words font-heading text-[length:var(--text-h3)] leading-tight text-[var(--fg-heading)]">{heading}</h1>
            <p className="m-0 mt-[var(--space-1)] text-sm text-[var(--fg-2)]" aria-live="polite">{countText}</p>
          </div>
          {searching && (
            <button type="button" onClick={() => navigate(exploreHref(type, {}, params))}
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

        {corrected && <p role="status" className="m-0 mb-[var(--space-4)] text-sm text-[var(--fg-2)]">Showing results for <strong className="text-[var(--fg-1)]">{corrected}</strong>.</p>}
        {note && (
          <p role="status" className="m-0 mb-[var(--space-6)] rounded-md bg-[var(--bg-blush)] px-[var(--space-5)] py-[var(--space-4)] text-sm text-[var(--fg-1)]">{note}</p>
        )}

        <TrackedResults answer={status === 'ready' ? result : null} items={items} own={user?.username}
          view={{ type, query, filters: viewFilters, page: viewPage }} rankOffset={(viewPage - 1) * PAGE_SIZE}>
        {status === 'error' ? <LoadError type={type} onRetry={() => setAttempt(current => current + 1)} />
          : ready && items.length === 0 ? (
            <div className="rounded-xl bg-[var(--bg-page)] px-[var(--space-6)] py-[var(--space-11)] text-center">
              <p className="m-0 font-heading text-xl font-bold text-[var(--fg-heading)]">No {many} match yet</p>
              <p className="m-0 mt-[var(--space-2)] text-sm text-[var(--fg-2)]">
                {searching ? 'Try fewer words, or clear a filter.' : `New ${many} are added often. Please check again soon.`}
              </p>
              {elsewhere.length > 0 && (
                <div className="mt-[var(--space-6)] flex flex-wrap justify-center gap-[var(--space-3)]">
                  {elsewhere.map(name => (
                    <Link key={name} to={tabHref(name, filters, params)} state={remember(fromWords)} className="mt-btn mt-btn--secondary">
                      {`See ${counts[name]} ${counts[name] === 1 ? TYPES[name].one : TYPES[name].many}`}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <CardGrid key={items.map(item => item.id).join()} type={type} items={items} loading={!result} dim={status === 'loading'} count={PAGE_SIZE}
              rankOffset={(filters.page - 1) * PAGE_SIZE} />
          )}
        </TrackedResults>

        {ready && meta.totalPages > 1 && (
          <Pagination page={filters.page} totalPages={meta.totalPages} hrefFor={page => exploreHref(type, { ...filters, page }, params)} />
        )}

        {showMore && extra.length > 0 && (
          <section aria-labelledby="explore-more" className="mt-[var(--space-11)]">
            <h2 id="explore-more" className="m-0 mb-[var(--space-6)] font-heading text-[length:var(--text-h4)] text-[var(--fg-heading)]">{`More ${many} to explore`}</h2>
            <CardGrid type={type} items={extra} rankOffset={items.length} />
          </section>
        )}

        {!noindex && (
          <section aria-labelledby="explore-help" className="mt-[var(--space-11)] border-t-2 border-[var(--border-1)] pt-[var(--space-9)]">
            <h2 id="explore-help" className="m-0 font-heading text-[length:var(--text-h4)] text-[var(--fg-heading)]">{help.title}</h2>
            <div className="mt-[var(--space-6)] grid gap-x-[var(--space-9)] gap-y-[var(--space-7)] md:grid-cols-2">
              {help.faqs.map(({ q, a, to, link }) => (
                <div key={q}>
                  <h3 className="m-0 text-[length:var(--text-body)] font-semibold text-[var(--fg-heading)]">{q}</h3>
                  <p className="m-0 mt-[var(--space-2)] text-[length:var(--text-body-s)] leading-relaxed text-[var(--fg-2)]">
                    {a}
                    {to && <>{' '}<Link to={to} className="font-semibold text-[var(--fg-brand)] underline underline-offset-4">{link}</Link></>}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
