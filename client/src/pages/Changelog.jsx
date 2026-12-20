import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Coffee, CornerUpRight, Flag, Fuel, Milestone, MapPin, Mountain, Rss, Search, ShieldCheck, Tent, TreePine } from 'lucide-react';
import Seo from "../components/common/Seo";
import { ogCard } from "../config/ogImages";
import { SITE_URL, collectionPageJsonLd, breadcrumbJsonLd, marketingEntityJsonLd } from "../utils/seo";
import PageByline from "../components/common/PageByline";
import { SORTED_RELEASES, RELEASE_NAMES, releaseMatches, releaseIso, peopleFor, initialsOf } from '../data/changelog';

const LATEST_ISO = releaseIso(SORTED_RELEASES[0]);
import './changelog.css';
import { hasTownFx, playTownFx } from './changelogTownFx';

// /changelog — public "What's New" as a road trip. A road switchbacks down the
// page (left→right, right→left, …); each release is a road sign standing on it,
// newest first, and links to /changelog/:version. Release content lives in
// data/changelog.js. Phones (< lg) get one vertical winding road down the left.

// First tag picks the sign (see data/changelog.js).
const SIGN_KIND = { New: 'board', Improved: 'stone', Fixed: 'turn', Security: 'shield' };

// Desktop road geometry, in viewBox units (1000 wide, scales uniformly).
// Stop i stands on leg i; legs are joined by half-circle U-turns.
const VB_W = 1000;
const LEG = 280;            // vertical distance between legs
const TOP = 110;            // first leg's y (stop 0 is the short "road ahead" marker)
const ROAD_W = 56;
// U-turn arcs bulge LEG/2 past the straights; keep the whole road (+ half its
// width) inside the viewBox so the turns aren't cropped at either side.
const X_LEFT = LEG / 2 + ROAD_W / 2 + 12;
const X_RIGHT = VB_W - X_LEFT;
const EDGE = 40;            // road runs in/out this close to the edges (round caps, no clipping)

// Newest first. Each release name is a town: its welcome board stands before
// the town's newest release.
const TOWN = Object.fromEntries(RELEASE_NAMES.map((t) => [t.name, t]));
const STOPS = [
  { kind: 'ahead' },
  ...SORTED_RELEASES.flatMap((r, i) => (
    r.name && r.name !== SORTED_RELEASES[i - 1]?.name
      ? [{ kind: 'town', town: TOWN[r.name] || { name: r.name } }, { kind: 'release', r }]
      : [{ kind: 'release', r }]
  )),
  { kind: 'start' },
];
export const townId = (name) => `town-${String(name).toLowerCase()}`;

// Things you pass on a road trip, set on the verge opposite each sign (desktop).
const ROADSIDE = [Fuel, TreePine, Coffee, Mountain, Tent];

// Trip numbers for the odometer.
const TOTAL_CHANGES = SORTED_RELEASES.reduce((n, r) => n + r.points.length, 0);
const TRIP_DAYS = (() => {
  const first = releaseIso(SORTED_RELEASES[SORTED_RELEASES.length - 1]);
  const last = releaseIso(SORTED_RELEASES[0]);
  return first && last ? Math.round((Date.parse(last) - Date.parse(first)) / 864e5) + 1 : 0;
})();
const legY = (i) => TOP + i * LEG;
const VB_H = legY(STOPS.length - 1) + 110;

const DESKTOP_D = STOPS.map((_, i) => {
  const ltr = i % 2 === 0;
  const last = i === STOPS.length - 1;
  const run = `H ${last ? (ltr ? VB_W - EDGE : EDGE) : ltr ? X_RIGHT : X_LEFT}`;
  if (last) return run;
  const r = LEG / 2;
  return `${run} A ${r} ${r} 0 0 ${ltr ? 1 : 0} ${ltr ? X_RIGHT : X_LEFT} ${legY(i + 1)}`;
}).reduce((d, seg) => `${d} ${seg}`, `M ${EDGE} ${TOP}`);

// Signs alternate between two spots on the straight, so they never stack.
const stopX = (i) => (i % 2 === 0 ? 380 : 620);

// Phone road: a sine wave down a 56px strip, built in px once the list height is known.
const mobileD = (h) => {
  if (!h) return '';
  let d = 'M 28 0 Q 50 55 28 110';
  for (let y = 220; y < h + 110; y += 110) d += ` T 28 ${y}`;
  return d;
};

