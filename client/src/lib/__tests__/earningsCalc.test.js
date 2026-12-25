import { describe, it, expect } from 'vitest';
import {
  resultsFor, pickWinner, annualSaving, deltaVsFree, premiumCrossover,
  freeCommissionPerYear, annualBookings, ANNUAL_FEE, platformFeesPerYear,
  bookingsBelowBand, proBandCommissionPerYear, otherPlatformAnnual, yearRace,
} from '../earningsCalc';
import { PREMIUM_PLAN } from '../../data/plans';

const byKey = (results, key) => results.find((r) => r.plan.key === key);

describe('earningsCalc', () => {
  it('runs both plans through a year, yearly Pro paid on day one', () => {
    const r = yearRace({ appointments: 10000, goods: 1000, proPrice: 1200, yearly: true });
    expect([r.starterAt(0), r.starterAt(12)]).toEqual([0, 12240]);
    expect([r.proAt(0), r.proAt(12)]).toEqual([1200, 1920]);
    expect(r.saves).toBe(10320);
    expect(r.starterAt(r.crossesAt)).toBeCloseTo(r.proAt(r.crossesAt), 1);
  });

  it('saves what the yearly take-home says, once the charges a Pro host pays are in', () => {
    const [free, pro] = resultsFor(1000, 8, 'annual');
    const r = yearRace({ appointments: 8000, proPrice: PREMIUM_PLAN.yearly, yearly: true, proCharges: 8 * (1000 - 975.164) });
    expect(r.saves).toBeCloseTo(pro.netAnnual - free.netAnnual, 1);
  });

  it('spreads monthly Pro, and never crosses when Starter is cheaper', () => {
    const r = yearRace({ appointments: 1000, proPrice: 100, yearly: false });
    expect([r.proAt(0), r.proAt(12), r.saves, r.crossesAt]).toEqual([0, 1200, -120, null]);
    expect(yearRace({ appointments: 0, proPrice: 1200, yearly: true }).crossesAt).toBeNull();
  });

  it('annual fees come from the single pricing source, GST-inclusive', () => {
    expect(ANNUAL_FEE.free).toBe(0);
    expect(ANNUAL_FEE.premium).toBe(PREMIUM_PLAN.yearly); // 1199
  });

  it('annual bookings = sessions/month × 12', () => {
    expect(annualBookings(10)).toBe(120);
    expect(annualBookings(0)).toBe(0);
    expect(annualBookings(-5)).toBe(0);
  });

  it('annual net = per-booking take-home × volume − annual fee', () => {
    const r = byKey(resultsFor(1000, 10, 'annual'), 'premium');
    // ₹1,000 booking on 0% commission → ₹975.16 take-home (pricing v2: GST-inclusive
    // fee, 2.36% gateway, TDS 0.1%, no TCS for a host without a GSTIN)
    expect(r.perBookingTakeHome).toBe(975.16);
    // Yearly totals round once, at the end: ₹975.164 × 120.
    expect(r.grossAnnual).toBe(117019.68);
    expect(r.netAnnual).toBe(117019.68 - PREMIUM_PLAN.yearly);
  });

  it('the monthly cycle charges monthly × 12 instead of the annual fee', () => {
    const r = byKey(resultsFor(1000, 10, 'monthly'), 'premium');
    expect(r.fee).toBe(PREMIUM_PLAN.monthly * 12); // 2388
  });

  it('free keeps less per booking because of the 9% commission', () => {
    const free = byKey(resultsFor(1000, 10, 'annual'), 'free');
    expect(free.perBookingTakeHome).toBe(910); // ₹90, and nothing else
    expect(free.fee).toBe(0);
  });

  // Both plans are uncapped since v3.165 — there is no "you can't accept booking
  // #1,001" ceiling left to model, so nothing is ever uncollected.
  it('neither plan caps bookings or service price', () => {
    for (const r of resultsFor(50000, 500, 'annual')) {
      expect(r.capped).toBe(false);
      expect(r.outgrows).toBe(false);
      expect(r.uncollectedBookings).toBe(0);
      expect(r.uncollectedValue).toBe(0);
    }
  });
});

