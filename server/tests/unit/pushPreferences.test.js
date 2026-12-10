// "Offers & tips" consent endpoints (marketing push, v3.244).
let mockResult = { data: null, error: null };
const mockCalls = [];
jest.mock('../../config/supabase', () => {
  const chain = {
    select: jest.fn(() => chain),
    update: jest.fn((v) => { mockCalls.push(['update', v]); return chain; }),
    eq: jest.fn((c, v) => { mockCalls.push(['eq', c, v]); return chain; }),
    maybeSingle: jest.fn(() => Promise.resolve(mockResult)),
    then: (res, rej) => Promise.resolve(mockResult).then(res, rej),
  };
  return { supabaseAdmin: { from: jest.fn(() => chain) } };
});
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn(async () => true) }));

const { getPreferences, updatePreferences } = require('../../controllers/pushController');

const run = async (fn, body) => {
  const res = { statusCode: 200, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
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
