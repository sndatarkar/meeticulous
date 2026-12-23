import { describe, test, expect } from 'vitest';
import { isLive, subPass, passFolders } from '../passFolders';

const paidTier = { name: 'Pro', type: 'paid', price_inr: 499, price_inr_yearly: 4990 };
const freeTier = { name: 'Friends', type: 'free', price_inr: null };
let n = 0;
const sub = (o) => {
  n += 1;
  return {
    id: `s${n}`, host_id: `h${n}`, status: 'active', paid: true, billing_cadence: 'monthly', cancel_at_period_end: false,
    started_at: '2026-11-02T00:00:00Z', current_period_end: '2027-01-11T00:00:00Z',
    host: { name: 'Shubham', username: 'snd' }, tier: paidTier, ...o,
  };
};
const free = (o) => sub({ tier: freeTier, paid: false, current_period_end: null, ...o });
const folder = (subs, id) => passFolders(subs).find((f) => f.id === id);
const ids = (subs, id) => (folder(subs, id)?.subs || []).map((s) => s.id);

describe('isLive', () => {
  test.each([['active', true], ['past_due', true], ['canceled', false], ['expired', false]])('%s → %s', (status, live) => {
    expect(isLive({ status })).toBe(live);
  });
});

describe('passFolders — which folder', () => {
  test('free, monthly (also when cadence is missing) and yearly', () => {
    const subs = [free({ id: 'f' }), sub({ id: 'm' }), sub({ id: 'm2', billing_cadence: undefined }), sub({ id: 'y', billing_cadence: 'annual' })];
    expect(ids(subs, 'free')).toEqual(['f']);
    expect(ids(subs, 'monthly')).toEqual(['m', 'm2']);
    expect(ids(subs, 'yearly')).toEqual(['y']);
  });
  test('canceled and expired → past', () => {
    expect(ids([sub({ id: 'c', status: 'canceled' }), sub({ id: 'e', status: 'expired' })], 'past')).toEqual(['c', 'e']);
  });
  test('three folders always show, past only when it holds a pass', () => {
    expect(passFolders([]).map((f) => f.id)).toEqual(['free', 'monthly', 'yearly']);
    expect(passFolders([sub({ status: 'expired' })]).map((f) => f.id)).toEqual(['free', 'monthly', 'yearly', 'past']);
  });
  test('an ended row is dropped when the same host has a live one', () => {
    const subs = [sub({ id: 'old', host_id: 'h', status: 'canceled' }), sub({ id: 'now', host_id: 'h' })];
    expect(ids(subs, 'monthly')).toEqual(['now']);
    expect(folder(subs, 'past')).toBeUndefined();
  });
  test('of several ended rows for one host only the newest stays', () => {
    const subs = [
      sub({ id: 'a', host_id: 'h', status: 'canceled', started_at: '2026-01-01T00:00:00Z' }),
      sub({ id: 'b', host_id: 'h', status: 'expired', started_at: '2026-06-01T00:00:00Z' }),
      sub({ id: 'c', host_id: 'h', status: 'canceled', started_at: '2026-03-01T00:00:00Z' }),
    ];
    expect(ids(subs, 'past')).toEqual(['b']);
  });
  test('titles and captions', () => {
    expect(passFolders([sub({ status: 'expired' })]).map((f) => [f.title, f.caption])).toEqual([
      ['Free', 'Free for as long as you stay.'],
      ['Monthly', 'Billed every month.'],
      ['Yearly', 'Billed once a year.'],
      ['Past', 'Memberships that have ended.'],
    ]);
  });
  test('a row with no tier or host still lands somewhere', () => {
    const bare = { tier: null, host: null };
    const subs = [sub({ ...bare, id: 'y', billing_cadence: 'annual' }), sub({ ...bare, id: 'm' }), sub({ ...bare, id: 'f', paid: false }), sub({ ...bare, id: 'p', status: 'expired' })];
    expect(ids(subs, 'yearly')).toEqual(['y']);
    expect(ids(subs, 'monthly')).toEqual(['m']);
    expect(ids(subs, 'free')).toEqual(['f']);
    expect(ids(subs, 'past')).toEqual(['p']);
  });
});

describe('passFolders — badge', () => {
  const badge = (subs, id = 'monthly') => folder(subs, id).badge;
  test('empty, free and past', () => {
    expect(badge([], 'free')).toBe('Empty');
    expect(badge([], 'monthly')).toBe('Empty');
    expect(badge([], 'yearly')).toBe('Empty');
    expect(badge([free()], 'free')).toBe('No expiry');
    expect(badge([sub({ status: 'expired' })], 'past')).toBe('Ended');
  });
  test('a failed payment comes first', () => {
    expect(badge([sub(), sub({ status: 'past_due' })])).toBe('Payment due');
    expect(badge([sub({ status: 'past_due', billing_cadence: 'annual' })], 'yearly')).toBe('Payment due');
  });
  test('next charge = earliest renewing pass', () => {
    const subs = [
      sub({ current_period_end: '2027-02-01T00:00:00Z' }),
      sub({ current_period_end: '2027-01-11T00:00:00Z' }),
      sub({ current_period_end: '2027-01-02T00:00:00Z', cancel_at_period_end: true }),
    ];
    expect(badge(subs)).toBe('Next: 11 Jan');
  });
  test('nothing renewing → the earliest end date', () => {
    const subs = [
      sub({ current_period_end: '2027-02-01T00:00:00Z', cancel_at_period_end: true }),
      sub({ current_period_end: '2027-01-11T00:00:00Z', cancel_at_period_end: true }),
    ];
    expect(badge(subs)).toBe('Ends 11 Jan');
  });
  test('no date at all → Active', () => {
    expect(badge([sub({ current_period_end: null })])).toBe('Active');
  });
  test('the date is the Indian one', () => {
    expect(badge([sub({ current_period_end: '2027-01-10T20:00:00Z' })])).toBe('Next: 11 Jan');
  });
});

describe('subPass', () => {
  test('shows what the member pays, not the price today', () => {
    expect(subPass(sub({ renewal_inr: 399 })).price).toBe('₹399/mo');
  });
  test('yearly without an own price shows the tier yearly price', () => {
    expect(subPass(sub({ billing_cadence: 'annual' })).price).toBe('₹4,990/yr');
  });
  test('free tier', () => expect(subPass(free()).price).toBe('Free'));
  test('member number and seat pass through', () => {
    const v = subPass(sub({ member_no: '0042', seat_no: 7, tier: { ...paidTier, max_members: 50 } }));
    expect(v.numberLine).toBe('No. 0042 · 11/26');
    expect(v.seat).toBe('Seat 07 of 50');
  });
  test('a short joined line, so it fits beside the price', () => {
    expect(subPass(sub()).fact).toBe('Since Nov 2026');
    expect(subPass(sub({ started_at: null })).fact).toBe('Member');
  });
  test('no tier → titled Membership', () => {
    expect(subPass(sub({ tier: null, host: null })).tierName).toBe('Membership');
  });
  test('ended early never names a future date', () => {
    expect(subPass(sub({ status: 'canceled' })).expiry).toBe('Ended');
  });
});
