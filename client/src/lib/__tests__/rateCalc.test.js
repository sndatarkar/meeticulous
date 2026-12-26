import { describe, it, expect } from 'vitest';
import { neededPerSession, priceFor, MIN_PAID_PRICE } from '../rateCalc';
import { CALC_PLANS, computeMorBreakdown } from '../morPricing';

describe('neededPerSession', () => {
  it('is (income + costs) ÷ paid sessions', () => {
    expect(neededPerSession({ income: 45000, costs: 9000, sessions: 66 })).toBeCloseTo(818.18, 2);
  });
  it('has no answer without income or sessions', () => {
    expect(neededPerSession({ income: 0, costs: 0, sessions: 10 })).toBeNull();
    expect(neededPerSession({ income: 1000, costs: 0, sessions: 0 })).toBeNull();
    expect(neededPerSession({ income: '', costs: '', sessions: '' })).toBeNull();
  });
});

describe('priceFor', () => {
  it('gives the trainer guide example: ₹818 needed → ₹900 on Starter, which pays ₹819', () => {
    expect(priceFor('free', 54000 / 66)).toEqual({ price: 900, receives: 819 });
  });
  it('does not add ₹10 for a floating-point crumb', () => {
    expect(priceFor('free', 819).price).toBe(900);
  });
  it('never sets a price under the lowest paid price', () => {
    expect(priceFor('free', 5).price).toBe(MIN_PAID_PRICE);
  });
  // Around ₹300 the Platform Fee starts, which is where an off-by-one would hide.
  it.each(['free', 'premium'])('%s: the price covers what is needed, and ₹10 less would not', (key) => {
    const { charge } = CALC_PLANS.find((p) => p.key === key);
    for (let needed = 95; needed <= 6000; needed += 0.5) {
      const { price, receives } = priceFor(key, needed);
      expect(receives).toBeGreaterThanOrEqual(needed - 0.01);
      if (price > MIN_PAID_PRICE) {
        expect(computeMorBreakdown({ targetEarning: price - 10, ...charge }).hostConsideration).toBeLessThan(needed + 0.01);
      }
    }
  });
});
