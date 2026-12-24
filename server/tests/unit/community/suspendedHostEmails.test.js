'use strict';
// A host is suspended: their paying members are asked to cancel the payment themselves. At once,
// then 7, 3 and 1 days before the next payment; four at most, one a day, and never a write.
const mockHolder = {}; const mockSent = []; const mockClock = { now: 0, sendFails: false, logBroken: false };
const mockWrites = [];
jest.mock('../../../config/supabase', () => ({ supabaseAdmin: { from: (t) => mockHolder.from(t), rpc: async () => ({}) }, supabase: {} }));
jest.mock('../../../services/notificationEngine', () => ({
  // Logs like the real engine, one row per channel, failed or not.
  send: jest.fn(async (p) => {
    mockSent.push({ ...p, at: mockClock.now });
    // A log that cannot be written is swallowed there too.
    const log = (channel, destination, status) => !mockClock.logBroken && mockHolder.db.tables.notification_logs.push({ id: `n${mockSent.length}${channel}`, event_key: p.event, channel, destination, status, created_at: new Date(mockClock.now).toISOString(), payload: { dedupe_key: p.data.dedupeKey } });
    if (p.data.email) log('email', p.data.email, mockClock.sendFails ? 'failed' : 'pending');
    log('in_app', p.data.recipientUserId, 'sent');
    return { email: { attempted: !!p.data.email } };
  }),
}));
// Razorpay may be asked what a payment will take. Any other call is a fault.
const mockAmounts = {}; const mockForbidden = [];
const mockRead = (area) => new Proxy({}, { get: (_t, call) => async (id) => {
  if (call !== 'fetch' || !['subscriptions', 'plans'].includes(area)) { mockForbidden.push(`${area}.${String(call)}`); throw new Error('not a read'); }
  if (!(id in mockAmounts)) throw new Error('not found');
  return area === 'subscriptions' ? { plan_id: id } : { item: { amount: mockAmounts[id] * 100 } };
} });
jest.mock('../../../services/razorpayConfig', () => ({ getClient: async () => new Proxy({}, { get: (_t, area) => (area === 'then' ? undefined : mockRead(area)) }) }));

const fakeDb = require('../../helpers/fakeDb');
const TEMPLATES = require('../../../config/emailTemplates');
const { renderEmail } = jest.requireActual('../../../services/email/communicationEngine');
const { settings } = require('../../../services/email/emailFixtures');

const EVENT = 'MEMBERSHIP_HOST_SUSPENDED';
const ist = (text) => Date.parse(`${text}+05:30`);
const iso = (text) => new Date(ist(text)).toISOString();
let mod;
const restart = () => { jest.resetModules(); mod = require('../../../services/community/suspendedHostEmails'); };
const table = (t) => mockHolder.db.tables[t];
const sub = () => table('community_membership_subscriptions')[0];
const host = () => table('profiles')[0];
const audit = (action, after, at, over = {}) => table('admin_audit_logs').push({ id: `a${table('admin_audit_logs').length}`, action, resource_type: 'profile', resource_id: 'h1', after, created_at: iso(at), ...over });

