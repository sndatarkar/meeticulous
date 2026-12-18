// server/tests/unit/seoRules.misc.test.js
const links = require('../../services/seo/rules/links');
const images = require('../../services/seo/rules/images');
const schema = require('../../services/seo/rules/structuredData');
const sitemap = require('../../services/seo/rules/sitemap');
const { buildContext } = require('../../services/seo/rules/index');

test('broken_internal fires when a linked page is 404', () => {
  const target = { url: 'https://meeticulous.com/dead', httpStatus: 404 };
  const src = { url: 'https://meeticulous.com/a', pageType: 'static', httpStatus: 200, links: { internal: ['https://meeticulous.com/dead'], external: [] }, images: [] };
  const ctx = buildContext([src, target], new Set());
  expect(links.check(src, ctx).map((i) => i.ruleKey)).toContain('links.broken_internal');
});
test('missing_alt fires when an image has no alt', () => {
  const p = { url: 'https://meeticulous.com/a', pageType: 'static', httpStatus: 200, images: [{ src: '/x.jpg', alt: null }], links: { internal: [], external: [] } };
  expect(images.check(p, buildContext([p], new Set())).map((i) => i.ruleKey)).toContain('images.missing_alt');
});
test('schema.missing fires with no json-ld', () => {
  const p = { url: 'https://meeticulous.com/a', pageType: 'blog', httpStatus: 200, jsonLd: [], images: [], links: { internal: [], external: [] } };
  expect(schema.check(p, buildContext([p], new Set())).map((i) => i.ruleKey)).toContain('schema.missing');
});
test('sitemap.missing_indexable fires for a 200 indexable page not in the sitemap', () => {
  const p = { url: 'https://meeticulous.com/a', pageType: 'static', httpStatus: 200, robots: 'index', images: [], links: { internal: [], external: [] } };
  const ctx = buildContext([p], new Set()); // empty sitemap set
  expect(sitemap.siteCheck(ctx).map((i) => i.ruleKey)).toContain('sitemap.missing_indexable');
});
test('broken_internal does NOT flag an internal link to an uncrawled (non-sitemap) target', () => {
  const src = { url: 'https://meeticulous.com/a', pageType: 'static', httpStatus: 200, links: { internal: ['https://meeticulous.com/login'], external: [] }, images: [] };
  const ctx = buildContext([src], new Set()); // /login never crawled → absent from ctx.pages
  expect(links.check(src, ctx).map((i) => i.ruleKey)).not.toContain('links.broken_internal');
});
test('orphan_page does NOT fire for a bodiless (bodyCrawled:false) host page (inbound links are SPA-rendered)', () => {
  const host = { url: 'https://meeticulous.com/@alice', pageType: 'host', httpStatus: 200, inSitemap: true, bodyCrawled: false, images: [], links: { internal: [], external: [] } };
  const ctx = buildContext([host], new Set());
  expect(links.check(host, ctx).map((i) => i.ruleKey)).not.toContain('links.orphan_page');
});
test('orphan_page does NOT fire for a bodiless (bodyCrawled:false) service page (inbound links are SPA-rendered)', () => {
  const service = { url: 'https://meeticulous.com/@alice/massage', pageType: 'service', httpStatus: 200, inSitemap: true, bodyCrawled: false, images: [], links: { internal: [], external: [] } };
  const ctx = buildContext([service], new Set());
  expect(links.check(service, ctx).map((i) => i.ruleKey)).not.toContain('links.orphan_page');
});
test('orphan_page STILL fires for a bodyCrawled:true static page not linked from any crawled page', () => {
  const orphaned = { url: 'https://meeticulous.com/static-page', pageType: 'static', httpStatus: 200, inSitemap: true, bodyCrawled: true, images: [], links: { internal: [], external: [] } };
  const ctx = buildContext([orphaned], new Set());
  expect(links.check(orphaned, ctx).map((i) => i.ruleKey)).toContain('links.orphan_page');
});
test('missing_alt skips a bodiless (bodyCrawled:false) page', () => {
  const p = { url: 'https://meeticulous.com/@alice', pageType: 'host', httpStatus: 200, bodyCrawled: false, images: [{ src: '/x.jpg', alt: null }], links: { internal: [], external: [] } };
  expect(images.check(p, buildContext([p], new Set())).map((i) => i.ruleKey)).not.toContain('images.missing_alt');
});

