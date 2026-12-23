'use strict';
// What a tier promises, who gets it, and whether it may be sold at all.
const { cleanBenefits, entitlementsOf, canSell, ENTITLEMENTS } = require('../../../lib/membershipBenefits');

const b = (text, o) => ({ text, status: 'active', ...o });
const tier = (id, price, benefits, o) => ({ id, type: price ? 'paid' : 'free', price_inr: price || null, status: 'live', benefits, ...o });
const explorer = tier('ex', 0, [b('Public discussions')]);
const insider = tier('in', 99, [b('Exclusive articles', { key: 'newsletter_insider' }), b('Resource library', { status: 'coming', key: 'resource_vault_basic' })]);
const pro = tier('pro', 499, [b('Monthly workshop', { key: 'monthly_workshop' })]);
const inner = tier('ic', 999, [b('Mastermind', { status: 'coming', key: 'monthly_mastermind' })]);
const all = [inner, explorer, pro, insider]; // stored order must not matter

describe('cleanBenefits', () => {
  test('keeps the four fields, trims, and defaults to coming: a promise is never active by accident', () => {
    expect(cleanBenefits([{ text: '  Workshop ', note: ' One a month ', key: 'monthly_workshop', evil: 1 }]))
      .toEqual({ benefits: [{ text: 'Workshop', status: 'coming', note: 'One a month', key: 'monthly_workshop' }] });
  });
  test.each([
    ['not a list', 'x'], ['empty text', [{ text: ' ' }]], ['unknown status', [{ text: 'a', status: 'soon' }]],
    ['unknown entitlement', [{ text: 'a', key: 'made_up' }]], ['inherited object key', [{ text: 'a', key: 'constructor' }]],
    ['too many', Array.from({ length: 31 }, () => ({ text: 'a' }))],
  ])('refuses %s', (_n, input) => expect(cleanBenefits(input).error).toBeTruthy());
});

describe('entitlementsOf', () => {
  test('every known key is answered, true or false', () => {
    expect(Object.keys(entitlementsOf(all, 'pro')).sort()).toEqual(Object.keys(ENTITLEMENTS).sort());
  });
  test('a tier has its own and everything below it, but nothing above', () => {
    expect(entitlementsOf(all, 'pro')).toMatchObject({ newsletter_insider: true, monthly_workshop: true, monthly_mastermind: false });
    expect(entitlementsOf(all, 'in')).toMatchObject({ newsletter_insider: true, monthly_workshop: false });
  });
  test('a coming benefit gives nothing yet', () => expect(entitlementsOf(all, 'ic')).toMatchObject({ resource_vault_basic: false, monthly_mastermind: false, monthly_workshop: true }));
  test('no membership, or a tier that is not here: nothing', () => {
    expect(Object.values(entitlementsOf(all, null)).some(Boolean)).toBe(false);
    expect(Object.values(entitlementsOf(all, 'gone')).some(Boolean)).toBe(false);
  });
  test('an archived tier still serves the people on it, but adds nothing to others', () => {
    const old = tier('old', 299, [b('Old perk', { key: 'priority_booking' })], { status: 'archived' });
    expect(entitlementsOf([...all, old], 'old')).toMatchObject({ priority_booking: true, newsletter_insider: true });
    expect(entitlementsOf([...all, old], 'pro').priority_booking).toBe(false);
  });
  test('a draft tier adds nothing to the tiers above it', () => {
    expect(entitlementsOf([explorer, { ...insider, status: 'draft' }, pro], 'pro').newsletter_insider).toBe(false);
  });
});

describe('canSell', () => {
  test('a paid tier needs one active benefit of its own', () => {
    expect(canSell(pro)).toBe(true);
    expect(canSell(inner)).toBe(false);
  });
  test('free tiers, and hosts who only wrote text perks, are not gated', () => {
    expect(canSell(tier('x', 0, []))).toBe(true);
    expect(canSell(tier('x', 499, []))).toBe(true);
    expect(canSell({ id: 'x', type: 'paid', price_inr: 499 })).toBe(true); // column not there yet
  });
});
