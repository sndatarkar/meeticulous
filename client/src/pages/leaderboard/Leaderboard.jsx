import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import Seo from '../../components/common/Seo';
import { SITE_URL, collectionPageJsonLd, breadcrumbJsonLd, faqJsonLd } from '../../utils/seo';
import { getLeaderboard, getMyLeaderboardRank } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import Medallion from '../grow/badges/Medallion';
import ErrorPage from '../ErrorPage';
import TransientError from '../../components/error/TransientError';
import { leaderboardSeo } from './leaderboardSeo';
import './leaderboard.css';

/**
 * Public leaderboard — /leaderboard, /leaderboard/:profession, /leaderboard/:profession/:city
 * ("all" as the profession segment = every profession in that city).
 * Same component later powers "Top <profession> in <location>" pages.
 * Spec: docs/superpowers/specs/2026-12-11-karma-leaderboard-design.md §9.
 * Flag `leaderboard` — the API 404s while it is off, so this page 404s too.
 */

const PERIODS = [
  { key: '90d', label: 'This season' },
  { key: 'month', label: 'This month' },
  { key: 'all', label: 'All time' },
];

const ELIGIBILITY_FAQ = { q: 'Who appears on this list?', a: 'Professionals with a public Meeticulous profile and at least 3 completed bookings in the last 90 days (10 for all time). Anyone can hide themselves from rankings in their settings.' };

const initial = (name) => (name || '?').trim().charAt(0).toUpperCase();

function Avatar({ host, className }) {
  const [broken, setBroken] = useState(false);
  return host.profile_image && !broken
    ? <img className={className} src={host.profile_image} alt="" loading="lazy" onError={() => setBroken(true)} />
    : <span className={className} aria-hidden="true">{initial(host.name)}</span>;
}

// One badge: a real button (not inside a link) named after the badge, so a screen
// reader says "Google connected" and a tap shows the name in a small label above it.
// The card's profile link is a stretched link underneath, so nothing nests in an <a>.
function BadgeTip({ badge, size }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="lb-badge-wrap">
      <button
        type="button"
        className="lb-badge"
        aria-label={badge.name}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}
      >
        <Medallion badge={{ ...badge, earned: true }} size={size} sparkles={0} />
      </button>
      <span className={`lb-badge-tip${open ? ' is-open' : ''}`} role="tooltip">{badge.name}</span>
    </span>
  );
}

function Badges({ badges, size = 28 }) {
  if (!badges?.length) return null;
  return (
    <span className="lb-badges flex items-center gap-1" role="group" aria-label="Badges">
      {badges.map((b) => <BadgeTip key={b.slug} badge={b} size={size} />)}
    </span>
  );
}

const meta = (h) => [h.profession?.label, h.city?.name].filter(Boolean).join(' · ');

function Podium({ top }) {
  // DOM (reading) order 1 · 2 · 3; CSS order shows 2 · 1 · 3.
  const VISUAL = { 1: 1, 2: 0, 3: 2 };
  return (
    <ol className="lb-podium" aria-label="Top three">
      {[0, 1, 2].map((i) => {
        const h = top[i];
        if (!h) return <li key={`empty-${i}`} aria-hidden="true" style={{ order: VISUAL[i + 1] }} />;
        return (
          <li key={h.username} className={`lb-pod lb-pod--${h.rank}`} style={{ order: VISUAL[h.rank] }}>
            <div className="lb-pod__card">
              <Avatar host={h} className="lb-pod__avatar" />
              <p className="lb-clamp2 mt-3 font-display text-[15px] font-extrabold tracking-tight text-maroon sm:text-lg">
                <Link to={`/${h.username}`} className="lb-stretch">{h.name}</Link>
              </p>
              <p className="lb-clamp2 text-[12px] text-ink/70 sm:text-[13px]">{meta(h) || ' '}</p>
              <p className="mt-2 font-display text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
                {h.karma.toLocaleString('en-IN')} <span className="font-sans text-[13px] font-medium text-ink/60">karma</span>
              </p>
              <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                <span className="lb-chip">{h.level.name}</span>
                <Badges badges={h.badges.slice(0, 2)} size={24} />
              </div>
            </div>
            <div className="lb-pod__step" aria-label={`Rank ${h.rank}`}>{h.rank}</div>
          </li>
        );
      })}
    </ol>
  );
}

function Row({ h, me }) {
  return (
    <div className={`lb-row${me ? ' lb-row--me' : ''}`}>
      <span className="lb-row__rank">{h.rank}</span>
      <span className="flex min-w-0 items-center gap-3">
        <Avatar host={h} className="lb-row__avatar" />
        <span className="min-w-0">
          <Link to={`/${h.username}`} className="lb-stretch lb-clamp2 font-semibold text-ink">{h.name}{me ? ' (you)' : ''}</Link>
          <span className="lb-clamp2 text-[13px] text-ink/60">{h.profession?.label || 'Host'}</span>
        </span>
      </span>
      <span className="lb-row__extra truncate text-[14px] text-ink/70">{h.city?.name || 'Not listed'}</span>
      <span className="lb-row__extra"><span className="lb-chip">{h.level.name}</span></span>
      <span className="lb-row__extra"><Badges badges={h.badges} /></span>
      <span className="text-right font-display text-lg font-extrabold tracking-tight text-maroon">{h.karma.toLocaleString('en-IN')}</span>
    </div>
  );
}

