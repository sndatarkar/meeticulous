/**
 * Drift guard: the calculator must reproduce the numbers the founder confirmed on 24 and
 * 25 December 2026, to the paisa. Guest = price + ₹10 fee, GST included. Starter host = price −
 * commission (all-in); Pro host = price − gateway(2% + 18% GST = 2.36% of the whole charge) − TDS − TCS. Withholding per
 * tds_tcs_v2 for a host with a PAN who is not GST-registered: TDS 0.1%, TCS nil.
 * Withholding amounts here are illustration only — statutory rates are asserted
 * on the server (pricingEngineWithholding.test.js). If it drifts, these fail.
 */
import { describe, it, expect } from 'vitest';
import { computeMorBreakdown, monthlyForPlan, CALC_PLANS, EXAMPLE_PAYOUTS } from '../morPricing';
import { GATEWAY_RATE, PRICES } from '../../data/plans';

const HOSTPLUS = { bookingCharge: 10, commissionRate: 0, pgRate: GATEWAY_RATE };
const STARTER  = { bookingCharge: 10, commissionRate: 0.09, pgRate: GATEWAY_RATE, allIn: true };

describe('computeMorBreakdown (E = ₹1,000, 18%)', () => {
  it('Pro: guest ₹1,010.00, host keeps ₹975.16', () => {
    const b = computeMorBreakdown({ targetEarning: 1000, ...HOSTPLUS });
    expect(b.guestTotal).toBe(1010);
    expect(b.taxableValue).toBe(8.47);   // the ₹10 fee, GST backed out
    expect(b.gstAmount).toBe(1.53);
    expect(b.pgCharge).toBe(23.84);      // 2.36% of the whole charge
    expect(b.tds).toBe(1);
    expect(b.tcs).toBe(0);               // not GST-registered → no TCS
    expect(b.hostConsideration).toBe(975.16);
  });

  it('Starter: same guest price, host keeps exactly ₹910, GST-registered or not', () => {
    const b = computeMorBreakdown({ targetEarning: 1000, ...STARTER });
    expect(b.guestTotal).toBe(1010);
    expect(b.commission).toBe(90);
    expect(b.pgCharge).toBe(0);
    expect(b.tds).toBe(1); // still deposited for the host
    expect(b.hostConsideration).toBe(910);
    expect(b.hostExact).toBeCloseTo(910, 8);
    expect(computeMorBreakdown({ targetEarning: 1000, ...STARTER, gstRegistered: true }).hostConsideration).toBe(910);
  });

  it('Starter with no PAN bears only the TDS above the normal rate: ₹861', () => {
    const b = computeMorBreakdown({ targetEarning: 1000, ...STARTER, hasPan: false });
    expect([b.tds, b.hostConsideration]).toEqual([50, 861]);
    expect(b.hostExact).toBeCloseTo(861, 8);
  });

  it('₹2,000 session: guest ₹2,010, Pro keeps ₹1,950.56, Starter ₹1,820', () => {
    const pro = computeMorBreakdown({ targetEarning: 2000, ...HOSTPLUS });
    expect([pro.guestTotal, pro.pgCharge, pro.tds, pro.hostConsideration]).toEqual([2010, 47.44, 2, 1950.56]);
    expect(computeMorBreakdown({ targetEarning: 2000, ...STARTER }).hostConsideration).toBe(1820);
  });

  it('the ₹1,000 example every page quotes is this one', () => {
    expect(EXAMPLE_PAYOUTS).toEqual({ pro: '₹975.16', starter: '₹910' });
    expect(EXAMPLE_PAYOUTS).toEqual({ pro: PRICES.proOn1000, starter: PRICES.starterOn1000 }); // help docs and llms.txt read PRICES
  });

  it('GST-registered host also has TCS; a host with no PAN has the higher TDS', () => {
    expect(computeMorBreakdown({ targetEarning: 1000, ...HOSTPLUS, gstRegistered: true }).tcs).toBe(5);
    expect(computeMorBreakdown({ targetEarning: 1000, ...HOSTPLUS, hasPan: false }).tds).toBe(50);
  });

  it('no booking fee under ₹300', () => {
    const b = computeMorBreakdown({ targetEarning: 250, ...HOSTPLUS });
    expect(b.guestTotal).toBe(250);
    expect(b.bookingCharge).toBe(0);
  });

  it('free service (E=0) → all zeros', () => {
    const b = computeMorBreakdown({ targetEarning: 0, ...HOSTPLUS });
    expect(b.guestTotal).toBe(0);
    expect(b.tds).toBe(0);
    expect(b.hostConsideration).toBe(0);
  });
});

describe('monthlyForPlan', () => {
  it('nets the subscription off gross monthly income', () => {
    const free = monthlyForPlan(CALC_PLANS[0], 1000, 10);
    const premium = monthlyForPlan(CALC_PLANS[1], 1000, 10);
    expect(free.netMonthly).toBe(9100);         // 910 × 10 − 0
    expect(premium.netMonthly).toBe(9552.6);    // 975.16 × 10 − 199 (GST-incl price)
  });

  it('Pro overtakes free once volume is high enough', () => {
    // Pro leaves ₹65.16 more per ₹1,000 booking, so its ₹199/mo pays for itself
    // between 3 and 4 bookings: free wins at 3, Pro from 4 up.
    // The turn has to be checked on BOTH sides — asserting only that Pro
    // eventually wins would pass for any fee.
    const at3 = { f: monthlyForPlan(CALC_PLANS[0], 1000, 3).netMonthly, p: monthlyForPlan(CALC_PLANS[1], 1000, 3).netMonthly };
    const at4 = { f: monthlyForPlan(CALC_PLANS[0], 1000, 4).netMonthly, p: monthlyForPlan(CALC_PLANS[1], 1000, 4).netMonthly };
    expect(at3.f).toBeGreaterThan(at3.p);
    expect(at4.p).toBeGreaterThan(at4.f);
  });

  it('neither plan caps service price any more', () => {
    expect(monthlyForPlan(CALC_PLANS[0], 6000, 5).capped).toBe(false);
    expect(monthlyForPlan(CALC_PLANS[1], 6000, 5).capped).toBe(false);
  });
});
