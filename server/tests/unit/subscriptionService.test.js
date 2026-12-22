/**
 * subscriptionService.test.js — activation / renewal / idempotency for
 * auto-renewing subscriptions. Supabase, Razorpay, ledger, plan/config and
 * notifications are mocked; assertions target the profile-activation update,
 * the payment record, and the idempotency guard.
 */
'use strict';

jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../services/planService', () => ({
  normalizeSlug: (s) => (s || '').toLowerCase(),
  getPlan: jest.fn(() => Promise.resolve({ slug: 'creator', name: 'Creator', monthly_price: 99, annual_price: 999 })),
}));
jest.mock('../../services/platformConfig', () => ({ getConfig: jest.fn(() => Promise.resolve({ gstRate: 0.18 })) }));
jest.mock('../../services/notificationEngine', () => ({ send: jest.fn(() => Promise.resolve()) }));
jest.mock('../../services/razorpaySubscriptions', () => ({
  getClient: jest.fn(() => Promise.resolve({ payments: { fetch: jest.fn(() => Promise.resolve({ fee: 2360, tax: 360 })) } })),
  fetchPayment: jest.fn(() => Promise.resolve({ fee: 2360, tax: 360 })),
  fetchSubscriptionInvoices: jest.fn(() => Promise.resolve([])),
  fetchSubscription: jest.fn(() => Promise.resolve({ status: 'halted' })),
}));
jest.mock('../../services/ledger/journalTemplates', () => ({ subscriptionPaymentEntry: jest.fn(() => ({ lines: [] })) }));
jest.mock('../../services/ledger/postingService', () => ({ postSafe: jest.fn(() => Promise.resolve()) }));
jest.mock('../../utils/posthog', () => ({ capture: jest.fn(), resolveGuestId: jest.fn() }));
jest.mock('../../utils/adminAlert', () => ({ adminAlert: jest.fn(() => Promise.resolve({ sent: true })) }));
jest.mock('../../services/planGiftService', () => ({ endOnPaid: jest.fn(() => Promise.resolve(null)) }));

const { supabaseAdmin } = require('../../config/supabase');
const { capture: phCapture } = require('../../utils/posthog');
const { send: notifySend } = require('../../services/notificationEngine');
const { adminAlert } = require('../../utils/adminAlert');
const svc = require('../../services/subscriptionService');
const planGiftService = require('../../services/planGiftService');

const RZP_SUB = {
  id: 'sub_123',
  status: 'active',
  current_start: 1735689600, // 2025-01-01
  current_end: 1738368000,   // 2025-02-01
  notes: { vendor_id: 'vendor-1', plan: 'creator', cadence: 'monthly' },
};

// Build a per-table mock. priorPayment toggles the idempotency branch.
const wireSupabase = ({ priorPayment = null, priorCount = 0 } = {}) => {
  const profileUpdate = jest.fn(() => {
    const chain = { eq: jest.fn(() => chain), then: (resolve) => resolve({ data: null, error: null }) };
    return chain;
  });
  const insert = jest.fn(() => ({ select: () => ({ single: () => Promise.resolve({ data: { id: 'pay-row-1' }, error: null }) }) }));

  supabaseAdmin.from.mockImplementation((table) => {
    if (table === 'subscription_payments') {
      const c = {};
      c.select = jest.fn(() => c);
      c.eq = jest.fn(() => c);
      c.maybeSingle = jest.fn(() => Promise.resolve({ data: priorPayment, error: null })); // idempotency
      c.then = (resolve) => resolve({ count: priorCount, data: [], error: null });          // count query
      c.insert = insert;
      return c;
    }
    if (table === 'profiles') {
      const c = {};
      c.update = profileUpdate;
      c.select = jest.fn(() => c);
      c.eq = jest.fn(() => c);
      c.single = jest.fn(() => Promise.resolve({ data: { name: 'Vendor', email: 'v@x.com' }, error: null }));
      c.maybeSingle = jest.fn(() => Promise.resolve({ data: { plan_expires_at: null }, error: null }));
      return c;
    }
    return { select: jest.fn(() => ({ eq: jest.fn() })) };
  });
  return { profileUpdate, insert };
};

beforeEach(() => jest.clearAllMocks());

