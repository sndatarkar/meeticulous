// The new ranking (ranker: 'v2'): relevance decides, trust orders what is left.
const { search, explain, suggest, norm, cityOf } = require('../../lib/exploreSearch');

const entry = (id, o = {}) => ({
  card: { id, hostUsername: o.user || id, hostName: o.user || id, url: `/${o.user || id}/${id}`, title: o.title, price: o.price ?? 100, currency: 'INR' },
  eff: 1, trust: { points: o.trust ?? 10 }, prof: '', svc: '', hostIndexable: true, mode: o.mode || 'online',
  title: norm(o.title), labels: norm(o.labels), host: norm(o.user || id), desc: norm(o.desc), loc: norm(o.loc), city: cityOf(o.loc), pins: o.pins || [],
});
const CATALOG = [
  entry('pt', { title: 'Personal training session', labels: 'Fitness Coach', trust: 8 }),
  entry('pay', { title: 'Payment Test', labels: 'Fitness Coach trainer', trust: 25 }),
  entry('mock', { title: 'Mock Interview', labels: 'Software Engineer', trust: 12, loc: 'Nagpur' }),
  entry('seo1', { title: 'SEO Consultation', desc: 'rank higher', trust: 15 }),
  entry('seo2', { title: 'Website SEO Optimization', trust: 9 }),
  entry('resume', { title: 'Resume Review', desc: 'cv feedback', trust: 5 }),
  entry('code', { title: 'Code Review', desc: 'mentions resume once', trust: 25 }),
];
const run = (q, o = {}) => explain(CATALOG, { q, ranker: 'v2', ...o });
const ids = (q, o) => run(q, o).rows.map((r) => r.card.id);

test('a perfect match with little trust beats a weak match with full trust', () => {
  expect(ids('personal training')[0]).toBe('pt');
  expect(ids('resume')[0]).toBe('resume');
});

test('trust orders equal matches, and a score never passes 100', () => {
  const same = [entry('a', { title: 'Yoga class', trust: 3 }), entry('b', { title: 'Yoga class', trust: 25 })];
  const { rows } = explain(same, { q: 'yoga class', ranker: 'v2' });
  expect(rows.map((r) => r.card.id)).toEqual(['b', 'a']);
  expect(rows[0].final).toBeCloseTo(100);
  for (const q of ['seo', 'review', 'code review', '']) for (const r of run(q).rows) expect(r.final).toBeLessThanOrEqual(100.001);
});

test('browsing is ordered by trust', () => {
  const { rows } = run('');
  expect(rows.map((r) => r.eff)).toEqual([...rows.map((r) => r.eff)].sort((a, b) => b - a));
});

describe('typing errors', () => {
  test.each([['mocinterview', 'mock'], ['mock intervew', 'mock'], ['resmue', 'resume'], ['consultaton', 'seo1']])('%s finds %s and says so', (q, id) => {
    const r = run(q);
    expect(r.rows[0].card.id).toBe(id);
    expect(r.corrected).not.toBe('');
  });
  test('a word we know, a short word and nonsense are left alone', () => {
    for (const q of ['doctor', 'cod', 'hjjhfh']) expect(run(q).corrected).toBe('');
    expect(run('doctor').match).toBe('none');
    expect(run('hjjhfh').rows).toEqual([]);
  });
  test('a correct word is never changed, even when another is close', () => {
    expect(run('review').corrected).toBe('');
  });
  test('the old ranking corrects nothing', () => {
    expect(search(CATALOG, { q: 'mocinterview' })).toMatchObject({ cards: [], match: 'none', corrected: '' });
  });
});

test('a word no listing has does not hide the ones that match the rest', () => {
  const r = run('seo audit checklist');
  expect(r.match).toBe('partial');
  expect(r.rows.map((x) => x.card.id).sort()).toEqual(['seo1', 'seo2']);
});

test('filters stay strict, and fallbacks keep their names', () => {
  expect(run('resume', { price: 'free' })).toMatchObject({ rows: [], match: 'none' });
  expect(run('seo', { city: 'Nagpur' }).match).toBe('relaxed_topic');
  expect(run('resume in Delhi').match).toBe('relaxed_location');
});

test('pins hold their place in the new ranking too', () => {
  const pins = [{ query: 'seo', position: 1, starts: '2020-01-01', ends: '2999-01-01' }];
  const pinned = CATALOG.map((e) => (e.card.id === 'mock' ? { ...e, pins } : e));
  expect(explain(pinned, { q: 'seo', ranker: 'v2' }).rows[0]).toMatchObject({ pinned: true, card: { id: 'mock' } });
});

test("one host's third result gives way to a close rival", () => {
  const list = [1, 2, 3].map((n) => entry(`a${n}`, { title: 'Yoga class', user: 'asha', trust: 12 })).concat(entry('r', { title: 'Yoga class', user: 'ravi', trust: 10 }));
  expect(explain(list, { q: 'yoga class', ranker: 'v2' }).rows.map((r) => r.card.hostUsername)).toEqual(['asha', 'asha', 'ravi', 'asha']);
});

test('the order never depends on the order listings were read in', () => {
  for (const q of ['', 'review', 'seo']) {
    expect(explain([...CATALOG].reverse(), { q, ranker: 'v2' }).rows.map((r) => r.card.id)).toEqual(ids(q));
  }
});

test('suggestions use it too', () => {
  expect(suggest(CATALOG, 'mocinterview', { ranker: 'v2' }).map((s) => s.title)).toContain('Mock Interview');
});

test('a list without trust facts still works', () => {
  const bare = CATALOG.map(({ trust, ...e }) => e); // eslint-disable-line no-unused-vars
  expect(explain(bare, { q: 'seo', ranker: 'v2' }).rows).toHaveLength(2);
});

test('a weak match that follows a full one does not stop a word becoming a filter', () => {
  const { resolve } = require('../../lib/exploreResolve');
  const services = [
    { ...entry('a', { title: 'Code review', labels: 'Software Engineer' }), prof: 'software-engineer', profLabel: 'Software Engineer' },
    { ...entry('b', { title: 'Review your engineer portfolio' }), prof: 'designer', profLabel: 'Designer' },
  ];
  const ask = (ranker) => resolve({ services }, { type: 'services', q: 'software engineer review', ranker }, ['services']);
  expect(ask('v2').controls).toMatchObject({ category: 'software-engineer', q: 'review' });
  expect(ask('').controls).toMatchObject({ category: 'software-engineer', q: 'review' });
});
