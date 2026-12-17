/**
 * tests/integration/exploreTypes.int.test.js
 *
 * GET /api/explore across types: each page's own list, tab counts, type=auto, and
 * what happens when one list fails. Every type is opened here, whatever is live.
 */
jest.mock('../../config/supabase', () => require('./helpers').makeSbMock());
jest.mock('../../lib/exploreTypes', () => ({
  ...jest.requireActual('../../lib/exploreTypes'), OPEN_TYPES: ['services', 'hosts', 'courses', 'products'],
}));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn() }));
jest.mock('../../services/exploreGoods', () => ({ loadCourses: jest.fn(), loadProducts: jest.fn() }));

const request = require('supertest');
const express = require('express');
const { supabaseAdmin } = require('../../config/supabase');
const { loadCourses, loadProducts } = require('../../services/exploreGoods');
const { isFeatureEnabled } = require('../../services/featureFlags');
const controller = require('../../controllers/exploreController');

const app = express();
// Handlers without their rate limits, which these many calls would reach.
app.get('/api/explore', controller.listServices);
app.get('/api/explore/suggest', controller.getSuggestions);
const limited = express();
limited.get('/', controller.serveStaleOrEmpty);
const get = (qs) => request(app).get(`/api/explore?${qs}`);

const service = (id, title, over = {}) => ({
  id, slug: id, title, price: 999, currency: 'INR', meeting_mode: 'online', host_id: 'h1',
  profiles: { name: 'Asha Rao', username: 'asha', location: 'Pune', primary_category: 'advocate', is_indexable: true, ...over },
});
const good = (type, id, title, over = {}) => ({
  card: { id, title, price: 0, currency: 'INR', hostName: 'Asha Rao', hostUsername: 'asha', url: `/asha/${type}/${id}` },
  eff: 1, prof: 'advocate', svc: '', mode: null, loc: '', city: '', created: 0,
  title: title.toLowerCase(), labels: 'advocate', host: 'asha rao', desc: '', ...over,
});

let servicesAnswer; let insert; let programs; let pinned;
beforeEach(() => {
  require('../../services/responseCache').clear();
  servicesAnswer = { data: [service('resume', 'Resume review'), service('seo', 'SEO call', { name: 'Bala K', username: 'bala', location: 'Nagpur' })], error: null };
  loadCourses.mockReset().mockResolvedValue([good('courses', 'react', 'React basics'), good('courses', 'cv', 'Resume writing')]);
  loadProducts.mockReset().mockResolvedValue([
    good('products', 'kit', 'Resume kit', { kind: 'template', labels: 'template' }), good('products', 'gst', 'GST notes', { kind: 'pdf', labels: 'pdf' })]);
  programs = { data: [], error: null };
  pinned = [];
  isFeatureEnabled.mockReset().mockResolvedValue(true);
  insert = jest.fn().mockResolvedValue({ error: null });
  supabaseAdmin.from.mockReset().mockImplementation((table) => {
    const c = { insert };
    for (const m of ['select', 'eq', 'not', 'limit', 'gt', 'in', 'is', 'maybeSingle']) c[m] = () => c;
    c.then = (ok, no) => Promise.resolve(table === 'services' ? servicesAnswer : table === 'community_membership_programs' ? programs : { data: table === 'search_pins' ? pinned : table === 'badges' ? { id: 'team' } : [], error: null }).then(ok, no);
    return c;
  });
});

test('each type answers with its own items; only services keeps the old name', async () => {
  for (const [type, ids] of [['services', ['resume', 'seo']], ['hosts', ['asha', 'bala']], ['courses', ['react', 'cv']], ['products', ['kit', 'gst']]]) {
    const { body } = await get(`type=${type}&log=0`);
    expect(body.type).toBe(type);
    expect(body.items.map((x) => x.id).sort()).toEqual([...ids].sort());
    expect('services' in body).toBe(type === 'services');
  }
});

