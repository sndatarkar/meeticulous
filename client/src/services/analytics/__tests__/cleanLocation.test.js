// What outside tools may learn about where a visitor is: route patterns, never a
// booking token, a service name or an unknown query value.
import { describe, it, expect } from 'vitest';
import { cleanPath, cleanUrl, isCleanLocation, cleanPosthogEvent } from '../cleanLocation';

const O = 'https://meeticulous.com';

describe('cleanPath', () => {
  it.each([
    ['/', '/'],
    ['/pricing', '/pricing'],
    ['/blog/paid-appointment-booking-apps-india', '/blog/paid-appointment-booking-apps-india'],
    ['/dr-asha', '/:username'],
    ['/dr-asha/pcos-consultation', '/:username/:slug'],
    ['/dr-asha/booking/pcos-consultation', '/:username/booking/:slug'],
    ['/dr-asha/courses/living-with-pcos/checkout', '/:username/courses/:slug/checkout'],
    ['/embed/dr-asha/pcos', '/embed/:username/:slug'],
    ['/manage-booking/eyJhbGci.eyJiIjoxfQ.sig', '/manage-booking/:id'],
    ['/review/42', '/review/:id'],
    ['/vendor-register/dr-asha/plan', '/vendor-register/:id/plan'],
    ['/user/my-bookings/0b8f7a52-1c1e-4b7e-9b0e-2f6f5d1f0a11', '/user/my-bookings/:id'],
    ['/unsubscribe?u=TOKEN#x', '/unsubscribe'],
  ])('%s → %s', (a, b) => expect(cleanPath(a)).toBe(b));
});

describe('cleanUrl', () => {
  it('keeps campaign tags, drops everything else', () => {
    expect(cleanUrl(`${O}/pricing?utm_source=ig&gclid=G1&u=TOKEN&q=pcos#access_token=x`, O)).toBe(`${O}/pricing?utm_source=ig&gclid=G1`);
  });
  it('drops a campaign tag that carries an email', () => {
    expect(cleanUrl(`${O}/?utm_term=a@b.com`, O)).toBe(`${O}/`);
  });
  it('reduces another site to its origin', () => {
    expect(cleanUrl('https://www.google.com/search?q=pcos', O)).toBe('https://www.google.com/');
  });
  it('leaves non-addresses alone', () => expect(cleanUrl('$direct', O)).toBe('$direct'));
});

describe('isCleanLocation (tools that read the address bar themselves)', () => {
  const loc = (href) => new URL(href, O);
  it.each([
    ['/pricing', true], ['/pricing?utm_source=x&fbclid=y', true], ['/become-a-host#faq', true],
    ['/dr-asha', false], ['/manage-booking/abc', false], ['/unsubscribe?u=T', false],
    ['/reset-password#access_token=abc&type=recovery', false],
  ])('%s → %s', (href, ok) => expect(isCleanLocation(loc(href), '')).toBe(ok));
  it('is false when the previous page of ours was not clean', () => {
    expect(isCleanLocation(loc('/pricing'), `${O}/dr-asha/pcos`)).toBe(false);
    expect(isCleanLocation(loc('/pricing'), 'https://www.google.com/')).toBe(true);
  });
});

describe('cleanPosthogEvent (before_send)', () => {
  it('cleans automatic fields wherever they sit', () => {
    const e = cleanPosthogEvent({
      event: '$pageview',
      properties: {
        $current_url: `${O}/manage-booking/SECRET`, $pathname: '/manage-booking/SECRET', title: 'Book PCOS consultation',
        $prev_pageview_pathname: '/dr-asha/pcos', $referrer: `${O}/dr-asha/pcos`, route: '/bookings/:id/cancel',
        $heatmap_data: { [`${O}/dr-asha/pcos`]: [{ x: 1 }] }, service_id: 's1',
      },
      $set_once: { $initial_current_url: `${O}/dr-asha/pcos` },
    }, O);
    const s = JSON.stringify(e);
    expect(s).not.toMatch(/SECRET|pcos|dr-asha/i);
    expect(e.properties.route).toBe('/bookings/:id/cancel');
    expect(e.properties.service_id).toBe('s1');
  });
  it('passes null and replay chunks through', () => {
    expect(cleanPosthogEvent(null)).toBeNull();
    const snap = { event: '$snapshot', properties: { $snapshot_data: ['/x'] } };
    expect(cleanPosthogEvent(snap)).toBe(snap);
  });
});
