/**
 * tests/unit/emailLayout.test.js
 * Loop & Slot frame (2026-12): ONE brand sign in a maroon header band (wordmark left for
 * money/security, wordmark centred for guest booking mail, ee thread alone otherwise),
 * a maroon footer with the entity + full postal address, and an unsubscribe link only on
 * lifecycle/marketing mail. Cold outreach stays a plain hand-typed note.
 */
'use strict';

const { renderLayout, pickHeader } = require('../../services/email/emailLayout');

const settings = { website_url: 'https://x.test', support_email: 's@x.test', from_name: 'Meeticulous' };
const WORDMARK = 'images/email/ds/mt-wordmark-inverse.png';
const EE = 'images/email/ds/mt-ee-thread-pink-right.png';

describe('renderLayout: one brand sign in the header', () => {
  test('money and security mail: wordmark on the left, no ee thread', () => {
    for (const emailCategory of ['Payment Receipt', 'Security Check', 'Security Alert']) {
      expect(pickHeader({ emailCategory, audience: 'customer' })).toBe('wordmark-left');
      const html = renderLayout({ audience: 'customer', bodyHtml: '<p>hi</p>', emailCategory, settings, data: {} });
      expect(html).toContain(WORDMARK);
      expect(html).not.toContain(EE);
    }
  });

  test('guest booking mail: wordmark centred', () => {
    expect(pickHeader({ emailCategory: 'Booking Confirmed', audience: 'customer' })).toBe('wordmark-center');
    const html = renderLayout({ audience: 'customer', bodyHtml: '<p>hi</p>', emailCategory: 'Booking Confirmed', settings, data: {} });
    expect(html).toMatch(/align="center"[^>]*>\s*<img src="[^"]*mt-wordmark-inverse/);
  });

  test('hosts, lifecycle and marketing: the ee thread alone, no header wordmark', () => {
    expect(pickHeader({ emailCategory: 'New Booking', audience: 'vendor' })).toBe('ee');
    expect(pickHeader({ emailCategory: 'Booking Confirmed', audience: 'customer', marketing: true })).toBe('ee');
    const html = renderLayout({ audience: 'vendor', bodyHtml: '<p>hi</p>', emailCategory: 'New Booking', settings, data: {} });
    const header = html.slice(0, html.indexOf('<p>hi</p>'));
    expect(header).toContain(EE);
    expect(header).not.toContain(WORDMARK);
  });

  test('an explicit header choice wins', () => {
    const html = renderLayout({ audience: 'vendor', header: 'wordmark-left', bodyHtml: '<p>hi</p>', settings, data: {} });
    expect(html).not.toContain(EE);
  });
});

describe('renderLayout: footer', () => {
  test('transactional: legal floor and reason, NO unsubscribe (stays in Primary)', () => {
    const html = renderLayout({ audience: 'customer', bodyHtml: '<p>hi</p>', reason: 'Because you booked.', settings, data: { unsubscribe_token: 'TOK' } });
    expect(html).not.toMatch(/Unsubscribe/i);
    expect(html).toContain('Rajmudra Media LLP');
    expect(html).toContain('Nagpur, Maharashtra 440022, India');
    expect(html).toContain('Because you booked.');
    for (const p of ['/help', '/privacy', '/terms', '/refund']) expect(html).toContain(`https://x.test${p}`);
    expect(html).toContain('images/email/ds/mt-ee-thread-rose-bleed.png'); // the thread closes every branded email
  });

  test('marketing/lifecycle: unsubscribe link carries the token from data', () => {
    const html = renderLayout({ audience: 'vendor', bodyHtml: '', settings, data: { unsubscribe_token: 'TOK123' }, marketing: true });
    expect(html).toContain('https://x.test/unsubscribe?u=TOK123');
  });

  test('the reason is escaped', () => {
    const html = renderLayout({ bodyHtml: '', reason: '<script>x</script>', settings, data: {} });
    expect(html).not.toContain('<script>x');
  });
});

describe('renderLayout: shell', () => {
  test('600px column with an Outlook ghost table, dark-mode rules and a hidden preheader', () => {
    const html = renderLayout({ bodyHtml: '<p>x</p>', previewText: 'Peek', settings, data: {} });
    expect(html).toContain('max-width:600px');
    expect(html).toContain('<!--[if mso]><table role="presentation" width="600"');
    expect(html).toContain('prefers-color-scheme:dark');
    expect(html).toContain('[data-ogsc] .mt-card');
    expect(html).toMatch(/display:none;max-height:0[^>]*>Peek/);
    expect(html).toContain('<p>x</p>');
  });

  test('dark rules never apply in light mode (every rule after the media query is [data-ogsc]-scoped)', () => {
    const html = renderLayout({ bodyHtml: '', settings, data: {} });
    const css = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));
    const tail = css.slice(css.indexOf('[data-ogsc]'));
    for (const line of tail.split('\n').map((l) => l.trim()).filter(Boolean)) {
      expect(line.startsWith('[data-ogsc] ')).toBe(true);
    }
  });

  test('CTA renders only when both label and url are present; <!--cta--> places it', () => {
    const withCta = renderLayout({ bodyHtml: '<p>a</p><!--cta--><p>b</p>', ctaLabel: 'View', ctaUrl: 'https://x.test/b', settings, data: {} });
    expect(withCta.indexOf('https://x.test/b')).toBeLessThan(withCta.indexOf('<p>b</p>'));
    expect(withCta).toContain('v:roundrect');
    const noCta = renderLayout({ bodyHtml: '', ctaLabel: 'View', ctaUrl: '', settings, data: {} });
    expect(noCta).not.toMatch(/>View</);
  });
});

describe('renderLayout: cold outreach', () => {
  test("audience 'cold' → no chrome, legal-floor footer only", () => {
    const html = renderLayout({ audience: 'cold', bodyHtml: '<p>hi</p>', emailCategory: 'Booking Confirmed', settings, data: { unsubscribe_token: 'TOK123' } });
    expect(html).toContain('https://x.test/unsubscribe?u=TOK123');
    expect(html).toContain('Rajmudra');
    expect(html).toContain('440022');
    expect(html).not.toContain(WORDMARK);
    expect(html).not.toContain(EE);
    expect(html).not.toContain('max-width:600px');
    expect(html).not.toContain('fonts.googleapis.com');
    expect(html).toContain('<p>hi</p>');
  });
});
