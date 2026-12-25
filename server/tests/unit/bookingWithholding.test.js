/**
 * tests/unit/bookingWithholding.test.js
 *
 * End-to-end wiring of the tds_tcs_v2 withholding into createBooking: proves the
 * controller plumbs host entity/PAN + the flag into the REAL pricingEngine and
 * snapshots the right tds_amount / tcs_amount onto the booking row. Unlike the
 * other createBooking tests, pricingEngine is NOT mocked here — a wrong field
 * name or dropped await at the call site would mis-withhold a real payout, and
 * the resolveWithholding unit tests alone would not catch it.
 */
jest.mock('../../config/google', () => ({ createCalendarEvent: jest.fn().mockResolvedValue({ meetLink: 'm' }) }));
jest.mock('../../utils/cryptoTokens', () => ({ decrypt: (v) => v }));
jest.mock('../../services/availabilityService', () => ({ validateSlot: jest.fn().mockResolvedValue({ ok: true }) }));
jest.mock('../../middleware/planMiddleware', () => ({ checkBookingReceiveLimit: jest.fn().mockResolvedValue({ allowed: true }) }));
jest.mock('../../services/planService', () => ({ resolveVendorPlan: () => 'pro', getPlan: jest.fn().mockResolvedValue({ commission_percentage: 0 }), getRate: jest.fn().mockResolvedValue(0) }));
// Full tax config, as platformConfig would return it (flag-ON rates).
jest.mock('../../services/platformConfig', () => ({
  getConfig: jest.fn().mockResolvedValue({
    platformFee: 10, gstRate: 0.18,
    tdsRate: 0.001, tdsRateNoPan: 0.05, tcsRate: 0.005, tdsThresholdIndividual: 500000,
  }),
}));
jest.mock('../../services/notificationEngine', () => ({ send: jest.fn().mockResolvedValue() }));
jest.mock('../../utils/sendEmail', () => jest.fn().mockResolvedValue());
jest.mock('../../services/paidMode', () => ({ feeOnlyForHost: jest.fn().mockResolvedValue(false) }));
// pricingEngine is REAL (the whole point of this test).
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn() }));

const mockFrom = jest.fn();
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: (...a) => mockFrom(...a) } }));

const { createBooking } = require('../../controllers/bookingController');
const guestGrant = require('../../utils/bookingGrant');
const featureFlags = require('../../services/featureFlags');

const res = () => { const r = {}; r.status = jest.fn(() => r); r.json = jest.fn(() => r); return r; };

// Capture the row inserted into `bookings`; return distinct profiles per id.
let captured;
const wire = ({ host, panOnFile, service: change, rejectAllIn = false }) => {
  captured = null;
  const service = { id: 's1', title: 'SEO', duration: 30, price: 500, meeting_mode: 'online', ...change };
  const guest = { id: 'u1', name: 'G', email: 'g@x.com', phone: '9990001111' };
  mockFrom.mockImplementation((table) => {
    let lastId;
    const chain = {
      select: jest.fn(() => chain),
      eq: jest.fn((_c, v) => { lastId = v; return chain; }),
      neq: jest.fn(() => chain), not: jest.fn(() => chain), order: jest.fn(() => chain),
      gte: jest.fn(() => chain), then: (ok) => ok({ data: [], error: null }),
      insert: jest.fn((row) => { if (table === 'bookings') captured = row; return chain; }),
      limit: jest.fn(() => Promise.resolve({ data: [], error: null })),
      single: jest.fn(() => Promise.resolve(
        table === 'services' ? { data: { host_id: host.id, ...service } } :
        table === 'profiles' ? { data: (lastId === host.id ? host : guest) } :
        table === 'bookings' && rejectAllIn && captured && 'all_in' in captured
          ? { data: null, error: { message: "Could not find the 'all_in' column of 'bookings' in the schema cache" } } :
        { data: { id: 'bkg-1', ...service }, error: null })),
      maybeSingle: jest.fn(() => Promise.resolve(
        table === 'kyc_submissions' ? { data: panOnFile ? { user_id: host.id } : null } :
        { data: { timezone: 'Asia/Kolkata' } })),
    };
    return chain;
  });
};

const reqFor = () => ({ body: {
  service_id: 's1', host_id: 'h1', guest_name: 'G', guest_email: 'g@x.com',
  scheduled_at: '2099-01-01T05:00:00.000Z', booking_grant: guestGrant.issue({ email: 'g@x.com' }),
} });

const host = (extra) => ({ id: 'h1', email: 'h@x.com', ...extra });

beforeEach(() => jest.clearAllMocks());

test('flag OFF → legacy 1% TDS + 1% TCS snapshotted (₹500 → ₹5 / ₹5)', async () => {
  featureFlags.isFeatureEnabled.mockImplementation((k) => Promise.resolve(k !== 'paid_booking_without_pan' && k !== 'tds_tcs_v2'));
  wire({ host: host({ host_entity_type: 'individual_huf' }), panOnFile: true });
  await createBooking(reqFor(), res());
  expect(captured).toBeTruthy();
  expect(captured.tds_amount).toBe(5);
  expect(captured.tcs_amount).toBe(5);
});

