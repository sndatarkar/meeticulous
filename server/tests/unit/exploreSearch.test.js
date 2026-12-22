// exploreSearch: deterministic query parse + in-memory match/rank + fallbacks.
const { search, parseQuery, diversify, facetsOf, suggest, typeWordOf, searchHosts, suggestGood, explain, pinKey, norm, cityOf } = require('../../lib/exploreSearch');

// Minimal catalog entry, shaped like exploreController.toEntry().
const entry = (id, o = {}) => ({
  card: {
    id, reviewCount: o.reviews || 0, price: o.price, currency: o.currency || 'INR', hostUsername: o.user,
  },
  eff: o.eff ?? 50,
  prof: o.prof || '',
  svc: o.svc || '',
  mode: o.mode || 'online',
  title: norm(o.title),
  labels: norm(o.labels),
  host: norm(o.host),
  desc: norm(o.desc),
  loc: norm(o.loc),
  city: cityOf(o.loc),
});

const CATALOG = [
  entry('resume', { title: 'Review your resume', desc: 'CV feedback', loc: 'Pune, Maharashtra', eff: 40 }),
  entry('mock', { title: 'Mock Interviews', labels: 'Mock Interview mock-interview', mode: 'offline', loc: 'Nagpur, Maharashtra', eff: 30 }),
  entry('ca', { title: '1:1 Session', labels: '1:1 Session 11-session Chartered Accountant chartered-accountant', prof: 'chartered-accountant', svc: '11-session', host: 'Priya Sharma priya_s', loc: 'Mumbai' }),
  entry('advocate', { title: 'Divorce consultation', labels: 'Advocate advocate', prof: 'advocate', mode: 'offline', loc: 'Nagpur' }),
  entry('code', { title: 'Code review', desc: 'Review your codebase', loc: 'Pune', eff: 90 }),
];
const ids = (r) => r.cards.map((c) => c.id);

describe('parseQuery', () => {
  test('peels mode + city off the topic words', () => {
    expect(parseQuery('Mock Interview Offline Nagpur')).toEqual({
      tokens: ['mock', 'interview'], text: 'mock interview', location: 'nagpur', mode: 'offline', rest: 'mock interview',
    });
  });
  test('multi-word mode phrase, aliases, stopwords', () => {
    const p = parseQuery('best yoga in person near me in Bengaluru');
    expect(p).toMatchObject({ tokens: ['yoga'], location: 'bangalore', mode: 'offline' });
  });
  test('pure location / mode queries leave no topic', () => {
    expect(parseQuery('online')).toMatchObject({ tokens: [], mode: 'online' });
    expect(parseQuery('Chandrapur')).toMatchObject({ tokens: [], location: 'chandrapur' });
  });
  test('rest keeps the topic words once city and mode are taken out', () => {
    expect(parseQuery('yoga in Nagpur').rest).toBe('yoga');
    expect(parseQuery('how to speak in public, online').rest).toBe('how to speak in public'); // inner stopwords stay
    expect(parseQuery(' 1:1 Session ').rest).toBe('1:1 Session'); // nothing removed → as typed
    expect(parseQuery('Nagpur').rest).toBe('');
  });
  test('cities from host data are recognised too', () => {
    expect(parseQuery('yoga wadi', ['wadi']).location).toBe('wadi');
  });
});

