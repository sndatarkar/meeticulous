'use strict';
// The six new member emails: each says true things, goes once, and only to the right person.
const mockHolder = {}; const mockSent = []; const mockAmounts = {}; // what each mandate really charges
jest.mock('../../../config/supabase', () => ({ supabaseAdmin: { from: (t) => mockHolder.db.from(t), rpc: async () => ({}) }, supabase: {} }));
jest.mock('../../../services/notificationEngine', () => ({ send: jest.fn(async (p) => { mockSent.push(p); return {}; }) }));
jest.mock('../../../services/razorpaySubscriptions', () => ({ planStillExists: jest.fn(), createSubscription: jest.fn(), cancelSubscription: jest.fn(async () => ({})), fetchSubscription: jest.fn(async () => ({})), fetchSubscriptionInvoices: jest.fn(async () => []), fetchPayment: jest.fn(), mandateAmount: jest.fn(async (id) => mockAmounts[id] ?? 499) }));
jest.mock('../../../services/razorpayConfig', () => ({ getClient: jest.fn(async () => ({ subscriptions: { all: async () => ({ items: [] }) } })) }));
jest.mock('../../../services/membershipCharges', () => ({ ...jest.requireActual('../../../services/membershipCharges'), recordSubscriptionCharge: jest.fn(async () => ({ recorded: true, id: 'ch1' })), recordUpgradeCharge: jest.fn(async () => ({ recorded: true, id: 'ch2' })) }));
jest.mock('../../../utils/adminAlert', () => ({ adminAlert: jest.fn() }));

const TEMPLATES = require('../../../config/emailTemplates');
const { renderEmail, isMarketing } = jest.requireActual('../../../services/email/communicationEngine');
const { settings } = require('../../../services/email/emailFixtures');
const { EMAIL_ONLY_EVENTS } = require('../../../services/email/templateSync');
const fakeDb = require('../../helpers/fakeDb');
const rail = require('../../../services/razorpaySubscriptions');
const billing = require('../../../services/membershipBillingService');
const change = require('../../../services/membershipPlanChange');
const { reconcile } = require('../../../services/membershipReconciler');
const hostPage = require('../../../services/hostPage');

const NEW = ['MEMBERSHIP_WELCOME', 'MEMBERSHIP_CONFIRMED', 'MEMBERSHIP_RENEWAL_REMINDER', 'MEMBERSHIP_PLAN_CHANGED', 'MEMBERSHIP_CANCELLED', 'MEMBERSHIP_ENDED'];
const inDays = (d) => new Date(Date.now() + d * 864e5).toISOString();
const unix = (d) => Math.floor(Date.parse(inDays(d)) / 1000);
let n = 0;
let m; // a fresh member per test: the once-only guard remembers keys
const live = (r) => ['active', 'past_due'].includes(r.status);
const setup = (row) => {
  n += 1; m = `m${n}`;
  const tiers = [['free', 0], ['insider', 99], ['pro', 499]].map(([id, p]) => ({ id, program_id: 'p1', name: id[0].toUpperCase() + id.slice(1), type: p ? 'paid' : 'free', price_inr: p || null, price_inr_yearly: p ? p * 10 : null, status: 'live' }));
  mockHolder.db = fakeDb({
    profiles: [{ id: 'h1', is_host: true, name: 'Shubham D', username: 'snd', email: 'h@x.com' }, { id: m, first_name: 'Riya', email: `${m}@x.com` }],
    community_membership_programs: [{ id: 'p1', host_id: 'h1', status: 'live', name: 'The Collective' }], community_membership_tiers: tiers,
    community_membership_subscriptions: row ? [{ id: `r${n}`, member_id: m, host_id: 'h1', tier_id: 'pro', status: 'active', razorpay_subscription_id: `sub${n}`, current_period_end: inDays(20), billing_cadence: 'monthly', cancel_at_period_end: false, pending_subscription_id: null, pending_approved_at: null, ...row }] : [],
    membership_charges: [{ id: 'ch1' }], notification_logs: [],
  }, { unique: { community_membership_subscriptions: (a, b) => a.member_id === b.member_id && live(a) && live(b) } });
};
const flush = async () => { for (let i = 0; i < 30; i += 1) await new Promise((r) => setImmediate(r)); };
const mails = (event) => mockSent.filter((s) => s.event === event && s.data.email);
const text = (s) => { const r = renderEmail(TEMPLATES.find((t) => t.event_key === s.event), { data: s.data.emailData, user: { name: s.data.name, email: s.data.email }, settings }); expect(r.missing).toEqual([]); return `${r.subject} ${r.html}`; };
const rzp = (id, o, nt) => ({ id, status: 'active', current_end: unix(30), notes: { kind: 'membership', member_id: m, host_id: 'h1', tier_id: 'pro', cadence: 'monthly', ...nt }, ...o });
beforeEach(() => { mockSent.length = 0; });

