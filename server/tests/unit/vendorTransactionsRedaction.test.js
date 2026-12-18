/**
 * F2 (host plans audit 2026-12-18): GET /api/vendor/transactions returned
 * bookings.* — guest_phone included — for every paid booking, on every plan, with
 * an uncapped `limit`. The dashboard rule (contactVisibility) hides a guest's
 * number until 15 min before the session; this list must apply the same rule.
 */
let mockBookings = [];
let mockRange = null;
let mockSelect = null;
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {
    from: (table) => {
      const b = {
        select: (cols) => { if (table === 'bookings') mockSelect = cols; return b; },
        eq: () => b, order: () => b, gte: () => b, lte: () => b, or: () => b,
        range: (from, to) => { mockRange = [from, to]; return b; },
        single: () => Promise.resolve({ data: { plan: 'premium', plan_expires_at: null }, error: null }),
        maybeSingle: () => Promise.resolve({ data: { plan: 'premium', plan_expires_at: null }, error: null }),
        then: (res) => res({ data: table === 'bookings' ? mockBookings : [], error: null, count: mockBookings.length }),
      };
      return b;
    },
  },
}));

const { getTransactions } = require('../../controllers/vendorController');

const mockRes = () => { const r = {}; r.status = jest.fn(() => r); r.json = jest.fn(() => r); return r; };
const inMin = (m) => new Date(Date.now() + m * 60000).toISOString();

beforeEach(() => {
  mockBookings = [
    { id: 'future', guest_phone: '9123456789', scheduled_at: inMin(3 * 24 * 60), services: { meeting_mode: 'online' } },
    { id: 'soon', guest_phone: '9876543210', scheduled_at: inMin(5), services: { meeting_mode: 'online' } },
  ];
  mockRange = null;
});

test('guest phone is hidden until the 15-minute window; limit is clamped to 100', async () => {
  const res = mockRes();
  await getTransactions({ user: { id: 'host-1' }, query: { limit: '100000' } }, res);
  const body = res.json.mock.calls[0][0];
  const byId = Object.fromEntries(body.data.map((b) => [b.id, b]));

  expect(body.limit).toBe(100);
  expect(mockRange).toEqual([0, 99]);
  expect(byId.future.guest_phone).toBeNull();
  expect(byId.soon.guest_phone).toBe('9876543210');
  // The redactor reads meeting_mode off the service join.
  expect(mockSelect).toMatch(/meeting_mode/);
});

test('a junk or negative limit falls back into 1..100', async () => {
  const res = mockRes();
  await getTransactions({ user: { id: 'host-1' }, query: { limit: '-5' } }, res);
  expect(res.json.mock.calls[0][0].limit).toBe(1);
  const res2 = mockRes();
  await getTransactions({ user: { id: 'host-1' }, query: { limit: 'abc' } }, res2);
  expect(res2.json.mock.calls[0][0].limit).toBe(20);
});
