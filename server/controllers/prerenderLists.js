'use strict';
// Bot HTML for /lists/<slug> — the weekly "Best <profession> in <city>" pages.
// Same pattern as prerenderCommunity: lists are created after deploy (every Sunday), so
// build-time prerender can't cover them; the edge (client/middleware.js) proxies every
// crawler, Googlebot included, here. The HTML carries exactly what a person sees
// (dynamic rendering, not cloaking). 404 while the `leaderboard` flag is off.
// JSON-LD twin: client/src/pages/lists/ListPage.jsx emits the same three nodes.

const { isFeatureEnabled } = require('../services/featureFlags');
const { getList, indexableLists } = require('../services/lists/listSnapshots');
const { SLUG } = require('./listController');
const { buildHtml, esc, SITE_URL, orgNode } = require('./prerenderController');

const SITE = String(SITE_URL).replace(/\/+$/, '');
const abs = (p) => `${SITE}${p}`;
const inr = (n) => `₹${Number(n).toLocaleString('en-IN')}`;
const weekLabel = (d) => new Date(`${d}T00:00:00+05:30`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });

/** JSON-LD for a list snapshot — shared shape with the client page. */
function listJsonLd(list) {
  const url = abs(`/lists/${list.slug}`);
  const hosts = list.data?.hosts || [];
  return {
    // @graph: the list + its publisher (the canonical Meeticulous Organization, with sameAs).
    collection: { '@context': 'https://schema.org', '@graph': [{
      '@type': 'CollectionPage',
      name: list.h1,
      publisher: { '@id': `${SITE}/#organization` },
      author: { '@id': `${SITE}/#organization` },
      inLanguage: 'en-IN',
      description: list.description,
      url,
      dateModified: list.updated_at,
      mainEntity: {
        '@type': 'ItemList',
        name: list.h1,
        numberOfItems: hosts.length,
        itemListOrder: 'https://schema.org/ItemListOrderDescending',
        itemListElement: hosts.map((h, i) => ({ '@type': 'ListItem', position: i + 1, name: h.name, url: abs(`/${h.username}`) })),
      },
    }, orgNode(SITE)] },
    faq: (list.data?.faqs || []).length ? {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: list.data.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    } : null,
    breadcrumb: {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: abs('/') },
        { '@type': 'ListItem', position: 2, name: 'Lists', item: abs('/lists') },
        { '@type': 'ListItem', position: 3, name: list.h1, item: url },
      ],
    },
  };
}

// Before-you-book checklist: generic but genuinely useful, and true for every host here.
const CHECKLIST = (visit) => [
  `Read the reviews on the profile — only guests with a completed ${visit} can leave one.`,
  `Compare the price and length of the ${visit}; both are shown before you pay.`,
  'Check the cancellation and reschedule policy on the booking page.',
  'Pick online or in person, and a time that suits you; reminders arrive on WhatsApp and email.',
];

function statsHtml(s, visit) {
  if (!s || !s.hosts) return '';
  const items = [
    `${s.hosts} ranked professional${s.hosts === 1 ? '' : 's'}`,
    `${s.bookings} completed ${visit || 'session'}${s.bookings === 1 ? '' : 's'} in the last 90 days`,
    s.reviews ? `${s.reviews} verified review${s.reviews === 1 ? '' : 's'}${s.avg_rating ? `, average ${s.avg_rating} out of 5` : ''}` : null,
    s.min_price ? `prices from ${inr(s.min_price)}` : null,
  ].filter(Boolean);
  return `<section><h2>This week in numbers</h2><ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></section>`;
}

// Same sentence as the page (ListPage.jsx), with the list's key phrase in it.
const methodText = (d) => `Every host in the ${d.phrase || 'this'} list is scored on the last 90 days and the list is frozen each Sunday, so it reads the same all week. Completed ${d.visit || 'session'}s, clients who come back, verified reviews and slots kept raise a host's karma; cancelling on clients and poor reviews lower it. Plans, payments and revenue never earn karma.`;

function hostHtml(h) {
  const rating = h.reviews_off ? null : h.rating ? `${h.rating}/5 Ratings (${h.review_count})` : '0/5 Ratings';
  const bits = [h.profession?.label, h.city?.name, rating].filter(Boolean).map(esc).join(' · ');
  const service = h.service
    ? `<p>Services start from ${h.service.price > 0 ? inr(h.service.price) : 'free'} · <a href="${esc(abs(`/${h.username}/${h.service.slug}`))}">Book now</a></p>`
    : '';
  const quote = h.quote ? `<blockquote><p>“${esc(h.quote)}”</p><footer>Verified guest review</footer></blockquote>` : '';
  const bio = h.bio ? `<p>${esc(h.bio)}</p>` : '';
  return `<li><h3><a href="${esc(abs(`/${h.username}`))}">${esc(h.name)}</a></h3><p>${bits}</p>${bio}<p>${[
    `${h.completed_total ?? h.bookings} completed bookings`,
    h.services_count != null ? `${h.services_count} listed services` : null,
    h.customers != null ? `${h.customers} total customers` : null,
    h.tenure ? `${h.tenure} on Meeticulous` : null,
    `${h.karma} karma`, h.level?.name,
  ].filter(Boolean).map(esc).join(' · ')}</p>${quote}${service}</li>`;
}