test.each(NEW)('%s: has a template, is registered, and is not marketing', (key) => {
  expect(TEMPLATES.filter((t) => t.event_key === key)).toHaveLength(1);
  expect(EMAIL_ONLY_EVENTS.map(([k]) => k)).toContain(key);
  expect(isMarketing(key)).toBe(false);
});

test('first payment: confirmed with the amount and a receipt, once, however many events arrive', async () => {
  setup();
  for (let i = 0; i < 3; i += 1) await billing.activateFromSubscription({ rzpSub: rzp(`new${n}`), rzpPayment: { id: 'pay', amount: 49900 } });
  await flush();
  expect(mails('MEMBERSHIP_CONFIRMED')).toHaveLength(1);
  const t = text(mails('MEMBERSHIP_CONFIRMED')[0]);
  expect(t).toContain('₹499'); expect(t).toContain('/user/memberships/receipts/ch1'); expect(t).toContain('Pro');
  expect(mails('MEMBERSHIP_RENEWED')).toHaveLength(0);
});
test('events in the other order (activated first, no payment on it): still one, with the receipt', async () => {
  setup();
  await billing.activateFromSubscription({ rzpSub: rzp(`new${n}`) });
  await billing.activateFromSubscription({ rzpSub: rzp(`new${n}`), rzpPayment: { id: 'pay', amount: 49900 } });
  await flush();
  expect(mails('MEMBERSHIP_CONFIRMED')).toHaveLength(1);
  expect(text(mails('MEMBERSHIP_CONFIRMED')[0])).toContain('/receipts/ch1');
});
test('the charge remembers its period and who collected it', async () => {
  setup();
  await billing.activateFromSubscription({ rzpSub: rzp(`new${n}`, { current_start: unix(0) }), rzpPayment: { id: 'pay', amount: 49900 } });
  expect(mockHolder.db.tables.membership_charges[0]).toMatchObject({ billing_cadence: 'monthly', period_end: expect.any(String), collected_by: expect.any(String) });
});
test('upgrade: says it happened, what was paid, and what comes next', async () => {
  setup({ tier_id: 'insider', pending_subscription_id: 'up', pending_tier_id: 'pro' });
  rail.fetchSubscriptionInvoices.mockResolvedValue([{ status: 'paid', amount: 20000, payment_id: 'p', order_id: 'o' }]);
  const s = rzp('up', { status: 'authenticated', current_end: null }, { change: 'upgrade', from_sub: `sub${n}`, from_tier_id: 'insider', due_paise: 20000, terms: '2026-12-23' });
  await change.settlePlanChange({ rzpSub: s }); await change.settlePlanChange({ rzpSub: s }); await flush();
  expect(mockHolder.db.tables.community_membership_subscriptions[0]).toMatchObject({ tier_id: 'pro', terms_version: '2026-12-23' });
  expect(mails('MEMBERSHIP_PLAN_CHANGED')).toHaveLength(1);
  const t = text(mails('MEMBERSHIP_PLAN_CHANGED')[0]);
  expect(t).toContain('Insider'); expect(t).toContain('₹200'); expect(t).toContain('₹499');
});
test('downgrade: says when, and that nothing was charged', async () => {
  setup({ pending_subscription_id: 'dn', pending_tier_id: 'insider' });
  await change.settlePlanChange({ rzpSub: rzp('dn', { status: 'authenticated', current_end: null }, { tier_id: 'insider', change: 'period_end', from_sub: `sub${n}`, from_tier_id: 'pro' }) });
  await flush();
  const t = text(mails('MEMBERSHIP_PLAN_CHANGED')[0]);
  expect(t).toMatch(/starts on/i); expect(t).toMatch(/nothing was charged/i);
});
test('the new mandate’s first charge is a renewal, not a new member', async () => {
  setup({ tier_id: 'pro', current_period_end: inDays(0.01), pending_subscription_id: 'dn', pending_tier_id: 'insider', pending_approved_at: inDays(-3) });
  await billing.activateFromSubscription({ rzpSub: rzp('dn', {}, { tier_id: 'insider', change: 'period_end', from_sub: `sub${n}` }), rzpPayment: { id: 'p', amount: 9900 } });
  await flush();
  expect(mails('MEMBERSHIP_NEW_MEMBER')).toHaveLength(0); expect(mails('MEMBERSHIP_CONFIRMED')).toHaveLength(0);
  expect(mails('MEMBERSHIP_RENEWED')).toHaveLength(1);
});
test('new mandate opened before its money arrived: still told once it is charged', async () => {
  setup(); mockSent.length = 0;
  const s = rzp(`r2${n}`, {}, { change: 'restart', from_sub: 'old' });
  await billing.activateFromSubscription({ rzpSub: s }); await flush();
  expect(mails('MEMBERSHIP_RENEWED')).toHaveLength(0);
  const pay = { id: 'pay_r', amount: 49900 };
  await billing.activateFromSubscription({ rzpSub: s, rzpPayment: pay });
  await billing.activateFromSubscription({ rzpSub: s, rzpPayment: pay }); await flush();
  expect(mails('MEMBERSHIP_RENEWED')).toHaveLength(1);
});
test('cancelled: the date access ends, once', async () => {
  setup({});
  await billing.cancelForMember({ memberId: m, hostId: 'h1' });
  await billing.markCancelled({ id: `sub${n}`, notes: {} }); await flush(); // the webhook for the same cancel
  expect(mails('MEMBERSHIP_CANCELLED')).toHaveLength(1);
  expect(mails('MEMBERSHIP_ENDED')).toHaveLength(0);
});
test('ended: once, and says they are on the free tier', async () => {
  setup({ cancel_at_period_end: true, current_period_end: inDays(-0.1) });
  await billing.markCancelled({ id: `sub${n}`, notes: {} }); await flush();
  expect(mails('MEMBERSHIP_ENDED')).toHaveLength(1);
  expect(text(mails('MEMBERSHIP_ENDED')[0])).toContain('Free');
  expect(mails('MEMBERSHIP_WELCOME')).toHaveLength(0);
});

