'use strict';
// Upgrade money math: the price difference for the days left, nothing more. Pure function, so every edge is cheap to pin here
// rather than discovered against a real card.

const { quoteUpgrade, remainingDays, isUpgrade } = require('../../../lib/membershipProration');

const NOW = new Date('2026-11-19T12:00:00.000Z');
const inDays = (n) => new Date(NOW.getTime() + n * 24 * 3600 * 1000).toISOString();

describe('remainingDays', () => {
  test('rounds part-days up — a member paid for the whole calendar day', () => {
    expect(remainingDays(new Date(NOW.getTime() + 4 * 3600 * 1000).toISOString(), NOW)).toBe(1);
  });
  test('a past period end earns nothing', () => {
    expect(remainingDays(inDays(-3), NOW)).toBe(0);
  });
  test('missing or unparseable period end earns nothing', () => {
    expect(remainingDays(null, NOW)).toBe(0);
    expect(remainingDays('not a date', NOW)).toBe(0);
  });
  test('caps at one cycle so a bad period end cannot mint credit', () => {
    expect(remainingDays(inDays(400), NOW)).toBe(30);
  });
});

describe('quoteUpgrade: the difference for the days left', () => {
  const q = (cur, next, days, cycleDays = 30) => quoteUpgrade({ currentPriceInr: cur, newPriceInr: next, periodEndIso: inDays(days), now: NOW, cycleDays });
  test.each([
    [99, 499, 30, 400], [99, 499, 15, 200], [99, 499, 1, 13.33], [499, 999, 6, 100],
  ])('%i to %i with %i days left costs %d', (cur, next, days, due) => {
    expect(q(cur, next, days)).toEqual({ dueNowInr: due, remainingDays: days });
  });
  test('yearly prorates over 365 days', () => expect(q(990, 4990, 73, 365).dueNowInr).toBe(800));
  test('never below the 1 rupee Razorpay can charge', () => {
    expect(q(499, 509, 1).dueNowInr).toBe(1);
    expect(q(499, 1499, -1).dueNowInr).toBe(1);
  });
  test('a period end far in the future counts as one cycle at most', () => expect(q(499, 1499, 400).dueNowInr).toBe(1000));

  test('refuses a free target tier — free joins do not go through billing', () => {
    expect(() => quoteUpgrade({ currentPriceInr: 0, newPriceInr: 0, periodEndIso: inDays(10), now: NOW }))
      .toThrow(/newPriceInr/);
  });
});

describe('isUpgrade', () => {
  test('dearer is an upgrade, same or cheaper is not', () => {
    expect(isUpgrade(499, 1499)).toBe(true);
    expect(isUpgrade(0, 499)).toBe(true);
    expect(isUpgrade(1499, 1499)).toBe(false);
    expect(isUpgrade(1499, 499)).toBe(false);
  });
});