describe('the upgrade verdict', () => {
  it('free wins at low volume — the honest answer is "stay free"', () => {
    const results = resultsFor(1000, 1, 'annual'); // 12 bookings/yr, Pro would leave ₹782 more < ₹1,199
    expect(pickWinner(results)).toBe('free');
    expect(deltaVsFree(results, 'free')).toBe(0);
  });

  it('premium wins once saved commission clears the fee', () => {
    const results = resultsFor(1500, 12, 'annual');
    expect(pickWinner(results)).toBe('premium');
    expect(deltaVsFree(results, 'premium')).toBeGreaterThan(0);
  });

  it('crossover = the month count where what Pro leaves extra beats the annual fee', () => {
    // ₹1,199 / (₹97.86 × 12) = 1.02 → 2 sessions a month
    expect(premiumCrossover(1500)).toBe(2);
    // Cheaper sessions need more volume: ₹1,199 / (₹19.38 × 12) = 5.15 → 6
    expect(premiumCrossover(300)).toBe(6);
  });

  it('a ₹0 price never justifies paying', () => {
    expect(premiumCrossover(0)).toBe(Infinity);
    expect(premiumCrossover(-100)).toBe(Infinity);
  });

  it('the crossover agrees with the actual winner either side of it', () => {
    const n = premiumCrossover(1500);
    expect(pickWinner(resultsFor(1500, n - 1, 'annual'))).toBe('free');
    expect(pickWinner(resultsFor(1500, n + 1, 'annual'))).toBe('premium');
  });

  it('annual saving = monthly × 12 − annual fee', () => {
    expect(annualSaving('premium')).toBe(PREMIUM_PLAN.monthly * 12 - PREMIUM_PLAN.yearly); // 1189
    expect(annualSaving('free')).toBe(0);
  });

  it('commission given up per year = 9% × price × annual bookings', () => {
    expect(freeCommissionPerYear(1000, 10)).toBe(10800); // 9% × ₹1,000 × 120
    expect(freeCommissionPerYear(0, 10)).toBe(0);
  });
});

describe('platformFeesPerYear', () => {
  it('puts the payment charge in every row: Topmate 10%/20% + GST + charge, Starter 9% flat, Pro its plan + charge', () => {
    // ₹5,000 × 12 sessions/month × 12 months = ₹7,20,000 in sales
    const rows = Object.fromEntries(platformFeesPerYear(5000, 12).map((r) => [r.key, r.fee]));
    expect(rows['topmate-own']).toBe(84960 + 16992);
    expect(rows['topmate-marketplace']).toBe(169920 + 16992);
    expect(rows.free).toBe(64800);
    expect(rows.premium).toBe(ANNUAL_FEE.premium + 17025.98); // 2.36% of ₹5,010 × 144
  });
});

// Pricing v2 (spec §4 item 11).
// The band helper stays for a plan that ever sets one; Pro has none (2026-11-28).
describe('monthly band helper', () => {
  it('counts bookings whose month-to-date BEFORE them is under the band', () => {
    expect(bookingsBelowBand(5000, 12, 25000)).toBe(5);   // 0, 5k, 10k, 15k, 20k
    expect(bookingsBelowBand(2000, 12, 25000)).toBe(12);  // never reaches 25k before a booking
    expect(bookingsBelowBand(25000, 3, 25000)).toBe(1);   // the 2nd starts at exactly 25k → 3%
  });
  it('Pro pays no band commission at any volume', () => {
    expect(proBandCommissionPerYear(2000, 12)).toBe(0);
    expect(proBandCommissionPerYear(50000, 50)).toBe(0);
  });
  it('₹5,000 × 12 a month: ₹7,01,055 a year on yearly Pro, ₹6,55,200 on Starter', () => {
    // Pro, each session: − ₹118.236 payment charge − ₹5 TDS. Starter: − ₹450, nothing else. × 144.
    const net = Object.fromEntries(resultsFor(5000, 12, 'annual').map((r) => [r.plan.key, Math.round(r.netAnnual)]));
    expect(net).toEqual({ premium: 701055, free: 655200 });
  });
});

describe('product / course / membership sales', () => {
  it('Starter keeps 88% and Pro 94% of goods (all-in: no gateway, no withholding)', () => {
    const [free, pro] = resultsFor(1000, 0, 'annual', 10000);
    expect(free.goodsAnnual).toBe(10000 * 0.88 * 12);
    expect(pro.goodsAnnual).toBe(10000 * 0.94 * 12);
  });
  it('goods move the winner toward Pro', () => {
    expect(pickWinner(resultsFor(1000, 1, 'annual'))).toBe('free');
    expect(pickWinner(resultsFor(1000, 1, 'annual', 5000))).toBe('premium');
  });
});

describe('the comparison platform (10% + the same 2.36% gateway charge)', () => {
  it('keeps 87.54% of all sales (12.36% + 0.1% TDS)', () => {
    expect(otherPlatformAnnual(1000, 10, 0)).toBe(Math.round(120000 * 0.8754 * 100) / 100);
    expect(otherPlatformAnnual(1000, 0, 1000)).toBe(Math.round(12000 * 0.8754 * 100) / 100);
  });
});
