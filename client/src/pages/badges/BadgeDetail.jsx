import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Seo from '../../components/common/Seo';
import { ogCard } from '../../config/ogImages';
import TransientError from '../../components/error/TransientError';
import ErrorPage from '../ErrorPage';
import { getBadgePage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { BadgeArt, BadgeCard, Face, heldBy, heldShare, rarityLabel } from './badgeBits';
import './badgePages.css';

/**
 * /badges/<slug>: one badge, the first three hosts to earn it on a podium, then everyone
 * who holds it in the order they earned it (founder 2026-12-17: first to earn it is first).
 * Crawlers get the same content as server HTML (server/controllers/badgeDirectoryController.js).
 */
const NTH = ['First', 'Second', 'Third'];

function Podium({ holders }) {
  return (
    <ol className="bdp-pods">
      {[1, 2, 3].map((n) => {
        const h = holders[n - 1];
        return h ? (
          <li key={n} className={`bdp-pod bdp-pod--${n}`}>
            <Link className="bdp-pod__card" to={`/${h.username}`}>
              <Face host={h} className="bdp-pod__ava" />
              <p className="bdp-pod__name">{h.name}</p>
              <p className="bdp-pod__when">{h.earned_on}</p>
            </Link>
            <div className="bdp-pod__step" role="img" aria-label={`Place ${n}`}>{n}</div>
          </li>
        ) : (
          <li key={n} className={`bdp-pod bdp-pod--${n} bdp-pod--open`}>
            <div className="bdp-pod__card"><p><strong>Open place</strong>Nobody has taken it yet</p></div>
            <div className="bdp-pod__step" role="img" aria-label={`Place ${n}, open`}>{n}</div>
          </li>
        );
      })}
    </ol>
  );
}

function HolderTable({ holders }) {
  return (
    <table className="bdp-t">
      <thead>
        <tr>
          <th scope="col">Place</th><th scope="col">Host</th>
          <th scope="col">What they do</th><th scope="col">City</th><th scope="col">Earned</th>
        </tr>
      </thead>
      <tbody>
        {holders.map((h) => (
          <tr key={h.username}>
            <td><span className="bdp-place">{h.place}</span></td>
            <th scope="row">
              <Link className="bdp-who" to={`/${h.username}`}>
                <Face host={h} />
                <span>{h.name}<small>{h.profession && `${h.profession} · `}<span className="whitespace-nowrap">{h.earned_on}</span></small></span>
              </Link>
            </th>
            <td>{h.profession || 'Host'}</td><td>{h.city || 'Not listed'}</td><td>{h.earned_on}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function BadgeDetail() {
  const { slug } = useParams();
  const { user } = useAuth();
  const [state, setState] = useState({ status: 'loading', data: null });

  useEffect(() => {
    let alive = true;
    setState({ status: 'loading', data: null });
    getBadgePage(slug)
      .then((r) => alive && setState({ status: 'ready', data: r.data }))
      .catch((e) => alive && setState({ status: e?.response?.status === 404 ? 'notfound' : 'error', data: null }));
    return () => { alive = false; };
  }, [slug]);

  if (state.status === 'notfound') return <ErrorPage code={404} />;
  if (state.status === 'error') return <TransientError message="This badge didn’t load. Please try again." />;
  if (state.status === 'loading') {
    return (
      <div className="bdp" role="status" aria-label="Loading badge">
        <div className="bdp-hero bdp-hero--one"><div className="bdp-wrap"><div className="bdp-skel animate-pulse" /></div></div>
        <div className="bdp-sec"><div className="bdp-wrap"><div className="bdp-skel animate-pulse" /></div></div>
      </div>
    );
  }

  const { badge, holders, related, updated_on: updated, seo } = state.data;
  const total = badge.holders;
  const isHost = user?.role === 'host' || user?.is_host;
  const mine = user?.username ? holders.find((h) => h.username === user.username) : null;
  const myBadge = `/dashboard/grow/badges/${badge.slug}`;

  const howTitle = badge.manual ? 'How it’s given' : 'How to earn it';

  // The bar under the podium: your place if you hold it, else the next one going.
  const [barLead, barText] = mine ? [`You are number ${mine.place}.`, `You earned this on ${mine.earned_on}.`]
    : badge.manual ? ['Our team picks this one.', 'It can’t be applied for.']
      : total < 3 ? [`${NTH[total]} place is open.`, 'The next host to earn this badge takes it.']
        : [`You could be number ${total + 1}.`, 'The next host to earn this badge takes it.'];

  return (
    <div className="bdp">
      <Seo title={seo.title} description={seo.description} canonical={seo.canonical} image={ogCard('badges-default')} robots={seo.robots}
        jsonLd={[seo.collection, seo.faq, seo.breadcrumb]} />
      <header className="bdp-hero bdp-hero--one">
        <div className="bdp-wrap">
          <nav className="bdp-crumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link><span aria-hidden="true">/</span><Link to="/badges">Badges</Link><span aria-hidden="true">/</span><span aria-current="page">{badge.name}</span>
          </nav>
          <div className="bdp-medal"><BadgeArt badge={badge} lazy={false} /></div>
          <div>
            <h1>{badge.name}<span className="sr-only"> badge</span></h1>
            <p className="bdp-lede">{badge.lead}</p>
            <dl className="bdp-facts">
              <div><dt>Held by</dt><dd>{total ? heldBy(badge) + heldShare(badge) : 'Nobody yet'}</dd></div>
              <div><dt>Rarity</dt><dd>{rarityLabel(badge.rarity)}</dd></div>
              <div><dt>Type</dt><dd>{badge.manual ? 'Picked by our team' : 'Automatic'}</dd></div>
            </dl>
            {!badge.manual && !mine && (
              <div className="bdp-acts">
                {isHost
                  ? <Link className="mt-btn mt-btn--onbrand" to={myBadge}>{badge.cta}</Link>
                  : <Link className="mt-btn mt-btn--onbrand" to="/become-a-host">Become a host</Link>}
              </div>
            )}
          </div>
        </div>
      </header>

      <main>
        <section className="bdp-sec" aria-labelledby="bdp-top">
          <div className="bdp-wrap">
            <h2 id="bdp-top" className="bdp-h2">{total >= 3 ? 'First three to earn it' : total ? 'First to earn it' : 'All three places are open'}</h2>
            <p className="bdp-sub">{total ? 'Places go by the date each host earned the badge.' : 'The first three hosts to earn this badge take them.'}</p>
            <Podium holders={holders} />
            <div className="bdp-you">
              <span className="bdp-you__text"><strong>{barLead}</strong> {barText}</span>
              {isHost && (mine || !badge.manual)
                ? <Link className="mt-btn mt-btn--s mt-btn--onbrand" to={myBadge}>{mine ? 'Open my badge' : 'See my progress'}</Link>
                : <a className="mt-btn mt-btn--s mt-btn--onbrand" href="#how-to-earn-it">{howTitle}</a>}
            </div>
          </div>
        </section>

        {total > 0 && (
          <section className="bdp-sec" aria-labelledby="bdp-everyone">
            <div className="bdp-wrap">
              <h2 id="bdp-everyone" className="bdp-h2">Everyone who has it</h2>
              <p className="bdp-sub">In the order they earned it. Last earned on {updated}.</p>
              <HolderTable holders={holders} />
              {total > holders.length && <p className="bdp-note">Showing the first {holders.length} of {total}.</p>}
            </div>
          </section>
        )}

        <section className="bdp-sec" aria-labelledby="bdp-about">
          <div className="bdp-wrap">
            <h2 id="bdp-about" className="bdp-h2">About this badge</h2>
            <div className="bdp-two">
              <div id="how-to-earn-it" className="bdp-panel bdp-steps-anchor">
                <h3>{howTitle}</h3>
                <ol className="bdp-steps">{badge.steps.map((s, i) => <li key={s}><b aria-hidden="true">{i + 1}</b><span>{s}</span></li>)}</ol>
              </div>
              <div className="bdp-panel"><h3>What it tells a guest</h3><p>{badge.why}</p></div>
            </div>
            <div className="bdp-faq">
              {badge.faqs.map((f, i) => <details key={f.q} open={i === 0}><summary>{f.q}</summary><p>{f.a}</p></details>)}
            </div>
          </div>
        </section>

        {related.length > 0 && (
          <section className="bdp-sec" aria-labelledby="bdp-more">
            <div className="bdp-wrap">
              <h2 id="bdp-more" className="bdp-h2">More badges</h2>
              <ul className="bdp-grid">{related.map((b) => <li key={b.slug}><BadgeCard badge={b} /></li>)}</ul>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
