import { describe, it, expect } from 'vitest';
import { isPhone, fullPhone, isCheckoutPhone, callPhone } from '../utils/phone';

describe('checkout phone rule', () => {
  it('+91 takes ten digits starting with 6 to 9, nothing else', () => {
    for (const ok of ['9876543210', '98765 43210', '6876543210']) expect([ok, isCheckoutPhone('+91', ok)]).toEqual([ok, true]);
    for (const bad of ['', '98765432', '5876543210', '1234567890', '98765432101', 'abcdefghij']) expect([bad, isCheckoutPhone('+91', bad)]).toEqual([bad, false]);
  });

  it('a filled-in 91, +91 or 0 in front is dropped, not doubled', () => {
    for (const v of ['919876543210', '+91 98765 43210', '09876543210']) {
      expect(fullPhone('+91', v)).toBe('+919876543210');
      expect(isCheckoutPhone('+91', v)).toBe(true);
    }
  });

  it('other countries keep working: picked, or typed with their own code', () => {
    expect(fullPhone('+1', '(415) 555-0100')).toBe('+14155550100');
    expect(isCheckoutPhone('+1', '(415) 555-0100')).toBe(true);
    expect(isCheckoutPhone('+44', '7911 123456')).toBe(true);
    expect(isCheckoutPhone('+1', '555010')).toBe(false);
    expect(fullPhone('+91', '+61 412 345 678')).toBe('+61412345678');
    expect(isCheckoutPhone('+91', '+61 412 345 678')).toBe(true);
  });

  it('is the login rule', () => {
    expect(isPhone('+91 98765 43210')).toBe(true);
    expect(isPhone('5876543210')).toBe(false);
  });
});

describe('office phone rule (Enterprise form)', () => {
  it('takes a landline with its area code, and writes it one way', () => {
    for (const v of ['022 1234 5678', '(022) 1234-5678', '+91 22 1234 5678', '91 22 1234 5678', '+91 022 1234 5678'])
      expect([v, callPhone(v)]).toEqual([v, '+912212345678']);
    expect(callPhone('0712 234 5678')).toBe('+917122345678');
  });

  it('still takes mobiles and numbers abroad', () => {
    expect(callPhone('+91 98765 43210')).toBe('+919876543210');
    expect(callPhone('98765 43210')).toBe('9876543210');
    expect(callPhone('098765 43210')).toBe('+919876543210');
    expect(callPhone('+44 20 7946 0958')).toBe('+442079460958');
  });

  it('refuses a landline without its area code, and ten digits that could be from any country', () => {
    for (const v of ['', 'call me', '1234 5678', '415 555 0100', '0000000000', '022 1234 567', '022 1234 56789'])
      expect([v, callPhone(v)]).toEqual([v, null]);
  });

  it('login and checkout still refuse landlines', () => {
    expect(isPhone('022 1234 5678')).toBe(false);
    expect(isCheckoutPhone('+91', '022 1234 5678')).toBe(false);
  });
});
