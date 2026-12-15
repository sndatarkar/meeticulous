import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, ChevronDown, Star, Tag, X } from 'lucide-react';
import Seo from '../../components/common/Seo';
import { SITE_URL, collectionPageJsonLd, breadcrumbJsonLd, faqJsonLd } from '../../utils/seo';
import { getLeaderboard, getMyLeaderboardRank } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import Medallion from '../grow/badges/Medallion';
import { MtVerified, formatInrPrice } from '../../components/profile/ProfileIcons';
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

// Badges on a card are icons only, each named for screen readers. Their text labels
// live in the profile sheet, so nothing depends on a hover tooltip any more.
function Badges({ badges, size = 28 }) {
  if (!badges?.length) return null;
  return (
    <span className="lb-badges flex items-center gap-1" role="list" aria-label="Badges">
      {badges.map((b) => (
        <span key={b.slug} role="listitem" aria-label={b.name} title={b.name} className="lb-badge">
          <Medallion badge={{ ...b, earned: true }} size={size} sparkles={0} />
        </span>
      ))}
    </span>
  );
}

// Same tick and rule as the public profile header (host.is_verified → MtVerified).
const VerifiedTick = ({ size = 16, className = '' }) => (
  <span className={`lb-verified ${className}`} role="img" aria-label="Verified"><MtVerified size={size} /></span>
);

const meta = (h) => [h.profession?.label, h.city?.name].filter(Boolean).join(' · ');

// The host's name is a real link to their page (crawlable, and modifier/middle-click
// still opens it), stretched over the whole card or row. A plain tap opens the profile
// sheet instead, so a guest can compare hosts without leaving the board.
function HostLink({ h, onOpen, className = '', children }) {
  return (
    <Link
      to={`/${h.username}`}
      className={`lb-stretch ${className}`}
      aria-haspopup="dialog"
      data-no-transition // the site-wide view-transition hook would otherwise take the tap first
      onClick={(e) => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        onOpen(h, e.currentTarget);
      }}
    >
      {children}
    </Link>
  );
}