const setup = (row = {}, suspendedAt = '2027-01-01T12:00:00') => {
  const db = fakeDb({
    profiles: [{ id: 'h1', role: 'host', is_host: true, is_banned: true, name: 'Asha Rao', username: 'asha', email: 'h@x.com', sessions_valid_after: iso(suspendedAt) },
      { id: 'm1', role: 'guest', first_name: 'Priya', email: 'p@x.com' }],
    community_membership_tiers: [{ id: 't1', name: 'Gold', type: 'paid', price_inr: 499, price_inr_yearly: 4990 }, { id: 't2', name: 'Silver', type: 'paid', price_inr: 99 }],
    community_membership_subscriptions: [{ id: 's1', member_id: 'm1', host_id: 'h1', tier_id: 't1', status: 'active', razorpay_subscription_id: 'rz1', billing_cadence: 'monthly', cancel_at_period_end: false, current_period_end: iso('2027-01-21T10:00:00'), ...row }],
    membership_charges: [], notification_logs: [], admin_audit_logs: [],
  });
  mockHolder.db = db;
  mockHolder.from = (t) => {
    const q = db.from(t);
    for (const op of ['insert', 'update', 'delete']) { const real = q[op]; q[op] = (p) => { mockWrites.push([op, t]); return real(p); }; }
    return q;
  };
};
const runAt = async (text, opts) => { mockClock.now = ist(text); jest.spyOn(Date, 'now').mockReturnValue(mockClock.now); return mod.run({ now: mockClock.now, ...opts }); };
// The hourly job, on every day of a stretch, several times a day.
const live = async (from, days, onDay = () => {}) => {
  for (let d = 0; d < days; d += 1) {
    const day = new Date(ist(`${from}T00:00:00`) + d * 864e5 + 330 * 60000).toISOString().slice(0, 10);
    await onDay(day);
    for (const h of ['12:30', '15:00', '20:00']) await runAt(`${day}T${h}:00`);
  }
};
const days = () => mockSent.map((s) => new Date(s.at + 330 * 60000).toISOString().slice(5, 10));
const render = (s) => renderEmail(TEMPLATES.find((t) => t.event_key === EVENT), { data: s.data.emailData, user: { name: s.data.name, email: s.data.email }, settings });

beforeEach(() => {
  mockSent.length = 0; mockWrites.length = 0; mockForbidden.length = 0; mockClock.sendFails = false; mockClock.logBroken = false;
  for (const k of Object.keys(mockAmounts)) delete mockAmounts[k];
  Object.assign(mockAmounts, { rz1: 499, rz2: 99 });
  jest.spyOn(console, 'error').mockImplementation(() => {});
  setup(); restart();
});
afterEach(() => {
  expect(mockWrites).toEqual([]); // no subscription, or anything else, is written
  expect(mockForbidden).toEqual([]);
  jest.restoreAllMocks();
});

test('at once, then 7, 3 and 1 days before the payment, and on no other day', async () => {
  await live('2027-01-01', 40);
  expect(days()).toEqual(['01-01', '01-14', '01-18', '01-20']);
});

test('yearly: the same four, months later', async () => {
  setup({ billing_cadence: 'annual', current_period_end: iso('2027-05-10T10:00:00') });
  await live('2027-01-01', 150);
  expect(days()).toEqual(['01-01', '05-03', '05-07', '05-09']);
});

test.each([
  [5, '2027-01-06T10:00:00', ['01-01', '01-03', '01-05']],
  [2, '2027-01-03T10:00:00', ['01-01', '01-02']],
  [1, '2027-01-02T10:00:00', ['01-01']],
  [0, '2027-01-01T18:00:00', ['01-01']],
  [7, '2027-01-08T10:00:00', ['01-01', '01-05', '01-07']],
])('next payment %i days after the suspension: past steps are skipped', async (_n, end, expected) => {
  setup({ current_period_end: iso(end) });
  await live('2027-01-01', 8);
  expect(days()).toEqual(expected);
});

test('days are counted in India, not in UTC', async () => {
  setup({ current_period_end: iso('2027-01-21T00:30:00') }); // still 20 January in UTC
  await runAt('2027-01-01T12:00:00');
  await runAt('2027-01-13T23:59:00'); expect(mockSent).toHaveLength(1);
  await runAt('2027-01-14T00:01:00'); expect(mockSent).toHaveLength(2);
});

