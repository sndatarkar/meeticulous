/**
 * The 8 emails that did not exist before the 2026-12 redesign: what each one says, when it
 * goes out, and above all when it must NOT (twice, to the wrong person, or on a first payment).
 */
'use strict';

// Fake supabase: each table resolves to rows; .eq filters are honoured so dedupe is real.
const mockTables = {};
const mockCounts = {};
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {
    rpc: jest.fn(async () => ({ data: null, error: null })),
    from: (t) => {
      const filters = [];
      let single = false;
      const c = {};
      for (const m of ['select', 'or', 'gt', 'gte', 'lt', 'not', 'order', 'range', 'limit', 'update', 'insert']) c[m] = jest.fn(() => c);
      c.eq = (k, v) => { filters.push((r) => (k === 'payload->>dedupe_key' ? r.dedupe_key === v : r[k] === undefined || r[k] === v)); return c; };
      c.in = (k, vs) => { filters.push((r) => r[k] === undefined || vs.includes(r[k])); return c; };
      c.maybeSingle = () => { single = true; return c; };
      c.single = c.maybeSingle;
      c.then = (res, rej) => {
        const rows = (mockTables[t] || []).filter((r) => filters.every((f) => f(r)));
        return Promise.resolve({ data: single ? rows[0] || null : rows, count: mockCounts[t] ?? rows.length, error: null }).then(res, rej);
      };
      return c;
    },
  },
  supabase: {},
}));
const mockSent = [];
jest.mock('../../services/notificationEngine', () => ({
  // Logs like the real engine does, so alreadyNotified sees earlier sends.
  send: jest.fn(async (p) => {
    mockSent.push(p);
    if (p.data.email) (mockTables.notification_logs = mockTables.notification_logs || []).push({ id: 'n', event_key: p.event, destination: p.data.email, dedupe_key: p.data.dedupeKey });
    return {};
  }),
}));
jest.mock('../../utils/inAppNotify', () => ({ inAppNotify: jest.fn() }));
jest.mock('../../utils/manageBookingToken', () => ({ sign: () => 'TKN' }));
jest.mock('../../services/razorpaySubscriptions', () => ({ planStillExists: jest.fn(), createSubscription: jest.fn(), cancelSubscription: jest.fn() }));
jest.mock('../../services/razorpayConfig', () => ({ getClient: jest.fn() }));
jest.mock('../../services/membershipCharges', () => ({ recordSubscriptionCharge: jest.fn(), recordUpgradeCharge: jest.fn() }));

const TEMPLATES = require('../../config/emailTemplates');
const { readDesign } = require('../../services/email/emailShells');
const { renderEmail, isMarketing } = jest.requireActual('../../services/email/communicationEngine');
const { settings, user, data: fixtures } = require('../../services/email/emailFixtures');
const { EMAIL_ONLY_EVENTS } = require('../../services/email/templateSync');
const { inAppNotify } = require('../../utils/inAppNotify');
const membershipNotify = require('../../services/community/membershipNotify');
const { onCollaboratorsAdded } = require('../../services/community/notify');
const billing = require('../../services/membershipBillingService');
const { sendPaymentFailed } = require('../../services/abandonedRecovery');
const { sendCourseEnrolled } = require('../../services/courseEmails');

const NEW = {
  BOOKING_PAYMENT_FAILED_CUSTOMER: ['transactional', false],
  HOST_PAGE_READY: ['lifecycle', false],
  COURSE_ENROLLED: ['lifecycle', false],
  MEMBERSHIP_NEW_POST: ['community', true],
  MEMBERSHIP_NEW_MEMBER: ['community', true],
  MEMBERSHIP_RENEWED: ['community', false],
  MEMBERSHIP_PAYMENT_FAILED: ['transactional', false],
  COMMUNITY_COLLABORATOR_ADDED: ['community', true],
  MEMBERSHIP_HOST_SUSPENDED: ['transactional', false],
};
const tpl = (key) => TEMPLATES.find((t) => t.event_key === key);
const render = (key, data = {}, u = user) => renderEmail(tpl(key), { data: { ...fixtures, ...data }, user: u, settings });
// What a trigger really sent, rendered with ONLY the data it passed: catches a missing field.
const renderSent = (s) => renderEmail(tpl(s.event), { data: { unsubscribe_token: 't', ...s.data.emailData }, user: s.data.emailUser || { name: s.data.name, email: s.data.email }, settings });
const flush = async () => { for (let i = 0; i < 8; i += 1) await new Promise((r) => setImmediate(r)); };
const emails = (event) => mockSent.filter((s) => s.event === event && s.data.email);

