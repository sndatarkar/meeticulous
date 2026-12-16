/**
 * tests/integration/exploreList.int.test.js
 *
 * Integration tests for the public Explore listing API:
 * GET /api/explore — lists SERVICES ranked by precomputed
 * service_scores.effective_score × search relevance. One DB read on
 * `from('services')` with embedded profiles!inner + service_scores; ranked and
 * paginated (12/page, 96-cap) in memory. Filters: `category` (host profession),
 * `service` (service slug — REQUIRES `category`), `q` (parsed + matched in memory
 * by lib/exploreSearch — never reaches SQL). Response shape: { services, meta, filters }.
 */

jest.mock('../../config/supabase', () => require('./helpers').makeSbMock());

const request = require('supertest');
const express = require('express');
const { supabaseAdmin } = require('../../config/supabase');
const exploreRoutes = require('../../routes/exploreRoutes');

const app = express();
app.use(express.json());
app.use('/api/explore', exploreRoutes);

// Awaitable chain stub: every fluent method returns `this`; awaiting resolves
// `resolved`. `eq` records (col, val) pairs for assertion.
const awaitable = (resolved, methods = ['select', 'eq', 'not', 'or', 'limit', 'order', 'range', 'gt', 'is', 'maybeSingle']) => {
  const obj = {};
  obj.eq = jest.fn().mockReturnValue(obj);
  methods.filter(m => m !== 'eq').forEach((m) => { obj[m] = jest.fn().mockReturnValue(obj); });
  obj.then = (resolve, reject) => Promise.resolve(resolved).then(resolve, reject);
  return obj;
};

// Build a joined services row in the shape the PostgREST embed returns.
const row = (over = {}) => ({
  id: 'svc1', slug: 'wedding', title: 'Wedding Photography Package',
  description: 'Full day coverage', price: 999, currency: 'INR',
  category: 'wedding-photography', thumbnail_url: 'c.jpg', rating: 4.8, total_reviews: 12,
  profiles: {
    name: 'Asha', username: 'asha', profile_image: 'p.jpg', is_verified: true,
    is_banned: false, location: 'Pune', primary_category: 'photographer',
    created_at: '2020-01-01T00:00:00Z', role: 'host',
  },
  service_scores: [{ effective_score: 55, score_components: { E: { active_days: 5 } } }],
  ...over,
});

afterEach(() => jest.clearAllMocks());
// listServices is read-through cached (120s). Clear between tests so a shared
// filter+q key can't serve a stale payload into the next and desync the mock queue.
beforeEach(() => require('../../services/responseCache').clear());