// The people who worked on a release, as overlapping faces: at most 3, then "+N".
// Decorative here (the whole sign is one link); the release page names them.
const MAX_FACES = 3;
export const Faces = ({ people }) => {
  if (!people.length) return null;
  const shown = people.slice(0, MAX_FACES);
  const more = people.length - shown.length;
  return (
    <span className="cl-faces" aria-hidden="true">
      {shown.map((p) => (
        <span key={p.name} className="cl-face">
          {p.photo ? <img src={p.photo} alt="" width="32" height="32" loading="lazy" decoding="async" /> : initialsOf(p.name)}
        </span>
      ))}
      {more > 0 && <span className="cl-face cl-face--more">+{more}</span>}
    </span>
  );
};

const Sign = ({ r }) => {
  const kind = SIGN_KIND[r.tags[0]] || 'board';
  return (
    <Link to={`/changelog/${r.version}`} className={`cl-sign cl-sign--${kind}`}>
      {kind === 'turn' && <span className="cl-diamond" aria-hidden="true"><CornerUpRight size={24} strokeWidth={2} /></span>}
      {kind === 'shield' && <span className="cl-shield" aria-hidden="true"><ShieldCheck size={24} strokeWidth={2} /></span>}
      {kind === 'stone' && <span className="cl-stone-cap" aria-hidden="true">KM</span>}
      <span className="cl-plate">
        <span className="cl-plate__top">
          <span className="cl-plate__v">v{r.version}</span>
          <Faces people={peopleFor(r)} />
        </span>
        <h2 className="cl-plate__title">{r.title}</h2>
        <span className="cl-plate__meta">
          <time dateTime={releaseIso(r)}>{r.date}</time>
          <span className="inline-flex items-center gap-1 font-semibold">
            Read <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
          </span>
        </span>
      </span>
      {kind !== 'stone' && <span className="cl-posts" aria-hidden="true" />}
    </Link>
  );
};

const Road = ({ d, width, refs }) => (
  <>
    <path d={d} className="cl-road__base" strokeWidth={width} />
    <path d={d} className="cl-road__paved" strokeWidth={width} pathLength="1" strokeDasharray="1 1" ref={(el) => el && refs.current.add(el)} />
    <path d={d} className="cl-road__centre" strokeWidth={Math.max(2, width / 14)} strokeDasharray={width > 30 ? '18 22' : '8 12'} />
  </>
);

