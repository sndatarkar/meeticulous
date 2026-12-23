/**
 * Server → PostHog: a person is identified only when THEY allowed Analytics. Everyone
 * else is counted without any id, so totals stay complete (founder, 2026-12-23).
 */
const ENV = { ...process.env };
const mockCapture = jest.fn();
jest.mock('posthog-node', () => ({ PostHog: jest.fn(() => ({ capture: mockCapture, on: jest.fn(), shutdown: jest.fn() })) }));

let posthog, trackServer, context;
beforeEach(() => {
  jest.resetModules(); mockCapture.mockClear();
  Object.assign(process.env, { NODE_ENV: 'production', POSTHOG_PROJECT_TOKEN: 'phc_x', SUPER_ADMIN_JWT_SECRET: 's' });
  posthog = require('../../utils/posthog');
  context = require('../../lib/requestContext');
  ({ trackServer } = require('../../utils/trackServer'));
});
afterEach(() => { process.env = { ...ENV }; });

const request = (flags, userId) => ({ headers: { cookie: flags ? `mt_consent=${flags}` : '' }, user: userId ? { id: userId } : undefined });
const during = (req, fn) => context.middleware(req, {}, fn);
const last = () => mockCapture.mock.calls.at(-1)[0];
const PAID = { booking_id: 'b1', host_id: 'h1', razorpay_payment_id: 'pay_1', amount: 500, currency: 'INR', source: 'webhook' };

const expectAnonymous = () => {
  const e = last();
  expect(e.properties).toEqual({ amount: 500, currency: 'INR', source: 'webhook', anonymous: true, $process_person_profile: false });
  expect(e.distinctId).toMatch(/^anon_[0-9a-f-]{36}$/);
};

test('allowed Analytics → identified, as before', () => {
  during(request('a1m0', 'u1'), () => posthog.capture('u1', 'booking_paid', PAID));
  expect(last()).toEqual({ distinctId: 'u1', event: 'booking_paid', properties: PAID });
});

test.each([['refused', 'a0m1'], ['no choice', ''], ['junk', 'yes']])('%s → counted, no person, booking or payment id', (_n, flags) => {
  during(request(flags, 'u1'), () => posthog.capture('u1', 'booking_paid', PAID));
  expectAnonymous();
});

test('no request at all (webhook worker, cron) → counted without identity', () => {
  posthog.capture('u1', 'booking_paid', PAID);
  expectAnonymous();
});

test("one person's yes never identifies another: a guest's request, the host's event", () => {
  during(request('a1m1', 'guest-1'), () => posthog.capture('host-1', 'host_first_booking', PAID));
  expectAnonymous();
});

test('two anonymous events do not share an id', () => {
  posthog.capture('u1', 'x', {}); const a = last().distinctId;
  posthog.capture('u1', 'x', {});
  expect(last().distinctId).not.toBe(a);
});

test('consent handed over with the event counts (guest booking, saved at checkout, Google sign-in)', () => {
  trackServer('g_1', 'booking_paid', PAID, { req: request('a1m0') });
  expect(last().distinctId).toBe('g_1');
  trackServer('u1', 'subscription_purchased', PAID, { consent: 'a1m1' });
  expect(last().distinctId).toBe('u1');
  trackServer('u1', 'subscription_purchased', PAID, { consent: 'a0m1' });
  expectAnonymous();
});

test('the choice survives async work started by the request', async () => {
  await new Promise((done) => during(request('a1m0', 'u1'), async () => {
    await new Promise((r) => setImmediate(r));
    posthog.capture('u1', 'service_published', {}); done();
  }));
  expect(last().distinctId).toBe('u1');
});

test('free text is never in an anonymous event', () => {
  posthog.capture('u1', 'payment_failed', { kind: 'booking', reason: 'Card of Asha declined', booking_id: 'b1' });
  expect(last().properties).toEqual({ kind: 'booking', anonymous: true, $process_person_profile: false });
});
