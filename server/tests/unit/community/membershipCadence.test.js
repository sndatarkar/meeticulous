'use strict';
// Yearly membership billing: which price a cadence charges, how long its cycle is,
// and what a host may set as a yearly price.
const { normCadence, tierPriceFor, cycleDays, yearlyPriceError } = require('../../../lib/membershipCadence');

describe('normCadence', () => {
  test.each([
    [undefined, 'monthly'], ['monthly', 'monthly'], ['yearly', 'annual'], ['annual', 'annual'], ['YEARLY', 'annual'],
  ])('%s -> %s', (input, out) => expect(normCadence(input)).toBe(out));
  test('rejects anything else', () => expect(normCadence('weekly')).toBeNull());
});

describe('tierPriceFor', () => {
  const tier = { price_inr: 599, price_inr_yearly: 5750 };
  test('monthly charges the monthly price', () => expect(tierPriceFor(tier, 'monthly')).toBe(599));
  test('annual charges the yearly price', () => expect(tierPriceFor(tier, 'annual')).toBe(5750));
  test('annual without a yearly price is not offered', () => {
    expect(tierPriceFor({ price_inr: 599 }, 'annual')).toBeNull();
    expect(tierPriceFor({ price_inr: 599, price_inr_yearly: null }, 'annual')).toBeNull();
  });
});

describe('cycleDays', () => {
  test('monthly 30, annual 365', () => {
    expect(cycleDays('monthly')).toBe(30);
    expect(cycleDays('annual')).toBe(365);
    expect(cycleDays(undefined)).toBe(30);
  });
});

describe('yearlyPriceError', () => {
  test('no yearly price is fine (monthly only)', () => {
    expect(yearlyPriceError(null, 599)).toBeNull();
    expect(yearlyPriceError(undefined, 599)).toBeNull();
    expect(yearlyPriceError('', 599)).toBeNull();
  });
  test('a yearly price must be a positive whole amount', () => {
    expect(yearlyPriceError(0, 599)).toMatch(/positive/);
    expect(yearlyPriceError(-5, 599)).toMatch(/positive/);
    expect(yearlyPriceError('abc', 599)).toMatch(/positive/);
  });
  test('a yearly price must cost less than 12 monthly charges', () => {
    expect(yearlyPriceError(7188, 599)).toMatch(/less than/);
    expect(yearlyPriceError(9000, 599)).toMatch(/less than/);
    expect(yearlyPriceError(7187, 599)).toBeNull();
  });
  test('a yearly price must cost more than one month', () => {
    expect(yearlyPriceError(599, 599)).toMatch(/more than/);
    expect(yearlyPriceError(600, 599)).toBeNull();
  });
});