describe.each([['closed their page', 'page_closed'], ['is suspended', 'is_banned']])('the host %s', (_n, column) => {
  const close = (closed) => { mockHolder.db.tables.profiles[0][column] = closed; hostPage.clear(); };
  afterEach(() => hostPage.clear());
  const ends = async (closed, dropFree) => {
    setup({ cancel_at_period_end: true, current_period_end: inDays(-0.1) }); close(closed);
    if (dropFree) mockHolder.db.tables.community_membership_tiers.shift();
    await billing.markCancelled({ id: `sub${n}`, notes: {} }); await flush();
    return text(mails('MEMBERSHIP_ENDED')[0]);
  };
  const stops = async (closed) => {
    setup({}); close(closed);
    await billing.markHalted({ id: `sub${n}`, status: 'halted', notes: { kind: 'membership', member_id: m, host_id: 'h1' } }); await flush();
    return text(mails('MEMBERSHIP_PAYMENT_FAILED')[0]);
  };

  test.each([false, true])('ended (no free tier: %s): no way to the closed page, no promise to join again', async (dropFree) => {
    const t = await ends(true, dropFree);
    expect(t).not.toContain('/snd/membership');
    expect(t).not.toMatch(/join again|See the membership page/i);
    expect(t).toMatch(/href="[^"]*\/user\/memberships"/);
  });
  // A suspended host's members are asked to cancel instead, so nothing asks them to keep paying.
  if (column === 'is_banned') test.each([['pending', true], ['halted', true], ['halted', false]])('payment failed (%s, membership row found: %s): no email and no bell, and still past due', async (status, found) => {
    setup({}); close(true);
    const id = found ? `sub${n}` : 'unknown';
    await billing.markHalted({ id, status, notes: { kind: 'membership', member_id: m, host_id: 'h1' } }); await flush();
    expect(mockSent).toEqual([]);
    expect(mockHolder.db.tables.community_membership_subscriptions[0].status).toBe(found ? 'past_due' : 'active');
  });
  else test('payment stopped: the button opens their own membership, where Pay now is', async () => {
    const t = await stops(true);
    expect(t).toMatch(/href="[^"]*\/user\/memberships\/snd"/);
    expect(t).toContain('Pay now');
    expect(t).not.toContain('/snd/membership');
    expect(t).not.toMatch(/join again|View the membership page/i);
  });
  test('open page: both still lead to the membership page', async () => {
    for (const t of [await ends(false, true), await stops(false)]) {
      expect(t).toMatch(/href="[^"]*\/snd\/membership"/);
      expect(t).toMatch(/join again any time/i);
    }
  });
});

