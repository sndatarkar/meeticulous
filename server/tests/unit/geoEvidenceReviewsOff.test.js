// A host who turned guest reviews off cannot win review points, so the score must not
// charge for them or tell that host to collect reviews (their rules may not allow it).
const v2 = require('../../services/seo/scoring');

const evidence = (type, over = {}) => v2.scorePage({
  page_type: type, url: 'https://meeticulous.com/x', title: 'X',
  raw_signals: { contentModel: {
    headings: [], wordCount: 60, bodyText: '30 min, ₹500, booked 12 times.',
    links: { external: ['https://linkedin.com/in/x', 'https://x.com/x'] }, evidence: { reviewCount: 0 }, ...over,
  } },
}).geo.dimensions.find((d) => d.key === 'evidence');

it.each(['host', 'service', 'product'])('%s with reviews off: full marks without a review', (type) => {
  expect(evidence(type, { reviewsOff: true })).toMatchObject({ score: 100, fix: null });
});

it('still asks a host with reviews on to collect them', () => {
  const d = evidence('host');
  expect(d.score).toBe(75);
  expect(d.fix).toMatch(/guest reviews/i);
});

it('with reviews off, still asks for missing links and never for reviews', () => {
  const d = evidence('host', { reviewsOff: true, links: { external: [] } });
  expect(d.fix).toMatch(/links/i);
  expect(d.fix + d.reason).not.toMatch(/review|quotation/i);
});