const Changelog = () => {
  const listRef = useRef(null);
  const paved = useRef(new Set());
  const [listH, setListH] = useState(0);
  const [anim, setAnim] = useState(false);
  const [query, setQuery] = useState('');
  const matches = useMemo(() => SORTED_RELEASES.filter((r) => releaseMatches(r, 'all', query)), [query]);
  const matchSet = useMemo(() => new Set(matches.map((r) => r.version)), [matches]);
  const townsOn = useMemo(() => new Set(matches.map((r) => r.name)), [matches]);
  const filtered = query.trim() !== '';

  // Visiting the page clears the "What's new" dot in the dashboard.
  useEffect(() => {
    try { localStorage.setItem('mt:changelog-seen', SORTED_RELEASES[0]?.version || ''); } catch { /* private mode */ }
  }, []);

  // Tapping a town stamps its tick and shows what the name means, then drives
  // there. Reduced motion: no stamp, no wait.
  const [stamp, setStamp] = useState(null);
  const stampTimer = useRef(0);
  useEffect(() => () => clearTimeout(stampTimer.current), []);
  const jumpTo = (name) => {
    const el = document.getElementById(townId(name));
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    clearTimeout(stampTimer.current);
    if (reduce) { el.scrollIntoView({ behavior: 'auto', block: 'center' }); return; }
    setStamp(name);
    stampTimer.current = setTimeout(() => {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      stampTimer.current = setTimeout(() => setStamp(null), 600);
    }, 900);
  };

  // Done towns: each tap plays that town's effect (no scrolling). Level 1–4
  // grows the pin; the 5th tap settles it back to its tick.
  const [fxLevel, setFxLevel] = useState({});
  const taps = useRef({});
  const tapTown = (name, e) => {
    const n = (taps.current[name] || 0) + 1;
    taps.current[name] = n;
    const level = playTownFx(name, e.currentTarget.querySelector('.cl-route__pin'), n);
    setFxLevel((m) => ({ ...m, [name]: level }));
    clearTimeout(stampTimer.current);
    setStamp(name);
    stampTimer.current = setTimeout(() => setStamp(null), 1600);
  };

  // Phone road follows the list's real height.
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setListH(Math.round(e.contentRect.height)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Draw the road as you scroll + reveal signs. Reduced motion: road stays fully
  // drawn and signs stay visible (prerendered HTML is already the final state).
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const list = listRef.current;
    setAnim(true);

    let raf = 0;
    const draw = () => {
      raf = 0;
      const box = list.getBoundingClientRect();
      // Paved up to the line 60% down the viewport.
      const p = Math.min(1, Math.max(0, (window.innerHeight * 0.6 - box.top) / box.height));
      paved.current.forEach((el) => { el.style.strokeDashoffset = String(1 - p); });
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(draw); };
    draw();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -15% 0px' });
    list.querySelectorAll('.cl-stop').forEach((el) => io.observe(el));

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, []);

  return (
    <div className="relative overflow-x-clip bg-cream">
      <Seo
        title="What's New — Meeticulous Changelog"
        description="Every feature, improvement, and fix shipped to Meeticulous. Follow the latest updates to Meeticulous."
        image={ogCard('changelog')}
        canonical={`${SITE_URL}/changelog`}
        jsonLd={[
          collectionPageJsonLd({
            name: "What's New — Meeticulous Changelog",
            description: 'Every feature, improvement, and fix shipped to Meeticulous. Follow the latest updates to Meeticulous.',
            url: '/changelog',
            items: SORTED_RELEASES.map((r) => ({ name: `v${r.version} — ${r.title}`, url: `/changelog/${r.version}` })),
          }),
          // ponytail: newest/oldest release dates give the index its freshness; ItemList entries stay undated.
          ...(releaseIso(SORTED_RELEASES[0]) ? [{ '@context': 'https://schema.org', '@type': 'WebPage', '@id': `${SITE_URL}/changelog#webpage`, url: `${SITE_URL}/changelog`, datePublished: releaseIso(SORTED_RELEASES[SORTED_RELEASES.length - 1]), dateModified: releaseIso(SORTED_RELEASES[0]) }] : []),
          breadcrumbJsonLd({ items: [{ name: 'Home', path: '/' }, { name: 'Changelog', path: '/changelog' }] }),
          // Same #webpage @id as above, dated by the latest release, so the nodes merge cleanly.
          marketingEntityJsonLd('/changelog', { date: LATEST_ISO }),
        ]}
      />
      <div className="app-container py-12 sm:py-16">
        <header className="mx-auto max-w-3xl text-center">
          <h1 className="font-display text-4xl font-extrabold tracking-[-0.035em] text-maroon sm:text-6xl">
            The road so far.{' '}
            <span className="sm:whitespace-nowrap">One stop at a time.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-ink/70 sm:text-base">
            Every improvement we’ve shipped to help you get booked and get paid, newest first.
            Tap a sign to see what changed.
          </p>
        </header>

        <section className="cl-trip mx-auto mt-10 max-w-4xl" aria-label="Plan your trip">
          {/* Odometer: the trip in numbers */}
          <div className="cl-trip__odo" aria-label="The trip so far">
            {[
              [SORTED_RELEASES.length, 'stops'],
              [TOTAL_CHANGES, 'changes'],
              [RELEASE_NAMES.length, 'towns'],
              [TRIP_DAYS, 'days on the road'],
            ].map(([n, l]) => (
              <span key={l} className="cl-trip__stat"><b>{n}</b>{l}</span>
            ))}
          </div>

          {/* Route map: one pin per release name, newest on the right */}
          <div className="cl-route" role="group" aria-label="Jump to a release">
            <span className="cl-route__line" aria-hidden="true" />
            {RELEASE_NAMES.map((t, i) => {
              const here = i === RELEASE_NAMES.length - 1;
              return (
                <button key={t.name} type="button" disabled={!townsOn.has(t.name)}
                  onClick={(e) => (hasTownFx(t.name) ? tapTown(t.name, e) : jumpTo(t.name))}
                  data-fx={fxLevel[t.name] || undefined}
                  aria-label={`${t.name}, ${here ? 'current release' : 'done'} — ${t.meaning}`}
                  className={`cl-route__town ${here ? 'is-here' : 'is-done'} ${stamp === t.name ? 'is-stamped' : ''}`}>
                  <span className="cl-route__pin" aria-hidden="true">
                    {here ? <MapPin size={16} strokeWidth={2.4} /> : <Check size={16} strokeWidth={3} />}
                  </span>
                  {stamp === t.name && (
                    <span className="cl-route__meaning" aria-hidden="true">
                      <b>{t.name}</b>{t.meaning}
                    </span>
                  )}
                  <span className="cl-route__name">{t.name}</span>
                  <span className="cl-route__when">{here ? 'You are here' : t.window.replace(/, \d{4}$/, '')}</span>
                </button>
              );
            })}
            <span className="cl-route__next" aria-hidden="true">
              <span className="cl-route__pin cl-route__pin--next" />
              <span className="cl-route__name">Eklavya</span>
              <span className="cl-route__when">Next town</span>
            </span>
          </div>

          {/* Sign filter: each chip is the sign that category stands on */}
          <div className="cl-trip__row">
            <label className="mt-input cl-trip__search">
              <Search size={18} strokeWidth={2} aria-hidden="true" className="shrink-0 text-ink/60" />
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
                placeholder="Where to? Try “invoice” or “calendar”" aria-label="Search updates" />
            </label>
          </div>

          <p className="cl-trip__foot" aria-live="polite">
            <span>{filtered ? `${matches.length} of ${SORTED_RELEASES.length} stops on this route` : 'Newest stop first'}</span>
            {filtered && (
              <button type="button" className="font-semibold text-maroon underline-offset-2 hover:underline"
                onClick={() => setQuery('')}>
                Show every stop
              </button>
            )}
            <a href="/changelog/rss.xml" className="ml-auto inline-flex items-center gap-1 font-semibold text-maroon underline-offset-2 hover:underline">
              <Rss size={14} strokeWidth={2.2} aria-hidden="true" /> Follow by RSS
            </a>
          </p>
        </section>

        <ol
          ref={listRef}
          className={`relative mx-auto mt-12 max-w-[1000px] space-y-12 pl-[76px] lg:mt-6 lg:space-y-0 lg:pl-0 lg:[aspect-ratio:var(--cl-ar)] ${anim ? 'cl-anim' : ''}`}
          style={{ '--cl-ar': `${VB_W} / ${VB_H}` }}
        >
          {/* Phone road */}
          <svg aria-hidden="true" className="pointer-events-none absolute left-0 top-0 lg:hidden" width="56" height={listH} viewBox={`0 0 56 ${listH || 1}`}>
            <Road d={mobileD(listH)} width={20} refs={paved} />
          </svg>
          {/* Desktop switchback road */}
          <svg aria-hidden="true" className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block" viewBox={`0 0 ${VB_W} ${VB_H}`}>
            <Road d={DESKTOP_D} width={ROAD_W} refs={paved} />
            {STOPS.map((s, i) => {
              if (s.kind !== 'release') return null;
              const Item = ROADSIDE[i % ROADSIDE.length];
              const x = i % 2 === 0 ? 700 : 300;
              const y = legY(i) - ROAD_W / 2 - 40;
              return (
                <g key={`side-${i}`} className="cl-roadside">
                  <circle cx={x} cy={y} r="26" />
                  <Item x={x - 14} y={y - 14} width={28} height={28} strokeWidth={2} />
                </g>
              );
            })}
          </svg>

          {STOPS.map((s, i) => {
            const off = (s.kind === 'release' && !matchSet.has(s.r.version))
              || (s.kind === 'town' && !townsOn.has(s.town.name));
            return (
            <li
              key={s.r?.version || s.town?.name || s.kind}
              id={s.kind === 'town' ? townId(s.town.name) : undefined}
              inert={off ? '' : undefined}
              className={`cl-stop flex lg:absolute lg:-translate-x-1/2 lg:-translate-y-full lg:justify-center ${off ? 'is-off' : ''}`}
              style={{ left: `${(stopX(i) / VB_W) * 100}%`, top: `${((legY(i) - ROAD_W / 2 - 6) / VB_H) * 100}%` }}
            >
              {s.kind === 'release' && <Sign r={s.r} />}
              {s.kind === 'town' && (
                <span className="cl-town">
                  <span className="cl-town__over">Entering</span>
                  <span className="cl-town__name">{s.town.name}</span>
                  {s.town.window && <span className="cl-town__meta">{s.town.window}</span>}
                </span>
              )}
              {s.kind === 'ahead' && (
                <span className="cl-marker">
                  <Milestone size={20} strokeWidth={2} aria-hidden="true" /> Road ahead · more stops coming
                </span>
              )}
              {s.kind === 'start' && (
                <span className="cl-marker cl-marker--start">
                  <Flag size={20} strokeWidth={2} aria-hidden="true" /> Start of the road
                </span>
              )}
            </li>
            );
          })}
        </ol>

        {/* Footer CTA */}
        <div className="mx-auto mt-16 max-w-3xl rounded-2xl bg-blush px-6 py-10 text-center">
          <h2 className="font-display text-2xl font-extrabold tracking-[-0.03em] text-maroon sm:text-3xl">
            Want all of this for your bookings?
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink/70">
            Set up your page, sync your calendar and start getting paid — with 0% platform commission on Pro.
          </p>
          <Link to="/become-a-host" className="mt-btn mt-5 hover:no-underline">
            Become a host
          </Link>
        </div>

        <PageByline inline date={LATEST_ISO} className="mx-auto mt-10 max-w-3xl text-center" />
      </div>
    </div>
  );
};

export default Changelog;