test('the payment goes through: nothing for the next ones', async () => {
  await live('2027-01-01', 100, (day) => {
    if (day === '2027-01-21') { sub().current_period_end = iso('2027-02-21T10:00:00'); table('membership_charges').push({ id: 'c1', kind: 'subscription', razorpay_subscription_id: 'rz1', customer_total: 499, paid_at: iso('2027-01-21T10:00:00') }); }
    if (day === '2027-02-21') sub().current_period_end = iso('2027-03-21T10:00:00');
  });
  expect(days()).toEqual(['01-01', '01-14', '01-18', '01-20']);
});
test.each([['only the charge says so', true], ['only the new date says so', false]])('a skipped step is not sent for a later payment: %s', async (_n, charge) => {
  // Payment on the day after the suspension, so 7, 3 and 1 never applied to it.
  setup({ current_period_end: charge ? iso('2027-01-31T10:00:00') : iso('2027-02-02T10:00:00') });
  if (charge) table('membership_charges').push({ id: 'c1', kind: 'subscription', razorpay_subscription_id: 'rz1', customer_total: 499, paid_at: iso('2027-01-02T10:00:00') });
  await live('2027-01-24', 9);
  expect(mockSent).toHaveLength(0);
});
test('paid the day before the suspension: that is not the next payment', async () => {
  table('membership_charges').push({ id: 'c1', kind: 'subscription', razorpay_subscription_id: 'rz1', customer_total: 499, paid_at: iso('2026-12-31T10:00:00') });
  sub().current_period_end = iso('2027-01-31T10:00:00');
  await live('2027-01-01', 31);
  expect(days()).toEqual(['01-01', '01-24', '01-28', '01-30']);
});

test.each([
  ['cancelled on Meeticulous or in the payment app', () => { sub().cancel_at_period_end = true; }],
  ['ended', () => { sub().status = 'canceled'; }],
  ['the suspension is lifted', () => { host().is_banned = false; }],
])('%s: the rest are not sent', async (_n, change) => {
  await runAt('2027-01-01T12:00:00');
  change();
  await live('2027-01-02', 25);
  expect(mockSent).toHaveLength(1);
});

test('cancelled in the payment app: the webhook stops the rest', async () => {
  await runAt('2027-01-01T12:00:00');
  mockHolder.from = mockHolder.db.from; // the webhook may write
  jest.doMock('../../../services/community/membershipNotify', () => ({ cancelled: jest.fn() }));
  jest.spyOn(Date, 'now').mockReturnValue(ist('2027-01-05T12:00:00'));
  await require('../../../services/membershipBillingService').markCancelled({ id: 'rz1', notes: { kind: 'membership' } });
  jest.dontMock('../../../services/community/membershipNotify');
  expect(sub().cancel_at_period_end).toBe(true);
  await live('2027-01-05', 20);
  expect(mockSent).toHaveLength(1);
});

test.each([
  ['a cancel', () => { sub().cancel_at_period_end = true; }],
  ['a lifted suspension', () => { host().is_banned = false; }],
])('%s while the job is running is seen before the send', async (_n, change) => {
  const real = mockHolder.from;
  mockHolder.from = (t) => { if (t === 'membership_charges') change(); return real(t); };
  await runAt('2027-01-01T12:00:00');
  expect(mockSent).toHaveLength(0);
});

test.each([
  ['a free member', () => { sub().razorpay_subscription_id = null; sub().current_period_end = null; }],
  ['a member of a host who closed their own page', () => { host().is_banned = false; host().page_closed = true; }],
  ['the host as their own member', () => { sub().member_id = 'h1'; }],
  ['a membership that ran out long ago', () => { sub().current_period_end = iso('2026-12-20T10:00:00'); }],
])('%s gets nothing', async (_n, change) => {
  change();
  await live('2027-01-01', 25);
  expect(mockSent).toHaveLength(0);
});

test('a failed renewal still being retried: told once, without a date that has passed', async () => {
  setup({ status: 'past_due', current_period_end: iso('2026-12-31T10:00:00') });
  await live('2027-01-01', 1);
  expect(mockSent).toHaveLength(1);
  const { subject, html, missing } = render(mockSent[0]);
  expect(missing).toEqual([]);
  expect(subject + html + mockSent[0].data.inApp.body).not.toMatch(/31 Dec|on \./);
  expect(html).toContain('Due now');
});

