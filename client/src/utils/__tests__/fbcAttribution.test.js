import { describe, it, expect, vi } from 'vitest';
import { fbcFrom, captureAttribution } from '../attribution';
import { setConsent, consentCookie } from '../../services/analytics/consent';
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

describe('_fbc waits for Marketing consent', () => {
  it('is written only after Marketing is allowed, and removed when it is withdrawn', () => {
    localStorage.clear();
    window.history.replaceState(null, '', '/?fbclid=CLICK1');
    const set = vi.spyOn(document, 'cookie', 'set');
    const fbc = () => set.mock.calls.map(([c]) => c).filter((c) => c.startsWith('_fbc='));
    captureAttribution();
    setConsent(false);
    setConsent({ analytics: true, marketing: false });
    expect(fbc().filter((c) => c.includes('CLICK1'))).toEqual([]);
    window.history.replaceState(null, '', '/pricing'); // the visitor has moved on
    setConsent(true);
    expect(fbc().at(-1)).toContain('CLICK1');
    setConsent(false);
    expect(fbc().at(-1)).toContain('max-age=0');
    set.mockRestore();
  });
  it('the choice travels to the server as two flags only', () => {
    expect(consentCookie({ analytics: true, marketing: false })).toMatch(/^mt_consent=a1m0;/);
  });
});
