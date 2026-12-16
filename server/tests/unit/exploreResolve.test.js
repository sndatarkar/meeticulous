'use strict';
// Typed words that become filters: "free seo in Nagpur" → "seo", Price: Free, City: Nagpur.
const { resolve, typedPrice, typedPage } = require('../../lib/exploreResolve');
const { norm, cityOf } = require('../../lib/exploreSearch');

const entry = (id, title, o = {}) => ({
  card: { id, title, price: o.price ?? 500, currency: 'INR', hostName: o.host || 'Asha Rao', hostUsername: o.host || 'asha' },
  eff: 50, prof: o.prof || 'software-engineer', profLabel: o.label || 'Software Engineer', svc: '', mode: 'online', hostIndexable: true,
  title: norm(title), labels: norm(o.labels || o.label || 'Software Engineer'), host: norm(o.host || 'Asha Rao'), desc: norm(o.desc), loc: norm(o.loc), city: cityOf(o.loc),
});
const good = (id, title, o = {}) => ({ ...entry(id, title, o), mode: null, loc: '', city: '', kind: o.kind });
const LISTS = {
  services: [
    entry('seo-free', 'SEO chat', { price: 0, loc: 'Nagpur' }), entry('seo-paid', 'SEO audit', { price: 2500, prof: 'digital-marketer', label: 'Digital Marketer' }),
    entry('code', 'Code review', { price: 900, loc: 'Nagpur' }),
  ],
  courses: [good('react', 'React basics', { price: 2000 })],
  products: [good('cv', 'Resume kit', { kind: 'template', labels: 'Template Software Engineer', price: 199 }), good('notes', 'Resume notes', { kind: 'pdf', labels: 'PDF Software Engineer', price: 0 })],
};
const OPEN = ['services', 'hosts', 'courses', 'products'];
const run = (q, over = {}) => {
  const r = resolve(LISTS, { type: 'auto', prefer: '', category: '', service: '', city: '', mode: '', price: '', kind: '', q, ...over }, OPEN);
  return { ...r.controls, type: r.type, ids: r.found[r.type].cards.map((c) => c.id), match: r.found[r.type].match, counts: r.counts };
};

test.each([
  ['free seo', 'seo', 'free'], ['seo for free', 'seo', 'free'], ['seo under 1000', 'seo', 'under-1000'], ['SEO under ₹1,000', 'SEO', 'under-1000'],
  ['seo below rs 500', 'seo', 'under-1000'], ['seo less than 1k', 'seo', 'under-1000'], ['seo above 1000', 'seo', '1000-plus'], ['more than 2000 seo', 'seo', '1000-plus'],
  ['free', '', 'free'], ['free seo under 1000', 'seo', 'free'], ['C++ free', 'C++', 'free'], ['योग free', 'योग', 'free'], ['seo under 999.99', 'seo', 'under-1000'],
])('price: "%s" → "%s" and %s', (q, rest, price) => expect(typedPrice(q)).toMatchObject({ q: rest, price }));
test.each(['freelancer', 'seo under 5000', 'seo above 500', 'top 10 tips', 'class of 1000', '', 'under 14 cricket', 'income tax under 5 lakh', 'fat loss under 300 days', 'above 2000 calories'])('"%s" names no price band', (q) => {
  expect(typedPrice(q)).toBeNull();
});

test('a profession we list becomes the Profession filter, also in the plural', () => {
  expect(typedPage('Software Engineers in Nagpur', LISTS.services, 'services')).toEqual({ q: 'Nagpur', category: 'software-engineer' });
  expect(typedPage('software testing', LISTS.services, 'services')).toBeNull();
  // Two of them: reading one now and the other after a reload would change the results.
  expect(typedPage('software engineer digital marketer', LISTS.services, 'services')).toBeNull();
});
test('a product type becomes the Type filter, on Products only', () => {
  expect(typedPage('resume templates', LISTS.products, 'products')).toEqual({ q: 'resume', kind: 'template' });
  expect(typedPage('resume template', LISTS.services, 'services')).toBeNull();
  expect(typedPage('resume ebook', LISTS.products, 'products')).toBeNull(); // none listed
});