describe('GET /api/explore', () => {
  test('service filter without category → 400, no DB query', async () => {
    const res = await request(app).get('/api/explore?service=wedding-photography');
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/requires.*category/i);
    expect(supabaseAdmin.from).not.toHaveBeenCalled();
  });

  test('category+service returns mapped, denormalized service cards', async () => {
    const mockQuery = awaitable({ data: [
      row(),
      // other profession / other service slug → filtered out in memory
      row({ id: 'x1', slug: 'x1', profiles: { ...row().profiles, primary_category: 'chef' } }),
      row({ id: 'x2', slug: 'x2', category: 'portrait-photography' }),
    ], error: null });
    supabaseAdmin.from.mockReturnValueOnce(mockQuery);

    const res = await request(app).get('/api/explore?category=photographer&service=wedding-photography');

    expect(res.status).toBe(200);
    expect(supabaseAdmin.from).toHaveBeenCalledWith('services');
    expect(res.body.services).toHaveLength(1);
    expect(res.body.services[0]).toMatchObject({
      slug: 'wedding', hostUsername: 'asha', hostName: 'Asha',
      price: 999, reviewCount: 12, avgRating: 4.8,
      category: 'wedding-photography', url: '/asha/wedding',
    });
    expect(res.body.services[0].badges.availableThisWeek).toBe(true); // active_days > 0
    expect(res.body.meta).toMatchObject({ total: 1, totalPages: 1, page: 1 });

    const eqCalls = mockQuery.eq.mock.calls;
    expect(eqCalls).toContainEqual(['is_active', true]);
    expect(eqCalls).toContainEqual(['profiles.is_verified', true]);
    expect(eqCalls).toContainEqual(['profiles.is_banned', false]);
  });

  test('no reviews → avgRating null', async () => {
    supabaseAdmin.from.mockReturnValueOnce(awaitable({
      data: [row({ rating: 0, total_reviews: 0 })], error: null,
    }));
    const res = await request(app).get('/api/explore?category=photographer');
    expect(res.status).toBe(200);
    expect(res.body.services[0].avgRating).toBeNull();
  });

  test('ranks by effective_score desc; relevance gate drops non-matching rows', async () => {
    const rows = [
      row({ id: 'a', slug: 'a', title: 'Yoga for beginners', description: 'calm', category: 'yoga',
            service_scores: [{ effective_score: 10 }] }),
      row({ id: 'b', slug: 'b', title: 'Advanced Yoga', description: 'flow', category: 'yoga',
            service_scores: [{ effective_score: 40 }] }),
      row({ id: 'c', slug: 'c', title: 'Cooking class', description: 'no match here', category: 'food',
            service_scores: [{ effective_score: 99 }] }), // high score but irrelevant to "yoga"
    ];
    supabaseAdmin.from.mockReturnValueOnce(awaitable({ data: rows, error: null }));

    const res = await request(app).get('/api/explore?q=yoga');

    expect(res.status).toBe(200);
    // 'c' excluded (no "yoga" in title/desc/category); 'b' before 'a' (40 > 10).
    expect(res.body.services.map(s => s.id)).toEqual(['b', 'a']);
    expect(res.body.meta.total).toBe(2);
  });

  test('q never reaches a PostgREST filter; metachars are just word breaks', async () => {
    const mockQuery = awaitable({ data: [row()], error: null });
    supabaseAdmin.from.mockReturnValueOnce(mockQuery);

    const res = await request(app).get('/api/explore?q=' + encodeURIComponent('wedding,(photo)%'));

    expect(res.status).toBe(200);
    expect(mockQuery.or).not.toHaveBeenCalled();
    expect(res.body.services.map(s => s.id)).toEqual(['svc1']);
    expect(res.body.filters.parsed).toEqual({ text: 'wedding photo', location: '', mode: '', rest: 'wedding,(photo)%' });
    expect(res.body.meta.match).toBe('exact');
  });

  test('city + mode are parsed off the query and filter the results', async () => {
    supabaseAdmin.from.mockReturnValueOnce(awaitable({ data: [
      row({ id: 'pune-off', slug: 'a', meeting_mode: 'offline' }),
      row({ id: 'pune-on', slug: 'b', meeting_mode: 'online' }),
      row({ id: 'mum-off', slug: 'c', meeting_mode: 'offline', profiles: { ...row().profiles, location: 'Mumbai' } }),
    ], error: null }));
    const res = await request(app).get('/api/explore?q=' + encodeURIComponent('wedding photographer in person pune'));
    expect(res.status).toBe(200);
    expect(res.body.services.map(s => s.id)).toEqual(['pune-off']);
    expect(res.body.filters.parsed).toEqual({ text: 'wedding', location: 'Pune', mode: 'offline', rest: 'wedding' });
    expect(res.body.filters.applied).toEqual({ city: 'Pune', mode: 'offline', category: 'photographer', service: '', price: '', kind: '' });
  });

  test('q under 2 chars is ignored (no ilike filter)', async () => {
    const mockQuery = awaitable({ data: [], error: null });
    supabaseAdmin.from.mockReturnValueOnce(mockQuery);

    const res = await request(app).get('/api/explore?q=a');

    expect(res.status).toBe(200);
    expect(res.body.filters.q).toBe('');
    expect(mockQuery.or).not.toHaveBeenCalled();
  });

  test('pagination: 96-cap, 12/page, page clamps to 8', async () => {
    const rows = Array.from({ length: 30 }, (_, i) => row({
      id: `h${i}`, slug: `s${i}`, service_scores: [{ effective_score: 100 - i }],
    }));
    supabaseAdmin.from.mockReturnValueOnce(awaitable({ data: rows, error: null }));

    const res = await request(app).get('/api/explore?page=2');

    expect(res.status).toBe(200);
    expect(res.body.services).toHaveLength(12);       // page 2 of 30 → 12
    expect(res.body.services[0].slug).toBe('s12');    // 13th ranked item
    expect(res.body.meta).toMatchObject({ page: 2, limit: 12, total: 30, totalPages: 3, hasMore: true });
  });

  test('500 on unexpected error', async () => {
    supabaseAdmin.from.mockReturnValueOnce(awaitable({ data: null, error: { message: 'connection refused' } }));
    const res = await request(app).get('/api/explore');
    expect(res.status).toBe(500);
  });

  test('card carries description (short preferred) + meetingMode', async () => {
    supabaseAdmin.from.mockReturnValueOnce(awaitable({
      data: [row({ short_description: 'Short one.', description: 'Long one.', meeting_mode: 'offline' })],
      error: null,
    }));
    const res = await request(app).get('/api/explore?category=photographer');
    expect(res.status).toBe(200);
    expect(res.body.services[0].description).toBe('Short one.');
    expect(res.body.services[0].meetingMode).toBe('offline');
  });

  test('description falls back to the long field; meetingMode defaults to online', async () => {
    supabaseAdmin.from.mockReturnValueOnce(awaitable({
      data: [row({ short_description: null, description: 'Long one.', meeting_mode: null })],
      error: null,
    }));
    const res = await request(app).get('/api/explore?category=photographer');
    expect(res.status).toBe(200);
    expect(res.body.services[0].description).toBe('Long one.');
    expect(res.body.services[0].meetingMode).toBe('online');
  });
});

