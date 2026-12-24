'use strict';
// The two tools only the free-talking Tithi has, in the signed-in Help chat.
const mockUpcoming = jest.fn();
jest.mock('../../services/supportContextService', () => ({ upcomingBookings: (...a) => mockUpcoming(...a) }));
jest.mock('../../services/supportActions', () => ({}));
const mockLimit = jest.fn();
jest.mock('../../services/planService', () => ({ getLimit: (...a) => mockLimit(...a), resolveVendorPlan: (p) => (p.plan_expires_at && new Date(p.plan_expires_at) < new Date() ? 'free' : p.plan) }));
const bt = require('../../services/bot/botTools');

const host = { kind: 'host', profile: { plan: 'premium' } };
const identity = { userId: 'u1', guestPhone: null, isHost: true };

test('the old tool loop does not see them, so switching free talk off changes nothing', () => {
  const names = (o) => bt.toolSpecsFor(host, o).map((t) => t.name);
  expect(names()).not.toContain('list_bookings');
  expect(names({ freeTalk: true })).toEqual(expect.arrayContaining(['list_bookings', 'check_page_access', 'get_plan_status']));
  expect(bt.toolSpecsFor({ kind: 'guest' }, { freeTalk: true }).map((t) => t.name)).not.toContain('check_page_access');
});

test('list_bookings: soonest first, India time, for this person only', async () => {
  mockUpcoming.mockResolvedValue([
    { service: 'Yoga', when: '2026-12-28T09:30:00Z', status: 'confirmed', payment_status: 'paid' },
    { service: null, when: '2026-12-29T03:00:00Z', status: 'pending', payment_status: null },
  ]);
  const out = await bt.runTool('list_bookings', host, identity, {});
  expect(mockUpcoming).toHaveBeenCalledWith({ userId: 'u1', phone: null, isHost: true });
  expect(out).toMatch(/1\..*28 Dec.*3:00\s?pm.*Yoga.*confirmed.*paid/i);
  expect(out).toMatch(/2\..*29 Dec.*8:30\s?am/i);
});

test('list_bookings: none, no identity, and a failed look-up are told apart', async () => {
  mockUpcoming.mockResolvedValueOnce([]);
  expect(await bt.runTool('list_bookings', host, identity, {})).toMatch(/no upcoming bookings/i);
  expect(await bt.runTool('list_bookings', host, null, {})).toBe(bt.NO_IDENTITY);
  mockUpcoming.mockResolvedValueOnce(null);
  expect(await bt.runTool('list_bookings', host, identity, {})).toMatch(/could not/i);
});

describe('check_page_access', () => {
  const check = (page, ctx = host) => bt.runTool('check_page_access', ctx, identity, { page });
  test('a Pro page on Starter: says so', async () => {
    mockLimit.mockResolvedValue(0);
    expect(await check('Audience', { kind: 'host', profile: { plan: 'free' } })).toMatch(/Pro feature[\s\S]*not include/i);
    expect(mockLimit).toHaveBeenCalledWith('free', 'insights');
  });
  test('an expired Pro plan counts as Starter', async () => {
    mockLimit.mockImplementation(async (plan) => (plan === 'free' ? 0 : -1));
    expect(await check('the demand page', { kind: 'host', profile: { plan: 'premium', planExpiresAt: '2020-01-01' } })).toMatch(/not include/i);
  });
  test('a Pro page on Pro: open, so a problem is ours to look at', async () => {
    mockLimit.mockResolvedValue(-1);
    expect(await check('audience')).toMatch(/should open[\s\S]*hand_to_person/i);
  });
  test('open to everyone, and unknown', async () => {
    expect(await check('Bookings')).toMatch(/every plan/i);
    expect(await check('Reports')).toMatch(/do not know a page/i);
  });
});