async function resolveList(slug) {
  if (!(await isFeatureEnabled('leaderboard').catch(() => false)) || !SLUG.test(slug || '')) return { status: 404 };
  const list = await getList(slug);
  if (!list) return { status: 404 };
  const d = list.data || {};
  const hosts = d.hosts || [];
  const ld = listJsonLd(list);
  const canonical = abs(`/lists/${list.slug}`);
  const body = [
    `<h1>${esc(list.h1)}</h1>`,
    `<p>Ranked for the week of ${esc(weekLabel(list.week_of))}. ${esc(list.description)}</p>`,
    hosts.length ? `<section><h2>${esc(d.h2?.top || '')}</h2><ol>${hosts.map(hostHtml).join('')}</ol></section>` : '<p>No one is ranked here yet.</p>',
    statsHtml(d.stats, d.visit),
    `<section><h2>What to check before you book</h2><ul>${CHECKLIST(d.visit || 'session').map((c) => `<li>${esc(c)}</li>`).join('')}</ul></section>`,
    `<section><h2>${esc(d.h2?.how || 'How this list is made')}</h2><p>${esc(methodText(d))}</p></section>`,
    (d.faqs || []).length ? `<section><h2>${esc(d.h2?.faq || 'Questions')}</h2>${d.faqs.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('')}</section>` : '',
    (d.related || []).length ? `<section><h2>Related lists</h2><ul>${d.related.map((r) => `<li><a href="${esc(abs(`/lists/${r.slug}`))}">${esc(r.h1)}</a></li>`).join('')}</ul></section>` : '',
    `<p><a href="${esc(abs('/leaderboard'))}">See the live leaderboard</a> · <a href="${esc(abs('/explore'))}">Browse every professional on Meeticulous</a></p>`,
  ].filter(Boolean).join('\n');
  return {
    status: 200,
    buildHtmlArgs: {
      title: list.title,
      description: list.description,
      canonical,
      image: abs('/og/lists-default.jpg'),
      cardImage: true,
      robots: list.indexable ? 'index,follow' : 'noindex,follow',
      jsonLd: ld.collection,
      faqJsonLd: ld.faq,
      breadcrumbJsonLd: ld.breadcrumb,
      bodyHtml: body,
    },
  };
}

const INDEX_TITLE = 'Best Professionals Lists, Updated Weekly | Meeticulous';
const INDEX_DESC = 'Weekly lists of the best professionals on Meeticulous by profession and city, ranked by real bookings, repeat clients and verified reviews.';

async function resolveIndex() {
  if (!(await isFeatureEnabled('leaderboard').catch(() => false))) return { status: 404 };
  const lists = await indexableLists();
  const canonical = abs('/lists');
  return {
    status: 200,
    buildHtmlArgs: {
      title: INDEX_TITLE,
      description: INDEX_DESC,
      canonical,
      image: abs('/og/lists-default.jpg'),
      cardImage: true,
      robots: lists.length ? 'index,follow' : 'noindex,follow',
      jsonLd: {
        '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Lists', url: canonical, description: INDEX_DESC,
        mainEntity: { '@type': 'ItemList', itemListElement: lists.map((l, i) => ({ '@type': 'ListItem', position: i + 1, name: l.h1, url: abs(`/lists/${l.slug}`) })) },
      },
      breadcrumbJsonLd: { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: abs('/') },
        { '@type': 'ListItem', position: 2, name: 'Lists', item: canonical },
      ] },
      bodyHtml: [
        '<h1>Lists</h1>',
        `<p>${esc(INDEX_DESC)}</p>`,
        lists.length ? `<ul>${lists.map((l) => `<li><a href="${esc(abs(`/lists/${l.slug}`))}">${esc(l.h1)}</a> (${esc(l.host_count)} ranked)</li>`).join('')}</ul>` : '<p>The first lists publish once enough professionals are ranked.</p>',
        `<p><a href="${esc(abs('/leaderboard'))}">See the live leaderboard</a></p>`,
      ].join('\n'),
    },
  };
}

const renderIndex = async (req, res) => {
  try {
    const m = await resolveIndex();
    if (m.status === 404) return res.status(404).send('Not found');
    res.set('Content-Type', 'text/html');
    res.set('Cache-Control', 'public, max-age=600, s-maxage=3600, stale-while-revalidate=600');
    return res.send(buildHtml(m.buildHtmlArgs));
  } catch (err) {
    console.error('[prerender] lists index error:', err.message);
    return res.status(500).send('Error');
  }
};

const renderList = async (req, res) => {
  try {
    const m = await resolveList(req.params.slug);
    if (m.status === 404) { res.set('Cache-Control', 'public, max-age=60'); return res.status(404).send('Not found'); }
    res.set('Content-Type', 'text/html');
    res.set('Cache-Control', 'public, max-age=600, s-maxage=3600, stale-while-revalidate=600');
    return res.send(buildHtml(m.buildHtmlArgs));
  } catch (err) {
    console.error('[prerender] list error:', err.message);
    return res.status(500).send('Error');
  }
};

module.exports = { resolveList, renderList, listJsonLd, resolveIndex, renderIndex, INDEX_TITLE, INDEX_DESC };
