/**
 * Explore.jsx — start page of the Explore hub. Route: /explore
 *
 * One search box, then things to browse. Any address that already carries a search
 * or filter (old links, /search?q=, the homepage search action) goes to the results.
 */
import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import ExploreSearch from '../components/explore/ExploreSearch';
import ServiceGrid, { LoadError } from '../components/explore/ServiceGrid';
import ExploreRecommendations, { ExploreCardCarousel, useExploreMobileLayout } from '../components/guest/ExploreRecommendations';
import Seo from '../components/common/Seo';
import { useAuth } from '../context/AuthContext';
import { ogCard } from '../config/ogImages';
import { SITE_URL, breadcrumbJsonLd, collectionPageJsonLd, organizationJsonLd } from '../utils/seo';
import { EXPLORE_PARAMS, exploreHref, readFilters } from '../utils/exploreUrl';
import { getExploreServices } from '../services/api';

const PICKS = 8;
const LOAD = 12;
const NO_FILTERS = readFilters(new URLSearchParams());
const TITLE = 'Explore Meeticulous: Find Someone to Book';
const DESCRIPTION = 'Search Meeticulous for mentors, consultants and coaches. Start with what you need, then pick a person and a time.';

function readLastSearch(userId) {
  try {
    return JSON.parse(sessionStorage.getItem(`meeticulous:explore-search:${userId || 'guest'}`));
  } catch {
    return null;
  }
}

function ExploreStart({ params }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const mobile = useExploreMobileLayout();
  const [services, setServices] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [lastSearch, setLastSearch] = useState(() => readLastSearch(user?.id));
  useEffect(() => { setLastSearch(readLastSearch(user?.id)); }, [user?.id]);

  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    getExploreServices({ page: 1, limit: LOAD, log: 0 }, { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        if (data.meta?.rateLimited) setFailed(true);
        else setServices(data.services || []);
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [attempt]);

  const picks = services?.slice(0, PICKS) || [];
  const empty = services?.length === 0;

  return (
    <div className="min-h-screen bg-[var(--bg-surface)]">
      <Seo
        title={TITLE}
        description={DESCRIPTION}
        image={ogCard('explore')}
        canonical={`${SITE_URL}/explore`}
        robots={empty ? 'noindex, follow' : undefined}
        jsonLd={[
          collectionPageJsonLd({ name: TITLE, description: DESCRIPTION, url: '/explore' }),
          breadcrumbJsonLd({ items: [{ name: 'Home', path: '/' }, { name: 'Explore', path: '/explore' }] }),
          // Live directory: brand entity only, no reviewed-by byline.
          organizationJsonLd(),
        ]}
      />

      <section className="grid content-center px-[var(--space-5)] py-[var(--space-9)] text-center sm:min-h-[min(40rem,calc(100svh-9rem))] sm:px-[var(--space-8)]">
        <img src="/brand/ds/01-logo/wordmark/mt-wordmark-full-color.svg" alt="Meeticulous" width={5104} height={814}
          fetchpriority="high" className="mx-auto block h-auto w-full max-w-3xl" />
        <h1 className="mx-auto mb-[var(--space-8)] mt-[var(--space-5)] max-w-3xl font-sans text-[length:clamp(1.0625rem,2.4vw,1.6rem)] font-normal leading-snug tracking-normal !text-[var(--fg-2)] [text-wrap:balance]">
          Book 1:1 services with mentors, consultants, coaches &amp; more
        </h1>
        <div className="mx-auto w-full max-w-3xl">
          <ExploreSearch type={null} filters={NO_FILTERS} facets={null}
            onSearch={q => navigate(exploreHref('services', { q }, params))} />
        </div>
      </section>

      <div className="mx-auto w-[calc(100%-var(--space-7))] max-w-7xl space-y-[var(--space-9)] pb-[var(--space-11)] sm:w-[calc(100%-var(--space-9))]">
        {!empty && (
          <section aria-labelledby="explore-picks">
            <div className="mb-[var(--space-5)] flex flex-wrap items-center justify-between gap-x-[var(--space-6)]">
              <h2 id="explore-picks" className="m-0 font-heading text-[length:var(--text-h3)] text-[var(--fg-brand)]">Popular picks</h2>
              <Link to="/explore/services" className="inline-flex min-h-[var(--control-m)] items-center text-[length:var(--text-body-s)] font-semibold text-[var(--fg-brand)] underline-offset-4 hover:underline">
                See all services
              </Link>
            </div>
            {failed ? <LoadError onRetry={() => setAttempt(current => current + 1)} />
              : mobile && services
                ? <ExploreCardCarousel title="Popular picks, swipe to browse" items={picks} offset={0} mobile featured />
                : <ServiceGrid services={picks} loading={!services} count={mobile ? 1 : PICKS} />}
          </section>
        )}

        {picks.length >= PICKS && (
          <ExploreRecommendations userId={user?.id} mobile={mobile} lastSearch={lastSearch}
            firstCards={picks} remainingCards={services.slice(PICKS)} />
        )}

        <section className="flex flex-col items-center justify-between gap-[var(--space-5)] rounded-xl bg-[var(--bg-page)] p-[var(--space-8)] text-center md:flex-row md:text-left">
          <div>
            <p className="m-0 font-heading text-xl font-bold text-[var(--fg-heading)]">You could be on this page</p>
            <p className="m-0 mt-[var(--space-1)] text-sm text-[var(--fg-2)]">Join coaches, mentors &amp; experts on Meeticulous</p>
          </div>
          <Link to="/become-a-host" className="mt-btn mt-btn--primary shrink-0">Become a host</Link>
        </section>
      </div>
    </div>
  );
}

export default function Explore() {
  const [params] = useSearchParams();
  if (EXPLORE_PARAMS.some(name => params.has(name))) {
    return <Navigate replace to={exploreHref('services', readFilters(params), params)} />;
  }
  return <ExploreStart params={params} />;
}