test('flag ON, GST-registered individual + PAN, FY gross unknown → 0.1% TDS / 0.5% TCS (₹0.5 / ₹2.5)', async () => {
  featureFlags.isFeatureEnabled.mockImplementation((k) => Promise.resolve(k !== 'paid_booking_without_pan'));
  wire({ host: host({ host_entity_type: 'individual_huf', billing_details: { gstin: '27ABCDE1234F1Z5' } }), panOnFile: true });
  await createBooking(reqFor(), res());
  expect(captured.tds_amount).toBe(0.5);
  expect(captured.tds_rate).toBe(0.001);
  expect(captured.service_price).toBe(500);
  expect(captured.tcs_amount).toBe(2.5);
});

test('flag ON, UNREGISTERED host (no GSTIN) → 0.1% TDS but TCS 0 (₹0.5 / ₹0)', async () => {
  featureFlags.isFeatureEnabled.mockImplementation((k) => Promise.resolve(k !== 'paid_booking_without_pan'));
  wire({ host: host({ host_entity_type: 'individual_huf' }), panOnFile: true }); // no billing_details.gstin
  await createBooking(reqFor(), res());
  expect(captured.tds_amount).toBe(0.5);
  expect(captured.tcs_amount).toBe(0);
});

test('flag ON, host has NO PAN (booking allowed), GST-registered → 5% TDS / 0.5% TCS (₹25 / ₹2.5)', async () => {
  // Every flag ON, including paid_booking_without_pan so the no-PAN booking proceeds.
  featureFlags.isFeatureEnabled.mockResolvedValue(true);
  wire({ host: host({ host_entity_type: 'individual_huf', billing_details: { gstin: '27ABCDE1234F1Z5' } }), panOnFile: false });
  await createBooking(reqFor(), res());
  expect(captured.tds_amount).toBe(25);
  expect(captured.tcs_amount).toBe(2.5);
});

// Starter: the plan row says its 9% covers everything. The rates used by these tests are
// asserted in pricingEngineWithholding.test.js; here only the wiring and the snapshot matter.
describe('a plan with appointments_all_in', () => {
  const planService = require('../../services/planService');
  const starter = (extra = {}) => {
    planService.getPlan.mockResolvedValue({ commission_rates: { appointments: 9, appointments_all_in: true, ...extra } });
    planService.getRate.mockResolvedValue(9);
  };
  afterEach(() => {
    planService.getPlan.mockResolvedValue({ commission_percentage: 0 });
    planService.getRate.mockResolvedValue(0);
    delete planService.appointmentRateFor;
  });
  beforeEach(() => featureFlags.isFeatureEnabled.mockResolvedValue(true));

  test('books price − commission for the host and stores the terms', async () => {
    starter();
    wire({ host: host({ billing_details: { gstin: '27ABCDE1234F1Z5' } }), panOnFile: true });
    await createBooking(reqFor(), res());
    expect(captured).toMatchObject({ all_in: true, vendor_amount: 455, commission_applied: 45, tds_amount: 0.5, tcs_amount: 2.5 });
  });

  test('no PAN: only the TDS above the standard rate comes off the host', async () => {
    starter();
    wire({ host: host(), panOnFile: false });
    await createBooking(reqFor(), res());
    expect(captured).toMatchObject({ all_in: true, tds_amount: 25, vendor_amount: 430.5 });
  });

  test('a plan without the switch stores false and pays as before', async () => {
    wire({ host: host(), panOnFile: true });
    await createBooking(reqFor(), res());
    expect(captured).toMatchObject({ all_in: false, vendor_amount: 499.5 });
  });

  test('a ₹0 or price-on-request booking has no terms to store', async () => {
    for (const change of [{ price: 0 }, { price_on_request: true }]) {
      starter();
      wire({ host: host(), panOnFile: true, service: change });
      await createBooking(reqFor(), res());
      expect(captured).toMatchObject({ all_in: false, vendor_amount: 0 });
    }
  });

  test('a monthly band re-rates the commission and keeps the all-in terms', async () => {
    starter({ appointment_band_inr: 1, appointment_rate_above_band: 10 });
    planService.appointmentRateFor = jest.fn().mockResolvedValue(10);
    wire({ host: host(), panOnFile: true });
    await createBooking(reqFor(), res());
    expect(captured).toMatchObject({ all_in: true, commission_applied: 50, vendor_amount: 450 });
  });

  test('a database without the all_in column still takes the booking, with every other figure stored', async () => {
    starter();
    wire({ host: host(), panOnFile: true, rejectAllIn: true });
    const r = res();
    await createBooking(reqFor(), r);
    expect(r.status).toHaveBeenCalledWith(201);
    expect(captured).not.toHaveProperty('all_in');
    expect(captured).toMatchObject({ vendor_amount: 455, commission_applied: 45, tds_amount: 0.5, service_price: 500, customer_total: 510 });
  });
});