test('a host card: the cover, and how many of each thing they offer', async () => {
  servicesAnswer.data[0].profiles.cover_image = 'cover.jpg';
  programs.data = [{ host_id: 'h1', tiers: [{ status: 'live' }, { status: 'live' }, { status: 'draft' }] }];
  const { body } = await get('type=hosts&q=asha');
  expect(body.items[0]).toMatchObject({ hostUsername: 'asha', cover: 'cover.jpg',
    serviceCount: 1, courseCount: 2, productCount: 2, membershipCount: 2 });
  expect(JSON.stringify(body)).not.toMatch(/hostFacts/);
});

test('memberships: none while the feature is off, unknown when they cannot be read', async () => {
  programs.data = [{ host_id: 'h1', tiers: [{ status: 'live' }] }];
  isFeatureEnabled.mockResolvedValue(false);
  expect((await get('type=hosts&q=asha')).body.items[0].membershipCount).toBe(0);
  require('../../services/responseCache').clear();
  isFeatureEnabled.mockResolvedValue(true);
  programs = { data: null, error: { message: 'down' } };
  const quiet = jest.spyOn(console, 'error').mockImplementation(() => {});
  expect((await get('type=hosts&q=asha')).body.items[0].membershipCount).toBeNull();
  quiet.mockRestore();
});

test('plain=1 is the order without team picks', async () => {
  pinned = [{ query: 'call', service_id: 'seo', position: 1, starts_at: '2020-01-01', ends_at: '2099-01-01' }];
  servicesAnswer.data[0].title = 'Resume call';
  const ids = async (qs) => (await get(`q=call&log=0${qs}`)).body.items;
  expect((await ids('')).find((x) => x.id === 'seo').teamPick).toBe(true);
  const plain = await ids('&plain=1');
  expect(plain).toHaveLength(2);
  expect(plain.some((x) => x.teamPick)).toBe(false);
  expect((await ids('')).some((x) => x.teamPick)).toBe(true); // the cached list is untouched
});

test('counts equal the total of each page for the same search and filters', async () => {
  for (const qs of ['', 'q=resume', 'q=resume&price=free', 'q=seo&city=Nagpur', 'category=advocate', 'kind=pdf', 'mode=offline']) {
    const { counts } = (await get(`${qs}&log=0`)).body.meta;
    for (const type of ['services', 'hosts', 'courses', 'products']) {
      const { meta } = (await get(`${qs}&type=${type}&log=0`)).body;
      expect([qs, type, counts[type]]).toEqual([qs, type, ['exact', 'partial'].includes(meta.match) ? meta.total : 0]);
    }
  }
});

test('a page that only has a fallback counts 0', async () => {
  const { body } = await get('q=resume&city=Delhi&type=services');
  expect(body.meta).toMatchObject({ match: 'relaxed_location', total: 1 });
  expect(body.meta.counts.services).toBe(0);
  expect(body.meta.counts.courses).toBe(1); // a city means nothing to a course
});

test('words that only name a page count nothing on the others', async () => {
  const { body } = await get('type=auto&q=courses');
  expect(body.type).toBe('courses');
  expect(body.meta.counts).toEqual({ services: 0, hosts: 0, courses: 2, products: 0 });
});

test('filters a page does not have are ignored', async () => {
  const { body } = await get('type=courses&mode=offline&city=Nagpur&kind=pdf');
  expect(body.items).toHaveLength(2);
});

test('products: kinds in use are offered and filter', async () => {
  const { body } = await get('type=products&kind=pdf');
  expect(body.facets.kinds).toEqual([{ value: 'pdf', label: 'PDF' }, { value: 'template', label: 'Template' }]);
  expect(body.items.map((x) => x.id)).toEqual(['gst']);
});

test.each([
  ['q=react+course', 'courses'], ['q=resume+template', 'products'], ['q=resume', 'services'], ['q=react', 'courses'],
  ['q=asha', 'hosts'], ['q=zzz', 'services'], ['q=resume&prefer=courses', 'courses'], ['q=gst&prefer=courses', 'products'],
  ['q=resume+template&prefer=courses', 'products'],
  ['q=gst+in+Delhi', 'services'], ['q=gst+in+person', 'services'], ['q=gst&city=Delhi&prefer=services', 'services'],
  ['q=react+online', 'courses'], ['q=gst&city=Delhi&prefer=courses', 'products'],
])('auto: %s → %s', async (qs, type) => {
  expect((await get(`type=auto&${qs}`)).body.type).toBe(type);
});

