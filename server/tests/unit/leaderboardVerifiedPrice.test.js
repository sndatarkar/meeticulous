// Leaderboard rows carry `verified` (the public profile's own is_verified tick) and
// `from_price` (cheapest ACTIVE service; skip price-on-request; 0 = free; null = none),
// read for the whole ranked set in ONE services query, never one per host.
const calls = [];
const TABLES = {
  profiles: [
    { id: 'a', name: 'Asha', username: 'asha', is_verified: true, onboarding_completed: true },
    { id: 'b', name: 'Ravi', username: 'ravi', is_verified: false, onboarding_completed: true },
    { id: 'c', name: 'Meera', username: 'meera', is_verified: null, onboarding_completed: true },
  ],
  services: [
    { host_id: 'a', price: 1499, price_on_request: false },
    { host_id: 'a', price: 2500, price_on_request: false },
    { host_id: 'a', price: 0, price_on_request: true }, // on request: not a real price
    { host_id: 'b', price: 0, price_on_request: false },
    { host_id: 'b', price: 900, price_on_request: false },
  ],
  bookings: ['a', 'b', 'c'].flatMap((h) => Array.from({ length: 12 }, () => ({ host_id: h, completed_at: '2026-12-01T00:00:00Z' }))),
  karma_totals: [
    { profile_id: 'a', lifetime: 900, season_90d: 900, month: 900 },
    { profile_id: 'b', lifetime: 800, season_90d: 800, month: 800 },
    { profile_id: 'c', lifetime: 700, season_90d: 700, month: 700 },
  ],
  vendor_badges: [], reviews: [], categories: [],
};
const builder = (table) => {
  const q = { filters: [] };
  const chain = new Proxy({}, {
    get(_, prop) {
      if (prop === 'then') {
        let data = TABLES[table] || [];
        for (const [op, col, val] of q.filters) {
          if (op === 'eq') data = data.filter((r) => !(col in r) || r[col] === val || (col === 'role'));
          if (op === 'in') data = data.filter((r) => val.includes(r[col]));
        }
        return (res) => res({ data, error: null });
      }
      return (...args) => {
        if (prop === 'select') { q.cols = args[0]; calls.push({ table, cols: args[0], q }); }
        if (prop === 'eq' || prop === 'in') q.filters.push([prop, args[0], args[1]]);
        return chain;
      };
    },
  });
  return chain;
};
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: (t) => builder(t) } }));

const karma = require('../../services/karma/karmaService');

describe('leaderboard verified + from_price', () => {
  beforeEach(() => { calls.length = 0; karma.invalidate(); });

  test('verified mirrors is_verified === true; from_price is the cheapest active priced service', async () => {
    const board = await karma.getLeaderboard({ period: 'all' });
    const by = Object.fromEntries(board.hosts.map((h) => [h.username, h]));
    expect(by.asha).toMatchObject({ verified: true, from_price: 1499 });
    expect(by.ravi).toMatchObject({ verified: false, from_price: 0 });
    expect(by.meera).toMatchObject({ verified: false, from_price: null });
  });

  test('one services query for the whole ranked set, active only, never one per host', async () => {
    await karma.getLeaderboard({ period: 'all' });
    const svc = calls.filter((c) => c.table === 'services');
    expect(svc).toHaveLength(1);
    expect(svc[0].q.filters).toEqual(expect.arrayContaining([['eq', 'is_active', true], ['in', 'host_id', expect.any(Array)]]));
    expect(calls.find((c) => c.table === 'profiles').cols).toMatch(/is_verified/);
  });

  test('fromPriceBy: min, free = 0, on-request skipped, none = absent', () => {
    const m = karma.fromPriceBy([
      { host_id: 'x', price: 700 }, { host_id: 'x', price: 300 },
      { host_id: 'y', price: 0 }, { host_id: 'z', price: 0, price_on_request: true },
    ]);
    expect(m.get('x')).toBe(300);
    expect(m.get('y')).toBe(0);
    expect(m.has('z')).toBe(false);
  });
});
