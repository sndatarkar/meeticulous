import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CalendarCheck, ChevronDown, Repeat, ShieldCheck, Star } from 'lucide-react';
import Seo from '../../components/common/Seo';
import { SITE_URL, organizationJsonLd } from '../../utils/seo';
import { getList } from '../../services/api';
import Medallion from '../grow/badges/Medallion';
import ErrorPage from '../ErrorPage';
import TransientError from '../../components/error/TransientError';
import './lists.css';

/**
 * /lists/:slug — the weekly "Best <profession> in <city>" page (founder, 2026-12-11).
 * Static by design: it renders the snapshot frozen every Sunday by the Saturday-night
 * maintenance (server/services/lists/listSnapshots.js) — same ranking all week.
 * Crawlers get the same content as server HTML (server/controllers/prerenderLists.js,
 * routed by client/middleware.js); keep the JSON-LD below in step with listJsonLd there.
 * Live, filterable rankings are the /leaderboard hub ("Top"); this page owns "Best".
 */

const inr = (n) => `₹${Number(n).toLocaleString('en-IN')}`;
const longDate = (d) => new Date(`${d}T00:00:00+05:30`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
const initial = (s) => (s || '?').trim().charAt(0).toUpperCase();
const stagger = (i) => ({ animationDelay: `${Math.min(i, 8) * 45}ms` });

function Avatar({ h }) {
  const [broken, setBroken] = useState(false);
  return h.profile_image && !broken
    ? <img className="ls-avatar" src={h.profile_image} alt="" loading="lazy" onError={() => setBroken(true)} />
    : <span className="ls-avatar" aria-hidden="true">{initial(h.name)}</span>;
}

const ratingText = (h) => (h.rating
  ? <><Star size={15} className="-mt-0.5 inline text-marigold" fill="currentColor" aria-hidden="true" /> <strong>{h.rating}</strong> ({h.review_count} review{h.review_count === 1 ? '' : 's'})</>
  : 'No public reviews yet');

function HostCard({ h, visit, i }) {
  const top = h.rank <= 3;
  const s = h.service;
  return (
    <li className={`ls-card ls-in ls-card--${top ? h.rank : 'rest'}`} style={stagger(i)}>
      <div className="ls-slot" aria-label={`Rank ${h.rank}`}>{h.rank}</div>
      <div className="min-w-0">
        <div className="flex items-center gap-4">
          <Avatar h={h} />
          <div className="min-w-0">
            <h3 className="ls-name truncate"><Link to={`/${h.username}`}>{h.name}</Link></h3>
            <p className="ls-meta mb-0 truncate">{[h.profession?.label, h.city?.name].filter(Boolean).join(' · ') || 'Independent professional'}</p>
          </div>
        </div>

        <div className="ls-facts mt-4">
          <span>{ratingText(h)}</span>
          <span><strong>{h.bookings}</strong> completed booking{h.bookings === 1 ? '' : 's'} in 90 days</span>
          <span><strong>{h.karma.toLocaleString('en-IN')}</strong> karma</span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="ls-chip">{h.level?.name}</span>
          {(h.badges || []).map((b) => (
            <span key={b.slug} className="ls-chip ls-chip--ink gap-1.5" title={b.name}>
              <Medallion badge={{ ...b, earned: true }} size={18} sparkles={0} /> {b.name}
            </span>
          ))}
        </div>

        {h.quote && (
          <blockquote className="ls-quote">
            <p>“{h.quote}”</p>
            <footer>Verified guest review</footer>
          </blockquote>
        )}

        {top && s && (
          <div className="ls-service">
            <div className="min-w-0">
              <p className="ls-meta mb-1 truncate">{s.title}{s.duration ? ` · ${s.duration} min` : ''}</p>
              <p className="ls-price mb-0">{s.price > 0 ? <>from {inr(s.price)}</> : 'Free'}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to={`/${h.username}`} className="mt-btn mt-btn--secondary mt-btn--s">View profile</Link>
              <Link to={`/${h.username}/${s.slug}`} className="mt-btn mt-btn--s">Book {visit === 'appointment' ? 'an' : 'a'} {visit}</Link>
            </div>
          </div>
        )}
        {!top && s && (
          <p className="ls-meta mb-0 mt-3">
            <Link to={`/${h.username}/${s.slug}`} className="font-semibold text-maroon hover:text-maroon-dark">{s.title}</Link>
            {s.price > 0 ? ` · from ${inr(s.price)}` : ' · free'}
          </p>
        )}
      </div>
    </li>
  );
}

// Same four lines as the bot HTML (server/controllers/prerenderLists.js CHECKLIST).
const CHECKLIST = (visit) => [
  `Read the reviews on the profile — only guests with a completed ${visit} can leave one.`,
  `Compare the price and length of the ${visit}; both are shown before you pay.`,
  'Check the cancellation and reschedule policy on the booking page.',
  'Pick online or in person, and a time that suits you; reminders arrive on WhatsApp and email.',
];

function Stats({ s, visit }) {
  if (!s || !s.hosts) return null;
  const tiles = [
    [s.hosts, `ranked professional${s.hosts === 1 ? '' : 's'}`],
    [s.bookings, `completed ${visit}s in 90 days`],
    s.reviews ? [s.avg_rating ? `${s.avg_rating}★` : s.reviews, s.avg_rating ? `average from ${s.reviews} verified reviews` : 'verified reviews'] : null,
    s.min_price ? [inr(s.min_price), `lowest starting price`] : null,
  ].filter(Boolean);
  return (
    <section className="mt-12" aria-labelledby="ls-num">
      <h2 id="ls-num" className="mb-4 font-display text-[20px] font-extrabold tracking-tight text-maroon">This week in numbers</h2>
      <dl className="ls-stats">
        {tiles.map(([v, l]) => <div key={l}><dt>{l}</dt><dd>{typeof v === 'number' ? v.toLocaleString('en-IN') : v}</dd></div>)}
      </dl>
    </section>
  );
}

const HOW = [
  { icon: CalendarCheck, t: 'Real bookings', d: 'Every completed booking counts. Cancelling on a client costs points.' },
  { icon: Repeat, t: 'Clients who return', d: 'A client who books again is the strongest signal there is.' },
  { icon: ShieldCheck, t: 'Verified reviews', d: 'Only reviews from completed bookings count. Nobody can pay to be here.' },
];

export default function ListPage() {
  const { slug } = useParams();
  const [state, setState] = useState({ status: 'loading', list: null });

  useEffect(() => {
    let alive = true;
    setState({ status: 'loading', list: null });
    getList(slug)
      .then((r) => alive && setState({ status: 'ready', list: r.data }))
      .catch((e) => alive && setState({ status: e?.response?.status === 404 ? 'notfound' : 'error', list: null }));
    return () => { alive = false; };
  }, [slug]);

  if (state.status === 'notfound') return <ErrorPage code={404} />;
  if (state.status === 'error') return <TransientError message="This list didn’t load. Please try again." />;
  if (!state.list) {
    return (
      <div className="ls-page min-h-dvh" aria-busy="true">
        <div className="ls-wrap py-16">
          <div className="h-14 w-3/4 animate-pulse rounded-xl bg-white" />
          <div className="mt-8 grid gap-5">{[0, 1, 2].map((i) => <div key={i} className="h-44 animate-pulse rounded-xl bg-white" />)}</div>
        </div>
      </div>
    );
  }

  const list = state.list;
  const d = list.data || {};
  const hosts = d.hosts || [];
  const first = hosts[0];
  const url = `${SITE_URL}/lists/${list.slug}`;
  const week = longDate(list.week_of);
  const who = (d.profession?.label ? list.h1.replace(/^Best\s+/, '').replace(/\s+in\s+.*$/, '') : 'professionals').toLowerCase();
  const where = list.h1.replace(/^.*?\s(in\s+.*)$/, '$1');
  const liveBoard = ['/leaderboard', d.profession?.slug || (d.city?.slug ? 'all' : null), d.city?.slug].filter(Boolean).join('/');

  const jsonLd = [
    {
      '@context': 'https://schema.org', '@type': 'CollectionPage', name: list.h1, description: list.description, url,
      dateModified: list.updated_at, inLanguage: 'en-IN', publisher: { '@type': 'Organization', name: 'Meeticulous', url: `${SITE_URL}/` }, author: { '@type': 'Organization', name: 'Meeticulous', url: `${SITE_URL}/` },
      mainEntity: {
        '@type': 'ItemList', name: list.h1, numberOfItems: hosts.length, itemListOrder: 'https://schema.org/ItemListOrderDescending',
        itemListElement: hosts.map((h, i) => ({ '@type': 'ListItem', position: i + 1, name: h.name, url: `${SITE_URL}/${h.username}` })),
      },
    },
    ...((d.faqs || []).length ? [{
      '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: d.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    }] : []),
    organizationJsonLd(),
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'Leaderboard', item: `${SITE_URL}/leaderboard` },
        { '@type': 'ListItem', position: 3, name: list.h1, item: url },
      ],
    },
  ];

  return (
    <div className="ls-page min-h-dvh">
      <Seo title={list.title} description={list.description} canonical={url}
        robots={list.indexable ? 'index,follow' : 'noindex,follow'} jsonLd={jsonLd} />

      <header className="ls-wrap pb-10 pt-10 sm:pt-14">
        <nav className="ls-crumb" aria-label="Breadcrumb">
          <Link to="/">Home</Link> <span aria-hidden="true">→</span> <Link to="/leaderboard">Leaderboard</Link> <span aria-hidden="true">→</span> {list.h1}
        </nav>
        <p className="ls-week mt-6">Week of {week} · updated every Sunday</p>
        <h1 className="ls-h1 mt-5 text-[40px] sm:text-[64px]">{list.h1}</h1>
        <p className="ls-h1 mt-1 text-[34px] sm:text-[52px]"><span className="ls-serif">chosen by the people who booked them.</span></p>
        {/* Answer-first: the first sentence answers the query on its own. */}
        <p className="ls-lede mt-6">
          {first
            ? <>The best {who === 'professionals' ? 'professional' : who.replace(/s$/, '')} {where} this week is <Link to={`/${first.username}`} className="font-semibold text-maroon hover:text-maroon-dark">{first.name}</Link>{first.rating ? `, rated ${first.rating} out of 5` : ''}. </>
            : null}
          These are the {list.host_count > 1 ? `${Math.min(list.host_count, 20)} highest-ranked` : 'highest-ranked'} {who} {where} on Meeticulous, ranked by real bookings, clients who come back and verified reviews over the last 90 days.
        </p>
      </header>

      <main className="ls-wrap pb-20">
        {hosts.length > 0 && (
          <section className="ls-answer ls-in" aria-labelledby="ls-quick">
            <h2 id="ls-quick" className="mb-4 font-display text-[20px] font-extrabold tracking-tight text-maroon">{d.h2?.top}</h2>
            <ol>
              {hosts.slice(0, 3).map((h) => (
                <li key={h.username}>
                  <span className="ls-answer__n" aria-hidden="true">{h.rank}</span>
                  <span className="min-w-0 truncate"><Link to={`/${h.username}`}>{h.name}</Link> <span className="ls-meta">{[h.rating ? `${h.rating}★` : null, h.city?.name].filter(Boolean).map((x) => ` · ${x}`).join('')}</span></span>
                  <span className="ls-meta whitespace-nowrap">{h.service?.price > 0 ? `from ${inr(h.service.price)}` : ''}</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        <Stats s={d.stats} visit={d.visit || 'session'} />

        <section className="mt-12" aria-labelledby="ls-all">
          <h2 id="ls-all" className="mb-6 font-display text-[28px] font-extrabold tracking-tight text-maroon sm:text-[34px]">{d.h2?.all}</h2>
          {hosts.length
            ? <ol className="ls-list">{hosts.map((h, i) => <HostCard key={h.username} h={h} visit={d.visit || 'session'} i={i} />)}</ol>
            : <p className="rounded-xl bg-white p-8 text-center text-ink/70">No one is ranked here yet. The first hosts with 3 completed bookings take the top spots next Sunday.</p>}
          <p className="ls-meta mt-4">
            Want today’s positions? <Link to={liveBoard} className="font-semibold text-maroon hover:text-maroon-dark">See the live leaderboard</Link>, or <Link to="/explore" className="font-semibold text-maroon hover:text-maroon-dark">browse every professional</Link>.
          </p>
        </section>

        <section className="mt-16" aria-labelledby="ls-check">
          <h2 id="ls-check" className="mb-6 font-display text-[28px] font-extrabold tracking-tight text-maroon sm:text-[34px]">What to check before you book</h2>
          <ol className="ls-check">
            {CHECKLIST(d.visit || 'session').map((c, i) => <li key={c}><span aria-hidden="true">{i + 1}</span>{c}</li>)}
          </ol>
        </section>

        <section className="mt-16" aria-labelledby="ls-how">
          <h2 id="ls-how" className="mb-6 font-display text-[28px] font-extrabold tracking-tight text-maroon sm:text-[34px]">{d.h2?.how || 'How this list is made'}</h2>
          <div className="ls-how">
            {HOW.map(({ icon: Icon, t, d: text }) => (
              <div key={t}><Icon size={24} aria-hidden="true" /><h3>{t}</h3><p>{text}</p></div>
            ))}
          </div>
          <p className="ls-meta mt-4 max-w-[70ch]">Every host is scored on the last 90 days and the list is frozen each Sunday, so it reads the same all week. Plans, payments and revenue never earn karma.</p>
        </section>

        {(d.faqs || []).length > 0 && (
          <section className="mt-16" aria-labelledby="ls-faq">
            <h2 id="ls-faq" className="mb-6 font-display text-[28px] font-extrabold tracking-tight text-maroon sm:text-[34px]">{d.h2?.faq}</h2>
            <div className="ls-faq">
              {d.faqs.map((f, i) => (
                <details key={f.q} open={i === 0}>
                  <summary>{f.q}<ChevronDown size={20} aria-hidden="true" /></summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </section>
        )}

        {(d.related || []).length > 0 && (
          <nav className="mt-12" aria-labelledby="ls-rel">
            <h2 id="ls-rel" className="mb-4 font-display text-[20px] font-extrabold tracking-tight text-maroon">More lists</h2>
            <div className="ls-related">{d.related.map((r) => <Link key={r.slug} to={`/lists/${r.slug}`}>{r.h1}</Link>)}</div>
          </nav>
        )}

        {/* Host invite: a quiet card — the site footer already carries the maroon "Get started" band. */}
        <section className="ls-invite mt-16" aria-labelledby="ls-cta">
          <div className="min-w-0">
            <h2 id="ls-cta" className="font-display text-[22px] font-extrabold tracking-tight text-maroon sm:text-[26px]">
              {d.profession?.label ? `Are you a ${d.profession.label.toLowerCase()}${d.city?.name ? ` in ${d.city.name}` : ''}?` : 'Do you sell your time?'} Get on next week’s list.
            </h2>
            <p className="ls-meta mb-0 mt-2">Take bookings and payments in one link. Serve clients well and you climb every Sunday.</p>
          </div>
          <Link to="/become-a-host" className="mt-btn shrink-0">Start hosting free</Link>
        </section>

        <p className="ls-meta mt-6">Last updated {new Date(list.updated_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}.</p>
      </main>
    </div>
  );
}