describe('GET /api/explore — hidden and pinned listings', () => {
  const FUTURE = '2999-01-01T00:00:00Z';
  const rows = [
    row({ id: 'a', host_id: 'h1', slug: 'a', service_scores: [{ effective_score: 50 }] }),
    row({ id: 'b', host_id: 'h1', slug: 'b', service_scores: [{ effective_score: 40 }] }),
    row({ id: 'c', host_id: 'h2', slug: 'c', service_scores: [{ effective_score: 30 }] }),
  ];
  const mockDb = (tables) => supabaseAdmin.from.mockImplementation((t) =>
    awaitable(tables[t] || { data: t === 'services' ? rows : [], error: null }));
  const found = async (path = '') => (await request(app).get(`/api/explore${path}`)).body.services.map((s) => s.id);
  afterEach(() => supabaseAdmin.from.mockReset());

  test('a hidden listing is gone; a hidden host takes all their listings with them', async () => {
    mockDb({ search_hidden: { data: [{ item_type: 'service', item_id: 'a' }], error: null } });
    expect(await found()).toEqual(['b', 'c']);
    require('../../services/responseCache').clear();
    mockDb({ search_hidden: { data: [{ item_type: 'host', item_id: 'h1' }], error: null } });
    expect(await found()).toEqual(['c']);
    expect((await request(app).get('/api/explore/suggest?q=wedding')).body.suggestions.map((s) => s.url)).toEqual(['/asha', '/asha/c']);
  });

  test('a pin lifts a listing for its search only', async () => {
    mockDb({ badges: { data: { id: 'b' }, error: null }, search_pins: { data: [{ query: 'wedding', service_id: 'c', position: 1, starts_at: '2020-01-01T00:00:00Z', ends_at: FUTURE }], error: null } });
    expect(await found('?q=wedding')).toEqual(['c', 'a', 'b']);
    expect((await found())[0]).toBe('a');
  });

  test('before the migration: missing tables mean nothing is hidden or pinned', async () => {
    const missing = { data: null, error: { code: 'PGRST205', message: 'no table' } };
    mockDb({ search_hidden: missing, search_pins: missing });
    expect(await found()).toHaveLength(3);
  });

  test('any other lookup failure is an error, never a hidden listing coming back', async () => {
    const quiet = jest.spyOn(console, 'error').mockImplementation(() => {});
    mockDb({ search_hidden: { data: null, error: { code: '57014', message: 'timeout' } } });
    expect((await request(app).get('/api/explore')).status).toBe(500);
    quiet.mockRestore();
  });
});