describe('activateFromSubscription', () => {
  test('missing notes → no activation', async () => {
    wireSupabase();
    const r = await svc.activateFromSubscription({ rzpSub: { id: 'x', notes: {} } });
    expect(r.activated).toBe(false);
    expect(r.reason).toMatch(/missing/);
  });

  test('already-processed payment is idempotent — no profile update', async () => {
    const { profileUpdate, insert } = wireSupabase({ priorPayment: { id: 'pay-row-1' } });
    const r = await svc.activateFromSubscription({ rzpSub: RZP_SUB, rzpPayment: { id: 'pay_dup' } });
    expect(r.activated).toBe(false);
    expect(r.reason).toMatch(/already processed/);
    expect(profileUpdate).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });

  test('first charge activates plan + records payment as initial', async () => {
    const { profileUpdate, insert } = wireSupabase({ priorPayment: null, priorCount: 0 });
    const r = await svc.activateFromSubscription({ rzpSub: RZP_SUB, rzpPayment: { id: 'pay_new', order_id: 'order_1' } });
    expect(r.activated).toBe(true);

    const update = profileUpdate.mock.calls[0][0];
    expect(update.plan).toBe('creator');
    expect(update.billing_cadence).toBe('monthly');
    expect(update.subscription_status).toBe('active');
    expect(update.razorpay_subscription_id).toBe('sub_123');
    // F5: access runs RENEWAL_GRACE_DAYS past the cycle end so a renewal retry
    // never drops a paying host; current_period_end stays the real cycle end.
    expect(new Date(update.plan_expires_at) - new Date(update.current_period_end)).toBe(3 * 86400000);

    const row = insert.mock.calls[0][0];
    expect(row.kind).toBe('initial');
    expect(row.plan_price).toBe(99);
    expect(row.total_charged).toBe(116.82);      // 99 + 18% GST
    expect(row.razorpay_fee).toBe(20);           // (2360 − 360)/100
    expect(row.razorpay_tax).toBe(3.6);          // 360/100
    expect(row.razorpay_subscription_id).toBe('sub_123');
    // the sale is reported once, at what was charged
    expect(phCapture).toHaveBeenCalledTimes(1);
    expect(phCapture).toHaveBeenCalledWith('vendor-1', 'subscription_purchased', {
      plan: 'creator', cadence: 'monthly', expires_at: expect.any(String),
      amount: 116.82, currency: 'INR', razorpay_payment_id: 'pay_new',
    });

    // purchase receipt email carries amount + invoice link
    const email = notifySend.mock.calls.find((c) => c[0].event === 'SUBSCRIPTION_PURCHASED');
    expect(email).toBeTruthy();
    expect(email[0].data.emailData.amount_charged).toBe('₹116.82');
    expect(email[0].data.emailData.invoice_url).toBeTruthy();

    // founder alert fires on a new purchase
    const alert = adminAlert.mock.calls.find((c) => /New subscription/.test(c[0].subject));
    expect(alert).toBeTruthy();
    expect(alert[0].key).toBe('sub_charge:pay_new');
  });

  test('subsequent charge records as renewal + captures subscription_renewed + sends renewal receipt', async () => {
    const { insert } = wireSupabase({ priorPayment: null, priorCount: 1 });
    await svc.activateFromSubscription({ rzpSub: RZP_SUB, rzpPayment: { id: 'pay_renew' } });
    expect(insert.mock.calls[0][0].kind).toBe('renewal');
    expect(phCapture).toHaveBeenCalledWith('vendor-1', 'subscription_renewed', {
      plan: 'creator', cadence: 'monthly', expires_at: expect.any(String),
      amount: 116.82, currency: 'INR', razorpay_payment_id: 'pay_renew',
    });
    // renewal now sends its own receipt email (previously sent nothing)
    const email = notifySend.mock.calls.find((c) => c[0].event === 'SUBSCRIPTION_RENEWED');
    expect(email).toBeTruthy();
    expect(email[0].data.emailData.amount_charged).toBe('₹116.82');
    expect(email[0].data.emailData.invoice_url).toBeTruthy();

    // founder alert fires on a renewal too (user opted into both)
    const alert = adminAlert.mock.calls.find((c) => /Subscription renewed/.test(c[0].subject));
    expect(alert).toBeTruthy();
  });

  // F1: a mandate that is only authorised (or a ₹1–5 UPI auth token) is not a
  // payment. Record the mandate so the reconciler can follow it, grant nothing.
  test('authenticated mandate (no charge yet) records the sub but grants nothing', async () => {
    const { profileUpdate, insert } = wireSupabase();
    const r = await svc.activateFromSubscription({ rzpSub: { ...RZP_SUB, status: 'authenticated', current_end: null } });
    expect(r).toEqual({ activated: false, reason: 'awaiting first charge' });
    const patch = profileUpdate.mock.calls[0][0];
    expect(patch).toMatchObject({ razorpay_subscription_id: 'sub_123', subscription_status: 'authenticated' });
    expect(patch).not.toHaveProperty('plan');
    expect(patch).not.toHaveProperty('plan_expires_at');
    expect(patch).not.toHaveProperty('current_period_end');
    expect(insert).not.toHaveBeenCalled();
    expect(notifySend).not.toHaveBeenCalled();
  });

  test('UPI auth-token payment (₹1.18) grants nothing', async () => {
    const { profileUpdate, insert } = wireSupabase();
    const r = await svc.activateFromSubscription({ rzpSub: RZP_SUB, rzpPayment: { id: 'pay_auth', amount: 118 } });
    expect(r.activated).toBe(false);
    expect(profileUpdate.mock.calls[0][0]).not.toHaveProperty('plan');
    expect(insert).not.toHaveBeenCalled();   // no phantom plan-price row from a ₹1 token
  });

  test('active sub with a real charge still activates', async () => {
    const { profileUpdate } = wireSupabase();
    const r = await svc.activateFromSubscription({ rzpSub: RZP_SUB, rzpPayment: { id: 'pay_1', amount: 19900 } });
    expect(r.activated).toBe(true);
    expect(profileUpdate.mock.calls.at(-1)[0].plan).toBe('creator');
  });

  test('ACTIVE_STATES is active only; authenticated is a pending-auth state', () => {
    expect(svc.ACTIVE_STATES).toEqual(['active']);
    expect(svc.PENDING_AUTH_STATES).toEqual(['authenticated']);
  });

  // subscription.activated fires after the first charge (status active), so a
  // missing payment entity on an ACTIVE sub still grants access.
  test('activation without a payment entity grants access but records no charge', async () => {
    const { profileUpdate, insert } = wireSupabase({ priorPayment: null, priorCount: 0 });
    const r = await svc.activateFromSubscription({ rzpSub: RZP_SUB }); // no rzpPayment
    expect(r.activated).toBe(true);
    expect(profileUpdate).toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });
});

