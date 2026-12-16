/**
 * Find.jsx — Public Explore page. Lists ranked SERVICES.
 * Route: /find  |  /find?category=yoga  |  /find?q=therapist&page=2
 *
 * Ranking is a precomputed per-service quality score (0–100) × search relevance,
 * served by GET /api/explore. URL state (q, category, service, page) is the source
 * of truth so every view is a shareable, crawlable link.
 */
import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams, Link } from 'react-router-dom';
import { Search, X, Sparkles, Briefcase } from 'lucide-react';
import ServiceCard from '../components/guest/FindServiceCard';
import Pagination from '../components/guest/Pagination';
import ExploreRecommendations, { ExploreCardCarousel, useExploreMobileLayout } from '../components/guest/ExploreRecommendations';
import Seo from '../components/common/Seo';
import '../components/common/exploreNavbarLogo.css';
import { useAuth } from '../context/AuthContext';
import { ogCard } from '../config/ogImages';
import { SITE_URL, collectionPageJsonLd, breadcrumbJsonLd } from '../utils/seo';
import { getExploreServices, getExploreCategories } from '../services/api';
import { sampleCategories, sampleServices, matchesSampleDate } from '../data/exploreSamples';

// Launch flag: flip true to show the placeholder instead of the live page.
const COMING_SOON = false;
const PAGE_SIZE = 12;
const INITIAL_GRID_SIZE = 8;
const resultsGrid = 'grid grid-cols-1 gap-x-[var(--space-5)] gap-y-[var(--space-6)] sm:grid-cols-2 lg:grid-cols-4';

