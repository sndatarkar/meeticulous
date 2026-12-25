'use strict';
// Public badge pages: GET /api/badges, GET /api/badges/:slug, and the same pages as
// crawler HTML under /prerender/badges (awards change after deploy, so build-time
// prerender can't cover them; client/middleware.js sends crawlers here). The HTML carries
// what a person sees on client/src/pages/badges/.
const { safeError } = require('../utils/httpError');
const { getBadgeIndex, getBadgePage } = require('../services/badgeDirectory');
const { buildHtml, esc, SITE_URL } = require('./prerenderController');

const SLUG = /^[a-z0-9-]{1,80}$/;
const CACHE = 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600';
const SITE = String(SITE_URL).replace(/\/+$/, '');
const link = (path, text) => `<a href="${esc(SITE + path)}">${esc(text)}</a>`;
const held = ({ holders: n, hosts }) => (n ? `${n} of ${hosts} host${hosts === 1 ? '' : 's'} ${n === 1 ? 'has' : 'have'} it` : 'nobody has it yet');

const loadPage = async (slug) => (SLUG.test(slug || '') ? getBadgePage(slug) : null);

const getIndex = async (req, res) => {
  try {
    const data = await getBadgeIndex();
    res.set('Cache-Control', CACHE);
    res.json(data);
  } catch (err) { safeError(res, err); }
};

const getPage = async (req, res) => {
  try {
    const data = await loadPage(req.params.slug);
    if (!data) return res.status(404).json({ message: 'Not found' });
    res.set('Cache-Control', CACHE);
    res.json(data);
  } catch (err) { safeError(res, err); }
};

const badgeList = (badges) => `<ul>${badges.map((b) => `<li>${link(`/badges/${b.slug}`, b.name)}: ${esc(b.how)} (${held(b)})</li>`).join('')}</ul>`;

const questions = (title, faqs) => `<section><h2>${title}</h2>${faqs.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('')}</section>`;
const updatedLine = (on) => (on ? `<p>Last badge earned on ${esc(on)}.</p>` : '');

const indexBody = ({ badges, groups, faqs, seo, updated_on }) => [
  '<h1>Host badges and who earned them first</h1>',
  `<p>${esc(seo.description)}</p>`,
  updatedLine(updated_on),
  ...groups.map((g) => `<section><h2>${esc(g)}</h2>${badgeList(badges.filter((b) => b.group === g))}</section>`),
  questions('How badges work', faqs),
  `<p>${link('/leaderboard', 'See the live leaderboard')}. ${link('/explore', 'Find a host')}.</p>`,
].join('\n');

const pageBody = ({ badge, holders, related, updated_on }) => [
  `<h1>${esc(badge.name)} badge</h1>`,
  `<p>${esc(badge.lead)}</p>`,
  `<p>${esc(`${held(badge).replace(/^./, (x) => x.toUpperCase())}.`)}</p>`,
  updatedLine(updated_on),
  holders.length
    ? `<section><h2>Everyone who has it</h2><p>In the order they earned it.</p><ol>${holders.map((h) => `<li>${link(`/${h.username}`, h.name)}: ${[h.profession, h.city, `earned ${h.earned_on}`].filter(Boolean).map(esc).join(', ')}</li>`).join('')}</ol></section>`
    : '<section><h2>All three places are open</h2><p>The first three hosts to earn this badge take them.</p></section>',
  `<section><h2>${badge.manual ? 'How it’s given' : 'How to earn it'}</h2><ol>${badge.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></section>`,
  `<section><h2>What it tells a guest</h2><p>${esc(badge.why)}</p></section>`,
  questions('Questions', badge.faqs),
  `<section><h2>More badges</h2>${badgeList(related)}</section>`,
  `<p>${link('/badges', 'All badges')}</p>`,
].join('\n');

const html = (res, { seo }, bodyHtml) => {
  res.set('Content-Type', 'text/html');
  res.set('Cache-Control', CACHE);
  return res.send(buildHtml({
    title: seo.title, description: seo.description, canonical: seo.canonical,
    image: `${SITE}/og/badges-default.jpg`, cardImage: true,
    robots: seo.robots,
    jsonLd: seo.collection, faqJsonLd: seo.faq, breadcrumbJsonLd: seo.breadcrumb, bodyHtml,
  }));
};

const renderIndex = async (req, res) => {
  try {
    const data = await getBadgeIndex();
    return html(res, data, indexBody(data));
  } catch (err) {
    console.error('[prerender] badges index error:', err.message);
    return res.status(500).send('Error');
  }
};

const renderPage = async (req, res) => {
  try {
    const data = await loadPage(req.params.slug);
    if (!data) { res.set('Cache-Control', 'public, max-age=60'); return res.status(404).send('Not found'); }
    return html(res, data, pageBody(data));
  } catch (err) {
    console.error('[prerender] badge page error:', err.message);
    return res.status(500).send('Error');
  }
};

module.exports = { getIndex, getPage, renderIndex, renderPage };