describe('search', () => {
  test('word order does not matter (old phrase-ILIKE missed this)', () => {
    expect(ids(search(CATALOG, { q: 'resume review' }))[0]).toBe('resume');
  });
  test('synonym bridges cv → resume', () => {
    expect(ids(search(CATALOG, { q: 'cv' }))).toEqual(['resume']);
  });
  test('profession label + host name are searchable; slugs are words', () => {
    expect(ids(search(CATALOG, { q: 'chartered accountant' }))).toEqual(['ca']);
    expect(ids(search(CATALOG, { q: 'CA' }))).toEqual(['ca']);
    expect(ids(search(CATALOG, { q: 'priya' }))).toEqual(['ca']);
    expect(ids(search(CATALOG, { q: 'lawyer' }))).toEqual(['advocate']);
  });
  test('prefix + plural slack', () => {
    expect(ids(search(CATALOG, { q: 'interviews' }))).toEqual(['mock']);
    expect(ids(search(CATALOG, { q: 'mock interv' }))).toEqual(['mock']);
  });
  test('equal relevance (both title hits) → quality score orders', () => {
    // "review": code (title, eff 90 ×1.6) ahead of resume (title, eff 40 ×1.6).
    const r = search(CATALOG, { q: 'review' });
    expect(ids(r)).toEqual(['code', 'resume']);
    expect(r.match).toBe('exact');
  });
  test('location + mode filters, exact', () => {
    const r = search(CATALOG, { q: 'mock interview offline nagpur' });
    expect(ids(r)).toEqual(['mock']);
    expect(r.parsed).toEqual({ text: 'mock interview', location: 'Nagpur', mode: 'offline', rest: 'mock interview' });
  });
  test('partial: not every word hits → closest matches, flagged', () => {
    const r = search(CATALOG, { q: 'resume for software engineers' });
    expect(ids(r)[0]).toBe('resume');
    expect(r.match).toBe('partial');
  });
  test('relaxed_topic: topic absent in city → other services there, flagged', () => {
    const r = search(CATALOG, { q: 'yoga nagpur' });
    expect(ids(r).sort()).toEqual(['advocate', 'mock']);
    expect(r.match).toBe('relaxed_topic');
  });
  test('relaxed_location: no hosts in city → online services for the topic', () => {
    const r = search(CATALOG, { q: 'resume delhi' });
    expect(ids(r)).toEqual(['resume']);
    expect(r.match).toBe('relaxed_location');
    expect(r.parsed.location).toBe('Delhi');
  });
  test('no result at all → match none', () => {
    expect(search(CATALOG, { q: 'zzzz qqqq' })).toMatchObject({ cards: [], match: 'none' });
  });
  test('category / service filters still scope the pool', () => {
    expect(ids(search(CATALOG, { category: 'advocate' }))).toEqual(['advocate']);
    expect(ids(search(CATALOG, { category: 'chartered-accountant', service: '11-session' }))).toEqual(['ca']);
    expect(ids(search(CATALOG, { category: 'advocate', q: 'resume' }))).toEqual([]);
  });
  test('empty query lists everything by quality score', () => {
    expect(ids(search(CATALOG, {}))[0]).toBe('code');
  });
});

describe('filters', () => {
  test('city and mode work without typed words', () => {
    expect(ids(search(CATALOG, { city: 'nagpur' })).sort()).toEqual(['advocate', 'mock']);
    expect(ids(search(CATALOG, { mode: 'offline', q: 'mock' }))).toEqual(['mock']);
  });
  test('applied holds the canonical city and the mode asked for', () => {
    expect(search(CATALOG, { city: 'Bengaluru', mode: 'online' }).applied).toEqual({ city: 'Bangalore', mode: 'online' });
    expect(search(CATALOG, { q: 'resume hybrid' }).applied).toEqual({ city: '', mode: '' });
  });
  test('a typed city or mode wins over its filter', () => {
    const r = search(CATALOG, { q: 'resume online in Pune', city: 'nagpur', mode: 'offline' });
    expect(r.applied).toEqual({ city: 'Pune', mode: 'online' });
    expect(ids(r)).toEqual(['resume']);
  });
  test('a city filter with no hosts falls back to online services', () => {
    const r = search(CATALOG, { city: 'Delhi' });
    expect(r.match).toBe('relaxed_location');
    expect(r.applied.city).toBe('Delhi');
    expect(ids(r)).not.toContain('mock'); // offline in Nagpur
  });
  test('price bands: under-1000 includes free; other currencies match only "any" and "free"', () => {
    const c = [entry('f', { price: 0 }), entry('low', { price: 999 }), entry('high', { price: 1000 }),
      entry('usd', { price: 20, currency: 'USD' }), entry('usdFree', { price: 0, currency: 'USD' }),
      entry('unset', { price: null })];
    expect(ids(search(c, { price: 'free' })).sort()).toEqual(['f', 'usdFree']);
    expect(ids(search(c, { price: 'under-1000' })).sort()).toEqual(['f', 'low']);
    expect(ids(search(c, { price: '1000-plus' }))).toEqual(['high']);
    expect(ids(search(c, {}))).toHaveLength(6);
  });
  test('price stays strict: no fallback ever shows a price the guest ruled out', () => {
    const c = [entry('paid', { title: 'Yoga', price: 500, loc: 'Pune' })];
    expect(search(c, { q: 'yoga in Delhi', price: 'free' })).toMatchObject({ cards: [], match: 'none' });
  });
});

