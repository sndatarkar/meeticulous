import { describe, test, expect, beforeEach, vi } from 'vitest';
import { captureAttribution, getAttribution } from '../utils/attribution';

function setUrl(search) {
  Object.defineProperty(window, 'location', { value: { search, pathname: '/land' }, writable: true });
}

beforeEach(() => { localStorage.clear(); });

describe('attribution capture', () => {
  test('captures a UTM-tagged arrival and returns it (minus timestamp)', () => {
    setUrl('?utm_source=google&utm_campaign=launch');
    captureAttribution();
    expect(getAttribution()).toMatchObject({ utm_source: 'google', utm_campaign: 'launch', landing_page: '/land?utm_source=google&utm_campaign=launch' });
    expect(getAttribution().at).toBeUndefined();
  });

  test('first touch is sticky — a later tagged visit does not overwrite it', () => {
    setUrl('?utm_source=facebook');
    captureAttribution();
    setUrl('?utm_source=google');
    captureAttribution();                 // second call must be a no-op
    expect(getAttribution().utm_source).toBe('facebook');
  });

  test('an untagged arrival stores nothing', () => {
    setUrl('?foo=bar');
    captureAttribution();
    expect(getAttribution()).toBeNull();
  });

  test('a fbclid-only arrival (Instagram) infers source and preserves the click id', () => {
    setUrl('?fbclid=abc123');
    captureAttribution();
    const att = getAttribution();
    expect(att).toMatchObject({ utm_source: 'facebook', utm_medium: 'paid', fbclid: 'abc123' });
    expect(att.landing_page).toContain('fbclid=abc123'); // raw id kept for exact attribution
  });

  test('a real utm_source wins over click-id inference but the raw id is still kept', () => {
    setUrl('?utm_source=newsletter&fbclid=abc123');
    captureAttribution();
    const att = getAttribution();
    expect(att.utm_source).toBe('newsletter');
    expect(att.fbclid).toBe('abc123');
  });

  test('blocked storage never throws', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    setUrl('?utm_source=google');
    expect(() => captureAttribution()).not.toThrow();
    spy.mockRestore();
  });

  test('captures AI referral arrivals (e.g. chatgpt.com) without UTMs', () => {
    const refSpy = vi.spyOn(document, 'referrer', 'get').mockReturnValue('https://chatgpt.com/');
    setUrl('');
    captureAttribution();
    expect(getAttribution()).toMatchObject({
      utm_source: 'chatgpt',
      utm_medium: 'ai_referral',
      referrer: 'https://chatgpt.com/',
      landing_page: '/land',
    });
    refSpy.mockRestore();
  });

  test('captures organic search arrivals (e.g. google.co.in) without UTMs', () => {
    const refSpy = vi.spyOn(document, 'referrer', 'get').mockReturnValue('https://www.google.co.in/');
    setUrl('');
    captureAttribution();
    expect(getAttribution()).toMatchObject({
      utm_source: 'google',
      utm_medium: 'organic',
      referrer: 'https://www.google.co.in/',
    });
    refSpy.mockRestore();
  });

  // accounts.google.com is the referrer when Google sign-in returns to us: counting
  // it as search would label every direct signup "google / organic".
  test.each(['https://accounts.google.com/', 'https://mail.google.com/', 'https://calendar.google.com/', 'https://google.com.evil.example/', 'https://example.com/'])('does not count %s as search', (ref) => {
    const refSpy = vi.spyOn(document, 'referrer', 'get').mockReturnValue(ref);
    setUrl('');
    captureAttribution();
    expect(getAttribution()).toBeNull();
    refSpy.mockRestore();
  });
});