export default function Leaderboard() {
  const { profession: profParam, city: cityParam } = useParams();
  const [search, setSearch] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const period = PERIODS.some((p) => p.key === search.get('period')) ? search.get('period') : '90d';
  const profession = profParam && profParam !== 'all' ? profParam : null;
  const city = cityParam || null;

  const [state, setState] = useState({ status: 'loading', data: null });
  const [mine, setMine] = useState(null);

  useEffect(() => {
    let alive = true;
    setState((s) => ({ status: 'loading', data: s.data }));
    getLeaderboard({ period, profession, city })
      .then((r) => alive && setState({ status: 'ready', data: r.data }))
      .catch((e) => alive && setState({ status: e?.response?.status === 404 ? 'notfound' : 'error', data: null }));
    return () => { alive = false; };
  }, [period, profession, city]);

  const isHost = user && (user.role === 'host' || user.is_host);
  useEffect(() => {
    if (!isHost) { setMine(null); return; }
    getMyLeaderboardRank({ period, profession, city }).then((r) => setMine(r.data)).catch(() => setMine(null));
  }, [isHost, period, profession, city]);

  const data = state.data;
  const seo = useMemo(() => leaderboardSeo(data), [data]);
  const faqs = useMemo(() => [...seo.faqs, ELIGIBILITY_FAQ], [seo]);

  if (state.status === 'notfound') return <ErrorPage code={404} />;
  if (state.status === 'error') return <TransientError message="The leaderboard didn’t load. Please try again." />;

  const path = ['/leaderboard', profession || (city ? 'all' : null), city].filter(Boolean).join('/');
  const go = (nextProfession, nextCity) => {
    const p = ['/leaderboard', nextProfession || (nextCity ? 'all' : null), nextCity].filter(Boolean).join('/');
    navigate(`${p}${period !== '90d' ? `?period=${period}` : ''}`);
  };
  const hosts = data?.hosts || [];
  const top = hosts.slice(0, 3);
  const rest = hosts.slice(3);
  const myRow = mine?.listed ? mine.rank : null;
  // Filtered boards are the live view of a weekly /lists page — that page is the one
  // Google should rank ("Best X in Y"), so point there. Only the hub itself is indexed.
  const isHub = path === '/leaderboard';
  const canonical = isHub ? `${SITE_URL}/leaderboard` : `${SITE_URL}/lists/${seo.listSlug}`;

  return (
    <div className="min-h-dvh bg-cream text-ink">
      {data && (
        <Seo
          title={seo.title}
          description={seo.description}
          canonical={canonical}
          robots={isHub && period === '90d' ? 'index,follow' : 'noindex,follow'}
          jsonLd={[
            collectionPageJsonLd({ name: seo.h1, description: seo.description, url: path, items: hosts.slice(0, 20).map((h) => ({ name: h.name, url: `/${h.username}` })) }),
            breadcrumbJsonLd({ items: [{ name: 'Home', path: '/' }, { name: 'Leaderboard', path: '/leaderboard' }, ...(path !== '/leaderboard' ? [{ name: seo.h1, path }] : [])] }),
            faqJsonLd({ faqs }),
          ]}
        />
      )}

      <header className="lb-hero">
        <img className="lb-hero__thread" src="/brand/ds/02-ee/mt-ee-thread-pink.svg" alt="" aria-hidden="true" />
        <div className="relative mx-auto max-w-6xl px-5 pb-12 pt-12 sm:px-8 sm:pt-16">
          <nav className="mb-5 text-[13px] text-pink" aria-label="Breadcrumb">
            <Link to="/" className="hover:text-white">Home</Link> <span aria-hidden>→</span> Leaderboard
          </nav>
          {data && <p className="mb-3 text-[13px] font-semibold text-pink">{seo.featured ? `${data.total} ranked so far ·` : `Top ${Math.min(data.total, 10)} · ranked`} {new Date(data.updated_at).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</p>}
          {/* H1 = the search query itself ("Best physiotherapists in Nagpur"). */}
          <h1 className="max-w-3xl text-4xl sm:text-6xl">{seo.h1}</h1>
          <p className="lb-hero__serif mt-1 text-4xl sm:text-6xl"><em>Earned one guest at a time.</em></p>
          <p className="mt-4 max-w-xl text-[15px] text-white/80">
            Ranked by karma: sessions delivered, guests who come back, honest reviews and slots kept. Nobody can buy their way up.
            {!isHub && <> <Link to={`/lists/${seo.listSlug}`} className="font-semibold text-pink underline-offset-4 hover:text-white hover:underline">See this week’s list</Link></>}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <div className="lb-tabs" role="tablist" aria-label="Time window">
              {PERIODS.map((p) => (
                <button key={p.key} type="button" role="tab" className="lb-tab" aria-selected={period === p.key}
                  onClick={() => setSearch(p.key === '90d' ? {} : { period: p.key })}>
                  {p.label}
                </button>
              ))}
            </div>
            <label className="sr-only" htmlFor="lb-prof">Profession</label>
            <select id="lb-prof" className="lb-select" value={profession || ''} onChange={(e) => go(e.target.value || null, city)}>
              <option value="">All professions</option>
              {(data?.filters.professions || []).map((p) => <option key={p.slug} value={p.slug}>{p.label} ({p.count})</option>)}
            </select>
            <label className="sr-only" htmlFor="lb-city">City</label>
            <select id="lb-city" className="lb-select" value={city || ''} onChange={(e) => go(profession, e.target.value || null)}>
              <option value="">All cities</option>
              {(data?.filters.cities || []).map((c) => <option key={c.slug} value={c.slug}>{c.name} ({c.count})</option>)}
            </select>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
        {state.status === 'loading' && !data ? (
          <div className="grid grid-cols-3 items-end gap-5" aria-busy="true" aria-label="Loading">
            {[96, 128, 72].map((h, i) => <div key={i} className="animate-pulse rounded-xl bg-white" style={{ height: 200 + h }} />)}
          </div>
        ) : hosts.length === 0 ? (
          <section className="mx-auto max-w-xl rounded-xl bg-white p-8 text-center">
            <img src="/brand/ds/04-illustrations/mt-illo-availability-light.svg" alt="" className="mx-auto h-24" />
            <h2 className="mt-4 font-display text-2xl font-extrabold tracking-tight text-maroon">This board is still open</h2>
            <p className="mt-2 text-[15px] text-ink/70">
              No host has 3 completed bookings here yet{data?.period !== 'all' ? ' this window' : ''}. The first ones to get there take the top slots.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to="/become-a-host" className="mt-btn">Start hosting</Link>
              <Link to="/explore" className="mt-btn mt-btn--secondary">Find a host</Link>
            </div>
          </section>
        ) : (
          <>
            <h2 className="mb-6 font-display text-2xl font-extrabold tracking-tight text-maroon">{seo.h2Top}</h2>
            <Podium top={top} />
            {rest.length > 0 && (
              <section className="mt-12" aria-labelledby="lb-all">
                <h2 id="lb-all" className="mb-4 font-display text-2xl font-extrabold tracking-tight text-maroon">{seo.h2All}</h2>
                <div className="hidden px-6 pb-2 text-[12.5px] font-medium text-ink/60 md:grid md:grid-cols-[56px_minmax(0,1.6fr)_minmax(0,1fr)_120px_112px_88px] md:gap-4">
                  <span>Rank</span><span>Host</span><span>City</span><span>Level</span><span>Badges</span><span className="text-right">Karma</span>
                </div>
                <div className="lb-list">
                  {rest.map((h) => <Row key={h.username} h={h} me={myRow === h.rank} />)}
                </div>
              </section>
            )}
            <p className="mt-4 text-[12.5px] text-ink/60">
              {data.total} host{data.total === 1 ? '' : 's'} ranked · updated {new Date(data.updated_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
            </p>
          </>
        )}

        {mine && (
          <div className="lb-me mt-6 flex flex-wrap items-center justify-between gap-3 text-[14px]" role="status">
            {mine.listed ? (
              <>
                <span><strong className="font-display text-lg">#{mine.rank}</strong> of {mine.total} · {mine.karma.toLocaleString('en-IN')} karma</span>
                <span className="text-pink">{mine.rank === 1 ? 'You hold the top slot.' : `${mine.toNext} karma to #${mine.rank - 1}`}</span>
              </>
            ) : (
              <>
                <span>You're not on this board yet.</span>
                <Link to="/dashboard/grow/karma" className="text-pink underline-offset-4 hover:underline">See how to get here</Link>
              </>
            )}
          </div>
        )}

        <section className="lb-faq mt-16 rounded-xl bg-white" aria-labelledby="lb-faq-h">
          <h2 id="lb-faq-h" className="px-6 pb-2 pt-6 font-display text-2xl font-extrabold tracking-tight text-maroon">{seo.h2How}</h2>
          {faqs.map((f) => (
            <details key={f.q}>
              <summary>{f.q}<ChevronDown size={20} aria-hidden="true" /></summary>
              <p className="px-6 pb-5 text-[15px] text-ink/80">{f.a}</p>
            </details>
          ))}
        </section>
      </main>
    </div>
  );
}
