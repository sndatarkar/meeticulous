const { trustOf, trustItems, MAX_TRUST } = require('../../lib/exploreTrust');

const NOW = Date.parse('2026-12-20T00:00:00Z');
const bare = { listing: { title: 'Yoga', description: '', createdAt: '2026-01-01' }, host: {}, now: NOW };
const t = (facts, over = {}) => trustOf({ ...bare, ...over, facts });

test('adds up to 25 at most, and the parts add up to the total', () => {
  expect(MAX_TRUST).toBe(25);
  const best = trustOf({
    listing: { title: 'Morning yoga class', description: 'x'.repeat(200), cover: 'c.jpg', category: 'yoga', createdAt: '2026-12-15' },
    host: { photo: 'p.jpg', bio: 'x'.repeat(60), verified: true, social: { instagram: 'x' } },
    facts: { reviews: 1000, rating_avg: 5, paid_buyers: 50, completed: 50, host_cancelled: 0, open_days: 5, outside_sites: 9 },
    now: NOW,
  });
  expect(best.points).toBeGreaterThan(23.5);
  expect(best.points).toBeLessThanOrEqual(25);
  expect(trustItems(best).reduce((n, i) => n + i.points, 0)).toBeCloseTo(best.points, 1);
});

test('no history is neutral, not zero', () => {
  expect(t(undefined).parts).toMatchObject({ reviews: 3.6, reliability: 3, clicks: 1, sales: 0 });
});

test('one 5-star review does not beat forty at 4.8', () => {
  expect(t({ reviews: 1, rating_avg: 5 }).parts.reviews).toBeLessThan(t({ reviews: 40, rating_avg: 4.8 }).parts.reviews);
});

test('sales count different buyers, and free ones for a quarter', () => {
  const sales = (f) => t(f).parts.sales;
  expect(sales({ paid_buyers: 1, completed: 10 })).toBe(sales({ paid_buyers: 1, completed: 1 })); // same friend, ten times
  expect(sales({ free_buyers: 4 })).toBe(sales({ paid_buyers: 1 }));
  expect(sales({ paid_buyers: 20 })).toBe(4);
  expect(sales({ paid_buyers: 500 })).toBe(4);
});

test('only cancellations by the host cost points', () => {
  expect(t({ completed: 9, host_cancelled: 1 }).parts.reliability).toBeCloseTo(2.4);
  expect(t({ completed: 1, host_cancelled: 9 }).parts.reliability).toBe(0);
});

test('a host earns what they can fix: empty social links are not a link', () => {
  expect(t({}, { host: { social: { instagram: '' } } }).parts.host).toBe(0);
  expect(t({}, { host: { social: { instagram: 'asha' } } }).parts.host).toBe(1);
});

test('a service with no open days loses that point; a course never does', () => {
  expect(t({ open_days: 0 }).parts.days).toBe(0);
  expect(t({ open_days: null }).parts.days).toBe(1);
});