test('lifted, then suspended again: a new set, but never two in one day', async () => {
  await runAt('2027-01-01T12:00:00');
  audit('user.suspend', { is_banned: true }, '2027-01-01T12:00:01');
  audit('user.suspend', { is_banned: false }, '2027-01-01T13:00:00');
  audit('user.suspend', { is_banned: true }, '2027-01-01T14:00:01');
  host().sessions_valid_after = iso('2027-01-01T14:00:00');
  await runAt('2027-01-01T14:00:05'); restart(); await runAt('2027-01-01T15:00:00');
  expect(days()).toEqual(['01-01']);
  await live('2027-01-02', 24);
  expect(days()).toEqual(['01-01', '01-02', '01-14', '01-18', '01-20']);
});
test('a second suspension weeks later: a second set of four', async () => {
  await live('2027-01-01', 15); // now + 7 days
  audit('guest.suspend', { is_banned: true, profile_ids: ['h1'] }, '2027-01-01T12:00:01', { resource_type: 'guest', resource_id: 'e:h@x.com' });
  audit('guest.suspend', { is_banned: false, profile_ids: ['h1'] }, '2027-01-15T21:00:00', { resource_type: 'guest', resource_id: 'e:h@x.com' });
  sub().current_period_end = iso('2027-02-21T10:00:00');
  host().sessions_valid_after = iso('2027-02-01T12:00:00');
  await live('2027-02-01', 30);
  expect(days()).toEqual(['01-01', '01-14', '02-01', '02-14', '02-18', '02-20']);
});
test.each([
  ['signing in, an email change or a second press of Suspend moves the session mark', () => { host().sessions_valid_after = iso('2027-01-04T12:00:00'); }],
  ['an admin saves the suspended host again', () => { host().sessions_valid_after = iso('2027-01-04T12:00:00'); audit('user.update', { is_banned: true }, '2027-01-04T12:00:01'); }],
])('%s: still the same suspension', async (_n, move) => {
  audit('user.update', { is_banned: true }, '2027-01-01T12:00:01');
  audit('user.update', { name: 'Asha Rao' }, '2027-01-02T12:00:00');
  await live('2027-01-01', 60, (day) => {
    if (day === '2027-01-04') move();
    if (day === '2027-01-21') sub().current_period_end = iso('2027-02-21T10:00:00');
  });
  expect(days()).toEqual(['01-01', '01-14', '01-18', '01-20']);
});

test('the session mark moves after the payment: the next payment still gets nothing', async () => {
  setup({ current_period_end: iso('2027-01-03T10:00:00') });
  audit('user.suspend', { is_banned: true }, '2027-01-01T12:00:01');
  await live('2027-01-01', 40, (day) => {
    if (day === '2027-01-03') sub().current_period_end = iso('2027-02-03T10:00:00');
    if (day === '2027-01-05') host().sessions_valid_after = iso('2027-01-05T12:00:00');
  });
  expect(days()).toEqual(['01-01', '01-02']);
});

test('run again, together, or after a restart: nothing twice', async () => {
  await Promise.all([runAt('2027-01-01T12:00:00'), runAt('2027-01-01T12:00:00', { hostIds: ['h1'] })]);
  restart(); await runAt('2027-01-01T12:05:00');
  restart(); await live('2027-01-02', 3);
  expect(mockSent).toHaveLength(1);
});
test('the log cannot be read: nothing is sent', async () => {
  const real = mockHolder.from;
  mockHolder.from = (t) => { if (t !== 'notification_logs') return real(t); const q = new Proxy({}, { get: (_t, k) => (k === 'then' ? (ok) => ok({ data: null, error: { message: 'timeout' } }) : () => q) }); return q; };
  await runAt('2027-01-01T12:00:00');
  expect(mockSent).toHaveLength(0);
  mockHolder.from = real;
  await runAt('2027-01-01T13:00:00'); // and it is not forgotten
  expect(mockSent).toHaveLength(1);
});