let n = 0;
const uid = (p) => `${p}${(n += 1)}`; // fresh ids: the once-only guard remembers keys between tests

beforeEach(() => {
  jest.clearAllMocks();
  mockSent.length = 0;
  for (const o of [mockTables, mockCounts]) for (const k of Object.keys(o)) delete o[k];
});

describe.each(Object.entries(NEW))('%s', (key, [family, marketing]) => {
  test('uses its approved family, is registered, and is safe to send', () => {
    expect(readDesign(tpl(key).html_content).opts.family).toBe(family);
    expect(isMarketing(key)).toBe(marketing);
    expect(EMAIL_ONLY_EVENTS.map(([k]) => k)).toContain(key);
    const { subject, html, missing } = render(key);
    expect(missing).toEqual([]);
    expect(subject + html).not.toMatch(/\{\{|\}\}|undefined|href="#"|<svg|—/);
    expect((html.match(/>Unsubscribe</g) || []).length).toBe(marketing ? 1 : 0);
    if (family === 'transactional') expect(html).not.toContain('em-mascot');
  });
});

test('no sample numbers from the designs: no stamps, perks count or lesson count', () => {
  for (const key of Object.keys(NEW)) expect(render(key).html).not.toMatch(/\d\/\d perks|VIP PASS|&#9733;|\d+ lessons|saves automatically/);
});

describe('payment failed (guest)', () => {
  const setup = (o = {}) => {
    const id = uid('b');
    mockTables.bookings = [{ id, status: 'pending', payment_status: 'unpaid', razorpay_order_id: 'order_1', guest_email: 'g@x.com', guest_name: 'Naman Acharya', scheduled_at: '2026-12-18T05:30:00Z', service_id: 's1', host_id: 'h1', ...o }];
    mockTables.services = [{ title: 'Career chat' }];
    mockTables.profiles = [{ name: 'Aastha Rao' }];
    return id;
  };
  const pay = { order_id: 'order_1', amount: 149900, error_description: 'The UPI request <timed out>' };

  test('sends the amount, reason and retry link', async () => {
    const id = setup();
    await sendPaymentFailed({ bookingId: id, payment: pay });
    const [s] = emails('BOOKING_PAYMENT_FAILED_CUSTOMER');
    expect(s.data).toMatchObject({ email: 'g@x.com', bookingId: id });
    const { subject, html, missing } = renderSent(s);
    expect(missing).toEqual([]);
    expect(subject).toContain('₹1,499');
    expect(html).toContain('/manage-booking/TKN');
    expect(html).toContain('The UPI request &lt;timed out&gt;');
  });

  test('two failed tries on one booking → one email', async () => {
    const id = setup();
    await Promise.all([sendPaymentFailed({ bookingId: id, payment: pay }), sendPaymentFailed({ bookingId: id, payment: pay })]);
    expect(emails('BOOKING_PAYMENT_FAILED_CUSTOMER')).toHaveLength(1);
  });

  test('already emailed before a restart → nothing', async () => {
    const id = setup();
    mockTables.email_logs = [{ id: 'l', event_key: 'BOOKING_PAYMENT_FAILED_CUSTOMER', booking_id: id }];
    await sendPaymentFailed({ bookingId: id, payment: pay });
    expect(mockSent).toHaveLength(0);
  });

  test.each([
    ['already paid', { payment_status: 'paid' }],
    ['already released', { status: 'cancelled' }],
    ['a payment for a different order', { razorpay_order_id: 'order_2' }],
    ['no email address', { guest_email: null }],
  ])('%s → nothing', async (_n, o) => {
    await sendPaymentFailed({ bookingId: setup(o), payment: pay });
    expect(mockSent).toHaveLength(0);
  });

  test('no reason given → no empty reason line', () => {
    expect(render('BOOKING_PAYMENT_FAILED_CUSTOMER', { reason: '' }).html).not.toContain('payment company');
  });
});

describe('course enrolment (buyer)', () => {
  const course = { id: 'c1', title: 'Pricing basics', slug: 'pricing-basics', delivery_mode: 'hosted', profiles: { name: 'Aastha Rao', username: 'aastha' } };
  test('paid: says what was paid and links to the course', async () => {
    mockTables.courses = [course];
    await sendCourseEnrolled({ courseId: 'c1', email: 'b@x.com', name: 'Naman Acharya', buyerId: 'u1', amountInr: 999 });
    const { subject, html, missing } = renderSent(mockSent[0]);
    expect(missing).toEqual([]);
    expect(subject).toContain('Pricing basics');
    expect(html).toContain('₹999');
    expect(html).toContain('/aastha/courses/pricing-basics/enrolled');
    expect(html).not.toContain('shares the folder');
  });
  test('free, and shared as a folder: says Free and that the host shares it', async () => {
    mockTables.courses = [{ ...course, delivery_mode: 'online' }];
    await sendCourseEnrolled({ courseId: 'c1', email: 'b@x.com', name: 'Naman', buyerId: 'u1', amountInr: 0 });
    const { html } = renderSent(mockSent[0]);
    expect(html).toContain('>Free<');
    expect(html).not.toContain('₹');
    expect(html).toContain('shares the folder');
  });
  test('with a number: the same message on WhatsApp, template values in order', async () => {
    mockTables.courses = [course];
    await sendCourseEnrolled({ courseId: 'c1', email: 'b@x.com', phone: '+919876543210', name: 'Naman', buyerId: 'u1', amountInr: 999 });
    expect(mockSent[0].event).toBe('COURSE_ENROLLED');
    expect(mockSent[0].data.phone).toBe('+919876543210');
    expect(mockSent[0].data.templateParams).toEqual([
      'Naman', 'Pricing basics', 'Aastha Rao', expect.stringContaining('999'), expect.stringMatching(/\/aastha\/courses\/pricing-basics\/enrolled$/),
    ]);
  });
  test.each([['closed their page', { page_closed: true }], ['was suspended', { role: 'host', is_banned: true }]])('the host %s meanwhile: links to the buyer’s own courses, which asks them to sign in', async (_n, state) => {
    const hostPage = require('../../services/hostPage');
    mockTables.courses = [course];
    mockTables.profiles = [{ id: 'h', username: 'aastha', ...state }];
    hostPage.clear();
    await sendCourseEnrolled({ courseId: 'c1', email: 'b@x.com', name: 'Naman', amountInr: 0 });
    hostPage.clear();
    expect(mockSent[0].data.emailData.course_url).toMatch(/\/user\/courses$/);
    expect(mockSent[0].data.templateParams[4]).toMatch(/\/user\/courses$/);
  });
  test('without a number, no phone goes to the engine', async () => {
    mockTables.courses = [course];
    await sendCourseEnrolled({ courseId: 'c1', email: 'b@x.com', name: 'Naman', amountInr: 0 });
    expect(mockSent[0].data.phone).toBeUndefined();
    expect(mockSent[0].data.templateParams[3]).toBe('Free');
  });
  test('no email, or course gone → nothing, never throws', async () => {
    await sendCourseEnrolled({ courseId: 'c1', email: null });
    await sendCourseEnrolled({ courseId: 'c1', email: 'b@x.com' });
    expect(mockSent).toHaveLength(0);
  });
});

describe('memberships', () => {
  const people = () => {
    const hostId = uid('host'); const memberId = uid('member');
    mockTables.profiles = [
      { id: hostId, name: 'Aastha Rao', username: 'aastha', is_host: true, email: 'host@x.com' },
      { id: memberId, first_name: 'Naman', name: 'Naman Acharya', is_host: false, email: 'member@x.com' },
    ];
    mockTables.community_membership_tiers = [{ id: 't1', name: 'Inner Circle', type: 'paid', price_inr: 599, price_inr_yearly: 5999 }];
    return { hostId, memberId, tierId: 't1' };
  };

  test('new member → the host, once, with the real count and price', async () => {
    const p = people();
    mockCounts.community_membership_subscriptions = 18;
    membershipNotify.newMember({ ...p, joinKey: 'sub_a' });
    membershipNotify.newMember({ ...p, joinKey: 'sub_a' });
    await flush();
    expect(emails('MEMBERSHIP_NEW_MEMBER')).toHaveLength(1);
    const s = emails('MEMBERSHIP_NEW_MEMBER')[0];
    expect(s.data.email).toBe('host@x.com');
    const { subject, html, missing } = renderSent(s);
    expect(missing).toEqual([]);
    expect(subject).toBe('Naman picked up your Inner Circle pass');
    expect(html).toContain('You now have 18 members');
    expect(html).toContain('₹599/month');
    expect(subject + html).not.toContain('Acharya'); // a guest is shown by first name only
  });

  test('first member and free tier read correctly', async () => {
    const p = people();
    mockTables.community_membership_tiers = [{ id: 't1', name: 'Friends', type: 'free', price_inr: null }];
    mockCounts.community_membership_subscriptions = 1;
    membershipNotify.newMember({ ...p, joinKey: 'row_1' });
    await flush();
    const { html } = renderSent(emails('MEMBERSHIP_NEW_MEMBER')[0]);
    expect(html).toContain('This is your first member');
    expect(html).toContain('>Free<');
  });

  describe('renewal', () => {
    const end = 1893456000; // seconds
    const rzpSub = (p, o = {}) => ({ id: uid('sub_'), current_end: end, notes: { kind: 'membership', member_id: p.memberId, host_id: p.hostId, tier_id: 't1' }, ...o });
    const existing = (s, iso) => { mockTables.community_membership_subscriptions = [{ id: 'row', razorpay_subscription_id: s.id, current_period_end: iso, started_at: '2026-09-03T00:00:00Z' }]; };

    test('first payment confirmed twice by Razorpay → no "renewed"', async () => {
      const p = people(); const s = rzpSub(p);
      existing(s, new Date(end * 1000).toISOString());
      await billing.activateFromSubscription({ rzpSub: s });
      await flush();
      expect(mockSent.filter((x) => x.event === 'MEMBERSHIP_RENEWED')).toHaveLength(0);
    });

    test('a later charge → one email with the amount charged and next date', async () => {
      const p = people(); const s = rzpSub(p);
      existing(s, new Date((end - 30 * 86400) * 1000).toISOString());
      await billing.activateFromSubscription({ rzpSub: s, rzpPayment: { amount: 49900 } });
      await billing.activateFromSubscription({ rzpSub: s, rzpPayment: { amount: 49900 } });
      await flush();
      expect(emails('MEMBERSHIP_RENEWED')).toHaveLength(1);
      const { html, missing } = renderSent(emails('MEMBERSHIP_RENEWED')[0]);
      expect(missing).toEqual([]);
      expect(html).toContain('₹499');
      expect(html).not.toContain('₹599'); // what was charged, not today's list price
      expect(html).toMatch(/1 Jan 2030/);
      expect(html).toMatch(/Member since Sept? 2026/);
    });

    test('failed charge: one email while retrying, one when it stops, then quiet', async () => {
      const p = people(); const s = rzpSub(p);
      // Relative to now so the 3-day grace window stays in the future on any clock.
      const periodEnd = new Date(Date.now() + 2 * 24 * 3600 * 1000);
      const expectedGraceDay = new Date(periodEnd.getTime() + 3 * 24 * 3600 * 1000)
        .toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' });
      mockTables.community_membership_subscriptions = [{ id: 'row', razorpay_subscription_id: s.id, host_id: p.hostId, tier_id: 't1', current_period_end: periodEnd.toISOString() }];
      for (const status of ['pending', 'pending', 'halted', 'halted']) await billing.markHalted({ ...s, status });
      await flush();
      const sent = emails('MEMBERSHIP_PAYMENT_FAILED');
      expect(sent).toHaveLength(2);
      const [first, last] = sent.map(renderSent);
      expect(first.missing.concat(last.missing)).toEqual([]);
      expect(first.html).toContain('try again automatically');
      expect(last.html).not.toContain('try again automatically');
      expect(first.html).toContain(expectedGraceDay); // period end + 3 days of grace
      expect(sent[0].data.email).toBe('member@x.com');
    });
  });

  describe('new members-only post', () => {
    const setup = () => {
      const p = people();
      mockTables.community_membership_subscriptions = [{ member_id: p.memberId, tier: { type: 'paid', price_inr: 599 } }];
      return { p, post: (id) => ({ id, audience: 'tier', audience_tier_id: 't1', author_id: p.hostId, kind: 'post', slug: `s-${id}`, title: 'Salary scripts', body: 'x'.repeat(900) }) };
    };
    test('three posts in a day → three bells, one email', async () => {
      const { post } = setup();
      for (const id of ['p1', 'p2', 'p3']) await membershipNotify.newPost(post(id));
      await flush();
      expect(mockSent.filter((s) => s.data.inApp)).toHaveLength(3);
      expect(emails('MEMBERSHIP_NEW_POST')).toHaveLength(1);
      const { subject, html, missing } = renderSent(emails('MEMBERSHIP_NEW_POST')[0]);
      expect(missing).toEqual([]);
      expect(subject).toBe('Aastha Rao posted for Inner Circle members');
      expect(html).toContain('/community/p/s-p1');
      expect(html).not.toContain('x'.repeat(300)); // a taste, not the whole paid post
    });
    test('the host is suspended: no email and no bell', async () => {
      const hostPage = require('../../services/hostPage');
      const { post } = setup();
      Object.assign(mockTables.profiles[0], { is_banned: true });
      hostPage.clear();
      await membershipNotify.newPost(post('p8'));
      await flush();
      hostPage.clear();
      expect(mockSent).toHaveLength(0);
    });
    test('a member below the tier gets neither', async () => {
      const { p, post } = setup();
      mockTables.community_membership_subscriptions = [{ member_id: p.memberId, tier: { type: 'free', price_inr: null } }];
      await membershipNotify.newPost(post('p9'));
      await flush();
      expect(mockSent).toHaveLength(0);
    });
  });
});

describe('added as co-author', () => {
  const item = { id: 'P1', slug: 'playbook', kind: 'thread', title: 'Paid intro calls', body: 'Real numbers from my sessions.', author_id: 'A' };
  const prof = (id, o = {}) => ({ id, is_host: true, is_banned: false, name: `Host ${id}`, username: id, email: `${id}@x.com`, ...o });

  test('bell and email to each co-author', async () => {
    mockTables.profiles = [prof('A'), prof('C1'), prof('C2')];
    await onCollaboratorsAdded({ item, collaboratorIds: ['C1', 'C2'], actorId: 'A' });
    expect(inAppNotify.mock.calls.map(([c]) => [c.userId, c.type, c.dedupeKey])).toEqual([
      ['C1', 'COMMUNITY_COLLABORATOR_ADDED', 'collab:P1:C1'], ['C2', 'COMMUNITY_COLLABORATOR_ADDED', 'collab:P1:C2'],
    ]);
    const { subject, html, missing } = renderSent(mockSent[0]);
    expect(missing).toEqual([]);
    expect(subject).toBe('Host A added you as a co-author');
    expect(html).toContain('/community/t/playbook');
    expect(html).toContain('Paid intro calls');
  });

  test('community email switched off by the person → bell only', async () => {
    mockTables.profiles = [prof('A'), prof('C1')];
    mockTables.community_members = [{ user_id: 'C1', email_replies: false }];
    await onCollaboratorsAdded({ item, collaboratorIds: ['C1'], actorId: 'A' });
    expect(inAppNotify).toHaveBeenCalledTimes(1);
    expect(mockSent).toHaveLength(0);
  });
});

describe('booking page ready (host)', () => {
  const { markComplete } = require('../../controllers/vendorOnboardingController');
  const host = (o = {}) => [{ id: uid('v'), plan: 'starter', primary_category: 'coaching', name: 'Aastha Rao', username: 'aastha', email: 'host@x.com', onboarding_completed: false, ...o }];

  test('first time: links the live page and names the service', async () => {
    mockTables.profiles = host(); mockTables.services = [{ title: 'Career chat' }];
    await markComplete(mockTables.profiles[0].id);
    await flush();
    const { html, missing } = renderSent(emails('HOST_PAGE_READY')[0]);
    expect(missing).toEqual([]);
    expect(html).toContain('meeticulous.com/aastha');
    expect(html).toContain('Career chat');
  });
  test('no service yet → does not claim guests can book one', () => {
    const { html } = render('HOST_PAGE_READY', { service_name: '' });
    expect(html).toContain('Add a service');
  });
  test('pressing the button again later → no second email', async () => {
    mockTables.profiles = host({ onboarding_completed: true });
    await markComplete(mockTables.profiles[0].id);
    await flush();
    expect(mockSent).toHaveLength(0);
  });
});
