import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Seo from '../../components/common/Seo';
import TransientError from '../../components/error/TransientError';
import { getBadgeIndex } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { BadgeArt, BadgeCard } from './badgeBits';
import './badgePages.css';

/**
 * /badges: every badge a host can earn, what it takes, and who has it.
 * Crawlers get the same content as server HTML (server/controllers/badgeDirectoryController.js);
 * the title, description and JSON-LD come with the payload, so there is nothing to keep in step.
 */
const HERO = ['five-star-host', 'linkedin-verified', 'one-year-host', 'google-verified', 'vendor-of-the-month', 'custom-domain-email'];

export default function BadgesIndex() {
  const { user } = useAuth();
  const [state, setState] = useState({ status: 'loading', data: null });
  const [group, setGroup] = useState(null); // null = all

  useEffect(() => {
    let alive = true;
    getBadgeIndex()
      .then((r) => alive && setState({ status: 'ready', data: r.data }))
      .catch(() => alive && setState({ status: 'error', data: null }));
    return () => { alive = false; };
  }, []);

  if (state.status === 'error') return <TransientError message="The badges didn’t load. Please try again." />;
  const { badges = [], groups = [], seo } = state.data || {};
  const manual = badges.filter((b) => b.manual).length;
  const tabs = [[null, 'All', badges.length], ...groups.map((g) => [g, g, badges.filter((b) => b.group === g).length])];
  const isHost = user?.role === 'host' || user?.is_host;

  return (
    <div className="bdp">
      {seo && <Seo title={seo.title} description={seo.description} canonical={seo.canonical} robots={seo.robots} jsonLd={[seo.collection, seo.breadcrumb]} />}
      <header className="bdp-hero">
        <img className="bdp-thread" src="/brand/ds/02-ee/mt-ee-thread-pink.svg" alt="" />
        <div className="bdp-wrap">
          <div>
            <nav className="bdp-crumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">Badges</span></nav>
            <h1>Host badges <span className="bdp-hero__human">and who earned them first.</span></h1>
            <p className="bdp-lede">Every badge a host can earn on Meeticulous, what it takes to get it, and the people who already have it.</p>
          </div>
          <div className="bdp-slots" aria-hidden="true">
            {HERO.map((slug) => {
              const b = badges.find((x) => x.slug === slug);
              return <span key={slug} className="bdp-slot">{b && <BadgeArt badge={b} lazy={false} />}</span>;
            })}
          </div>
        </div>
      </header>

      <main>
        <section className="bdp-sec" aria-labelledby="bdp-all">
          <div className="bdp-wrap">
            <h2 id="bdp-all" className="bdp-h2">All badges</h2>
            <p className="bdp-sub">Open one to see its podium and everyone on its list.</p>
            {state.status === 'loading' ? (
              <div className="bdp-grid" role="status" aria-label="Loading badges">{[0, 1, 2, 3].map((i) => <div key={i} className="bdp-skel animate-pulse" />)}</div>
            ) : (
              <>
                <div className="bdp-tabs" role="group" aria-label="Filter badges">
                  {tabs.map(([key, label, n]) => (
                    <button key={label} type="button" className="bdp-tab" aria-pressed={group === key} onClick={() => setGroup(key)}>{label}<span>{n}</span></button>
                  ))}
                </div>
                <ul className="bdp-grid">
                  {badges.filter((b) => !group || b.group === group).map((b) => <li key={b.slug}><BadgeCard badge={b} /></li>)}
                </ul>
              </>
            )}
          </div>
        </section>

        {badges.length > 0 && (
          <section className="bdp-sec" aria-labelledby="bdp-how">
            <div className="bdp-wrap">
              <h2 id="bdp-how" className="bdp-h2">How badges work</h2>
              <div className="bdp-how">
                <div><h3>Most are automatic</h3><p>{badges.length - manual} of the {badges.length} arrive on their own once a host meets the rule. Nobody has to apply.</p></div>
                <div><h3>Some are picked by us</h3><p>Our team gives the other {manual} by hand, for work a rule can’t measure.</p></div>
                <div><h3>They can be lost</h3><p>An automatic badge goes away if its rule stops being true, such as after the host cancels on a guest.</p></div>
              </div>
            </div>
          </section>
        )}

        <section className="bdp-sec">
          <div className="bdp-wrap">
            <div className="bdp-cta">
              <h2>{isHost ? 'See how close you are to the next one.' : 'Start hosting and earn your first badge.'}</h2>
              {isHost
                ? <Link className="mt-btn" to="/dashboard/grow/badges">Open my badges</Link>
                : <Link className="mt-btn" to="/become-a-host">Become a host</Link>}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