test.each(['kind=x', 'kind=constructor', 'type=memberships', 'type=auto&prefer=x'])('%s → 400, no DB query', async (qs) => {
  expect((await get(qs)).status).toBe(400);
  expect(supabaseAdmin.from).not.toHaveBeenCalled();
});

describe('a list that fails to load', () => {
  let quiet;
  beforeEach(() => { quiet = jest.spyOn(console, 'error').mockImplementation(() => {}); loadCourses.mockRejectedValue(new Error('down')); });
  afterEach(() => quiet.mockRestore());

  test('leaves its count out, and the answer is not kept by the CDN', async () => {
    const res = await get('q=resume');
    expect(res.status).toBe(200);
    expect(res.body.meta.counts).toEqual({ services: 1, hosts: 1, products: 1 });
    expect(res.headers['cache-control'] || '').not.toMatch(/public/);
  });
  test('is a 500 on its own page, and auto goes elsewhere', async () => {
    expect((await get('type=courses')).status).toBe(500);
    expect((await get('type=auto&q=react+course')).body.type).toBe('services');
  });
  test('services down: the other pages still work', async () => {
    servicesAnswer = { data: null, error: { message: 'down' } };
    expect((await get('type=products')).body.items).toHaveLength(2);
    expect((await get('type=hosts')).status).toBe(500);
  });
});

test('typed price, profession and product type come back as filters, and are logged as such', async () => {
  const { body } = await get('type=auto&q=free+resume+template');
  expect(body).toMatchObject({ type: 'products', filters: { q: 'free resume template', parsed: { rest: 'resume' }, applied: { price: 'free', kind: 'template', category: '' } } });
  expect(insert.mock.calls[0][0]).toMatchObject({ query: 'free resume template', filters: { price: 'free', kind: 'template' } });
});

test('logging: type, whether it was chosen, and item_id for anything but a service', async () => {
  await get('type=auto&q=react+course');
  expect(insert).toHaveBeenCalledTimes(1);
  expect(insert.mock.calls[0][0]).toMatchObject({ filters: { type: 'courses', auto: true }, results: [{ item_id: 'react', rank: 1 }] });
  await get('q=resume');
  expect(insert.mock.calls[1][0]).toMatchObject({ filters: { type: 'services', auto: false }, results: [{ service_id: 'resume', rank: 1 }] });
});

test('rate-limited: answers from the saved lists, with counts; nothing saved → an empty answer', async () => {
  const empty = await request(limited).get('/?type=courses');
  expect(empty.body).toMatchObject({ type: 'courses', items: [], meta: { rateLimited: true } });
  await get('log=0');
  const { body } = await request(limited).get('/?type=auto&q=react+course');
  expect(body).toMatchObject({ type: 'courses', meta: { stale: true, counts: { courses: 1 } } });
});

test('rate-limited with a list missing is not kept by the CDN', async () => {
  const quiet = jest.spyOn(console, 'error').mockImplementation(() => {});
  loadCourses.mockRejectedValue(new Error('down'));
  await get('log=0');
  const res = await request(limited).get('/?q=resume');
  expect(res.body.items).toHaveLength(1);
  expect(res.headers['cache-control'] || '').not.toMatch(/public/);
  quiet.mockRestore();
});

test('suggestions: 1 host, 2 services, 1 course, 1 product at most', async () => {
  servicesAnswer.data.push(service('r2', 'Resume call'), service('r3', 'Resume chat'));
  const { body } = await request(app).get('/api/explore/suggest?q=resume');
  expect(body.suggestions.map((s) => s.type)).toEqual(['host', 'service', 'service', 'course', 'product']);
});

test('hiding something in the console clears every list', async () => {
  await get('type=courses');
  await controller.bustCatalog();
  await get('type=courses');
  expect(loadCourses).toHaveBeenCalledTimes(2);
});
