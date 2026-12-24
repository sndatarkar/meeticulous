// /services/:profession — SEO landing page: every bookable service for one profession.
import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import ErrorPage from '../ErrorPage';
import Seo from '../../components/common/Seo';
import { ogCard } from '../../config/ogImages';
import { OG_CARDS } from '../../config/ogManifest';
import { SITE_URL, faqJsonLd, organizationJsonLd } from '../../utils/seo';
import ServiceCategoryCard from '../../components/services/ServiceCategoryCard';
import { getProfessionServices } from '../../services/api';
import { professionSeo, cardBlurb, withArticle, lower, plural } from './professionSeoContent';
import { EeStroke } from '../../components/loaders/MeeticulousLoader';

// Slug → Title Case label ("career-coach" → "Career Coach"). Fallback for the meta
// title before/without the API response, so a real title is always present.
const humanizeSlug = (s) => String(s || '')
  .split('-').filter(Boolean)
  .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
  .join(' ') || 'Professional';

export default function ProfessionServices() {
  const { profession } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    getProfessionServices(profession)
      .then((res) => setData(res.data))
      .catch((err) => {
        // Unknown profession → branded noindex 404 in place (not a redirect: soft 404).
        setData(err?.response?.status === 404 ? { notFound: true } : { error: true });
      })
      .finally(() => setLoading(false));
  }, [profession]);

  // Meta is rendered in EVERY state (loading/error/loaded), not gated behind the
  // fetch — otherwise the build-time prerender bakes the generic shell <title> for
  // these pages when its late-in-run API fetch is rate-limited (they'd serve the
  // homepage title to non-JS bots). The slug gives a real fallback title; the fetched
  // data upgrades it. Mirrors the /services hub (ServicesDirectory), which is robust
  // for exactly this reason.
  const prof = data && !data.error ? data.profession : null;
  const services = prof ? data.services : [];
  const hosts = prof ? (data.hosts || []) : [];
  const label = prof?.label || humanizeSlug(profession);
  const canonical = `${SITE_URL}/services/${prof?.slug || profession}`;
  // Thin supply → noindex,follow. The real-host threshold (founder decision SEO-002)
  // lives on the server (server/lib/professionIndexing.js), which also gates the sitemap.
  const robots = prof && data.indexable === false ? 'noindex,follow' : undefined;
  // Counts only ever count real hosts; `services` is the catalogue, not supply.
  const l = lower(label);
  const empty = Boolean(prof) && hosts.length === 0;
  let description = `${label} services on Meeticulous: see who is listed, what they offer and how booking works.`;
  if (empty) description = `No ${plural(l)} are listed on Meeticulous yet. See what ${withArticle(l)} can offer here, or create your own booking page if you are one.`;
  else if (prof) description = `${hosts.length} ${hosts.length === 1 ? l : plural(l)} on Meeticulous. See services, prices and reviews, pick a time and book online.`;
  const heading = empty ? `${label} services on Meeticulous` : `Book ${withArticle(label)} online`;
  const title = empty ? `${label} services | Meeticulous` : `${heading} | Meeticulous`;
  const jsonLd = prof ? [
    ...(empty ? [] : [{
      '@context': 'https://schema.org', '@type': 'ItemList',
      itemListElement: services.map((s, i) => ({
        '@type': 'ListItem', position: i + 1,
        item: {
          '@type': 'Service', name: s.name, description: cardBlurb(s.name, label, i),
          url: `${SITE_URL}/explore?category=${encodeURIComponent(prof.slug)}&service=${encodeURIComponent(s.slug)}`,
        },
      })),
    }]),
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Services', item: `${SITE_URL}/services` },
        { '@type': 'ListItem', position: 2, name: label, item: canonical },
      ],
    },
    // Crawlable ItemList of the hosts linked below — gives Google a discovery path
    // to each profile from this indexable hub.
    ...(hosts.length ? [{
      '@context': 'https://schema.org', '@type': 'ItemList',
      name: `${plural(label)} on Meeticulous`,
      itemListElement: hosts.map((h, i) => ({
        '@type': 'ListItem', position: i + 1,
        item: { '@type': 'Person', name: h.name, url: `${SITE_URL}/${h.username}` },
      })),
    }] : []),
  ] : undefined;
  const ogImg = OG_CARDS[`for-${profession}`] ? ogCard(`for-${profession}`) : ogCard('services-directory');
  const seo = (
    <Seo title={title} description={description} canonical={canonical} image={ogImg} robots={robots} jsonLd={jsonLd} />
  );

  if (data?.notFound) return <ErrorPage code={404} />;
  if (loading) return <div className="app-container py-20 flex justify-center">{seo}<EeStroke label="Loading services" /></div>;
  if (!prof) return <div className="app-container py-16">{seo}Could not load this page. Please retry.</div>;

  const { intro, faqs, forLanding } = professionSeo(prof, services, hosts.length);
  const faqLd = faqs.length ? faqJsonLd({ faqs }) : null;

  return (
    <div className="app-container py-12">
      <Seo
        title={title}
        description={description}
        canonical={canonical}
        image={ogImg}
        robots={robots}
        jsonLd={[...jsonLd, organizationJsonLd(), ...(faqLd ? [faqLd] : [])]}
      />
      <nav className="mb-6 text-sm text-neutral-500">
        <Link to="/services" className="hover:underline">Services</Link> / {prof.label}
      </nav>
      <h1 className="font-heading text-[2.1rem] font-extrabold leading-[1.12] tracking-tight text-ink xl:text-[2.7rem]">
        {heading}
      </h1>
      <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-neutral-700">
        {intro}
        {empty && <> <Link to="/become-a-host" className="font-semibold text-maroon underline underline-offset-4">Create your page</Link>.</>}
      </p>

      <h2 className="mt-12 font-heading text-xl font-bold text-ink">
        {empty ? `What ${withArticle(l)} can offer here` : `Browse ${l} services by type`}
      </h2>
      <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {services.map((s, i) => (
          <ServiceCategoryCard
            key={s.slug}
            service={{ ...s, description: cardBlurb(s.name, prof.label, i, hosts.length) }}
            profession={prof.slug}
          />
        ))}
      </div>

      {faqs.length > 0 && (
        <section className="mt-14 max-w-2xl">
          <h2 className="font-heading text-xl font-bold text-ink">
            {prof.label} bookings — frequently asked questions
          </h2>
          <dl className="mt-6 space-y-6">
            {faqs.map((f) => (
              <div key={f.q}>
                <dt className="font-semibold text-ink">{f.q}</dt>
                <dd className="mt-1 text-[15px] leading-relaxed text-neutral-700">{f.a}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {hosts.length > 0 && (
        <section className="mt-14">
          <h2 className="font-heading text-xl font-bold text-ink">
            {plural(prof.label)} taking bookings on Meeticulous
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {hosts.map((h) => (
              <Link
                key={h.username}
                to={`/${h.username}`}
                className="flex items-center gap-3 rounded-xl border-2 border-ink/10 p-4 transition-colors hover:border-ink hover:no-underline"
              >
                {h.profile_image ? (
                  <img src={h.profile_image} alt={h.name} loading="lazy"
                    className="h-11 w-11 shrink-0 rounded-full object-cover" />
                ) : (
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink/5 font-bold text-ink">
                    {(h.name || '?').charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-ink">{h.name}</span>
                  {h.profession && (
                    <span className="block truncate text-[13px] text-neutral-500">{h.profession}</span>
                  )}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mt-14 border-t-2 border-ink/10 pt-8">
        <h2 className="font-heading text-lg font-bold text-ink">Keep exploring</h2>
        <div className="mt-4 flex flex-wrap gap-3 text-sm">
          <Link to="/services" className="rounded-full border-2 border-ink px-4 py-1.5 font-semibold hover:bg-ink hover:text-white">
            All professions
          </Link>
          <Link to="/explore" className="rounded-full border-2 border-ink px-4 py-1.5 font-semibold hover:bg-ink hover:text-white">
            Explore all services
          </Link>
          {forLanding && (
            <Link to={`/for/${forLanding}`} className="rounded-full border-2 border-ink px-4 py-1.5 font-semibold hover:bg-ink hover:text-white">
              Meeticulous for {plural(l)}
            </Link>
          )}
        </div>
      </section>
    </div>
  );
}