describe('a whole search', () => {
  test('words, price and city together', () => {
    expect(run('free seo in Nagpur')).toMatchObject({ type: 'services', ids: ['seo-free'], match: 'exact', price: 'free', q: 'seo in Nagpur' });
  });
  test('profession and city', () => {
    expect(run('software engineer in Nagpur')).toMatchObject({ type: 'services', category: 'software-engineer', match: 'exact', ids: ['seo-free', 'code'] });
  });
  test('a price never opens Hosts, which cannot filter by it', () => {
    expect(run('react above 1000').type).toBe('courses');
    // Nothing costs that much: the closest match shows, not an empty page.
    expect(run('code above 1000')).toMatchObject({ type: 'services', ids: ['code'], match: 'partial', price: '', q: 'code above 1000' });
  });
  test('product type and price', () => {
    expect(run('free resume pdf')).toMatchObject({ type: 'products', ids: ['notes'], q: 'resume', kind: 'pdf', price: 'free' });
  });
  test('a profession with only the page’s own name left lists that page', () => {
    expect(run('software engineer courses')).toMatchObject({ type: 'courses', q: '', category: 'software-engineer', ids: ['react'] });
  });
  test('a price that leaves nothing is not applied: the closest match still shows', () => {
    expect(run('free react course')).toMatchObject({ type: 'courses', ids: ['react'], match: 'partial', price: '', q: 'free react course' });
  });
  test('a price survives a city fallback', () => {
    expect(run('free seo in Delhi')).toMatchObject({ type: 'services', match: 'relaxed_location', price: 'free', ids: ['seo-free'] });
  });
  test('typed words win over a filter already set; a directory link’s service goes with its profession', () => {
    expect(run('seo under 1000', { price: '1000-plus' })).toMatchObject({ price: 'under-1000', ids: ['seo-free'] });
    expect(run('digital marketer', { type: 'services', category: 'software-engineer', service: 'x' })).toMatchObject({ category: 'digital-marketer', service: '', ids: ['seo-paid'] });
  });
  test('counts are those of the filtered search', () => {
    expect(run('free resume pdf').counts).toEqual({ services: 0, hosts: 0, courses: 0, products: 1 });
  });
  test('words in another sense stay words when a listing is called that', () => {
    const lists = { ...LISTS, services: [...LISTS.services, entry('pain', 'Pain free back programme', { price: 1500 }), entry('intro', 'Intro call', { price: 0, desc: 'For back pain' })] };
    const r = resolve(lists, { type: 'auto', q: 'pain free back', price: '', city: '', mode: '', category: '', service: '', kind: '' }, OPEN);
    expect(r.controls.price).toBe('');
    expect(r.found.services.cards[0].id).toBe('pain');
  });
  test('"free" in the description of a paid listing does not stop it being a price', () => {
    const lists = { ...LISTS, services: [...LISTS.services, entry('paid', 'SEO plan', { price: 900, desc: 'Free follow up' })] };
    expect(resolve(lists, { type: 'auto', q: 'free seo', price: '', city: '', mode: '', category: '', service: '', kind: '' }, OPEN).controls.price).toBe('free');
  });
  test('a profession is not read when that would hide a listing that matches every word', () => {
    const lists = { ...LISTS, services: [...LISTS.services, entry('hr', 'Mock interview for software engineers', { prof: 'recruiter', label: 'Recruiter' }), entry('mock', 'Mock interview')] };
    const r = resolve(lists, { type: 'services', q: 'mock interview for software engineers', price: '', city: '', mode: '', category: '', service: '', kind: '' }, OPEN);
    expect(r.controls.category).toBe('');
    expect(r.found.services.cards.map((c) => c.id)).toContain('hr');
  });
  test.each(['free seo in Nagpur', 'software engineer in Nagpur', 'free resume pdf', 'software engineer courses', 'free react course', 'seo under 1000', 'code above 1000'])(
    '"%s": asking again with the address it became gives the same results', (q) => {
      const first = run(q);
      const { parsed, applied } = resolve(LISTS, { type: 'auto', q, price: '', city: '', mode: '', category: '', service: '', kind: '' }, OPEN).found[first.type];
      const again = run(parsed.rest, { type: first.type, city: applied.city, mode: applied.mode, price: first.price, category: first.category, service: first.service, kind: first.kind });
      expect(again.ids).toEqual(first.ids);
      expect(again.price + again.category + again.kind).toBe(first.price + first.category + first.kind);
    });
  test('a pin still holds when a price is typed with it', () => {
    const pins = [{ query: 'software engineer', position: 1, starts: '2020-01-01', ends: '2999-01-01' }];
    const lists = { ...LISTS, services: LISTS.services.map((e) => (e.card.id === 'code' ? { ...e, pins } : e)) };
    const r = resolve(lists, { type: 'services', q: 'software engineer under 1000', price: '', city: '', mode: '', category: '', service: '', kind: '' }, OPEN);
    expect(r.controls).toMatchObject({ price: 'under-1000', category: '' });
    expect(r.found.services.cards[0].id).toBe('code');
  });
  test('a search an admin has pinned keeps its words, or the pin would be skipped', () => {
    const pin = (ends) => ({ ...LISTS, services: LISTS.services.map((e) => (e.card.id === 'code'
      ? { ...e, pins: [{ query: 'software engineer', position: 1, starts: '2020-01-01', ends }] } : e)) });
    const q = { type: 'services', q: 'Software Engineer in Nagpur', city: '', mode: '', price: '', category: '', service: '', kind: '' };
    const live = resolve(pin('2999-01-01'), q, OPEN);
    expect(live.controls.category).toBe('');
    expect(live.found.services.cards[0].id).toBe('code');
    expect(resolve(pin('2020-02-01'), q, OPEN).controls.category).toBe('software-engineer'); // ended
  });
  test('plain searches and browsing are untouched', () => {
    expect(run('seo')).toMatchObject({ q: 'seo', price: '', category: '', ids: ['seo-free', 'seo-paid'] });
    expect(run('')).toMatchObject({ type: 'services', q: '', match: 'exact' });
  });
  test('a missing list is left out, and needing it is null', () => {
    expect(resolve({ services: LISTS.services }, { type: 'courses', q: '' }, OPEN)).toBeNull();
    expect(resolve({ services: LISTS.services }, { type: 'auto', q: 'react course' }, OPEN).type).toBe('services');
  });
});
