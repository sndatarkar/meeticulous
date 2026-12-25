const { proSavingRate, proSavingFromCommission, proBreakEven } = require('../../lib/proSaving');

describe('proSaving', () => {
  test('Pro saves the Starter rate less the payment charge and TDS a Pro host pays', () => {
    expect(proSavingRate(9)).toBeCloseTo(0.0654, 6);
  });
  test('₹90 of commission (one ₹1,000 booking) would have saved ₹65.40', () => {
    expect(proSavingFromCommission(90, 9)).toBe(65.4);
    expect(proSavingFromCommission(0, 9)).toBe(0);
    expect(proSavingFromCommission(90, 0)).toBe(0);
  });
  test('break-even: yearly plan by the month, monthly plan, and a rate too low to save', () => {
    expect(proBreakEven(1199 / 12, 9)).toBe(1528);
    expect(proBreakEven(199, 9)).toBe(3043);
    expect(proBreakEven(199, 2)).toBeNull();
  });
});
