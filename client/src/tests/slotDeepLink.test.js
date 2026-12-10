import { describe, it, expect } from 'vitest';
import { slotPartsInTz, slotHref } from '../utils/slotDeepLink';

describe('slotPartsInTz', () => {
  it('converts a UTC slot to the host wall clock (IST, crosses midnight)', () => {
    // 2026-12-10T20:00Z = 11 Dec 01:30 IST
    expect(slotPartsInTz('2026-12-10T20:00:00Z', 'Asia/Kolkata')).toEqual({ year: 2026, month: 11, day: 11, time: '01:30' });
  });
  it('keeps a same-day morning slot', () => {
    expect(slotPartsInTz('2026-12-10T04:00:00.000Z', 'Asia/Kolkata')).toEqual({ year: 2026, month: 11, day: 10, time: '09:30' });
  });
  it('rejects junk', () => {
    expect(slotPartsInTz('nope', 'Asia/Kolkata')).toBeNull();
    expect(slotPartsInTz('', 'Asia/Kolkata')).toBeNull();
  });
});

describe('slotHref', () => {
  it('adds ?slot to a clean booking URL and & to one with a query', () => {
    expect(slotHref('/a/booking/b', '2026-12-10T04:00:00Z')).toBe('/a/booking/b?slot=2026-12-10T04%3A00%3A00Z');
    expect(slotHref('/a?service=1', 'x')).toBe('/a?service=1&slot=x');
    expect(slotHref(null, 'x')).toBe('#');
  });
});