describe('renewal reminder', () => {
  const at = async (row) => { setup(row); mockSent.length = 0; await reconcile(); await reconcile(); await flush(); return mails('MEMBERSHIP_RENEWAL_REMINDER'); };
  test('monthly: 3 days before, once', async () => { const r = await at({ current_period_end: inDays(2.5) }); expect(r).toHaveLength(1); expect(text(r[0])).toContain('₹499'); });
  test('monthly: not a week before', async () => expect(await at({ current_period_end: inDays(6) })).toHaveLength(0));
  test('yearly: 7 days before, at the yearly price', async () => { mockAmounts[`sub${n + 1}`] = 4990; const r = await at({ billing_cadence: 'annual', current_period_end: inDays(6) }); expect(r).toHaveLength(1); expect(text(r[0])).toContain('₹4,990'); });
  test('not when they have cancelled, or are free', async () => {
    expect(await at({ cancel_at_period_end: true, current_period_end: inDays(2) })).toHaveLength(0);
    expect(await at({ razorpay_subscription_id: null, current_period_end: inDays(2) })).toHaveLength(0);
  });
  test.each([['suspended', { is_banned: true }, 0], ['closed by the host', { page_closed: true }, 1]])('page %s', async (_n, state, count) => {
    setup({ current_period_end: inDays(2) }); Object.assign(mockHolder.db.tables.profiles[0], state); hostPage.clear(); mockSent.length = 0;
    await reconcile(); await flush();
    expect(mails('MEMBERSHIP_RENEWAL_REMINDER')).toHaveLength(count);
    Object.assign(mockHolder.db.tables.profiles[0], { is_banned: false }); hostPage.clear();
    await reconcile(); await flush(); // lifted before the payment: the usual reminder again
    expect(mails('MEMBERSHIP_RENEWAL_REMINDER')).toHaveLength(1);
    hostPage.clear();
  });
  test('says what they approved, even after the host raised the price', async () => {
    mockAmounts[`sub${n + 1}`] = 399;
    const r = await at({ current_period_end: inDays(2) });
    expect(text(r[0])).toContain('₹399'); expect(text(r[0])).not.toContain('₹499');
  });
  test('amount unknown: says nothing yet, and tries again', async () => {
    mockAmounts[`sub${n + 1}`] = 0;
    expect(await at({ current_period_end: inDays(2) })).toHaveLength(0);
    mockAmounts[`sub${n}`] = 499; await reconcile(); await flush();
    expect(mails('MEMBERSHIP_RENEWAL_REMINDER')).toHaveLength(1);
  });
  test('a waiting change: reminds about what will really be charged', async () => {
    mockAmounts.x = 99;
    const r = await at({ current_period_end: inDays(2), pending_subscription_id: 'x', pending_approved_at: inDays(-1), pending_tier_id: 'insider', pending_cadence: 'monthly' });
    expect(text(r[0])).toContain('₹99'); expect(text(r[0])).not.toContain('₹499');
  });
});
