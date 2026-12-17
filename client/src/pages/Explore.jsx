/**
 * Explore.jsx — start page of the Explore hub. Route: /explore
 *
 * One search box, then things to browse. An address that already carries a search
 * (a search from here, old links, the homepage search action) goes to the page that
 * fits it best, which the API chooses; one with only filters goes to Services.
 */
import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import ExploreSearch from '../components/explore/ExploreSearch';
import CardGrid, { LoadError } from '../components/explore/CardGrid';
import Headline from '../components/explore/Headline';
import ThreadArt from '../components/explore/ThreadArt';
import useHeroScene from '../components/explore/useHeroScene';
import ExploreRecommendations, { ExploreCardCarousel, useExploreMobileLayout } from '../components/guest/ExploreRecommendations';
import Seo from '../components/common/Seo';
import { useAuth } from '../context/AuthContext';
import { ogCard } from '../config/ogImages';
import { SITE_URL, breadcrumbJsonLd, collectionPageJsonLd, organizationJsonLd } from '../utils/seo';
import { OPEN_TYPES } from '../config/exploreTypes';
import { holdAnswer } from '../utils/exploreAnswer';
import { EXPLORE_PARAMS, chooseHref, exploreHref, readFilters, tabHref } from '../utils/exploreUrl';
import { getExploreServices } from '../services/api';

const PICKS = 8;
const LOAD = 12;
const NO_FILTERS = readFilters(new URLSearchParams());
const ROW = 4;
const ROWS = [
  { type: 'hosts', title: 'Hosts to meet' },
  { type: 'courses', title: 'Courses to start with' },
  { type: 'products', title: 'Ready to download' },
].filter(row => OPEN_TYPES.includes(row.type));
const TITLE = 'Explore Meeticulous: People, Courses and Downloads';
const DESCRIPTION = 'Search Meeticulous for someone to book, a course to take or a template to download. Start with what you need.';
const LINK = 'inline-flex min-h-[var(--control-m)] items-center text-[length:var(--text-body-s)] font-semibold text-[var(--fg-brand)] underline-offset-4 hover:underline';

function readLastSearch(userId) {
  try {
    return JSON.parse(sessionStorage.getItem(`meeticulous:explore-search:${userId || 'guest'}`));
  } catch {
    return null;
  }
}

function RowHeading({ id, title, type }) {
  return (
    <div className="mb-[var(--space-5)] flex flex-wrap items-center justify-between gap-x-[var(--space-6)]">
      <h2 id={id} className="m-0 font-heading text-[length:var(--text-h3)] text-[var(--fg-brand)]">{title}</h2>
      <Link to={`/explore/${type}`} className={LINK}>{`See all ${type}`}</Link>
    </div>
  );
}

// A taste of another page. Nothing to show, or no answer: no row.
function TypeRow({ type, title, mobile }) {
  const [items, setItems] = useState([]);
  useEffect(() => {
    const controller = new AbortController();
    getExploreServices({ type, limit: ROW, log: 0 }, { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setItems(data.items || []); })
      .catch(() => {});
    return () => controller.abort();
  }, [type]);
  if (!items.length) return null;
  return (
    <section aria-labelledby={`explore-${type}`}>
      <RowHeading id={`explore-${type}`} title={title} type={type} />
      {mobile
        ? <ExploreCardCarousel title={`${title}, swipe to browse`} type={type} items={items} offset={0} mobile featured />
        : <CardGrid type={type} items={items} />}
    </section>
  );
}

// The whole first screen: the headline, the box, two buttons, and one line that draws what the
// headline or the guest's words say (founder: as bare as Google's homepage, 2026-12-17). New
// things go below the fold or into the box's ideas, not here.
// The padding fills the screen around them: 4.25rem is the top bar, the rest what they take up.
// Phones: more of it below, where the drawing stands, so the whole looks centred.
function Hero({ params, filters = NO_FILTERS }) {
  const navigate = useNavigate();
  const phone = useExploreMobileLayout();
  const [draft, setDraft] = useState(filters.q);
  const { art, words } = useHeroScene(draft);
  const search = (q, plain) => navigate(chooseHref({ ...filters, q, plain }, params));
  return (
    // Not one box around it all: the search bar stays on top only as far as its parent reaches.
    <>
      <div className="px-[var(--space-5)] pb-[var(--space-8)] pt-[max(var(--space-9),calc((100svh-24.25rem)*.36))] text-center sm:pb-[var(--space-9)] sm:pt-[max(var(--space-9),calc((100svh-4.25rem-21rem)*.42))]">
        <Headline words={words} colour={art.colour} />
      </div>
      <ExploreSearch type={null} filters={filters} onSearch={q => search(q)} onSurprise={q => search(q, '1')}
        onDraft={setDraft} accent={art.colour} />
      <div className="relative [overflow-x:clip] h-[max(8rem,calc((100svh-24.25rem)*.64))] sm:h-[max(8rem,calc((100svh-4.25rem-21rem)*.58))]">
        <ThreadArt scene={art} phone={phone} />
      </div>
    </>
  );
}

// The moment between a search and its page.
function ExploreChoosing({ params }) {
  const navigate = useNavigate();
  const filters = readFilters(params);
  const key = params.toString();
  useEffect(() => {
    const controller = new AbortController();
    const { page, ...search } = filters; // eslint-disable-line no-unused-vars
    getExploreServices({ type: 'auto', ...search, page: 1, limit: LOAD }, { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        if (data.meta?.rateLimited || !OPEN_TYPES.includes(data.type)) throw new Error('not chosen');
        const href = tabHref(data.type, filters, params);
        holdAnswer(href, data);
        navigate(href, { replace: true });
      })
      // Services has its own "try again", and the words are kept.
      .catch(() => { if (!controller.signal.aborted) navigate(exploreHref('services', filters, params), { replace: true }); });
    return () => controller.abort();
    // `key` stands for params and filters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return (
    <div className="min-h-screen bg-[var(--bg-surface)]">
      <Seo title={TITLE} description={DESCRIPTION} image={ogCard('explore')} canonical={`${SITE_URL}/explore`} robots="noindex, follow" />
      <Hero params={params} filters={filters} />
      <div className="mx-auto w-[calc(100%-var(--space-7))] max-w-7xl pb-[var(--space-11)] sm:w-[calc(100%-var(--space-9))]">
        <CardGrid type="services" items={[]} loading count={ROW} />
      </div>
    </div>
  );
}

function ExploreStart({ params }) {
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

      <Hero params={params} />

      <div className="mx-auto w-[calc(100%-var(--space-7))] max-w-7xl space-y-[var(--space-9)] pb-[var(--space-11)] sm:w-[calc(100%-var(--space-9))]">
        {!empty && (
          <section aria-labelledby="explore-picks">
            <RowHeading id="explore-picks" title="Top services" type="services" />
            {failed ? <LoadError type="services" onRetry={() => setAttempt(current => current + 1)} />
              : mobile && services
                ? <ExploreCardCarousel title="Top services, swipe to browse" items={picks} offset={0} mobile featured />
                : <CardGrid type="services" items={picks} loading={!services} count={mobile ? 1 : PICKS} />}
          </section>
        )}

        {ROWS.map(row => <TypeRow key={row.type} {...row} mobile={mobile} />)}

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
  if (!EXPLORE_PARAMS.some(name => params.has(name))) return <ExploreStart params={params} />;
  const filters = readFilters(params);
  // Words alone, or with filters any page understands. A directory link already names its service.
  if (filters.q && !filters.service) return <ExploreChoosing params={params} />;
  return <Navigate replace to={exploreHref('services', filters, params)} />;
}
