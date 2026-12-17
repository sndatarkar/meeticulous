// Products, courses, lists and memberships get the same SEO + GEO score as services.
const { CATALOG_TYPES, HOST_DATA_TYPES, categoryForType, dimensionsForType } = require('../../services/seo/pageClassify');
const { scorePage } = require('../../services/seo/scoring');
const { buildContext, runRules } = require('../../services/seo/rules');
const { classify, planForRule, newCounters, CAPS } = require('../../services/seo/fixes/planner');

const page = (type, o = {}) => ({
  url: 'https://meeticulous.com/jane/x', page_type: type, http_status: 200, indexable: true, robots: 'index,follow',
  title: 'Hiring guide for founders by Jane Doe', meta_description: 'd'.repeat(150), canonical: 'https://meeticulous.com/jane/x',
  raw_signals: { jsonLd: [{ '@type': 'Product', name: 'Guide' }], contentModel: {
    headings: [{ tag: 'h1', text: 'Hiring guide' }, { tag: 'h2', text: 'A' }, { tag: 'h2', text: 'B' }, { tag: 'h2', text: 'C' }],
    links: { internal: ['a', 'b', 'c'], external: ['https://linkedin.com/in/j', 'https://instagram.com/j'] }, images: [], wordCount: 220,
    bodyText: 'Costs ₹499, 12 pages, 30 templates, 2026 edition', entity: { name: 'Guide', author: 'Jane', sameAs: ['https://linkedin.com/in/j'] },
    evidence: { reviewCount: 0 } } }, ...o,
});
const evidence = (type, o) => scorePage(page(type, o)).geo.dimensions.find((d) => d.key === 'evidence');

test.each([...CATALOG_TYPES])('%s is scored, labelled and held to the host-page rules', (type) => {
  const r = scorePage(page(type));
  expect(r.seo.score).toBeGreaterThan(80);
  expect(r.geo.score).toBeGreaterThan(80);
  expect(r.seo.dimensions.reduce((n, d) => n + d.weight, 0)).toBe(100);
  expect(categoryForType(type)).not.toBe('Other');
  expect(dimensionsForType(type)).toEqual(dimensionsForType('service'));
});

test('a page hidden from Google cannot score well, and is reported', () => {
  expect(scorePage(page('course', { robots: 'noindex,follow' })).seo.score).toBeLessThanOrEqual(30);
  const p = { url: 'https://meeticulous.com/jane/courses/x', pageType: 'course', httpStatus: 200, robots: 'noindex,follow', inSitemap: true, jsonLd: [{ '@type': 'Service' }], bodyCrawled: false };
  const keys = runRules(p, buildContext([p], new Set())).map((i) => i.ruleKey);
  expect(keys).toEqual(expect.arrayContaining(['indexability.unexpected_noindex', 'schema.wrong_type']));
});

test('pages that cannot show reviews are not marked down or told to collect them', () => {
  expect(evidence('course')).toMatchObject({ score: 100, fix: null });
  expect(evidence('product').score).toBe(75);
  expect(evidence('product').fix).toMatch(/guest reviews/);
  const bare = page('membership'); bare.raw_signals.contentModel.links.external = [];
  expect(scorePage(bare).geo.dimensions.find((d) => d.key === 'evidence').fix).toMatch(/social or website links/);
});

test("a host's catalogue text is never changed automatically", () => {
  for (const type of HOST_DATA_TYPES) {
    expect(classify({ rule_key: 'technical.missing_canonical' }, page(type), planForRule('technical.missing_canonical'), newCounters(), CAPS)).toBe('REVIEW');
  }
});