describe('two per host while browsing', () => {
  const c = [...'aaaaabbbccddee'].map((user, i) => entry(`${user}${i}`, { user, eff: 100 - i }));
  test('at most two per host in the first eight, nothing lost', () => {
    const r = search(c, {}).cards;
    for (const u of 'abcde') expect(r.slice(0, 8).filter((x) => x.hostUsername === u).length).toBeLessThanOrEqual(2);
    expect(new Set(r.map((x) => x.id)).size).toBe(14);
  });
  test('off as soon as the guest searches or filters', () => {
    expect(ids(search(c, { mode: 'online' })).slice(0, 3)).toEqual(['a0', 'a1', 'a2']);
  });
  test('one host only: order is unchanged', () => {
    const cards = [1, 2, 3, 4].map((id) => ({ id, hostUsername: 'a' }));
    expect(diversify(cards)).toEqual(cards);
  });
});

test('facets: only professions and cities with listings, sorted, canonical', () => {
  const f = facetsOf([
    { prof: 'photographer', profLabel: 'Photographer', city: 'pune' },
    { prof: 'advocate', profLabel: 'Advocate', city: 'bengaluru' },
    { prof: 'advocate', profLabel: 'Advocate', city: 'bangalore' },
    { prof: 'yoga-teacher', profLabel: '', city: '' }, // label lookup failed → slug words
  ]);
  expect(f.cities).toEqual(['Bangalore', 'Pune']);
  expect(f.professions).toEqual([
    { slug: 'advocate', label: 'Advocate' }, { slug: 'photographer', label: 'Photographer' },
    { slug: 'yoga-teacher', label: 'Yoga Teacher' },
  ]);
});

describe('suggest', () => {
  const listing = (id, title, { hostName, user, indexable = true, loc = 'Nagpur', eff = 50 }) => {
    const e = entry(id, { title, host: `${hostName} ${user}`, loc, user, eff });
    return {
      ...e, profLabel: 'Yoga teacher', hostIndexable: indexable,
      card: { ...e.card, title, hostName, url: `/${user}/${id}` },
    };
  };
  const asha = { hostName: 'Asha Rao', user: 'asha' };
  const ravi = { hostName: 'Ravi', user: 'ravi', eff: 10 };
  const cat = [listing('morning', 'Morning yoga', asha), listing('evening', 'Evening yoga', asha), listing('power', 'Power yoga', ravi)];

  test('one host and two services at most, host first', () => {
    const out = suggest(cat, 'yoga');
    expect(out.map((x) => x.type)).toEqual(['host', 'service', 'service']);
    expect(out[0]).toEqual({ type: 'host', title: 'Asha Rao', subtitle: 'Yoga teacher, Nagpur', url: '/asha' });
    expect(out[1]).toEqual({ type: 'service', title: 'Morning yoga', subtitle: 'Service by Asha Rao', url: '/asha/morning' });
  });
  test('a host hidden from search engines is not suggested as a host', () => {
    const hidden = [listing('morning', 'Morning yoga', { ...asha, indexable: false })];
    expect(suggest(hidden, 'yoga').map((x) => x.type)).toEqual(['service']);
  });
  test('a host with no city shows only the profession', () => {
    expect(suggest([listing('m', 'Yoga', { ...asha, loc: '' })], 'yoga')[0].subtitle).toBe('Yoga teacher');
  });
  test('fallback results are not suggestions', () => {
    expect(suggest(cat, 'zzz')).toEqual([]);
    expect(suggest(cat, 'zzz in Nagpur')).toEqual([]);
  });
});

