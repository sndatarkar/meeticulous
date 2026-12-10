// "Offers & tips" consent endpoints (marketing push, v3.244).
let mockResult = { data: null, error: null };
const mockCalls = [];
jest.mock('../../config/supabase', () => {
  const chain = {
    select: jest.fn(() => chain),
    update: jest.fn((v) => { mockCalls.push(['update', v]); return chain; }),
    eq: jest.fn((c, v) => { mockCalls.push(['eq', c, v]); return chain; }),
    is: jest.fn(() => chain),
    maybeSingle: jest.fn(() => Promise.resolve(mockResult)),
    then: (res, rej) => Promise.resolve(mockResult).then(res, rej),
  };
  return { supabaseAdmin: { from: jest.fn(() => chain) } };
});
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn(async () => true) }));

const { getPreferences, updatePreferences } = require('../../controllers/pushController');

const run = async (fn, body) => {
  const res = { statusCode: 200, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; }, end() { return this; } };
  await fn({ user: { id: 'u1' }, body }, res);
  return res;
};

beforeEach(() => { mockResult = { data: null, error: null }; mockCalls.length = 0; });

test('GET returns the saved opt-in for the signed-in user only', async () => {
  mockResult = { data: { push_marketing_opt_in: true }, error: null };
  const res = await run(getPreferences);
  expect(res.body).toEqual({ marketing: true });
  expect(mockCalls).toContainEqual(['eq', 'id', 'u1']);
});

test('GET defaults to false (no row, or column not migrated yet)', async () => {
  expect((await run(getPreferences)).body).toEqual({ marketing: false });
  mockResult = { data: null, error: { message: 'column profiles.push_marketing_opt_in does not exist' } };
  expect((await run(getPreferences)).body).toEqual({ marketing: false });
});

test('PATCH saves a boolean on the caller\'s own profile', async () => {
  const res = await run(updatePreferences, { marketing: true });
  expect(res.body).toEqual({ marketing: true });
  expect(mockCalls).toEqual([['update', { push_marketing_opt_in: true }], ['eq', 'id', 'u1']]);
});

test.each([[undefined], [{}], [{ marketing: 'yes' }], [{ marketing: 1 }]])('PATCH rejects %p', async (body) => {
  expect((await run(updatePreferences, body)).statusCode).toBe(400);
  expect(mockCalls).toEqual([]);
});

test('PATCH answers 409 before the migration, never a fake success', async () => {
  mockResult = { data: null, error: { message: 'Could not find the push_marketing_opt_in column' } };
  const res = await run(updatePreferences, { marketing: true });
  expect(res.statusCode).toBe(409);
});

// ── POST /api/push/event (signed tap / dismiss / opt-out) ──
describe('recordEvent', () => {
  const { recordEvent } = require('../../controllers/pushController');
  const { trackToken } = require('../../services/push/webPush');
  beforeAll(() => { process.env.VAPID_PRIVATE_KEY = 'test-secret'; });
  const ev = (body) => run(recordEvent, body);

  test('bad or missing signature → 400, nothing written', async () => {
    expect((await ev({ r: 'r1', t: 'nope', type: 'click' })).statusCode).toBe(400);
    expect((await ev({ r: 'r1', t: trackToken('r2'), type: 'click' })).statusCode).toBe(400);
    expect((await ev({ r: 'r1', t: trackToken('r1'), type: 'delete' })).statusCode).toBe(400);
    expect(mockCalls).toEqual([]);
  });

  test('click records time + which button, first click only', async () => {
    const res = await ev({ r: 'r1', t: trackToken('r1'), type: 'click', action: 'a0' });
    expect(res.statusCode).toBe(204);
    const upd = mockCalls.find((c) => c[0] === 'update')[1];
    expect(upd).toMatchObject({ clicked_action: 'a0' });
    expect(typeof upd.clicked_at).toBe('string');
  });

  test('unknown action name is stored as a body tap', async () => {
    await ev({ r: 'r1', t: trackToken('r1'), type: 'click', action: '<script>' });
    expect(mockCalls.find((c) => c[0] === 'update')[1].clicked_action).toBe('');
  });

  test('optout stamps the recipient and turns the person\'s opt-in off', async () => {
    mockResult = { data: { user_id: 'u9' }, error: null };
    await ev({ r: 'r1', t: trackToken('r1'), type: 'optout' });
    const updates = mockCalls.filter((c) => c[0] === 'update').map((c) => c[1]);
    expect(updates[0]).toHaveProperty('opted_out_at');
    expect(updates[1]).toEqual({ push_marketing_opt_in: false });
    expect(mockCalls).toContainEqual(['eq', 'id', 'u9']);
  });
});
