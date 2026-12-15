import { describe, test, expect } from 'vitest';
import { billingView, nextRenewal, findTierBySlug, normBilling, formatInr } from '../membershipPricing';

const inner = { id: 't1', name: 'Inner Circle', type: 'paid', price_inr: 599, price_inr_yearly: 5750 };
const backer = { id: 't2', name: 'Backer', type: 'paid', price_inr: 199, price_inr_yearly: null };
const free = { id: 't0', name: 'Friends', type: 'free', price_inr: null };

describe('normBilling', () => {
  test('only yearly is yearly', () => {
    expect(normBilling('yearly')).toBe('yearly');
    expect(normBilling('annual')).toBe('yearly');
    expect(normBilling('x')).toBe('monthly');
    expect(normBilling(undefined)).toBe('monthly');
  });
});

describe('billingView', () => {
  test('monthly shows the monthly price per month', () => {
    const v = billingView(inner, 'monthly');
    expect(v).toMatchObject({ billing: 'monthly', amount: 599, unit: '/ month', short: '₹599/mo', hasYearly: true, free: false });
  });
  test('yearly shows the yearly charge, its monthly equivalent and the saving', () => {
    const v = billingView(inner, 'yearly');
    expect(v).toMatchObject({ billing: 'yearly', amount: 5750, unit: '/ year', short: '₹5,750/yr' });
    expect(v.perMonth).toBe(479);           // floor(5750 / 12)
    expect(v.savingsInr).toBe(1438);        // 599×12 − 5750
    expect(v.savingsPct).toBe(20);          // round(1438 / 7188 × 100)
  });
  test('a tier without a yearly price falls back to monthly', () => {
    const v = billingView(backer, 'yearly');
    expect(v).toMatchObject({ billing: 'monthly', amount: 199, hasYearly: false });
  });
  test('a free tier is free, whatever the toggle says', () => {
    expect(billingView(free, 'yearly')).toMatchObject({ free: true, amount: 0, short: 'Free', hasYearly: false });
  });
  test('the most a yearly toggle advertises is what it actually saves', () => {
    expect(billingView({ ...inner, price_inr_yearly: 7000 }, 'monthly').savingsPct).toBe(3);
  });
});

describe('nextRenewal', () => {
  const from = new Date('2026-12-11T10:00:00+05:30');
  test('monthly renews a month on', () => expect(nextRenewal('monthly', from).getMonth()).toBe(0));
  test('yearly renews a year on', () => expect(nextRenewal('yearly', from).getFullYear()).toBe(2027));
  test('31 Jan monthly does not skip February', () => {
    expect(nextRenewal('monthly', new Date(2027, 0, 31)).getMonth()).toBe(1);
  });
});

describe('findTierBySlug', () => {
  const tiers = [free, inner, { ...backer, name: 'Inner Circle', id: 't3' }];
  test('matches the anchor slug of a tier name', () => expect(findTierBySlug(tiers, 'inner-circle')?.id).toBe('t1'));
  test('duplicate names get -2, like the page anchors', () => expect(findTierBySlug(tiers, 'inner-circle-2')?.id).toBe('t3'));
  test('a tier id also resolves', () => expect(findTierBySlug(tiers, 't0')?.id).toBe('t0'));
  test('unknown slug is null', () => expect(findTierBySlug(tiers, 'nope')).toBeNull());
});

// formatInr now labels host-dashboard and admin amounts too (fees, earnings,
// coupon values), so pin what those spots rely on: Indian grouping, paise kept
// as they were, and 0 / missing reading "₹0" rather than "Free".
describe('formatInr', () => {
  test('groups rupees the Indian way', () => {
    expect(formatInr(1499)).toBe('₹1,499');
    expect(formatInr(100000)).toBe('₹1,00,000');
  });
  test('keeps paise and never says Free', () => {
    expect(formatInr(978.8)).toBe('₹978.8');
    expect(formatInr(1010.25)).toBe('₹1,010.25');
    expect(formatInr(0)).toBe('₹0');
    expect(formatInr(null)).toBe('₹0');
  });
});