// ── Idempotency guards must fail CLOSED ─────────────────────────────────────
// supabase-js returns errors rather than throwing, so `const { data: prior }`
// made a DB blip look like "never seen this payment" and re-ran the whole
// activation: a second receipt email, a second CRM subscription_started, a
// second ledger post. uniq_subpay_payment_id protects the money row, but
// nothing protects the side effects around it. Throwing makes the webhook
// return 500 so Razorpay retries, rather than half-processing the charge now.
describe('a failed idempotency read aborts instead of reprocessing', () => {
  const wireFailing = (failOn) => {
    supabaseAdmin.from.mockImplementation((table) => {
      if (table === 'subscription_payments') {
        const c = {};
        c.select = jest.fn(() => c);
        c.eq = jest.fn(() => c);
        c.maybeSingle = jest.fn(() => Promise.resolve(
          failOn === 'prior' ? { data: null, error: { message: 'connection terminated' } }
                             : { data: null, error: null }));
        c.then = (resolve) => resolve(
          failOn === 'count' ? { count: null, data: null, error: { message: 'connection terminated' } }
                             : { count: 0, data: [], error: null });
        c.insert = jest.fn(() => ({ select: () => ({ single: () => Promise.resolve({ data: { id: 'r' }, error: null }) }) }));
        return c;
      }
      const c = {};
      c.update = jest.fn(() => ({ eq: jest.fn(() => Promise.resolve({ data: null, error: null })) }));
      c.select = jest.fn(() => c);
      c.eq = jest.fn(() => c);
      c.single = jest.fn(() => Promise.resolve({ data: { name: 'V', email: 'v@x.com' }, error: null }));
      c.maybeSingle = jest.fn(() => Promise.resolve({ data: { plan_expires_at: null }, error: null }));
      return c;
    });
  };

  test('prior-payment read error → throws, sends nothing', async () => {
    wireFailing('prior');
    await expect(
      svc.activateFromSubscription({ rzpSub: RZP_SUB, rzpPayment: { id: 'pay_boom' } }),
    ).rejects.toMatchObject({ message: 'connection terminated' });
    expect(notifySend).not.toHaveBeenCalled();
  });

  // A failed count left `(undefined || 0) === 0` true, so a RENEWAL was mis-sent
  // as a brand-new purchase and re-promoted to paid in the CRM.
  test('prior-count read error → throws rather than mislabelling a renewal', async () => {
    wireFailing('count');
    await expect(
      svc.activateFromSubscription({ rzpSub: RZP_SUB, rzpPayment: { id: 'pay_boom2' } }),
    ).rejects.toMatchObject({ message: 'connection terminated' });
    expect(notifySend).not.toHaveBeenCalled();
  });

  test('a clean read still activates normally', async () => {
    wireFailing(null);
    const r = await svc.activateFromSubscription({ rzpSub: RZP_SUB, rzpPayment: { id: 'pay_ok' } });
    expect(r.activated).toBe(true);
  });
});

