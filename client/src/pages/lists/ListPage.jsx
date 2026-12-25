import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CalendarCheck, ChevronDown, Repeat, ShieldCheck } from 'lucide-react';
import HeadlineFlow from '../../components/common/HeadlineFlow';
import Seo from '../../components/common/Seo';
import { ogCard } from '../../config/ogImages';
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

// Rating sits on the category · location line: "4.9/5 Ratings (12)", or "0/5 Ratings" (founder, 2026-12-11).
// A host who turned reviews off shows none.
const ratingLabel = (h) => (h.reviews_off ? '' : h.rating ? `${h.rating}/5 Ratings (${h.review_count})` : '0/5 Ratings');

// The Google / LinkedIn marks already name the provider, so their chips just say "Verified".
const ICON_SAYS_IT = new Set(['google-verified', 'linkedin-verified']);

function HostCard({ h, visit, i }) {
  const top = h.rank <= 3;
  const s = h.service;
  return (
    <li className={`ls-entry ls-in ls-entry--${top ? h.rank : 'rest'}`} style={stagger(i)}>
      <div className="ls-slot" aria-label={`Rank ${h.rank}`}>{h.rank}</div>

      <div className="min-w-0">
        <div className="ls-who">
          <span className="ls-ava">
            <Avatar h={h} />
            <span className="ls-rankbadge" aria-hidden="true">{h.rank}</span>
          </span>
          <div className="min-w-0">
            <h3 className="ls-name"><Link to={`/${h.username}`}>{h.name}</Link></h3>
            <p className="ls-meta mb-0 mt-1">
              {[h.profession?.label || 'Independent professional', h.city?.name].filter(Boolean).join(' · ')}{ratingLabel(h) && <> · <span className="whitespace-nowrap">{ratingLabel(h)}</span></>}
            </p>
          </div>
        </div>

        {h.bio && <p className="ls-bio">{h.bio}</p>}

        <dl className="ls-facts">
          <div><dt>Completed Bookings</dt><dd>{(h.completed_total ?? h.bookings).toLocaleString('en-IN')}</dd></div>
          {h.services_count != null && <div><dt>Listed Services</dt><dd>{h.services_count}</dd></div>}
          {h.customers != null && <div><dt>Total Customers</dt><dd>{h.customers.toLocaleString('en-IN')}</dd></div>}
          {h.tenure && <div><dt>On Meeticulous</dt><dd>{h.tenure}</dd></div>}
        </dl>

        <div className="ls-chips">
          <span className="ls-chip">{h.level?.name}</span>
          {(h.badges || []).map((b) => (
            <span key={b.slug} className="ls-chip ls-chip--ink" title={b.name} aria-label={b.name}>
              <Medallion badge={{ ...b, earned: true }} size={16} sparkles={0} /> {ICON_SAYS_IT.has(b.slug) ? 'Verified' : b.name}
            </span>
          ))}
        </div>

        {h.quote && (
          <blockquote className="ls-quote">
            <p>“{h.quote}”</p>
            <footer>Verified guest review</footer>
          </blockquote>
        )}
      </div>

      {s && (
        <div className="ls-book">
          <div className="min-w-0">
            <p className="ls-book__label">Services start from</p>
            <p className="ls-price">{s.price > 0 ? inr(s.price) : 'Free'}</p>
          </div>
          <div className="ls-book__actions">
            <Link to={`/${h.username}`} className="mt-btn mt-btn--secondary mt-btn--s ls-book__profile">View profile</Link>
            <Link to={`/${h.username}/${s.slug}`} className="mt-btn mt-btn--s">
              <span className="ls-wide">Book {visit === 'appointment' ? 'an' : 'a'} {visit}</span>
              <span className="ls-narrow">Schedule it</span>
            </Link>
          </div>
        </div>
      )}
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
    <section className="ls-band ls-band--white" aria-labelledby="ls-num">
      <div className="ls-wrap">
        <h2 id="ls-num" className="ls-h2 ls-h2--s">This week in numbers</h2>
        <dl className="ls-stats">
          {tiles.map(([v, l]) => <div key={l}><dt>{l}</dt><dd>{typeof v === 'number' ? v.toLocaleString('en-IN') : v}</dd></div>)}
        </dl>
      </div>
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
        <div className="ls-wrap py-20">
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
        { '@type': 'ListItem', position: 2, name: 'Lists', item: `${SITE_URL}/lists` },
        { '@type': 'ListItem', position: 3, name: list.h1, item: url },
      ],
    },
  ];

  return (
    <div className="ls-page min-h-dvh">
      <Seo title={list.title} description={list.description} canonical={url} image={ogCard('lists-default')}
        robots={list.indexable ? 'index,follow' : 'noindex,follow'} jsonLd={jsonLd} />

      <header className="ls-hero">
        <div className="ls-wrap">
          <nav className="ls-crumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link> <span aria-hidden="true">→</span> <Link to="/lists">Lists</Link> <span aria-hidden="true">→</span> <span aria-current="page">{list.h1}</span>
          </nav>
          {/* Title runs the full width; the lede and the quick answer share the row under it. */}
          <div className="ls-hero__title">
            <p className="ls-week">Week of {week} · updated every Sunday</p>
            <h1 className="ls-h1">{list.h1}</h1>
            <p className="ls-h1-line isolate">chosen by the people who booked <HeadlineFlow drawing="drift">them.</HeadlineFlow></p>
            <p className="ls-updated">Last updated {new Date(list.updated_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
          </div>
          <div className="ls-hero__grid">
            <div className="min-w-0">
              {/* Answer-first: the first sentence answers the query on its own. */}
              <p className="ls-lede">
                {first
                  ? <>The best {who === 'professionals' ? 'professional' : who.replace(/s$/, '')} {where} this week is <Link to={`/${first.username}`}>{first.name}</Link>{first.rating ? `, rated ${first.rating} out of 5` : ''}. </>
                  : null}
                These are the {list.host_count > 1 ? `${Math.min(list.host_count, 20)} highest-ranked` : 'highest-ranked'} {who} {where} on Meeticulous, ranked by real bookings, clients who come back and verified reviews over the last 90 days.
              </p>
            </div>

            {hosts.length > 0 && (
              <section className="ls-answer ls-in" aria-labelledby="ls-quick">
                <h2 id="ls-quick">{d.h2?.top}</h2>
                <ol>
                  {hosts.slice(0, 3).map((h) => (
                    <li key={h.username}>
                      <span className="ls-answer__n" aria-hidden="true">{h.rank}</span>
                      <span className="min-w-0 truncate"><Link to={`/${h.username}`}>{h.name}</Link> <span className="ls-meta">{h.city?.name ? ` · ${h.city.name}` : ''}</span></span>
                      <span className="ls-meta whitespace-nowrap">{h.service?.price > 0 ? `from ${inr(h.service.price)}` : ''}</span>
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </div>
        </div>
      </header>

      <main>
        <Stats s={d.stats} visit={d.visit || 'session'} />

        <section className="ls-section" aria-labelledby="ls-all">
          <div className="ls-wrap">
            <h2 id="ls-all" className="ls-h2">{d.h2?.all}</h2>
            {hosts.length
              ? <>
                  {/* Ranks 1–10: full editorial rows. Ranks 11–16: profile cards, three to a row. */}
                  <ol className="ls-list">{hosts.slice(0, 10).map((h, i) => <HostCard key={h.username} h={h} visit={d.visit || 'session'} i={i} />)}</ol>
                  {hosts.length > 10 && (
                    <ol className="ls-cards" start={11}>{hosts.slice(10, 16).map((h, i) => <HostCard key={h.username} h={h} visit={d.visit || 'session'} i={i + 10} />)}</ol>
                  )}
                </>
              : <p className="ls-lede">No one is ranked here yet. The first hosts with 3 completed bookings take the top spots next Sunday.</p>}
            <p className="ls-note mt-6">
              Want today’s positions? <Link to={liveBoard}>See the live leaderboard</Link>, or <Link to="/explore">browse every professional</Link>.
            </p>
          </div>
        </section>

        <section className="ls-section ls-rule" aria-labelledby="ls-check">
          <div className="ls-wrap">
            <h2 id="ls-check" className="ls-h2">What to check before you book</h2>
            <ol className="ls-steps">
              {CHECKLIST(d.visit || 'session').map((c, i) => <li key={c}><span aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>{c}</li>)}
            </ol>
          </div>
        </section>

        <section className="ls-section ls-rule" aria-labelledby="ls-how">
          <div className="ls-wrap">
            <h2 id="ls-how" className="ls-h2">{d.h2?.how || 'How this list is made'}</h2>
            <div className="ls-how">
              {HOW.map(({ icon: Icon, t, d: text }) => (
                <div key={t}><Icon size={28} strokeWidth={2} aria-hidden="true" /><h3>{t}</h3><p>{text}</p></div>
              ))}
            </div>
            <p className="ls-note ls-read mt-10">Every host in the {d.phrase || `top ${who} ${where}`} list is scored on the last 90 days and the list is frozen each Sunday, so it reads the same all week. Plans, payments and revenue never earn karma.</p>
          </div>
        </section>

        {(d.faqs || []).length > 0 && (
          <section className="ls-section ls-rule" aria-labelledby="ls-faq">
            <div className="ls-wrap ls-faq-grid">
              <h2 id="ls-faq" className="ls-h2">{d.h2?.faq}</h2>
              <div className="ls-faq">
                {d.faqs.map((f, i) => (
                  <details key={f.q} open={i === 0}>
                    <summary>{f.q}<ChevronDown size={22} aria-hidden="true" /></summary>
                    <p>{f.a}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        )}

        {(d.related || []).length > 0 && (
          <nav className="ls-section ls-rule ls-section--short" aria-labelledby="ls-rel">
            <div className="ls-wrap">
              <h2 id="ls-rel" className="ls-h2 ls-h2--s">More lists</h2>
              <div className="ls-related">{d.related.map((r) => <Link key={r.slug} to={`/lists/${r.slug}`} className="ls-link">{r.h1}</Link>)}</div>
            </div>
          </nav>
        )}

      </main>
    </div>
  );
}
