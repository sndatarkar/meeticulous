/**
 * syncVendorSubscription returns the profile the checkout trusts. Like every
 * session payload, `plan` is the EFFECTIVE plan (an expired Pro reads `free`)
 * and `billing_plan` keeps the raw row value for the billing screens (audit F6).
 */
const mockFrom = jest.fn();
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: (...a) => mockFrom(...a) } }));
jest.mock('../../services/razorpaySubscriptions', () => ({ fetchSubscription: jest.fn() }));
jest.mock('../../services/subscriptionService', () => ({
  ACTIVE_STATES: ['active', 'authenticated'],
  activateFromSubscription: jest.fn(), markHalted: jest.fn(), markCancelled: jest.fn(),
}));

const razorpaySubscriptions = require('../../services/razorpaySubscriptions');
const { syncVendorSubscription } = require('../../controllers/paymentController');

const res = () => { const r = {}; r.status = jest.fn(() => r); r.json = jest.fn(() => r); return r; };
const wire = (rows) => {
  let n = 0;
  mockFrom.mockImplementation(() => {
    const c = {};
    c.select = jest.fn(() => c);
    c.eq = jest.fn(() => c);
    c.single = jest.fn().mockResolvedValue({ data: rows[n++] });
    return c;
  });
};

test('an expired Pro comes back as free, with billing_plan premium', async () => {
  wire([
    { razorpay_subscription_id: 'sub_1' },
    { id: 'h', plan: 'premium', plan_expires_at: '2020-01-01T00:00:00Z', subscription_status: 'pending' },
  ]);
  razorpaySubscriptions.fetchSubscription.mockResolvedValue({ status: 'created' });
  const r = res();
  await syncVendorSubscription({ user: { id: 'h' } }, r);
  const { profile } = r.json.mock.calls[0][0];
  expect(profile.plan).toBe('free');
  expect(profile.billing_plan).toBe('premium');
});

test('a live founding member keeps premium_founding on both fields', async () => {
  wire([
    { razorpay_subscription_id: 'sub_1' },
    { id: 'h', plan: 'premium_founding', plan_expires_at: '2099-01-01T00:00:00Z', subscription_status: 'active' },
  ]);
  razorpaySubscriptions.fetchSubscription.mockResolvedValue({ status: 'created' });
  const r = res();
  await syncVendorSubscription({ user: { id: 'h' } }, r);
  const { profile } = r.json.mock.calls[0][0];
  expect(profile.plan).toBe('premium_founding');
  expect(profile.billing_plan).toBe('premium_founding');
});