describe('activateFromSubscription — gifted Pro (charge now, gift ends)', () => {
  const GIFT_END = '2031-11-04T10:00:00.000Z'; // a 5-year gift, far past the paid period
  const PAID_END = new Date(RZP_SUB.current_end * 1000).toISOString();
  const withStoredExpiry = (iso) => {
    const wired = wireSupabase();
    const base = supabaseAdmin.from.getMockImplementation();
    supabaseAdmin.from.mockImplementation((table) => {
      const c = base(table);
      if (table === 'profiles') c.maybeSingle = jest.fn(() => Promise.resolve({ data: { plan_expires_at: iso }, error: null }));
      return c;
    });
    return wired;
  };

  test('a converting gift does not carry its end date over the paid period', async () => {
    const { profileUpdate } = withStoredExpiry(GIFT_END);
    planGiftService.endOnPaid.mockResolvedValueOnce({ id: 'g1', status: 'converted', ends_at: GIFT_END });
    await svc.activateFromSubscription({ rzpSub: RZP_SUB, rzpPayment: { id: 'pay_gift_1' } });
    expect(planGiftService.endOnPaid).toHaveBeenCalledWith('vendor-1');
    // The gift end is not carried; the paid period (+ the renewal grace) is.
    expect(profileUpdate.mock.calls[0][0]).toMatchObject({ plan_expires_at: '2025-02-04T00:00:00.000Z', current_period_end: PAID_END });
  });

  test('without a gift, a later stored expiry (switch credit) is still never shrunk', async () => {
    const { profileUpdate } = withStoredExpiry(GIFT_END);
    await svc.activateFromSubscription({ rzpSub: RZP_SUB, rzpPayment: { id: 'pay_switch_1' } });
    expect(profileUpdate.mock.calls[0][0]).toMatchObject({ plan_expires_at: GIFT_END, current_period_end: PAID_END });
  });
});

