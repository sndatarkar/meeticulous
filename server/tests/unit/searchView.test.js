const { cleanView, cleanQuery, isBot } = require('../../lib/searchView');

const ID = '3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90';
const view = (o = {}) => ({ id: ID, type: 'services', match: 'exact', query: 'Yoga', page: 1, total: 3, seen: [{ id: 'a', rank: 1 }], clicked: [], ...o });

test('keeps a normal view, in lower case', () => {
  expect(cleanView(view({ filters: { city: 'Nagpur', price: 'free' } }))).toEqual({
    id: ID, type: 'services', match: 'exact', query: 'yoga', page: 1, total: 3, filters: { city: 'Nagpur', price: 'free' },
    seen: [{ id: 'a', rank: 1 }], clicked: [],
  });
});

test.each([
  ['no body', undefined], ['a made-up id', view({ id: 'x' })], ['an unknown page', view({ type: 'secrets' })], ['an unknown match', view({ match: 'great' })],
])('refuses %s', (_, body) => expect(cleanView(body)).toBeNull());

test('drops everything that is not on the list', () => {
  const out = cleanView(view({
    email: 'a@b.c', filters: { city: '<script>', price: 'cheap', evil: 'x', kind: 'constructor' },
    seen: [{ id: 'a', rank: 1, note: 'x' }, { id: 'a', rank: 2 }, { id: 'b', rank: 0 }, { id: "'; drop", rank: 1 }, null], clicked: 'all',
  }));
  expect(out).toMatchObject({ filters: {}, seen: [{ id: 'a', rank: 1 }], clicked: [] });
  expect(out).not.toHaveProperty('email');
});

test('at most 24 cards a view, ranks within the 96 we ever show', () => {
  const seen = Array.from({ length: 200 }, (_, i) => ({ id: `i${i}`, rank: 5000 }));
  const out = cleanView(view({ seen, page: 99, total: 1e9 }));
  expect(out.seen).toHaveLength(24);
  expect(out.seen[0].rank).toBe(96);
  expect(out).toMatchObject({ page: 8, total: 96 });
});

test('contacts typed into the box are never stored', () => {
  expect(cleanQuery('Call Asha@Example.com about yoga')).toBe('call [email] about yoga');
  expect(cleanQuery('yoga +91 98765 43210')).toBe('yoga [number]');
  expect(cleanQuery('crossfit 2026 batch')).toBe('crossfit 2026 batch');
  expect(cleanQuery('x'.repeat(500))).toHaveLength(80);
});

test('bots and tools are recognised; phones and in-app browsers are guests', () => {
  for (const ua of ['', 'Googlebot/2.1', 'facebookexternalhit/1.1', 'HeadlessChrome/120', 'curl/8', 'python-requests']) expect(isBot(ua)).toBe(true);
  for (const ua of ['Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile Safari/537.36', 'Mozilla/5.0 (iPhone) Instagram 300.0']) expect(isBot(ua)).toBe(false);
});
