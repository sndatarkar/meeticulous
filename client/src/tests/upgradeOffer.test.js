// The upgrade page must quote what checkout charges and only sell what Starter lacks.
import { describe, it, expect } from 'vitest';
import { BENEFITS, PLAN_DIFFERENCES, breakEven, chargeFor, offerFor } from '../pages/upgrade/offerModel';
import { PRO_ANNUAL_BREAKEVEN, PRO_MONTHLY_BREAKEVEN } from '../data/plans';

const PRO = { slug: 'premium', monthly_price: 168.64, annual_price: 1016.1 };

describe('chargeFor', () => {
  it('yearly Pro is the founding price while spots are open, the standard price after', () => {
    expect(chargeFor(PRO, 'annual', true)).toBe(899);
    expect(chargeFor(PRO, 'annual', false)).toBe(1199);
  });
  it('monthly is the same either way', () => {
    expect(chargeFor(PRO, 'monthly', true)).toBe(199);
    expect(chargeFor(PRO, 'monthly', false)).toBe(199);
  });
  it('founding never applies to another plan', () => {
    expect(chargeFor({ ...PRO, slug: 'creator' }, 'annual', true)).toBe(1199);
  });
});

// The same figures the rest of the site shows as "about ₹1,110" and "about ₹2,211" (founder, 2026-12-24).
it('breakEven matches the published break-even', () => {
  expect(breakEven(899, 'annual')).toBe(832);
  expect(breakEven(1199, 'annual')).toBe(PRO_ANNUAL_BREAKEVEN);
  expect(breakEven(199, 'monthly')).toBe(PRO_MONTHLY_BREAKEVEN);
});

describe('offerFor', () => {
  it.each([
    ['social', 'commission'], ['theme', 'theme'], ['crm_cap', 'clients'], ['booking_caps', 'caps'],
    ['category', 'categories'], ['insights_demand', 'insights'], ['intel-moves', 'insights'],
    ['commission', 'commission'], ['direct', 'commission'], [undefined, 'commission'],
    ['constructor', 'commission'],
  ])('?src=%s leads with %s', (src, lead) => {
    const o = offerFor(src);
    expect(o.lead).toBe(lead);
    expect(o.headline).toBeTruthy();
    const keys = o.benefits.map((b) => b.key);
    expect(keys).toHaveLength(3);
    expect(keys).not.toContain(lead); // the headline already says it
    expect(lead === 'commission' || keys[0] === 'commission').toBe(true);
  });
});

it('only sells real differences', () => {
  const labels = PLAN_DIFFERENCES.map((r) => r.label);
  expect(labels).toContain('Page colours');
  expect(labels).not.toContain('Social links'); // free on every plan (2026-12-18)
  expect(labels).not.toContain('24-hour and 1-hour reminders');
  expect(labels.some((l) => /price/i.test(l))).toBe(false);
  expect(Object.values(BENEFITS).some((b) => /1-hour/i.test(b))).toBe(false);
});