// ── F5: 3-day renewal grace for a live mandate; none after cancel or halt ─────
describe('renewal grace', () => {
  test('RENEWAL_GRACE_DAYS is 3 (founder decision 2026-12-18)', () => {
    expect(svc.RENEWAL_GRACE_DAYS).toBe(3);
  });

  test('activation stores the cycle end and a 3-day grace', async () => {
    const { profileUpdate } = wireSupabase();
    await svc.activateFromSubscription({ rzpSub: RZP_SUB, rzpPayment: { id: 'p1', amount: 19900 } });
    const patch = profileUpdate.mock.calls.at(-1)[0];
    expect(patch.current_period_end).toBe('2025-02-01T00:00:00.000Z');
    expect(patch.plan_expires_at).toBe('2025-02-04T00:00:00.000Z');
  });

  // Lifecycle writes read the mandate's profile first, then update it.
  const wireLifecycle = (row) => {
    const updates = [];
    const reads = [];
    supabaseAdmin.from.mockImplementation(() => {
      const c = {};
      c.select = jest.fn(() => c);
      c.eq = jest.fn((col, val) => { reads.push([col, val]); return c; });
      c.maybeSingle = jest.fn(() => Promise.resolve({ data: row, error: null }));
      c.update = jest.fn((patch) => {
        const u = { eq: jest.fn((col, val) => { updates.push({ patch, col, val }); return u; }),
          select: jest.fn(() => Promise.resolve({ data: row ? [{ ...row, name: 'V', email: 'v@x.com', plan: 'premium' }] : [], error: null })),
          then: (r) => r({ data: null, error: null }) };
        return u;
      });
      return c;
    });
    return { updates, reads };
  };
  const ROW = { id: 'vendor-1', current_period_end: '2025-02-01T00:00:00.000Z', plan_expires_at: '2025-02-04T00:00:00.000Z' };

  test('cancel removes the grace', async () => {
    const { updates } = wireLifecycle(ROW);
    await svc.markCancelled({ id: 'sub_123' });
    const u = updates.find((x) => x.patch.subscription_status === 'cancelled');
    expect(u.patch.plan_expires_at).toBe(ROW.current_period_end);
    expect(u).toMatchObject({ col: 'razorpay_subscription_id', val: 'sub_123' });
  });

  test('halted ends access now', async () => {
    const { updates } = wireLifecycle({ ...ROW, plan_expires_at: new Date(Date.now() + 3 * 86400000).toISOString() });
    await svc.markHalted({ id: 'sub_123' });
    const u = updates.find((x) => x.patch.subscription_status === 'halted');
    expect(new Date(u.patch.plan_expires_at).getTime()).toBeLessThanOrEqual(Date.now());
  });

  test('halted never moves an already-past end later', async () => {
    const past = '2025-01-01T00:00:00.000Z';
    const { updates } = wireLifecycle({ ...ROW, plan_expires_at: past });
    await svc.markHalted({ id: 'sub_123' });
    expect(updates.find((x) => x.patch.subscription_status === 'halted').patch.plan_expires_at).toBe(past);
  });

  // Review fix: Razorpay redelivers a halt we 500'd on; if the host paid in the
  // meantime the live subscription is active again and the stale halt must not
  // end the access they just paid for.
  test('a stale halt (live subscription active again) changes nothing', async () => {
    require('../../services/razorpaySubscriptions').fetchSubscription.mockResolvedValueOnce({ status: 'active' });
    const { updates } = wireLifecycle({ ...ROW, plan_expires_at: new Date(Date.now() + 30 * 86400000).toISOString() });
    await svc.markHalted({ id: 'sub_123' });
    expect(updates).toHaveLength(0);
  });

  // Review fix: cancel removes only the grace this code adds. A longer end set
  // elsewhere (an admin comp, a gift, a stale cycle end) is never cut to a date.
  test('cancel leaves an end further out than cycle end + grace alone', async () => {
    const far = '2031-01-01T00:00:00.000Z';
    const { updates } = wireLifecycle({ ...ROW, plan_expires_at: far });
    await svc.markCancelled({ id: 'sub_123' });
    expect(updates.find((x) => x.patch.subscription_status === 'cancelled').patch).not.toHaveProperty('plan_expires_at');
  });

  test('pending only marks status', async () => {
    const { updates } = wireLifecycle(ROW);
    await svc.markPending({ id: 'sub_123' });
    expect(updates).toHaveLength(1);
    expect(updates[0].patch).toEqual({ subscription_status: 'pending', updated_at: expect.any(String) });
    expect(updates[0]).toMatchObject({ col: 'razorpay_subscription_id', val: 'sub_123' });
  });

  // Review focus 3: a gifted host has no mandate (every gift write requires
  // razorpay_subscription_id IS NULL), and every lifecycle write is scoped to the
  // mandate id, so a cancel/halt webhook can never reach a gift's end date.
  test('a cancel for a mandate no profile holds writes nothing to plan_expires_at', async () => {
    const { updates } = wireLifecycle(null);
    await svc.markCancelled({ id: 'sub_other' });
    updates.forEach((u) => {
      expect(u.patch).not.toHaveProperty('plan_expires_at');
      expect(u).toMatchObject({ col: 'razorpay_subscription_id', val: 'sub_other' });
    });
  });
});