describe('pins', () => {
  const NOW = Date.parse('2026-12-20T00:00:00Z');
  const pin = (query, position, o = {}) =>
    ({ query, position, starts: '2026-12-01T00:00:00Z', ends: '2026-12-31T00:00:00Z', ...o });
  const withPins = (pins) => CATALOG.map((e) => ({ ...e, pins: pins[e.card.id] || [] }));
  const run = (pins, o) => search(withPins(pins), o, NOW);

  test('a pin puts its listing at that place, only for its search', () => {
    const pins = { advocate: [pin('review', 1)] };
    expect(ids(run(pins, { q: 'review' }))).toEqual(['advocate', 'code', 'resume']);
    expect(ids(run(pins, { q: 'resume' }))).toEqual(['resume']);
    expect(ids(run(pins, {}))[0]).toBe('code');
  });
  test('case, filler words and city words do not stop a pin', () => {
    expect(ids(run({ mock: [pin('resume', 1)] }, { q: 'best Resume in Nagpur' }))[0]).toBe('mock');
  });
  test('two pins keep their places and nothing repeats', () => {
    const r = ids(run({ ca: [pin('', 2)], resume: [pin('', 1)] }, {}));
    expect(r.slice(0, 2)).toEqual(['resume', 'ca']);
    expect(new Set(r).size).toBe(CATALOG.length);
    expect(r).toHaveLength(CATALOG.length);
  });
  test('only between its dates', () => {
    const r = (o) => ids(run({ resume: [pin('', 1, o)] }, {}))[0];
    expect(r({ ends: '2026-12-19T00:00:00Z' })).toBe('code');
    expect(r({ starts: '2026-12-21T00:00:00Z' })).toBe('code');
    expect(r({})).toBe('resume');
  });
  test('never against a filter the guest chose', () => {
    const pins = { resume: [pin('review', 1)] }; // online, Pune
    expect(ids(run(pins, { q: 'review', mode: 'offline' }))).not.toContain('resume');
    expect(ids(run(pins, { q: 'review', price: 'free' }))).toEqual([]);
  });
  test('a pin answers a search that had no match, as a real match', () => {
    const r = run({ code: [pin('zzzz', 1)] }, { q: 'zzzz' });
    expect(ids(r)).toEqual(['code']);
    expect(r.match).toBe('exact');
  });
  test('pinKey: what is stored is what a search looks up', () => {
    expect(pinKey('  Best Resume in Nagpur ')).toBe('resume');
    expect(pinKey('1:1 Session')).toBe('1 1 session');
    expect(pinKey('Nagpur')).toBe('');
    expect(pinKey('')).toBe('');
  });
});

describe('explain', () => {
  test('same order as search, with why each listing is there', () => {
    const r = explain(CATALOG, { q: 'resume review' });
    expect(r.rows.map((x) => x.card.id)).toEqual(ids(search(CATALOG, { q: 'resume review' })));
    const top = r.rows[0];
    expect(top.hits).toEqual([{ word: 'resume', field: 'title' }, { word: 'review', field: 'title' }]);
    expect(top.final).toBeCloseTo(top.mult * top.eff);
    expect(top.pinned).toBe(false);
  });
});

// ── Courses and products (stage 2) ────────────────────────────
// Goods belong to no place: mode is null and there is no city.
const good = (id, o = {}) => ({ ...entry(id, o), mode: null, loc: '', city: '', kind: o.kind, created: o.created || 0 });
const COURSES = [good('react', { title: 'React from scratch' }), good('seo', { title: 'SEO for clinics' })];
const PRODUCTS = [
  good('resume', { title: 'Resume kit', labels: 'Template', kind: 'template', eff: 1 }),
  good('gbp', { title: 'Google Business Guide', labels: 'PDF', kind: 'pdf', eff: 1 }),
];