function FindFull() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const mobile = useExploreMobileLayout();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [mobileField, setMobileField] = useState('explore-query');
  const mobileFilterTriggerRef = useRef(null);
  const [mobileFilterSlots, setMobileFilterSlots] = useState(null);

  // Full-screen mobile search sheet locks the page behind it.
  useEffect(() => {
    if (!mobileFiltersOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [mobileFiltersOpen]);

  useLayoutEffect(() => {
    if (!mobile) return;
    const trigger = document.getElementById('explore-navbar-filter-trigger');
    const panel = document.getElementById('explore-navbar-filter');
    if (trigger && panel) setMobileFilterSlots({ trigger, panel });
  }, [mobile]);

  // URL is the source of truth.
  const q        = searchParams.get('q') || '';
  const category = searchParams.get('category') || '';
  const service  = searchParams.get('service') || '';
  // Server caps results at 96 = 8 pages (exploreController.paginate).
  const page     = Math.max(1, Math.min(8, parseInt(searchParams.get('page'), 10) || 1));

  const [inputVal,   setInputVal]   = useState(q);
  const [rejectedQuery, setRejectedQuery] = useState(null);
  const [profession, setProfession] = useState(category);
  const [categories, setCategories] = useState([]);
  const [liveServices, setServices] = useState([]);
  const samplePreviewAllowed = import.meta.env.DEV && import.meta.env.MODE === 'development';
  const requestedPreview = samplePreviewAllowed && searchParams.get('preview') === 'samples';
  const [useFallbackSamples, setShowSamples] = useState(false);
  const showSamples = requestedPreview || useFallbackSamples;
  const searchHistoryKey = `meeticulous:explore-search:${showSamples ? 'preview' : user?.id || 'guest'}`;
  const [searchHistory, setSearchHistory] = useState(null);
  useEffect(() => {
    try {
      const search = JSON.parse(sessionStorage.getItem(searchHistoryKey));
      setSearchHistory({ key: searchHistoryKey, search });
    } catch {
      setSearchHistory(null);
    }
  }, [searchHistoryKey]);
  const date = showSamples ? searchParams.get('date') || '' : '';
  const [liveMeta,   setMeta]       = useState({ total: 0, totalPages: 0, page: 1 });
  // What the server understood ({text, location, mode}) + whether results are a
  // fallback ('exact' | 'partial' | 'relaxed_topic' | 'relaxed_location' | 'none').
  const [parsed,     setParsed]     = useState(null);
  const [fetching,   setFetching]   = useState(false);
  const [fetchError, setFetchError] = useState(false);
  const [retry, setRetry] = useState(0);

  const reqRef   = useRef(0);
  const abortRef = useRef(null);

  const filterAnchorRef = useRef(null);
  const filterFormRef = useRef(null);
  const filterStartRect = useRef(null);
  const [dockedFilter, setDockedFilter] = useState(null);
  const [dockedField, setDockedField] = useState('');
  const dockedTriggerRef = useRef(null);
  const expandedFilterRef = useRef(null);
  const fieldHighlightRef = useRef(null);

  useLayoutEffect(() => {
    if (mobile || !dockedFilter || !dockedField) return undefined;
    const form = expandedFilterRef.current;
    const highlight = fieldHighlightRef.current;
    const field = form?.querySelector('[data-active="true"]');
    if (!field || !highlight) return undefined;
    const updateHighlight = () => {
      highlight.style.transform = `translateX(${field.offsetLeft}px)`;
      highlight.style.width = `${field.offsetWidth}px`;
      highlight.style.height = `${field.offsetHeight}px`;
    };
    updateHighlight();
    const resize = new ResizeObserver(updateHighlight);
    resize.observe(form);
    resize.observe(field);
    return () => resize.disconnect();
  }, [dockedField, dockedFilter, mobile]);

  useEffect(() => {
    if (mobile) {
      filterStartRect.current = null;
      setDockedFilter(null);
      return undefined;
    }
    const anchor = filterAnchorRef.current;
    const slot = document.getElementById('explore-navbar-filter');
    const navbarRow = slot?.previousElementSibling;
    if (!anchor || !navbarRow?.hasAttribute('data-navbar-main-row')) return undefined;

    const updateDock = () => {
      const position = anchor.getBoundingClientRect();
      const shouldDock = position.top <= navbarRow.getBoundingClientRect().bottom;
      const form = filterFormRef.current;
      if (!form || shouldDock === slot.contains(form)) return;
      filterStartRect.current = form.getBoundingClientRect();
      if (!shouldDock) setDockedField('');
      setDockedFilter(current => shouldDock ? current ?? { slot, height: position.height } : null);
    };
    updateDock();
    window.addEventListener('scroll', updateDock, { passive: true });
    window.addEventListener('resize', updateDock);
    return () => {
      window.removeEventListener('scroll', updateDock);
      window.removeEventListener('resize', updateDock);
    };
  }, [mobile]);

  useLayoutEffect(() => {
    const from = filterStartRect.current;
    const form = filterFormRef.current;
    filterStartRect.current = null;
    if (!from || !form?.animate || !from.width || !from.height) return undefined;

    const tokens = getComputedStyle(form);
    const duration = parseFloat(tokens.getPropertyValue('--dur-slow'));
    if (!(duration > 0)) return undefined;

    const to = form.getBoundingClientRect();
    if (!to.width || !to.height) return undefined;
    const centerDelta = from.left + from.width / 2 - (to.left + to.width / 2);
    const offsetX = dockedFilter ? Math.min(-48, centerDelta) : Math.max(48, centerDelta);
    // Keep fast scrolls from sending the filter across the whole viewport.
    const offsetY = Math.max(-96, Math.min(96, from.top - to.top));
    const animation = form.animate([
      {
        transform: `translate(${offsetX}px, ${offsetY}px)`,
        maxWidth: `${from.width}px`,
      },
      { transform: 'none', maxWidth: `${to.width}px` },
    ], { duration, easing: tokens.getPropertyValue('--ease-out').trim() || 'ease-out' });
    return () => animation.cancel();
  }, [dockedFilter]);

  useEffect(() => {
    if (!dockedField || mobile) return undefined;
    if (dockedFilter) document.getElementById(dockedField)?.focus();
    const dismiss = event => {
      if (!filterFormRef.current?.parentElement?.contains(event.target)) setDockedField('');
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [dockedField, dockedFilter, mobile]);

  // Merge params, dropping empties; page 1 is implicit (omitted for clean URLs).
  const updateParams = useCallback((patch) => {
    const next = { q, category, service, date, page: String(page), ...patch };
    const sp = {};
    if (next.q)        sp.q = next.q;
    if (next.category) sp.category = next.category;
    if (next.service)  sp.service = next.service;
    if (next.date) sp.date = next.date;
    if (requestedPreview) sp.preview = 'samples';
    if (next.page && String(next.page) !== '1') sp.page = String(next.page);
    setSearchParams(sp, { replace: true });
  }, [q, category, service, date, page, requestedPreview, setSearchParams]);

  // Keep the box in sync when q changes from elsewhere (back button, clear pill).
  useEffect(() => { setInputVal(q); }, [q]);

  // Categories (once).
  useEffect(() => {
    getExploreCategories().then(res => setCategories(res.data.categories || [])).catch(() => {});
  }, []);

  // Fetch services. AbortController cancels the in-flight request when inputs change;
  // a monotonic reqId guards against a slow, superseded response overwriting fresh data.
  useEffect(() => {
    if (showSamples) return;
    const reqId = ++reqRef.current;
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setFetching(true);
    setFetchError(false);
    getExploreServices({ q, category, service, page, limit: PAGE_SIZE }, { signal: controller.signal })
      .then(res => {
        if (reqId !== reqRef.current) return;
        if (samplePreviewAllowed && !q && !category && !service && page === 1 && !res.data.services?.length) {
          setShowSamples(true);
          return;
        }
        setServices(res.data.services || []);
        setMeta(res.data.meta || { total: 0, totalPages: 0, page });
        setParsed(res.data.filters?.parsed || null);
      })
      .catch(err => {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return; // superseded
        if (reqId !== reqRef.current) return;
        setServices([]);
        setMeta({ total: 0, totalPages: 0, page: 1 });
        setParsed(null);
        if (samplePreviewAllowed) setShowSamples(true);
        else setFetchError(true);
      })
      .finally(() => { if (reqId === reqRef.current) setFetching(false); });
  }, [q, category, service, page, retry, showSamples, samplePreviewAllowed]);

  const displayedCategories = showSamples ? sampleCategories : categories;
  const selectedProfession = displayedCategories.find(item => item.slug === category)?.label
    || category.replace(/-/g, ' ');
  useEffect(() => { setProfession(selectedProfession); }, [selectedProfession]);
  const matchingSamples = showSamples ? sampleServices.filter(item => {
    const searchable = [item.title, item.description, item.hostName, item.categoryLabel, item.area].join(' ').toLowerCase();
    return q.toLowerCase().split(/\s+/).every(word => searchable.includes(word))
      && (!category || item.category === category)
      && (!service || item.slug === service)
      && matchesSampleDate(item, date);
  }) : [];
  const hasSearch = Boolean(q || category || service || date);
  const fullSamplePreview = showSamples && !hasSearch;
  const samplePages = Math.ceil(matchingSamples.length / PAGE_SIZE);
  const visiblePage = showSamples ? (hasSearch ? Math.min(page, samplePages || 1) : 1) : page;
  const sampleStart = (visiblePage - 1) * PAGE_SIZE;
  const services = fullSamplePreview
    ? matchingSamples
    : showSamples ? matchingSamples.slice(sampleStart, sampleStart + PAGE_SIZE) : liveServices;
  const meta = showSamples
    ? { total: matchingSamples.length, totalPages: samplePages }
    : liveMeta;
  const showRecommendations = services.length >= INITIAL_GRID_SIZE
    && (fullSamplePreview || (!showSamples && page === 1 && !q && !category && !service));
  const gridServices = showRecommendations ? services.slice(0, INITIAL_GRID_SIZE) : services;

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const v = inputVal.trim();
    if (!showSamples && v.length === 1) {
      setRejectedQuery(v);
      return;
    }
    setRejectedQuery(null);
    if (mobile) setMobileFiltersOpen(false);
    if (dockedField) {
      setDockedField('');
      dockedTriggerRef.current?.focus();
    }
    const typedProfession = profession.trim().toLowerCase();
    const professionSlug = typedProfession.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const nextCategory = displayedCategories.find(item =>
      item.label.toLowerCase() === typedProfession || item.slug === professionSlug,
    )?.slug ?? professionSlug;
    const nextSearch = { q: v, category: nextCategory };
    if (nextSearch.q || nextSearch.category) {
      setSearchHistory({ key: searchHistoryKey, search: nextSearch });
      try {
        sessionStorage.setItem(searchHistoryKey, JSON.stringify(nextSearch));
      } catch {
        // Keep the current search usable when browser storage is disabled.
      }
    }
    updateParams({
      ...nextSearch,
      service: nextCategory === category ? service : '',
      page: '1',
    });
  };
  const shortQueryMessage = !showSamples && rejectedQuery === inputVal.trim()
    ? <p role="alert" className="mt-1 text-sm text-[var(--fg-brand)]">Enter at least 2 characters to search.</p>
    : null;
  const clearSearch  = () => { setInputVal(''); updateParams({ q: '', page: '1' }); };
  const clearProfession = () => { setProfession(''); updateParams({ category: '', service: '', page: '1' }); };
  const handleCategory = (slug) => updateParams({ category: slug, service: '', page: '1' });

  // Crawlable hrefs preserving q + filters.
  const hrefFor = (p) => {
    const sp = new URLSearchParams();
    if (q) sp.set('q', q);
    if (category) sp.set('category', category);
    if (service) sp.set('service', service);
    if (date) sp.set('date', date);
    if (requestedPreview) sp.set('preview', 'samples');
    if (p > 1) sp.set('page', String(p));
    const s = sp.toString();
    return s ? `/find?${s}` : '/find';
  };

  const headingText = q
    ? `Results for "${q}"`
    : category
    ? `${displayedCategories.find(c => c.slug === category)?.label || category} services`
    : 'Explore all services';

  const firstLoad = fetching && services.length === 0;

  // "offline in Nagpur" — the filters the server peeled off the query.
  const pMode  = parsed?.mode === 'online' || parsed?.mode === 'offline' ? parsed.mode : '';
  const pWhere = [pMode, parsed?.location && `in ${parsed.location}`].filter(Boolean).join(' ');
  // Say so when results are a fallback, instead of passing them off as matches.
  const fallbackNote = !q || !services.length ? null
    : meta.match === 'partial'
    ? <>No exact match for “{q}” — showing the closest matches.</>
    : meta.match === 'relaxed_topic'
    ? <>No “{parsed?.text}” services {pWhere} yet — here’s everything else {pWhere}.</>
    : meta.match === 'relaxed_location'
    ? <>No services in {parsed?.location} yet — showing online {parsed?.text ? <>“{parsed.text}” </> : null}services you can book from anywhere.</>
    : null;

  // Faceted / searched / paginated Explore views are thin, duplicative variants of
  // the canonical /find (which they already canonicalize to). Google was indexing
  // them and flagging "soft 404" (the ?category=&service= combos are emitted as
  // crawlable links + ItemList JSON-LD from /services/:profession). noindex any
  // variant with an active param, or an empty result set; keep the bare /find
  // indexable. `follow` so crawlers still reach the host/service pages the cards link to.
  const noindex = showSamples || !!(q || category || service || page > 1) || (!fetching && services.length === 0);

  const mobileFilterButton = (
    <button ref={mobileFilterTriggerRef} type="button"
      aria-expanded={mobileFiltersOpen} aria-controls="explore-mobile-filter-panel"
      onClick={() => setMobileFiltersOpen(open => { if (!open) setMobileField('explore-query'); return !open; })}
      className="inline-flex h-[var(--control-m)] items-center justify-center gap-[var(--space-2)] !rounded-full border border-[var(--border-2)] bg-[var(--bg-surface)] px-[var(--space-4)] text-[length:var(--text-body-s)] font-semibold text-[var(--fg-1)] [box-shadow:var(--shadow-sm)] hover:bg-[var(--bg-page)]">
      <Search size={18} aria-hidden="true" />
      Search
    </button>
  );

  const searchForm = (
    <form ref={dockedFilter && !mobile ? expandedFilterRef : filterFormRef} role="search" onSubmit={handleSearchSubmit}
      onKeyDown={e => {
        if (mobile && e.key === 'Escape') {
          setMobileFiltersOpen(false);
          mobileFilterTriggerRef.current?.focus();
        }
      }}
      onFocus={e => {
        if (!mobile && e.target.matches('input[id]')) setDockedField(e.target.id);
      }}
      className={`mx-auto flex w-full max-w-3xl items-center border border-[var(--border-2)] [&_input:focus]:!shadow-none [&_input:focus]:!outline-none ${dockedFilter ? 'relative isolate rounded-full bg-[var(--bg-sunken)] [&>div]:!basis-0 [&>div]:!flex-1 [&>div]:!border-b-0 [&>div]:!py-[var(--space-4)]' : 'flex-wrap rounded-xl bg-[var(--bg-surface)] [box-shadow:var(--shadow-md)] md:flex-nowrap md:rounded-full md:[&>[data-active=true]]:rounded-full md:[&>[data-active=true]]:bg-[var(--bg-sunken)]'}`}>
      {dockedFilter && (
        <span ref={fieldHighlightRef} aria-hidden="true"
          className="pointer-events-none absolute left-0 -z-10 rounded-full bg-[var(--bg-surface)] [box-shadow:var(--shadow-sm)] motion-safe:transition-[transform,width,height] motion-safe:duration-300 motion-safe:ease-out" />
      )}
      <div data-active={dockedField === 'explore-query'} className="relative flex min-w-0 basis-full items-center gap-[var(--space-2)] border-b border-[var(--border-1)] px-[var(--space-5)] py-[var(--space-4)] text-left md:flex-1 md:basis-0 md:border-b-0 md:px-[var(--space-6)] md:py-[var(--space-3)]">
        <div className="min-w-0 flex-1">
          <label htmlFor="explore-query" className="mb-[var(--space-1)] block text-xs font-semibold text-[var(--fg-1)]">Name of service</label>
          <input
            id="explore-query"
            autoComplete="off"
            value={inputVal}
            onChange={e => setInputVal(e.target.value)}
            placeholder="Enter service name"
            className="block w-full !min-h-0 !border-0 !bg-transparent !p-0 text-base leading-normal !text-[var(--fg-1)] placeholder:text-sm placeholder:text-[var(--fg-2)]"
          />
          {shortQueryMessage}
        </div>
        {inputVal && (
          <button type="button" onClick={clearSearch}
            className="shrink-0 p-[var(--space-3)] text-[var(--fg-2)] hover:text-[var(--fg-brand)]" aria-label="Clear search">
            <X size={16} />
          </button>
        )}
        <span aria-hidden="true" className={`absolute right-0 top-1/2 hidden w-px -translate-y-1/2 bg-[var(--border-2)] md:block ${dockedFilter ? 'h-[var(--space-8)]' : 'h-[var(--space-7)]'}`} />
      </div>
      <div data-active={dockedField === 'explore-category'} className="relative flex min-w-0 basis-full items-center gap-[var(--space-2)] border-b border-[var(--border-1)] px-[var(--space-5)] py-[var(--space-4)] text-left md:flex-1 md:basis-0 md:border-b-0 md:px-[var(--space-6)] md:py-[var(--space-3)]">
        <div className="min-w-0 flex-1">
          <label htmlFor="explore-category" className="mb-[var(--space-1)] block text-xs font-semibold text-[var(--fg-1)]">Profession</label>
          <input
            id="explore-category"
            type="text"
            autoComplete="off"
            value={profession}
            onChange={e => setProfession(e.target.value)}
            placeholder="Enter profession"
            className="block w-full !min-h-0 !border-0 !bg-transparent !p-0 text-base leading-normal !text-[var(--fg-1)] placeholder:text-sm placeholder:text-[var(--fg-2)]"
          />
        </div>
        {profession && (
          <button type="button" onClick={clearProfession}
            className="shrink-0 p-[var(--space-3)] text-[var(--fg-2)] hover:text-[var(--fg-brand)]" aria-label="Clear profession">
            <X size={16} />
          </button>
        )}
        <span aria-hidden="true" className={`absolute right-0 top-1/2 hidden w-px -translate-y-1/2 bg-[var(--border-2)] md:block ${dockedFilter ? 'h-[var(--space-8)]' : 'h-[var(--space-7)]'}`} />
      </div>
      <div data-active={dockedField === 'explore-date'} className="min-w-0 flex-1 px-[var(--space-5)] py-[var(--space-4)] text-left md:px-[var(--space-6)] md:py-[var(--space-3)]">
        <label htmlFor="explore-date" className="mb-[var(--space-1)] block text-xs font-semibold text-[var(--fg-1)]">Date</label>
        {showSamples ? (
          <div className="relative">
            <input id="explore-date" type="date" value={date}
              onChange={e => updateParams({ date: e.target.value, page: '1' })}
              className={`block w-full !min-h-0 !border-0 !bg-transparent !p-0 text-sm leading-tight ${date ? '!text-[var(--fg-2)]' : '!text-transparent [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:size-full [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0'}`} />
            {!date && <span aria-hidden="true" className="pointer-events-none absolute inset-0 text-sm leading-tight !text-[var(--fg-2)]">Add dates</span>}
          </div>
        ) : (
          <input id="explore-date" type="text" placeholder="Add dates" disabled
            title="Check available dates on the service page"
            className="block w-full !min-h-0 !border-0 !bg-transparent !p-0 text-sm leading-tight placeholder:text-[var(--fg-2)]" />
        )}
      </div>
      <button type="submit" aria-label="Search"
        className="group order-last m-[var(--space-3)] ml-auto grid shrink-0 place-items-center rounded-full">
        <span className={`flex items-center justify-center gap-[var(--space-2)] rounded-full bg-[var(--action-primary)] text-[var(--fg-on-brand)] transition-colors group-hover:bg-[var(--action-primary-hover)] ${dockedFilter ? 'h-[var(--control-m)] px-[var(--space-5)] text-[length:var(--text-body-s)] font-semibold' : 'size-[var(--space-9)]'}`}>
          <Search size={18} aria-hidden="true" />
          {dockedFilter && 'Search'}
        </span>
      </button>
    </form>
  );

  const openDockedField = (event, field) => {
    dockedTriggerRef.current = event.currentTarget;
    setDockedField(active => active === field ? '' : field);
  };
  const suggestingProfessions = dockedField === 'explore-category';
  const suggestingServices = dockedField === 'explore-query';
  const draft = (suggestingProfessions ? profession : inputVal).trim().toLowerCase();
  const suggestions = dockedField && (suggestingServices || suggestingProfessions)
    ? [...new Set((suggestingProfessions ? displayedCategories.map(item => item.label) : services.map(item => item.title))
      .filter(label => label && label.toLowerCase().includes(draft)))].slice(0, 6)
    : [];
  const suggestionsHeading = suggestingProfessions ? 'Suggested professions' : 'Suggested services';
  const suggestionButtons = suggestions.map(label => (
    <button key={label} type="button"
      onClick={() => {
        if (suggestingProfessions) setProfession(label);
        else setInputVal(label);
        setDockedField('');
      }}
      className="flex w-full items-center gap-[var(--space-3)] rounded-md px-[var(--space-3)] py-[var(--space-2)] text-left text-[length:var(--text-body-s)] text-[var(--fg-1)] hover:bg-[var(--bg-page)]">
      <span className="grid size-[var(--control-s)] shrink-0 place-items-center rounded-sm bg-[var(--bg-blush)] text-[var(--fg-brand)]">
        <Briefcase size={16} aria-hidden="true" />
      </span>
      {label}
    </button>
  ));
  const compactSearch = (
    <div className="relative" onKeyDown={event => {
      if (dockedField && event.key === 'Escape') {
        setDockedField('');
        dockedTriggerRef.current?.focus();
      }
    }}>
      <div ref={filterFormRef} role={dockedField ? undefined : 'search'} aria-label="Explore search"
        className="mx-auto flex h-[var(--control-m)] w-full max-w-sm items-center rounded-full border border-[var(--border-2)] bg-[var(--bg-surface)] px-[var(--space-2)] [box-shadow:var(--shadow-sm)]">
        {[
          ['explore-query', 'Name of service', q || 'Service'],
          ['explore-category', 'Profession', selectedProfession || 'Profession'],
          ['explore-date', 'Date', date || 'Date'],
        ].map(([id, label, value], index) => (
          <div key={id} className="relative flex min-w-0 flex-1 items-center">
            <button type="button" aria-label={`Edit ${label.toLowerCase()}`}
              aria-expanded={dockedField === id} aria-controls="explore-docked-fields"
              onClick={event => openDockedField(event, id)}
              className="flex w-full min-w-0 items-center justify-center gap-[var(--space-3)] px-[var(--space-3)] text-[length:var(--text-body-s)] font-medium text-[var(--fg-1)] hover:text-[var(--fg-brand)]">
              {index === 0 && (
                <img src="/hostlab-mascots/booking.png" alt=""
                  className="size-[var(--space-7)] shrink-0 object-contain" />
              )}
              <span className="truncate">{value}</span>
            </button>
            {index < 2 && <span aria-hidden="true" className="absolute right-0 top-1/2 h-[var(--space-7)] w-px -translate-y-1/2 bg-[var(--border-2)]" />}
          </div>
        ))}
        <button type="button" aria-label="Open search filters"
          aria-expanded={!!dockedField} aria-controls="explore-docked-fields"
          onClick={event => openDockedField(event, 'explore-query')}
          className="group ml-[var(--space-2)] grid w-[var(--space-9)] shrink-0 place-items-center">
          <span className="grid size-[var(--control-s)] place-items-center rounded-full bg-[var(--action-primary)] text-[var(--fg-on-brand)] group-hover:bg-[var(--action-primary-hover)]">
            <Search size={16} aria-hidden="true" />
          </span>
        </button>
      </div>
      {dockedField && dockedFilter && <>
        {createPortal(
          <div aria-hidden="true" className="fixed inset-0 z-40 bg-[var(--bg-overlay)]" />,
          dockedFilter.slot.closest('nav').parentElement,
        )}
        <div id="explore-docked-fields"
          className="absolute inset-x-0 top-full mt-[var(--space-4)] motion-safe:animate-[explore-filter-open_var(--dur-slow)_var(--ease-out)_both]">
          {searchForm}
          {suggestions.length > 0 && (
            <section aria-label={suggestionsHeading}
              className={`relative mt-[var(--space-3)] max-h-[50svh] w-full max-w-sm overflow-auto rounded-xl border border-[var(--border-1)] bg-[var(--bg-surface)] p-[var(--space-4)] [box-shadow:var(--shadow-md)] motion-safe:transition-[left] motion-safe:duration-300 motion-safe:ease-out ${suggestingProfessions ? 'left-[max(0px,calc((100%-24rem)/2))]' : 'left-0'}`}>
              <p className="m-0 px-[var(--space-3)] pb-[var(--space-2)] text-[length:var(--text-caption)] text-[var(--fg-2)]">
                {suggestionsHeading}
              </p>
              {suggestionButtons}
            </section>
          )}
        </div>
      </>}
    </div>
  );

  const closeMobileSheet = () => {
    setMobileFiltersOpen(false);
    mobileFilterTriggerRef.current?.focus();
  };
  const mobileActiveDraft = (mobileField === 'explore-category' ? profession : inputVal).trim().toLowerCase();
  const mobileSuggestions = (mobileField === 'explore-query' || mobileField === 'explore-category')
    ? [...new Set((mobileField === 'explore-category'
        ? displayedCategories.map(item => item.label)
        : services.map(item => item.title))
      .filter(label => label && label.toLowerCase().includes(mobileActiveDraft)))].slice(0, 8)
    : [];
  const mobileSections = [
    { id: 'explore-query', title: 'What service?', summaryLabel: 'Service', value: (q || inputVal || '').trim() || 'Any service' },
    { id: 'explore-category', title: 'Which profession?', summaryLabel: 'Profession', value: (selectedProfession || profession || '').trim() || 'Any profession' },
    { id: 'explore-date', title: 'When?', summaryLabel: 'Date', value: date || 'Add dates' },
  ];
  const mobileSearchSheet = mobile && mobileFiltersOpen && createPortal(
    <form
      id="explore-mobile-filter-panel"
      role="search"
      aria-label="Search services"
      onSubmit={handleSearchSubmit}
      onKeyDown={e => { if (e.key === 'Escape') closeMobileSheet(); }}
      className="fixed inset-0 z-[60] flex flex-col bg-[var(--bg-page)]"
    >
      <div className="flex items-center justify-between px-[var(--space-5)] py-[var(--space-4)]">
        <button type="button" onClick={closeMobileSheet} aria-label="Close search"
          className="grid size-[var(--control-s)] place-items-center rounded-full border border-[var(--border-2)] bg-[var(--bg-surface)] text-[var(--fg-1)] hover:bg-[var(--bg-page)]">
          <X size={18} aria-hidden="true" />
        </button>
        <span className="text-[length:var(--text-body-s)] font-semibold text-[var(--fg-1)]">Search services</span>
        <span className="size-[var(--control-s)]" aria-hidden="true" />
      </div>

      <div className="flex-1 space-y-[var(--space-3)] overflow-auto px-[var(--space-4)] pb-[var(--space-6)]">
        {mobileSections.map(section => {
          const open = mobileField === section.id;
          if (!open) {
            return (
              <button key={section.id} type="button" onClick={() => setMobileField(section.id)}
                className="flex w-full items-center justify-between gap-[var(--space-4)] rounded-xl border border-[var(--border-1)] bg-[var(--bg-surface)] px-[var(--space-5)] py-[var(--space-4)] text-left [box-shadow:var(--shadow-sm)]">
                <span className="text-[length:var(--text-body-s)] font-semibold text-[var(--fg-2)]">{section.summaryLabel}</span>
                <span className="truncate text-[length:var(--text-body-s)] font-medium text-[var(--fg-1)]">{section.value}</span>
              </button>
            );
          }
          return (
            <div key={section.id} className="rounded-3xl border border-[var(--border-1)] bg-[var(--bg-surface)] p-[var(--space-5)] [box-shadow:var(--shadow-md)]">
              <h2 className="m-0 mb-[var(--space-4)] font-heading text-xl font-bold text-[var(--fg-1)]">{section.title}</h2>

              {section.id === 'explore-query' && (
                <div className="flex items-center gap-[var(--space-3)] rounded-md border border-[var(--border-2)] bg-[var(--bg-page)] px-[var(--space-4)] py-[var(--space-3)]">
                  <Search size={18} aria-hidden="true" className="shrink-0 text-[var(--fg-2)]" />
                  <input id="mobile-explore-query" autoFocus autoComplete="off" value={inputVal}
                    onChange={e => setInputVal(e.target.value)} placeholder="Enter service name"
                    className="block w-full !min-h-0 !border-0 !bg-transparent !p-0 text-base leading-normal !text-[var(--fg-1)] placeholder:text-[var(--fg-2)] focus:!shadow-none focus:!outline-none" />
                  {inputVal && (
                    <button type="button" onClick={() => setInputVal('')} aria-label="Clear service"
                      className="shrink-0 text-[var(--fg-2)] hover:text-[var(--fg-brand)]"><X size={16} /></button>
                  )}
                </div>
              )}

              {section.id === 'explore-category' && (
                <div className="flex items-center gap-[var(--space-3)] rounded-md border border-[var(--border-2)] bg-[var(--bg-page)] px-[var(--space-4)] py-[var(--space-3)]">
                  <Briefcase size={18} aria-hidden="true" className="shrink-0 text-[var(--fg-2)]" />
                  <input id="mobile-explore-category" autoFocus autoComplete="off" value={profession}
                    onChange={e => setProfession(e.target.value)} placeholder="Enter profession"
                    className="block w-full !min-h-0 !border-0 !bg-transparent !p-0 text-base leading-normal !text-[var(--fg-1)] placeholder:text-[var(--fg-2)] focus:!shadow-none focus:!outline-none" />
                  {profession && (
                    <button type="button" onClick={() => setProfession('')} aria-label="Clear profession"
                      className="shrink-0 text-[var(--fg-2)] hover:text-[var(--fg-brand)]"><X size={16} /></button>
                  )}
                </div>
              )}

              {section.id === 'explore-date' && (
                showSamples ? (
                  <input id="mobile-explore-date" type="date" value={date}
                    onChange={e => updateParams({ date: e.target.value, page: '1' })}
                    className="block w-full rounded-md border border-[var(--border-2)] bg-[var(--bg-page)] px-[var(--space-4)] py-[var(--space-3)] text-base leading-normal !text-[var(--fg-1)]" />
                ) : (
                  <p className="m-0 rounded-md border border-dashed border-[var(--border-2)] bg-[var(--bg-page)] px-[var(--space-4)] py-[var(--space-3)] text-[length:var(--text-body-s)] text-[var(--fg-2)]">
                    Check available dates on each service page.
                  </p>
                )
              )}

              {mobileSuggestions.length > 0 && (section.id === 'explore-query' || section.id === 'explore-category') && (
                <div className="mt-[var(--space-4)]">
                  <p className="m-0 px-[var(--space-1)] pb-[var(--space-2)] text-[length:var(--text-caption)] text-[var(--fg-2)]">
                    {section.id === 'explore-category' ? 'Suggested professions' : 'Suggested services'}
                  </p>
                  <div className="space-y-[var(--space-1)]">
                    {mobileSuggestions.map(label => (
                      <button key={label} type="button"
                        onClick={() => {
                          if (section.id === 'explore-category') setProfession(label);
                          else setInputVal(label);
                          document.getElementById(`mobile-${section.id}`)?.focus();
                        }}
                        className="flex w-full items-center gap-[var(--space-3)] rounded-md px-[var(--space-3)] py-[var(--space-3)] text-left text-[length:var(--text-body-s)] text-[var(--fg-1)] hover:bg-[var(--bg-page)]">
                        <span className="grid size-[var(--control-s)] shrink-0 place-items-center rounded-sm bg-[var(--bg-blush)] text-[var(--fg-brand)]">
                          <Briefcase size={16} aria-hidden="true" />
                        </span>
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {shortQueryMessage && <div className="px-[var(--space-5)] pb-[var(--space-2)]">{shortQueryMessage}</div>}
      <div className="flex items-center justify-between border-t border-[var(--border-1)] bg-[var(--bg-surface)] px-[var(--space-5)] py-[var(--space-4)]">
        <button type="button" onClick={() => { setInputVal(''); setProfession(''); }}
          className="text-[length:var(--text-body-s)] font-semibold text-[var(--fg-1)] underline underline-offset-4">
          Clear all
        </button>
        <button type="submit"
          className="flex items-center justify-center gap-[var(--space-2)] rounded-full bg-[var(--action-primary)] px-[var(--space-6)] py-[var(--space-3)] text-[length:var(--text-body-s)] font-semibold text-[var(--fg-on-brand)] hover:bg-[var(--action-primary-hover)]">
          <Search size={18} aria-hidden="true" />
          Search
        </button>
      </div>
    </form>,
    document.body,
  );

  return (
    <div className="min-h-screen bg-surface">
      <Seo
        title="Find Services — Meeticulous"
        description="Discover and book 1:1 services from coaches, consultants, therapists and creators on Meeticulous. Search by skill or browse by category."
        image={ogCard('explore')}
        canonical={`${SITE_URL}/find`}
        robots={noindex ? 'noindex, follow' : undefined}
        jsonLd={[
          collectionPageJsonLd({
            name: 'Find Services — Meeticulous',
            description: 'Discover and book 1:1 services from coaches, consultants, therapists and creators on Meeticulous. Search by skill or browse by category.',
            url: '/find',
          }),
          breadcrumbJsonLd({ items: [{ name: 'Home', path: '/' }, { name: 'Find', path: '/find' }] }),
        ]}
      />

      {/* Thin top progress bar while (re)fetching. */}
      {fetching && (
        <div className="fixed top-0 left-0 right-0 h-0.5 bg-primary/30 z-50 overflow-hidden">
          <div className="h-full w-1/3 bg-primary animate-[explore-bar_1s_ease-in-out_infinite]" />
        </div>
      )}

      <section className="flex items-center bg-[var(--bg-surface)] sm:min-h-[calc(100svh-var(--space-10)-var(--space-3)-var(--stroke-hairline))]">
        <div className="app-container pb-[var(--space-6)] pt-[var(--space-8)] text-center sm:py-[var(--space-12)] sm:[@media(max-height:720px)]:!py-[clamp(var(--space-7),calc(20svh-var(--space-11)),var(--space-11))]">
          <Link
            to="/"
            aria-label="Meeticulous — home"
            className="relative mx-auto mb-[var(--space-5)] block w-full max-w-3xl rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <img
              src="/brand/ds/01-logo/wordmark/mt-wordmark-full-color.svg"
              alt="Meeticulous"
              width={5104}
              height={814}
              className="explore-wordmark-image block h-auto w-full"
            />
            <svg
              viewBox="0 0 5104.24 814.24"
              aria-hidden="true"
              className="explore-wordmark-ee pointer-events-none absolute inset-0 h-full w-full overflow-visible"
              fill="none"
              strokeWidth="19"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <defs>
                {/* Match the ee position and scale in the bundled wordmark. */}
                <path
                  id="explore-wordmark-ee-path"
                  pathLength="1"
                  transform="translate(864.62 216.62) scale(6.180556) translate(-4 -10) translate(-4.8 0) skewX(5)"
                  d="M14 63 C30 62 55 56 62 44 C68 30 55 18 42 22 C25 27 18 50 22 68 C26 86 50 92 72 78 C90 66 110 58 122 46 C130 34 118 18 104 22 C88 27 80 50 84 68 C88 86 112 92 138 74"
                />
              </defs>
              <use href="#explore-wordmark-ee-path" className="explore-wordmark-ee__base" />
              <use href="#explore-wordmark-ee-path" className="explore-wordmark-ee__trace explore-wordmark-ee__glow" />
              <use href="#explore-wordmark-ee-path" className="explore-wordmark-ee__trace" />
            </svg>
          </Link>
          <p className="mx-auto mt-[var(--space-4)] w-full max-w-3xl text-[var(--fg-2)] [container-type:inline-size]">
            <span className="block text-[length:clamp(1.125rem,3.4cqi,1.65rem)] leading-snug [text-wrap:balance]">
              Book 1:1 services with coaches, therapists, mentors &amp; more
            </span>
          </p>
          {mobile ? (
            <>
              {mobileFilterSlots
                ? createPortal(mobileFilterButton, mobileFilterSlots.trigger)
                : <div className="mt-[var(--space-5)]">{mobileFilterButton}</div>}
              {mobileSearchSheet}
            </>
          ) : (
            <div ref={filterAnchorRef} className="mt-[var(--space-7)] md:mt-[var(--space-8)]"
              style={dockedFilter ? { minHeight: dockedFilter.height } : undefined}>
              {dockedFilter ? createPortal(compactSearch, dockedFilter.slot) : (
                <div className="relative mx-auto w-full max-w-3xl"
                  onKeyDown={event => {
                    if (dockedField && event.key === 'Escape') {
                      setDockedField('');
                      dockedTriggerRef.current?.focus();
                    }
                  }}>
                  {searchForm}
                  {dockedField && suggestions.length > 0 && (
                    <section aria-label={suggestionsHeading}
                      className="absolute inset-x-0 top-full z-30 mt-[var(--space-3)] max-h-[min(50svh,var(--space-14)*4)] overflow-auto rounded-xl border border-[var(--border-1)] bg-[var(--bg-surface)] p-[var(--space-4)] text-left [box-shadow:var(--shadow-lg)]">
                      <p className="m-0 px-[var(--space-3)] pb-[var(--space-2)] text-[length:var(--text-caption)] text-[var(--fg-2)]">
                        {suggestionsHeading}
                      </p>
                      {suggestionButtons}
                    </section>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <div className="mx-auto w-[calc(100%-var(--space-5))] max-w-7xl space-y-[var(--space-8)] pb-[var(--space-9)] pt-[var(--space-6)] sm:w-[calc(100%-var(--space-8))]">

        {!mobile && (
          <div>
            <h2 className="font-heading text-2xl font-semibold tracking-tight text-[var(--fg-brand)]">{headingText}</h2>
            <p className="mt-0.5 text-sm text-muted">
              {fetchError ? 'Search is temporarily unavailable' : fetching && services.length === 0 ? 'Searching…' : `${meta.total} service${meta.total === 1 ? '' : 's'} found`}
              {q && pWhere && !fallbackNote && ` · ${pWhere}`}
            </p>
          </div>
        )}

        {fallbackNote && (
          <p role="status" className="rounded-md border border-[var(--border-1)] bg-sand px-4 py-3 text-sm text-ink">
            {fallbackNote}
          </p>
        )}

        {/* Active filter pills */}
        {(q || category || service || date) && (
          <div className="flex flex-wrap gap-2">
            {q && (
              <FilterPill label={<>Search: <strong>{q}</strong></>} onClear={clearSearch} />
            )}
            {category && (
              <FilterPill
                label={displayedCategories.find(c => c.slug === category)?.label || category}
                onClear={() => updateParams({ category: '', service: '', page: '1' })}
              />
            )}
            {service && (
              <FilterPill label={service.replace(/-/g, ' ')} onClear={() => updateParams({ service: '', page: '1' })} />
            )}
            {date && <FilterPill label={date} onClear={() => updateParams({ date: '', page: '1' })} />}
          </div>
        )}

        {/* Grid / skeleton / empty */}
        {firstLoad ? (
          <div className={resultsGrid}>
            {Array.from({ length: PAGE_SIZE }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="aspect-[4/3] rounded-xl bg-[var(--bg-sunken)]" />
                <div className="space-y-2 py-[var(--space-5)]">
                  <div className="h-5 w-3/4 rounded bg-[var(--bg-sunken)]" />
                  <div className="h-3 w-full rounded bg-[var(--bg-sunken)]" />
                  <div className="h-3 w-2/3 rounded bg-[var(--bg-sunken)]" />
                  <div className="flex gap-1.5 pt-1">
                    <div className="h-6 w-20 rounded-full bg-[var(--bg-sunken)]" />
                    <div className="h-6 w-16 rounded-full bg-[var(--bg-sunken)]" />
                  </div>
                  <div className="flex items-end justify-between pt-3">
                    <div className="h-7 w-20 rounded bg-[var(--bg-sunken)]" />
                    <div className="h-9 w-28 rounded bg-[var(--bg-sunken)]" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : fetchError ? (
          <div role="alert" className="rounded-md border border-[var(--border-1)] bg-canvas px-6 py-16 text-center">
            <p className="font-heading text-lg font-bold text-ink">We couldn’t load the search results</p>
            <p className="mt-2 text-sm text-muted">The service may be temporarily unavailable. Try again in a moment.</p>
            <button type="button" onClick={() => setRetry((attempt) => attempt + 1)} className="btn mt-5 inline-flex items-center bg-primary px-5 py-2.5 text-sm font-semibold text-[var(--fg-on-brand)] shadow-sm transition-colors hover:bg-ink">
              Try again
            </button>
          </div>
        ) : services.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-1)] bg-canvas px-6 py-16 text-center">
            <p className="font-heading text-lg font-bold text-ink">No services found</p>
            <p className="mt-1 text-sm text-muted">
              {q ? 'Try a different search' : 'Try a different category'} or clear your filters.
            </p>
            {(q || category || service || date) && (
              <button
                onClick={() => updateParams({ q: '', category: '', service: '', date: '', page: '1' })}
                className="btn mt-5 inline-flex items-center bg-primary px-5 py-2.5 text-sm font-semibold text-[var(--fg-on-brand)] shadow-sm transition-colors duration-150 hover:bg-ink hover:no-underline">
                Clear filters
              </button>
            )}
            {displayedCategories.length > 0 && (
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {displayedCategories.slice(0, 6).map(c => (
                  <button key={c.slug} onClick={() => handleCategory(c.slug)}
                    className="rounded-lg border border-[var(--border-2)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-[var(--bg-sunken)]">
                    {c.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : showRecommendations && mobile ? (
          <ExploreCardCarousel key={visiblePage} title="Featured services" items={gridServices}
            preview={showSamples} offset={(page - 1) * PAGE_SIZE} mobile={mobile} featured />
        ) : (
          // Keep previous results rendered while a new page loads (dim only).
          <div className={`${resultsGrid} transition-opacity
                          ${fetching ? 'opacity-60' : 'opacity-100'}`}>
            {gridServices.map((s, idx) => (
              <ServiceCard key={s.id || idx} service={s} preview={showSamples} rank={(page - 1) * PAGE_SIZE + idx + 1} />
            ))}
          </div>
        )}

        {showRecommendations && !fetching && (
          <ExploreRecommendations preview={showSamples} userId={user?.id} mobile={mobile}
            lastSearch={searchHistory?.key === searchHistoryKey ? searchHistory.search : null}
            firstCards={gridServices} remainingCards={services.slice(INITIAL_GRID_SIZE)} />
        )}

        {hasSearch && !fetching && !fetchError && (
          <Pagination page={visiblePage} totalPages={meta.totalPages} hrefFor={hrefFor} />
        )}

      </div>

      <style>{`
        @keyframes explore-bar {
          from { transform: translateX(-100%); }
          to { transform: translateX(400%); }
        }
        @keyframes explore-filter-open {
          from { opacity: 0; transform: translateY(-28px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}

function FilterPill({ label, onClear }) {
  return (
    <span className="flex items-center gap-1 rounded-full border border-[var(--border-2)] bg-[var(--bg-surface)] px-3 py-1 text-sm font-medium text-ink">
      {label}
      <button onClick={onClear} className="ml-1 text-muted transition-colors hover:text-ink" aria-label="Remove filter">
        <X size={13} />
      </button>
    </span>
  );
}

function FindComingSoon() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4 py-16">
      <Seo
        title="Find Services — Meeticulous"
        description="Discover and book 1:1 services from coaches, consultants, therapists and creators on Meeticulous."
        image={ogCard('explore')}
        canonical={`${SITE_URL}/find`}
        jsonLd={[
          collectionPageJsonLd({
            name: 'Find Services — Meeticulous',
            description: 'Discover and book 1:1 services from coaches, consultants, therapists and creators on Meeticulous.',
            url: '/find',
          }),
          breadcrumbJsonLd({ items: [{ name: 'Home', path: '/' }, { name: 'Find', path: '/find' }] }),
        ]}
      />
      <div className="w-full max-w-lg text-center">
        <span className="mb-6 inline-flex items-center gap-1.5 rounded-full bg-marigold-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-marigold-800">
          <Sparkles size={13} /> Coming Soon
        </span>
        <h1 className="mb-3 font-heading text-3xl font-bold leading-tight tracking-tight text-ink md:text-4xl">
          Explore is on its way
        </h1>
        <p className="mb-8 text-[15px] leading-relaxed text-muted">
          A place to discover coaches, mentors, therapists &amp; experts — search by skill and book instantly.
        </p>
        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link to="/categories"
            className="btn inline-flex w-full items-center justify-center bg-primary px-5 py-2.5 text-sm font-semibold text-[var(--fg-on-brand)] shadow-sm transition-colors duration-150 hover:bg-ink hover:no-underline sm:w-auto">
            Browse Categories
          </Link>
          <Link to="/become-a-host"
            className="btn btn--outline inline-flex w-full items-center justify-center border border-[var(--border-2)] bg-[var(--bg-surface)] px-5 py-2.5 text-sm font-semibold text-ink transition-colors duration-150 hover:bg-[var(--bg-sunken)] hover:no-underline sm:w-auto">
            Become a host →
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function Find() {
  return COMING_SOON ? <FindComingSoon /> : <FindFull />;
}