test.each([['the same day', '2027-01-01', 1], ['later that week', '2027-01-04', 1], ['a week later: too late', '2027-01-08', 0]])('the first email was missed; the job runs %s', async (_n, day, count) => {
  await runAt(`${day}T15:00:00`);
  expect(mockSent).toHaveLength(count);
});
test('missed, and a later step has taken its place', async () => {
  setup({ current_period_end: iso('2027-01-10T10:00:00') });
  await live('2027-01-03', 3);
  expect(days()).toEqual(['01-03']); // the 7-day one; the first is not sent on the 4th
});
test('the provider refused the first one: tried again the next day, not every hour', async () => {
  mockClock.sendFails = true;
  await live('2027-01-01', 1);
  expect(mockSent).toHaveLength(1);
  mockClock.sendFails = false; restart();
  await live('2027-01-02', 5);
  expect(days()).toEqual(['01-01', '01-02']);
});

test('more members than one page: everyone, once', async () => {
  const [row] = table('community_membership_subscriptions');
  for (let i = 0; i < 450; i += 1) {
    table('profiles').push({ id: `x${i}`, first_name: 'A', email: `x${i}@x.com` });
    table('community_membership_subscriptions').push({ ...row, id: `z${String(i).padStart(4, '0')}`, member_id: `x${i}`, razorpay_subscription_id: `r${i}` });
  }
  await runAt('2027-01-01T12:00:00');
  expect(new Set(mockSent.map((s) => s.data.email)).size).toBe(451);
  expect(mockSent).toHaveLength(451);
});
test('one member failing does not stop the others', async () => {
  table('community_membership_subscriptions').unshift({ ...sub(), id: 's0', member_id: 'm0', tier_id: 't1' });
  table('profiles').push({ id: 'm0', first_name: 'Bad', get email() { throw new Error('broken row'); } });
  await runAt('2027-01-01T12:00:00');
  expect(mockSent.map((s) => s.data.email)).toEqual(['p@x.com']);
});
test('no email address: the bell only', async () => {
  table('profiles')[1].email = null;
  await live('2027-01-01', 1);
  expect(mockSent).toHaveLength(1);
  expect(mockSent[0].data.email).toBeFalsy();
  expect(mockSent[0].data.inApp).toMatchObject({ link: '/user/memberships/asha', dedupeKey: expect.stringContaining('s1') });
});

describe('the log cannot be written', () => {
  const second = () => {
    table('profiles').push({ id: 'm2', first_name: 'Ravi', email: 'r@x.com' });
    table('community_membership_subscriptions').push({ ...sub(), id: 's2', member_id: 'm2' });
  };
  const other = (day) => table('notification_logs').push({ id: `o${day}`, event_key: 'BOOKING_CONFIRMED_CUSTOMER', channel: 'email', status: 'sent', created_at: iso(`${day}T12:00:00`), payload: {} });
  const to = (email) => mockSent.filter((s) => s.data.email === email).length;

  test('one member is told, then nobody, on any later day; it says so', async () => {
    second(); mockClock.logBroken = true;
    await live('2027-01-01', 25);
    expect(mockSent).toHaveLength(1);
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('[suspended-host-emails]'), expect.stringMatching(/log/));
  });
  test('two runs at once: at most one member each', async () => {
    second(); mockClock.logBroken = true;
    await Promise.all([runAt('2027-01-01T12:00:00'), runAt('2027-01-01T12:00:00')]);
    await live('2027-01-02', 10);
    expect(mockSent.length).toBeLessThanOrEqual(2);
    expect(to('p@x.com')).toBeLessThanOrEqual(1);
  });
  test('it works again: the rest are told, and what was sent is not repeated', async () => {
    second(); mockClock.logBroken = true;
    await live('2027-01-01', 2);
    mockClock.logBroken = false; other('2027-01-03');
    await live('2027-01-03', 22);
    expect([to('p@x.com'), to('r@x.com')]).toEqual([4, 4]);
  });
  test('it keeps losing only our rows: still four at most', async () => {
    second(); mockClock.logBroken = true;
    await live('2027-01-01', 25, other);
    expect(to('p@x.com')).toBeLessThanOrEqual(4); expect(to('r@x.com')).toBeLessThanOrEqual(4);
    expect(mockSent.length).toBeGreaterThan(2);
  });
  test('a lost row after a failed send does not open the step again and again', async () => {
    mockClock.sendFails = true; await runAt('2027-01-01T12:00:00');
    mockClock.sendFails = false; mockClock.logBroken = true;
    await live('2027-01-02', 5, other);
    expect(days()).toEqual(['01-01', '01-02']);
  });
  test('email switched off for this event: the bell goes to everyone, and that is not a fault', async () => {
    second();
    require('../../../services/notificationEngine').send.mockImplementation(async (p) => { mockSent.push({ ...p, at: mockClock.now }); return { email: { attempted: false } }; });
    await live('2027-01-01', 2);
    expect(mockSent).toHaveLength(2);
    expect(console.error).not.toHaveBeenCalled();
  });
});