describe('type words', () => {
  test.each([
    ['react course', 'courses'], ['yoga classes', 'courses'], ['resume template', 'products'], ['PDF', 'products'],
    ['e-book on seo', 'products'], ['find a host', 'hosts'], ['membership', 'memberships'],
    ['classic yoga', ''], ['', ''],
  ])('%s → "%s"', (q, type) => expect(typeWordOf(q)).toBe(type));

  test('never block a match', () => {
    expect(search(COURSES, { q: 'react course' })).toMatchObject({ match: 'exact', cards: [{ id: 'react' }] });
    expect(ids(search(CATALOG, { q: 'resume course' }))).toEqual(['resume']);
    expect(search(CATALOG, { q: 'resume course' }).match).toBe('exact');
  });
  test('alone, they list the page they name; anywhere else they must match like any word', () => {
    expect(ids(search(COURSES, { q: 'courses', named: true }))).toHaveLength(2);
    expect(search(CATALOG, { q: 'courses' })).toMatchObject({ match: 'none', cards: [] });
    expect(search(PRODUCTS, { q: 'courses' }).match).toBe('none');
  });
  test('a product type stays a filter when another filter removes every item of it', () => {
    const priced = PRODUCTS.map((e) => ({ ...e, card: { ...e.card, price: e.kind === 'pdf' ? 0 : 99 } }));
    expect(search(priced, { q: 'template', price: 'free', named: true })).toMatchObject({ match: 'none', cards: [] });
    expect(search(priced, { q: 'template', kind: 'pdf', named: true }).match).toBe('none');
  });
  test('"e-book" and "ebook" are one word in listings too', () => {
    const list = [good('a', { title: 'SEO e-Book', kind: 'pdf' }), good('b', { title: 'Other', labels: 'eBook', kind: 'ebook' })];
    expect(search(list, { q: 'seo ebook' })).toMatchObject({ match: 'exact', cards: [{ id: 'a' }] });
  });
  test('a word that is a product type filters products; "guide" is not a type', () => {
    expect(ids(search(PRODUCTS, { q: 'template' }))).toEqual(['resume']);
    expect(ids(search(PRODUCTS, { q: 'e-book', named: true }))).toEqual(['resume', 'gbp']); // none in the list → not a filter
    expect(ids(search(PRODUCTS, { q: 'guide', named: true }))).toEqual(['gbp', 'resume']); // a hit still ranks first
  });
  test('are not a partial match on their own', () => {
    expect(search(PRODUCTS, { q: 'yoga guide' }).match).toBe('none');
  });
});

describe('goods', () => {
  test('a city or mode is recognised but excludes nothing', () => {
    expect(search(COURSES, { q: 'react online in Nagpur' }))
      .toMatchObject({ match: 'exact', cards: [{ id: 'react' }], applied: { city: 'Nagpur', mode: 'online' } });
  });
  test('no fallback by place: there is no "everything else in Nagpur" for a course', () => {
    expect(search(COURSES, { q: 'guitar in Nagpur' })).toMatchObject({ match: 'none', cards: [] });
    expect(search(COURSES, { q: 'guitar', city: 'Nagpur' }).match).toBe('none');
  });
  test('kind is strict', () => {
    expect(ids(search(PRODUCTS, { kind: 'pdf' }))).toEqual(['gbp']);
    expect(search(PRODUCTS, { kind: 'pdf', q: 'resume' }).cards).toEqual([]);
  });
  test('equal matches: newest first', () => {
    expect(ids(search([good('old', { created: 1 }), good('new', { created: 2 })], {}))).toEqual(['new', 'old']);
  });
  test('facets list the kinds in use, in their usual order', () => {
    expect(facetsOf(PRODUCTS).kinds).toEqual([{ value: 'pdf', label: 'PDF' }, { value: 'template', label: 'Template' }]);
  });
});

test('strength: the best average match, missing words counted as 0', () => {
  expect(search(COURSES, { q: 'react' }).strength).toBe(3);
  expect(search(COURSES, { q: 'react native' }).strength).toBe(1.5);
  expect(search(COURSES, { q: 'react course' }).strength).toBe(3);
  expect(search(COURSES, { q: 'zzz' }).strength).toBe(0);
  expect(search(COURSES, { q: 'courses', named: true }).strength).toBe(0);
  expect(search(CATALOG, { q: 'zzz in Nagpur' }).strength).toBe(0); // a fallback, not a match
});

