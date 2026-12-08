import { describe, it, expect } from 'vitest';
import { fbcFrom } from '../attribution';
import { firstTouch } from '../../services/analytics/person';

describe('fbcFrom', () => {
  it('builds Meta format with click time in ms', () => {
    expect(fbcFrom('IwAR1abc-_x', 1700000000123, undefined)).toBe('fb.1.1700000000123.IwAR1abc-_x');
  });
  it('keeps the original click when the same fbclid returns', () => {
    expect(fbcFrom('abc', 2, 'fb.1.1.abc')).toBeNull();
  });
  it('last click wins for a new fbclid', () => {
    expect(fbcFrom('new', 5, 'fb.1.1.old')).toBe('fb.1.5.new');
  });
  it('rejects missing or unsafe ids', () => {
    expect(fbcFrom(null, 1)).toBeNull();
    expect(fbcFrom('a;b=c', 1)).toBeNull();
  });
});

describe('firstTouch', () => {
  it('maps attribution to person props without leaking the click id', () => {
    const p = firstTouch({ utm_source: 'facebook', utm_medium: 'paid', fbclid: 'SECRET',
      referrer: 'https://l.instagram.com/x?y=1', landing_page: '/pricing?fbclid=SECRET' });
    expect(p).toMatchObject({ first_utm_source: 'facebook', first_click_id: 'fbclid',
      first_referrer_host: 'l.instagram.com', first_landing_path: '/pricing' });
    expect(JSON.stringify(p)).not.toContain('SECRET');
  });
  it('is empty without attribution', () => {
    expect(firstTouch(null)).toEqual({});
  });
});
