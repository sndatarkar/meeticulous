import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import Seo from "../components/common/Seo";
import { ogCard } from "../config/ogImages";
import { SITE_URL, articleGraphJsonLd, clipTitle } from "../utils/seo";
import './changelog.css';
import ShareRelease from '../components/common/ShareRelease';
import { SORTED_RELEASES, RENAMED_VERSIONS, findRelease, mascotFor, releaseIso, peopleFor, initialsOf } from '../data/changelog';

// /changelog/:version — one release, plain and readable. Reached from a road
// sign on /changelog. Unknown version -> 404 via <Navigate> (same as MomentPage).
// One pill per group: "3 New updates", "4 Improvements", "1 Fix".
const CAT_NOUN = { New: ['New update', 'New updates'], Improved: ['Improvement', 'Improvements'], Fixed: ['Fix', 'Fixes'], Security: ['Security update', 'Security updates'], Deprecated: ['Deprecation', 'Deprecations'] };
export const catLabel = (t, n) => `${n} ${(CAT_NOUN[t] || [t, t])[n === 1 ? 0 : 1]}`;

// "Dhanush – v1.3.1": the release name leads every title.
const label = (x) => (x?.name ? `${x.name} – v${x.version}` : `v${x.version}`);

const ChangelogRelease = () => {
  const { version } = useParams();
  const r = findRelease(version);
  if (!r && RENAMED_VERSIONS[version]) return <Navigate to={`/changelog/${RENAMED_VERSIONS[version]}`} replace />;
  if (!r) return <Navigate to="/404" replace />;

  const idx = SORTED_RELEASES.indexOf(r);
  const newer = SORTED_RELEASES[idx - 1];
  const older = SORTED_RELEASES[idx + 1];
  const path = `/changelog/${r.version}`;
  const iso = releaseIso(r);
  const mascot = mascotFor(r);
  const description = `What changed in Meeticulous v${r.version} (${r.date}): ${r.points[0]}`;
  const people = peopleFor(r);
  // Each credited person is an Article author, linked to their own Meeticulous page.
  const authors = people.map((p) => ({
    ...(p.href ? { id: `${SITE_URL}${p.href}#person`, url: `${SITE_URL}${p.href}` } : {}),
    name: p.name, jobTitle: p.role,
  }));

  return (
    <div className="bg-cream">
      <Seo
        title={clipTitle(r.seoTitle || `Meeticulous ${label(r)} — ${r.title}`)}
        description={description}
        image={ogCard('changelog')}
        canonical={`${SITE_URL}${path}`}
        ogType="article"
        articlePublishedTime={iso}
        jsonLd={[
          articleGraphJsonLd({
            url: `${SITE_URL}${path}`,
            type: 'Article',
            headline: `Meeticulous ${label(r)} — ${r.title}`,
            description,
            image: ogCard('changelog'),
            datePublished: iso,
            author: authors,
            breadcrumb: [
              { name: 'Home', path: '/' },
              { name: 'Changelog', path: '/changelog' },
              { name: `v${r.version}`, path },
            ],
          }),
        ]}
      />
      <div className="app-container py-10 sm:py-14">
        <article className="mx-auto max-w-5xl">
          <Link to="/changelog" className="mt-btn mt-btn--ghost mt-btn--s hover:no-underline">
            <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" /> All releases
          </Link>

          {/* Hero: the stop's sign */}
          <header className="cl-hero mt-6">
            <img src={`/about/mascot-${mascot.key}.png`} alt="" aria-hidden="true" width="400" height="400"
              className="cl-hero__mascot" decoding="async" />
            <p className="cl-hero__over"><time dateTime={iso}>{r.date}</time></p>
            <h1 className="cl-hero__v">{label(r)}</h1>
            <p className="cl-hero__title">{r.title}</p>
            <div className="cl-hero__counts">
              {r.tags.map((t) => (
                <span key={t} className="cl-hero__count">{catLabel(t, r.sections[t].length)}</span>
              ))}
            </div>
          </header>

          <div className="mt-8 grid gap-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-12">
            {/* Side rail: jump to a category, the people, the next stops */}
            <aside className="cl-rail">
              <p className="cl-rail__label">Share this stop</p>
              <div className="mb-8 mt-3"><ShareRelease r={r} /></div>
              <nav aria-label="On this release">
                <p className="cl-rail__label">On this stop</p>
                <ul className="mt-2 space-y-1">
                  {r.tags.map((t) => (
                    <li key={t}>
                      <a href={`#${t.toLowerCase()}`} className="cl-rail__link">
                        <span className={`cl-dot cl-dot--${t.toLowerCase()}`} aria-hidden="true" />
                        {t}<span className="ml-auto text-ink/50">{r.sections[t].length}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>

              {people.length > 0 && (
                <section className="mt-8" aria-labelledby="cl-people">
                  <h2 id="cl-people" className="cl-rail__label">People who worked on this update</h2>
                  <ul className="mt-3 space-y-3">
                    {people.map((p) => (
                      <li key={p.name} className="flex items-center gap-3">
                        <span className="mt-avatar mt-avatar--s" aria-hidden="true">
                          {p.photo ? <img src={p.photo} alt="" width="32" height="32" loading="lazy" decoding="async" /> : initialsOf(p.name)}
                        </span>
                        <span className="min-w-0 text-sm leading-tight">
                          {p.href
                            ? <Link to={p.href} className="block font-semibold text-ink hover:text-maroon">{p.name}</Link>
                            : <span className="block font-semibold text-ink">{p.name}</span>}
                          <span className="block text-ink/70">{p.role}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </aside>

            {/* What changed */}
            <div aria-label="What changed" className="min-w-0">
              {r.tags.map((t) => (
                <section key={t} id={t.toLowerCase()} className="cl-group">
                  <h3 className="cl-group__head">
                    <span className={`cl-cat cl-cat--${t.toLowerCase()}`}>{catLabel(t, r.sections[t].length)}</span>
                  </h3>
                  <ul className="cl-group__list">
                    {r.sections[t].map((p) => (
                      <li key={p} className="cl-item">
                        <span className={`cl-dot cl-dot--${t.toLowerCase()}`} aria-hidden="true" />
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}

              {(newer || older) && (
                <nav className="cl-next" aria-label="Other releases">
                  {older ? (
                    <Link to={`/changelog/${older.version}`} className="cl-next__card">
                      <span className="cl-next__dir"><ArrowLeft size={14} strokeWidth={2.4} aria-hidden="true" /> Previous stop</span>
                      <span className="cl-next__v">{label(older)}</span>
                      <span className="cl-next__t">{older.title}</span>
                      <img src={`/about/mascot-${mascotFor(older).key}.png`} alt="" aria-hidden="true" width="72" height="72" loading="lazy" decoding="async" className="cl-next__mascot" />
                    </Link>
                  ) : <span />}
                  {newer && (
                    <Link to={`/changelog/${newer.version}`} className="cl-next__card cl-next__card--end">
                      <span className="cl-next__dir">Next stop <ArrowRight size={14} strokeWidth={2.4} aria-hidden="true" /></span>
                      <span className="cl-next__v">{label(newer)}</span>
                      <span className="cl-next__t">{newer.title}</span>
                      <img src={`/about/mascot-${mascotFor(newer).key}.png`} alt="" aria-hidden="true" width="72" height="72" loading="lazy" decoding="async" className="cl-next__mascot" />
                    </Link>
                  )}
                </nav>
              )}
            </div>
          </div>
        </article>
      </div>
    </div>
  );
};

export default ChangelogRelease;