describe('searchHosts', () => {
  const svc = (id, user, o = {}) => ({ ...entry(id, { user, ...o }), hostIndexable: o.indexable ?? true, profLabel: 'Coach' });
  const LIST = [
    svc('a1', 'asha', { title: 'Yoga basics', price: 800, eff: 10, loc: 'Nagpur, MH' }),
    svc('a2', 'asha', { title: 'Diet chat', price: 499, eff: 90, loc: 'Nagpur, MH' }),
    svc('b1', 'bala', { title: 'Yoga at home', price: 20, currency: 'USD', eff: 50 }),
    svc('c1', 'chitra', { title: 'Yoga', price: 0, eff: 99, indexable: false }),
    svc('d1', 'dev', { title: 'Free call', price: 0, eff: 1 }),
  ];
  const users = (r) => r.cards.map((c) => c.hostUsername);

  test('one card per host, in the order of their best matching service', () => {
    expect(users(searchHosts(LIST, { q: 'yoga' }))).toEqual(['bala', 'asha']);
    expect(users(searchHosts(LIST, {}))).toEqual(['asha', 'bala', 'dev']);
  });
  test('a host who opted out of being found is left out', () => {
    expect(users(searchHosts(LIST, {}))).not.toContain('chitra');
    expect(searchHosts([LIST[3]], {}).match).toBe('none');
  });
  test('the count covers all their services, not only the matches', () => {
    const [bala, asha] = searchHosts(LIST, { q: 'yoga' }).cards;
    expect(asha).toMatchObject({ id: 'asha', profession: 'Coach', city: 'Nagpur', serviceCount: 2, url: '/asha' });
    expect(bala).toMatchObject({ city: '', serviceCount: 1 });
  });
  test('rating over all their reviews, and the facts of their card', () => {
    const rated = (id, avgRating, reviewCount) => { const e = svc(id, 'asha', { title: id }); return { ...e, card: { ...e.card, avgRating, reviewCount }, hostFacts: { cover: 'c.jpg', membershipCount: 2 } }; };
    expect(searchHosts([rated('a', 5, 1), rated('b', 4, 3), rated('c', null, 0)], {}).cards[0])
      .toMatchObject({ avgRating: 4.3, reviewCount: 4, cover: 'c.jpg', membershipCount: 2 });
    expect(searchHosts([rated('c', null, 0)], {}).cards[0]).toMatchObject({ avgRating: null, reviewCount: 0 });
  });
  test('plain leaves picks out, and browsing stays mixed', () => {
    const pins = [{ query: 'yoga', position: 1, starts: '2020-01-01', ends: '2099-01-01' }];
    const list = [svc('a', 'asha', { title: 'yoga' }), { ...svc('b', 'bala', { title: 'yoga' }), pins }];
    expect(search(list, { q: 'yoga' }).cards[0]).toMatchObject({ id: 'b', teamPick: true });
    expect(search(list, { q: 'yoga', plain: true }).cards.some((c) => c.teamPick)).toBe(false);
    expect(list[1].pins).toBe(pins);
    const ids = (o) => search(LIST, o).cards.map((c) => c.id);
    expect(ids({ plain: true })).toEqual(ids({}));
  });
  test('counts what else they offer; a list that did not load is not a zero', () => {
    const own = { card: { hostUsername: 'asha' } };
    expect(searchHosts([svc('a', 'asha', { title: 'a' })], { courses: [own, own, { card: { hostUsername: 'bala' } }], products: [] }).cards[0])
      .toMatchObject({ serviceCount: 1, courseCount: 2, productCount: 0 });
    expect(searchHosts([svc('a', 'asha', { title: 'a' })], {}).cards[0]).toMatchObject({ courseCount: null, productCount: null });
  });
  test('a pinned service does not move its host', () => {
    const pins = [{ query: '', position: 1, starts: '2020-01-01', ends: '2999-01-01' }];
    expect(users(searchHosts([...LIST.slice(0, 4), { ...LIST[4], pins }], {}))).toEqual(['asha', 'bala', 'dev']);
  });
});

describe('suggestGood', () => {
  const list = [{ ...COURSES[0], card: { ...COURSES[0].card, title: 'React from scratch', hostName: 'Asha', url: '/asha/courses/react' } }];
  test('the best real match', () => {
    expect(suggestGood(list, 'react', 'courses')).toEqual([{ type: 'course', title: 'React from scratch', subtitle: 'Course by Asha', url: '/asha/courses/react' }]);
    expect(suggestGood(list, 'zzz', 'courses')).toEqual([]);
  });
  test('its own type word is enough; a city or another type word is not', () => {
    expect(suggestGood(list, 'courses', 'courses')).toHaveLength(1);
    expect(suggestGood(list, 'Nagpur', 'courses')).toEqual([]);
    expect(suggestGood(list, 'pdf', 'courses')).toEqual([]);
  });
});
test('a bare type word suggests no service', () => {
  expect(suggest([{ ...CATALOG[0], hostIndexable: true, card: { ...CATALOG[0].card, url: '/x/y', hostUsername: 'x' } }], 'course')).toEqual([]);
});
