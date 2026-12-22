/**
 * tests/integration/exploreRanker.int.test.js — the switch for the new Explore ranking.
 * Its own file, so the 30-searches-a-minute limit is not shared with exploreList.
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
const awaitable = (resolved, methods = ['select', 'eq', 'not', 'or', 'limit', 'order', 'range', 'gt']) => {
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

describe('GET /api/explore — explore_ranker_v2', () => {
  const flags = require('../../services/featureFlags');
  const rows = [
    row({ id: 'weak', slug: 'weak', title: 'Payment test', category: 'mock-session', service_scores: [{ effective_score: 90 }] }),
    row({ id: 'strong', slug: 'strong', title: 'Mock interview', category: 'x', service_scores: [{ effective_score: 5 }] }),
  ];
  const mockDb = (enabled) => supabaseAdmin.from.mockImplementation((t) => awaitable({
    data: t === 'services' ? rows : t === 'feature_flags' && enabled != null ? [{ key: 'explore_ranker_v2', enabled }] : [], error: null,
  }));
  const find = async (q) => (await request(app).get(`/api/explore?log=0&q=${q}`)).body;
  beforeEach(() => flags.clearCache());
  afterEach(() => { supabaseAdmin.from.mockReset(); flags.clearCache(); });

  test.each([[false], [null]])('flag %s → the old order, no corrections', async (enabled) => {
    mockDb(enabled);
    expect((await find('mock')).services[0].id).toBe('weak');
    expect((await find('mocinterview')).services).toEqual([]);
  });

  test('flag on → the better match first, typing errors corrected and reported', async () => {
    mockDb(true);
    expect((await find('mock')).services[0].id).toBe('strong');
    const fixed = await find('mocinterview');
    expect(fixed.services[0].id).toBe('strong');
    expect(fixed.meta.corrected).toBe('mock interview');
  });

  test('nothing behind the trust points reaches the response', async () => {
    mockDb(true);
    expect(JSON.stringify(await find('mock'))).not.toMatch(/trust|bio|social_links|verified_at/);
  });
});
