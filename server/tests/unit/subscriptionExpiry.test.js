'use strict';
// Subscription renewal nudge: fire at T-7/T-1 for paid hosts; dedup per host.

jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../services/notificationEngine', () => ({ send: jest.fn().mockResolvedValue({ ok: true }) }));
jest.mock('../../services/planService', () => ({
  isFreeSlug: (s) => ['free', 'starter', 'explorer', 'starter_legacy'].includes(String(s || '').toLowerCase()),
  // The renewal email reads the plan's display name straight from the row, so a
  // rename never leaves a stale label in a customer-facing send.
  getPlan: jest.fn(async (slug) => ({ slug, name: slug === 'premium' ? 'Pro' : 'Pro (Partner)' })),
  // What Starter changes, read from the free row (never literals in the email).
  FREE_PLAN: 'free',
  getRate: jest.fn(async (slug, surface) => (slug === 'free' && surface === 'appointments' ? 9 : 0)),
  getLimit: jest.fn(async (slug, key) => (slug === 'free' && key === 'crm' ? 50 : -1)),
}));

jest.mock('../../services/planGiftService', () => ({ giftedHostIds: jest.fn(async () => new Set()) }));

const { supabaseAdmin } = require('../../config/supabase');
const planGiftService = require('../../services/planGiftService');
const NotificationEngine = require('../../services/notificationEngine');
const { processSubscriptionExpiry } = require('../../services/subscriptionExpiry');

const DAY = 86400000;
const expiryIn = (days) => new Date(Date.now() + days * DAY - 60000).toISOString(); // ceil() → `days`

function wire({ profiles = [], priorLog = null } = {}) {
  supabaseAdmin.from.mockImplementation((table) => {
    const c = {};
    ['select', 'eq', 'not', 'gte', 'lte', 'gt', 'limit'].forEach((m) => { c[m] = () => c; });
    const res =
      table === 'profiles' ? { data: profiles, error: null } :
      table === 'email_logs' ? { data: priorLog, error: null } : { data: null, error: null };
    c.maybeSingle = () => Promise.resolve(res);
    c.then = (r, j) => Promise.resolve(res).then(r, j);
    return c;
  });
}

const host = (over = {}) => ({ id: 'h1', name: 'Aarav Shah', email: 'a@example.com', plan: 'creator', plan_expires_at: expiryIn(7), ...over });

beforeEach(() => jest.clearAllMocks());

test('paid host 7 days out → sends renewal nudge', async () => {
  wire({ profiles: [host()], priorLog: null });
  const r = await processSubscriptionExpiry();
  expect(r).toEqual({ sent: 1 });
  const sent = NotificationEngine.send.mock.calls[0][0];
  expect(sent.event).toBe('SUBSCRIPTION_EXPIRING');
  expect(sent.data.emailData).toMatchObject({ plan_name: 'Pro (Partner)', days_left: 7, first_name: 'Aarav' });
});

test('free host → skipped', async () => {
  wire({ profiles: [host({ plan: 'starter' })] });
  const r = await processSubscriptionExpiry();
  expect(r).toEqual({ sent: 0 });
  expect(NotificationEngine.send).not.toHaveBeenCalled();
});

test('not on a send-day (5 days out) → skipped', async () => {
  wire({ profiles: [host({ plan_expires_at: expiryIn(5) })] });
  const r = await processSubscriptionExpiry();
  expect(r).toEqual({ sent: 0 });
});

test('already nudged in the window → skipped', async () => {
  wire({ profiles: [host()], priorLog: { id: 'log1' } });
  const r = await processSubscriptionExpiry();
  expect(r).toEqual({ sent: 0 });
});

test('gifted host → no "renew" nudge (the gift sends its own ending notice)', async () => {
  wire({ profiles: [host({ plan: 'premium' })], priorLog: null });
  planGiftService.giftedHostIds.mockResolvedValueOnce(new Set(['h1']));
  const r = await processSubscriptionExpiry();
  expect(r).toEqual({ sent: 0 });
  expect(planGiftService.giftedHostIds).toHaveBeenCalledWith(['h1']);
  expect(NotificationEngine.send).not.toHaveBeenCalled();
});

// F5: plan_expires_at now runs 3 days past the cycle end (renewal grace), so the
// scan window must reach far enough to catch a T-7 cycle end, and the date shown
// is the cycle end, not the grace end.
test('a T-7 cycle end is found and shown even with the 3-day grace on plan_expires_at', async () => {
  const lte = [];
  supabaseAdmin.from.mockImplementation((table) => {
    const c = {};
    ['select', 'eq', 'not', 'gte', 'gt', 'limit'].forEach((m) => { c[m] = () => c; });
    c.lte = (col, v) => { lte.push([col, v]); return c; };
    const res = table === 'profiles'
      ? { data: [host({ current_period_end: expiryIn(7), plan_expires_at: expiryIn(10) })], error: null }
      : { data: null, error: null };
    c.maybeSingle = () => Promise.resolve(res);
    c.then = (r, j) => Promise.resolve(res).then(r, j);
    return c;
  });
  const r = await processSubscriptionExpiry();
  expect(r).toEqual({ sent: 1 });
  expect(NotificationEngine.send.mock.calls[0][0].data.emailData.days_left).toBe(7);
  const [, horizon] = lte.find(([col]) => col === 'plan_expires_at');
  expect(new Date(horizon).getTime()).toBeGreaterThan(Date.now() + 10 * DAY);
});

// Audit F13: an auto-renewing mandate renews itself; "your plan ends" is only for
// hosts whose plan will NOT renew (cancelled, halted, pending, or no mandate).
test('active mandate 7 days out → no send', async () => {
  wire({ profiles: [host({ plan: 'premium', subscription_status: 'active', razorpay_subscription_id: 'sub_1' })] });
  const r = await processSubscriptionExpiry();
  expect(r).toEqual({ sent: 0 });
  expect(NotificationEngine.send).not.toHaveBeenCalled();
});

test('cancelled 7 days out → one send carrying the Starter terms from the plan rows', async () => {
  wire({ profiles: [host({ plan: 'premium', subscription_status: 'cancelled' })] });
  const r = await processSubscriptionExpiry();
  expect(r).toEqual({ sent: 1 });
  expect(NotificationEngine.send.mock.calls[0][0].data.emailData).toMatchObject({ commission_pct: 9, crm_limit: 50 });
});

test('halted and pending still get the warning', async () => {
  wire({ profiles: [host({ id: 'h1', email: 'a@example.com', subscription_status: 'halted' }), host({ id: 'h2', email: 'b@example.com', subscription_status: 'pending' })] });
  const r = await processSubscriptionExpiry();
  expect(r).toEqual({ sent: 2 });
});

test('the template says the plan ends and names what Starter changes, from variables', () => {
  const t = require('../../config/emailTemplates').find((x) => x.event_key === 'SUBSCRIPTION_EXPIRING');
  const all = `${t.subject} ${t.preview_text} ${t.html_content}`;
  expect(all).toMatch(/ends on \{\{expiry_date\}\}/);
  expect(all).toContain('{{commission_pct}}% commission');
  expect(all).toContain('{{crm_limit}} most recent clients');
  expect(all).not.toMatch(/renews on/i);
});

// Legacy one-time annual payers were backfilled 'active' with NO mandate: nothing will
// renew them, so they still need the warning.
test('active status without a mandate still gets the warning', async () => {
  wire({ profiles: [host({ plan: 'premium', subscription_status: 'active', razorpay_subscription_id: null })] });
  expect(await processSubscriptionExpiry()).toEqual({ sent: 1 });
});
