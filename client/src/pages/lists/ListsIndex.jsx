import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import HeadlineFlow from '../../components/common/HeadlineFlow';
import Seo from '../../components/common/Seo';
import { ogCard } from '../../config/ogImages';
import { SITE_URL } from '../../utils/seo';
import { getListsIndex } from '../../services/api';
import ErrorPage from '../ErrorPage';
import TransientError from '../../components/error/TransientError';
import './lists.css';

/**
 * /lists — index of the published weekly "Best X in Y" lists (the breadcrumb parent
 * of every /lists/<slug>). Only lists with >= 5 ranked hosts appear. Crawlers get the
 * same content as server HTML (server/controllers/prerenderLists.js resolveIndex);
 * keep title/description in step with INDEX_TITLE / INDEX_DESC there.
 */
const TITLE = 'Best Professionals Lists, Updated Weekly | Meeticulous';
const DESC = 'Weekly lists of the best professionals on Meeticulous by profession and city, ranked by real bookings, repeat clients and verified reviews.';

export default function ListsIndex() {
  const [state, setState] = useState({ status: 'loading', lists: [] });

  useEffect(() => {
    let alive = true;
    getListsIndex()
      .then((r) => alive && setState({ status: 'ready', lists: r.data?.lists || [] }))
      .catch((e) => alive && setState({ status: e?.response?.status === 404 ? 'notfound' : 'error', lists: [] }));
    return () => { alive = false; };
  }, []);

  if (state.status === 'notfound') return <ErrorPage code={404} />;
  if (state.status === 'error') return <TransientError message="The lists didn’t load. Please try again." />;
  const { lists } = state;
  const url = `${SITE_URL}/lists`;

  return (
    <div className="ls-page min-h-dvh">
      <Seo title={TITLE} description={DESC} canonical={url} image={ogCard('lists-default')} robots={lists.length ? 'index,follow' : 'noindex,follow'}
        jsonLd={[
          {
            '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Lists', url, description: DESC,
            mainEntity: { '@type': 'ItemList', itemListElement: lists.map((l, i) => ({ '@type': 'ListItem', position: i + 1, name: l.h1, url: `${SITE_URL}/lists/${l.slug}` })) },
          },
          { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
            { '@type': 'ListItem', position: 2, name: 'Lists', item: url },
          ] },
        ]} />

      <header className="ls-hero">
        <div className="ls-wrap">
          <nav className="ls-crumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link> <span aria-hidden="true">→</span> <span aria-current="page">Lists</span>
          </nav>
          {/* Holds its space, so the heading does not jump when the lists arrive. */}
          <p className={`ls-week mt-14 ${lists.length ? '' : 'invisible'}`}>Updated every Sunday</p>
          <h1 className="ls-h1">Lists</h1>
          <p className="ls-h1-line isolate">chosen by the people who booked <HeadlineFlow drawing="drift">them.</HeadlineFlow></p>
          <p className="ls-lede">{DESC}</p>
        </div>
      </header>

      <main className="ls-section ls-rule">
        <div className="ls-wrap">
          {state.status === 'loading' ? (
            <div className="grid gap-4" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-lg bg-white" />)}</div>
          ) : lists.length ? (
            <ul className="ls-index">
              {lists.map((l) => (
                <li key={l.slug}>
                  <Link to={`/lists/${l.slug}`}>
                    <span className="ls-index__name">{l.h1}</span>
                    <span className="ls-meta">{l.host_count} ranked</span>
                    <ArrowRight size={20} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="ls-lede">The first lists publish once enough professionals are ranked.</p>
          )}
          <p className="ls-note mt-8"><Link to="/leaderboard">See the live leaderboard</Link></p>
        </div>
      </main>
    </div>
  );
}
