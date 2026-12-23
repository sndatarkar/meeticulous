// The Overview's "Page views" and "Views that booked" tiles must show the counter the
// Today page already shows, not "Not tracked yet".
let mockProfile;
const mockBookings = [1, 2, 3].map((i) => ({ id: i, status: 'completed', payment_status: 'paid', customer_total: 500, vendor_amount: 450, created_at: '2026-12-10T05:00:00Z' }));
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {
    from: (table) => {
      const q = {
        select: () => q, eq: () => q, gte: () => q, lte: () => q,
        maybeSingle: async () => mockProfile,
        then: (ok) => Promise.resolve({ data: table === 'bookings' ? mockBookings : [], error: null }).then(ok),
      };
      return q;
    },
  },
}));
jest.mock('../../services/planService', () => ({
  getLimit: jest.fn().mockResolvedValue(0), resolveVendorPlan: jest.fn(() => 'free'), getPlan: jest.fn().mockResolvedValue(null),
}));
const { getOverview } = require('../../controllers/intelligenceController');

const headline = async (profile) => {
  mockProfile = profile;
  const res = { json: jest.fn(() => res), status: jest.fn(() => res) };
  await getOverview({ user: { id: 'h1' }, query: {} }, res);
  return res.json.mock.calls[0][0].headline;
};

test('page views and the share that booked come from the profile counter', async () => {
  expect(await headline({ data: { plan: 'free', profile_views: 150 } })).toMatchObject({ profileViews: 150, viewToBook: 2 });
});
test('no visits yet is 0 views, with no percentage', async () => {
  expect(await headline({ data: { plan: 'free', profile_views: 0 } })).toMatchObject({ profileViews: 0, viewToBook: null });
});
test('an unreadable counter stays unknown and the page still loads', async () => {
  expect(await headline({ data: null, error: { message: 'down' } })).toMatchObject({ profileViews: null, viewToBook: null, paidBookings: 3 });
});
test('more bookings than counted views shows no percentage, never over 100%', async () => {
  expect(await headline({ data: { plan: 'free', profile_views: 2 } })).toMatchObject({ profileViews: 2, viewToBook: null });
});