describe('GET /api/explore — type, filters, facets, log', () => {
  // from('services') → rows; label lookups → labels; search_events insert → recorded.
  const mockDb = (rows, labels = []) => {
    const insert = jest.fn().mockReturnValue(awaitable({ error: null }));
    supabaseAdmin.from.mockImplementation((table) => {
      if (table === 'services') return awaitable({ data: rows, error: null });
      if (table === 'search_events') return { insert };
      return awaitable({ data: table === 'categories' ? labels : [], error: null });
    });
    return insert;
  };
  const at = (location, primary_category = 'photographer', more = {}) =>
    ({ ...row().profiles, location, primary_category, ...more });
  afterEach(() => supabaseAdmin.from.mockReset());

  test.each(['type=memberships', 'type=x', 'mode=hybrid', 'price=cheap'])('%s → 400, no DB query', async (qs) => {
    const res = await request(app).get(`/api/explore?${qs}`);
    expect(res.status).toBe(400);
    expect(supabaseAdmin.from).not.toHaveBeenCalled();
  });

  test.each(['', '?type=auto', '?type=services'])('"%s" answers with services', async (qs) => {
    mockDb([row()]);
    const res = await request(app).get(`/api/explore${qs}`);
    expect(res.status).toBe(200);
    expect(res.body.type).toBe('services');
    expect(res.body.services).toHaveLength(1);
  });

  test('facets list only professions and cities that have listings, sorted, whatever the filter', async () => {
    mockDb([
      row({ profiles: at('Pune') }),
      row({ id: 'b', slug: 'b', profiles: at('Bengaluru, KA', 'advocate') }),
    ], [{ slug: 'photographer', label: 'Photographer' }, { slug: 'advocate', label: 'Advocate' }, { slug: 'chef', label: 'Chef' }]);
    const res = await request(app).get('/api/explore?category=photographer');
    expect(res.body.services).toHaveLength(1);
    expect(res.body.services[0].profession).toBe('Photographer'); // what a card shows under the name
    expect(res.body.facets.cities).toEqual(['Bangalore', 'Pune']);
    expect(res.body.facets.professions).toEqual([
      { slug: 'advocate', label: 'Advocate' }, { slug: 'photographer', label: 'Photographer' },
    ]);
  });

  test('a city with no hosts falls back to online services and says so', async () => {
    mockDb([row()]);
    const res = await request(app).get('/api/explore?q=wedding&city=delhi');
    expect(res.body.meta.match).toBe('relaxed_location');
    expect(res.body.filters.applied).toMatchObject({ city: 'Delhi', mode: '' });
    expect(res.body.services).toHaveLength(1);
  });

  test('cards never expose catalogue-only fields', async () => {
    mockDb([row({ profiles: at('Pune', 'photographer', { is_indexable: false }) })]);
    const res = await request(app).get('/api/explore');
    expect(Object.keys(res.body.services[0])).not.toEqual(expect.arrayContaining(['hostIndexable']));
    expect(JSON.stringify(res.body.services)).not.toMatch(/indexable|profLabel/i);
  });

  test('a search is logged with its type and applied filters; log=0 writes nothing', async () => {
    const insert = mockDb([row()]);
    await request(app).get('/api/explore?q=wedding&city=Pune&price=under-1000');
    expect(insert).toHaveBeenCalledTimes(1);
    expect(insert.mock.calls[0][0].filters).toMatchObject({
      type: 'services', price: 'under-1000', applied: { city: 'Pune', mode: '' }, match: 'exact',
    });
    const res = await request(app).get('/api/explore?q=wedding&log=0');
    expect(res.status).toBe(200);
    expect(insert).toHaveBeenCalledTimes(1);
  });

  test('rate-limited requests honour the same filters', async () => {
    mockDb([row()]); // ₹999
    await request(app).get('/api/explore'); // fills the catalogue cache
    const limited = express();
    limited.get('/', require('../../controllers/exploreController').serveStaleOrEmpty);
    const free = await request(limited).get('/?price=free');
    expect(free.body.services).toEqual([]);
    expect(free.body.meta.stale).toBe(true);
    const all = await request(limited).get('/');
    expect(all.body).toMatchObject({ type: 'services', facets: { cities: ['Pune'] } });
    expect(all.body.services).toHaveLength(1);
  });
});