function Podium({ top, onOpen }) {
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
              <p className="lb-pod__name font-display font-extrabold tracking-tight text-maroon">
                <HostLink h={h} onOpen={onOpen}>{h.name}</HostLink>
              </p>
              {h.profession?.label && <p className="lb-pod__prof text-ink/70" title={h.profession.label}>{h.profession.label}</p>}
              <p className="lb-pod__karma font-display font-extrabold tracking-tight text-ink">
                {h.karma.toLocaleString('en-IN')} <span className="font-sans text-[12px] font-medium text-ink/60">karma</span>
              </p>
              <div className="lb-pod__tags">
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

function Row({ h, me, onOpen }) {
  return (
    <div className={`lb-row${me ? ' lb-row--me' : ''}`}>
      <span className="lb-row__rank">{h.rank}</span>
      <span className="flex min-w-0 items-center gap-3">
        <Avatar host={h} className="lb-row__avatar" />
        <span className="min-w-0">
          <HostLink h={h} onOpen={onOpen} className="lb-wrap font-semibold text-ink">{h.name}{me ? ' (you)' : ''}</HostLink>
          <span className="lb-clamp2 text-[13px] text-ink/60" title={h.profession?.label || undefined}>{h.profession?.label || 'Host'}</span>
        </span>
      </span>
      <span className="lb-row__extra truncate text-[14px] text-ink/70">{h.city?.name || 'Not listed'}</span>
      <span className="lb-row__extra"><span className="lb-chip">{h.level.name}</span></span>
      <span className="lb-row__extra"><Badges badges={h.badges} /></span>
      <span className="text-right font-display text-lg font-extrabold tracking-tight text-maroon">{h.karma.toLocaleString('en-IN')}</span>
    </div>
  );
}

const FOCUSABLE = 'a[href],button:not([disabled])';
const PERIOD_WORDS = { '90d': 'this season', month: 'this month', all: 'all time' };

// Profile preview for one ranked host: a bottom sheet on phones, a centred dialog on
// wider screens (kit .mt-dialog; the leaderboard CSS docks it). Only fields the
// leaderboard API already returns: no bio, verified tick or prices (not in the payload).
// Closes on X, Escape, a backdrop tap or a swipe down; focus is trapped inside and goes
// back to the card that opened it.
function HostSheet({ host: h, period, opener, onClose }) {
  const titleId = useId();
  const ref = useRef(null);
  const startY = useRef(null);
  const [dragY, setDragY] = useState(0);

  useEffect(() => {
    ref.current?.querySelector('.lb-sheet__close')?.focus();
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
      if (opener?.isConnected) opener.focus?.();
    };
  }, [opener]);

  const onKeyDown = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); onClose(); return; }
    if (e.key !== 'Tab') return;
    const f = [...ref.current.querySelectorAll(FOCUSABLE)];
    const first = f[0];
    const last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  const onTouchStart = (e) => { startY.current = e.touches[0].clientY; };
  const onTouchMove = (e) => { if (startY.current != null) setDragY(Math.max(0, e.touches[0].clientY - startY.current)); };
  const onTouchEnd = () => { if (dragY > 80) onClose(); else setDragY(0); startY.current = null; };

  // "From ₹1,499" / free → "Free sessions available" / no priced service (null) → hidden.
  const price = h.from_price == null ? null
    : Number(h.from_price) > 0 ? `From ${formatInrPrice(h.from_price)}` : 'Free sessions available';
  const facts = [
    price ? { key: 'price', node: <><Tag size={16} aria-hidden="true" /> {price}</> } : null,
    h.rating ? { key: 'rating', node: <><Star size={16} aria-hidden="true" /> {Number(h.rating).toFixed(1)} guest rating</> } : null,
    h.bookings ? { key: 'bookings', node: <>{h.bookings.toLocaleString('en-IN')} completed {h.bookings === 1 ? 'booking' : 'bookings'} {PERIOD_WORDS[period] || ''}</> } : null,
  ].filter(Boolean);

  return (
    <div className="mt-dialog-backdrop lb-sheet-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="mt-dialog lb-sheet"
        onKeyDown={onKeyDown}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        style={dragY ? { transform: `translateY(${dragY}px)`, transition: 'none' } : undefined}
      >
        <div className="lb-sheet__handle" aria-hidden="true" />
        <button type="button" onClick={onClose} aria-label="Close" className="lb-sheet__close mt-btn mt-btn--ghost mt-iconbtn mt-btn--s">
          <X size={20} aria-hidden="true" />
        </button>
        <div className="lb-sheet__head">
          <Avatar host={h} className="lb-sheet__avatar" />
          <h2 id={titleId} className="lb-sheet__name">
            {h.name}
            {h.verified && <VerifiedTick size={20} className="lb-verified--inline" />}
          </h2>
          {meta(h) && <p className="lb-sheet__meta">{meta(h)}</p>}
        </div>
        <dl className="lb-sheet__stats">
          <div><dt>Rank</dt><dd>#{h.rank}</dd></div>
          <div><dt>Karma</dt><dd>{h.karma.toLocaleString('en-IN')}</dd></div>
          <div><dt>Level</dt><dd><span className="lb-chip">{h.level.name}</span></dd></div>
        </dl>
        {facts.length > 0 && (
          <ul className="lb-sheet__facts">{facts.map((f) => <li key={f.key}>{f.node}</li>)}</ul>
        )}
        {h.badges?.length > 0 && (
          <section className="lb-sheet__badges" aria-label="Badges">
            <h3 className="lb-sheet__sub">Badges</h3>
            <ul>
              {h.badges.map((b) => (
                <li key={b.slug}><Medallion badge={{ ...b, earned: true }} size={32} sparkles={0} /><span>{b.name}</span></li>
              ))}
            </ul>
          </section>
        )}
        <Link to={`/${h.username}`} className="mt-btn mt-btn--l mt-btn--block lb-sheet__cta">
          View profile <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </div>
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
  const [preview, setPreview] = useState(null); // { host, opener } for the profile sheet
  const openPreview = (host, opener) => setPreview({ host, opener });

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
            <Podium top={top} onOpen={openPreview} />
            {rest.length > 0 && (
              <section className="mt-12" aria-labelledby="lb-all">
                <h2 id="lb-all" className="mb-4 font-display text-2xl font-extrabold tracking-tight text-maroon">{seo.h2All}</h2>
                <div className="hidden px-6 pb-2 text-[12.5px] font-medium text-ink/60 md:grid md:grid-cols-[56px_minmax(0,1.6fr)_minmax(0,1fr)_120px_112px_88px] md:gap-4">
                  <span>Rank</span><span>Host</span><span>City</span><span>Level</span><span>Badges</span><span className="text-right">Karma</span>
                </div>
                <div className="lb-list">
                  {rest.map((h) => <Row key={h.username} h={h} me={myRow === h.rank} onOpen={openPreview} />)}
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
        {preview && (
          <HostSheet host={preview.host} opener={preview.opener} period={data?.period} onClose={() => setPreview(null)} />
        )}
      </main>
    </div>
  );
}