describe('what it says', () => {
  test('all four are the same email, with the date and the amount', async () => {
    await live('2027-01-01', 25);
    const sent = mockSent.map(render);
    expect(sent).toHaveLength(4);
    for (const r of sent) { expect(r.missing).toEqual([]); expect(r.subject).toBe(sent[0].subject); expect(r.html).toBe(sent[0].html); }
    expect(sent[0].subject).toBe('Please cancel your Gold membership payment');
    for (const t of ['21 Jan 2027', '₹499', 'Hi Priya', 'Google Pay', 'your bank', '/user/memberships/asha']) expect(sent[0].html).toContain(t);
    expect(sent[0].html).not.toMatch(/refund|violat|polic/i);
    expect(mockSent[0].data.inApp).toMatchObject({ title: 'Please cancel your Gold payment', body: "Asha Rao's account is suspended. Your next payment is on 21 Jan 2027." });
    expect(mockSent[0].data).toMatchObject({ recipientUserId: 'm1', audience: 'customer', email: 'p@x.com' });
  });
  test('the amount is what their payment really takes, even after the host changed the price', async () => {
    table('membership_charges').push({ id: 'c0', kind: 'subscription', razorpay_subscription_id: 'rz1', customer_total: 399, paid_at: iso('2026-12-21T10:00:00') });
    // The host has since raised the tier price: Razorpay still takes what was agreed.
    table('community_membership_tiers')[0].price_inr = 799; mockAmounts.rz1 = 449;
    await runAt('2027-01-01T12:00:00');
    expect(render(mockSent[0]).html).toContain('₹449');
  });
  test('Razorpay does not answer: the last charge, else no amount, never the tier price', async () => {
    delete mockAmounts.rz1; delete mockAmounts.rz2;
    table('membership_charges').push({ id: 'c0', kind: 'subscription', razorpay_subscription_id: 'rz1', customer_total: 399, paid_at: iso('2026-12-21T10:00:00') });
    await runAt('2027-01-01T12:00:00');
    expect(render(mockSent[0]).html).toContain('₹399');
    for (const change of [{}, { pending_subscription_id: 'rz2', pending_approved_at: iso('2026-12-30T10:00:00'), pending_tier_id: 't2' }]) {
      setup(change); restart(); mockSent.length = 0;
      if (change.pending_tier_id) table('membership_charges').push({ id: 'c0', kind: 'subscription', razorpay_subscription_id: 'rz1', customer_total: 399, paid_at: iso('2026-12-21T10:00:00') });
      await runAt('2027-01-01T12:00:00');
      const { html, missing } = render(mockSent[0]);
      expect(missing).toEqual([]);
      expect(html).toContain('See your payment app'); expect(html).not.toContain('₹');
    }
  });
  test('yearly: the yearly amount', async () => {
    setup({ billing_cadence: 'annual' }); mockAmounts.rz1 = 4990; await runAt('2027-01-01T12:00:00');
    expect(render(mockSent[0]).html).toContain('₹4,990');
  });
  test('an approved plan change: the plan that will be charged', async () => {
    setup({ pending_subscription_id: 'rz2', pending_approved_at: iso('2026-12-30T10:00:00'), pending_tier_id: 't2', pending_cadence: 'monthly' });
    await runAt('2027-01-01T12:00:00');
    const { subject, html } = render(mockSent[0]);
    expect(subject).toContain('Silver'); expect(html).toContain('₹99');
  });
});