test('cannibalization ignores un-prerendered pages sharing the shell title (>=5)', () => {
  const cannibal = require('../../services/seo/rules/cannibalization');
  // 6 profession pages all serving the shell title — must NOT flag each other.
  const pages = Array.from({ length: 6 }, (_, i) => ({ url: `https://meeticulous.com/services/p${i}`, pageType: 'static', httpStatus: 200, title: 'Meeticulous — the calm way to sell your time' }));
  const ctx = buildContext(pages, new Set());
  expect(cannibal.siteCheck(ctx).map((i) => i.ruleKey)).not.toContain('content.potential_cannibalization');
});

test('cannibalization still flags two real pages with near-identical titles', () => {
  const cannibal = require('../../services/seo/rules/cannibalization');
  const home = { url: 'https://meeticulous.com/', pageType: 'static', httpStatus: 200, title: 'Home' };
  const a = { url: 'https://meeticulous.com/a', pageType: 'static', httpStatus: 200, title: 'Career Coaching Sessions Online' };
  const b = { url: 'https://meeticulous.com/b', pageType: 'static', httpStatus: 200, title: 'Career Coaching Sessions Online Now' };
  const ctx = buildContext([home, a, b], new Set());
  expect(cannibal.siteCheck(ctx).map((i) => i.ruleKey)).toContain('content.potential_cannibalization');
});

describe('links to pages outside the crawl (ctx.linkStatus)', () => {
  const at = (path) => `https://meeticulous.com${path}`;
  const src = { url: at('/a'), pageType: 'static', httpStatus: 200, inSitemap: false, bodyCrawled: true, images: [],
    links: { internal: [at('/blog/old'), at('/blog/old#x'), at('/blog/older/'), at('/gone'), at('/login'), at('/no-answer')], external: [] } };
  const status = new Map([
    [at('/blog/old'), { status: 301, location: '/blog' }], [at('/blog/older'), { status: 301, location: '/blog' }],
    [at('/gone'), { status: 404 }], [at('/login'), { status: 200 }], [at('/no-answer'), { status: null }],
  ]);
  const found = links.check(src, buildContext([src], new Set(), new Map(), status));

  test('redirected targets make one issue per page, each target once', () => {
    const r = found.filter((i) => i.ruleKey === 'links.redirected_internal');
    expect(r).toHaveLength(1);
    expect(r[0].evidence.links.map((l) => l.href)).toEqual([at('/blog/old'), at('/blog/older')]);
  });
  test('a 404 target is broken; a live or unanswered one is not', () => {
    expect(found.filter((i) => i.ruleKey === 'links.broken_internal').map((i) => i.evidence.href)).toEqual([at('/gone')]);
  });
  test('a link to a section counts as a link to the page', () => {
    const from = { ...src, links: { internal: [at('/templates#reminders')], external: [] } };
    const target = { url: at('/templates'), pageType: 'static', httpStatus: 200, inSitemap: true, bodyCrawled: true, images: [], links: { internal: [], external: [] } };
    expect(links.check(target, buildContext([from, target], new Set())).map((i) => i.ruleKey)).not.toContain('links.orphan_page');
  });
});

test('slow_response ignores pages built in-process (that time is our database, not the page)', () => {
  const technical = require('../../services/seo/rules/technical');
  const p = { url: 'https://meeticulous.com/jane', httpStatus: 200, canonical: 'https://meeticulous.com/jane', viewport: 'v', responseMs: 4000 };
  const keys = (page) => technical.check(page, {}).map((i) => i.ruleKey);
  expect(keys({ ...p, bodyCrawled: false })).not.toContain('technical.slow_response');
  expect(keys({ ...p, bodyCrawled: true })).toContain('technical.slow_response');
});
