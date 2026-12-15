/**
 * The three new email families inside the live engine: opt-in by marker, safe to send,
 * and invisible to every template that hasn't opted in.
 */
'use strict';

jest.mock('../../config/supabase', () => ({ supabaseAdmin: {}, supabase: {} }));

const fs = require('fs');
const path = require('path');
const { design, readDesign } = require('../../services/email/emailShells');
const { svgToImg, findSvgs } = require('../../services/email/emailImages');
const { bookingFields, durationLabel } = require('../../services/email/bookingFields');
const { renderEmail } = require('../../services/email/communicationEngine');
const { settings } = require('../../services/email/emailFixtures');
const { ALL_TEMPLATES, renderEmailById } = require('../../services/email/p0');
const { COMMUNITY_TEMPLATES } = require('../../services/email/community/templates');
const { getStatusStyle } = require('../../services/email/p0/components');
const TEMPLATES = require('../../config/emailTemplates');

const DS = path.resolve(__dirname, '../../../client/public/images/email/ds');
const render = (marker, over = {}, data = {}) => renderEmail({
  event_key: 'BOOKING_CANCELLED_CUSTOMER', subject: 'Hi', preview_text: 'Preview {{user_name}}', email_reason: 'Because.',
  html_content: `${marker}<p>Body for {{user_name}}</p>`, cta_label: 'Open & go', cta_url: 'https://meeticulous.com/x?a=1&b={{ref}}', ...over,
}, { data: { user_name: 'Asha <b>', ref: '9', unsubscribe_token: 'tok', ...data }, settings });

describe('opting in', () => {
  test('no live template has opted in yet, so none can have changed', () => {
    expect(TEMPLATES.filter((t) => readDesign(t.html_content)).map((t) => t.event_key)).toEqual([]);
  });

  test('a typo in the family fails loudly when written, and falls back when read', () => {
    expect(() => design({ family: 'transactionl' })).toThrow(/unknown email family/);
    expect(readDesign('<!--mt:{"family":"nope"}--><p>x</p>')).toBeNull();
    expect(readDesign('<!--mt:{broken}--><p>x</p>')).toBeNull();
    expect(readDesign('<p>x</p>')).toBeNull();
  });

  test('a value typed by a person cannot switch the layout', () => {
    const { html } = renderEmail({ event_key: 'X', subject: 's', html_content: '{{user_name}}' },
      { data: { user_name: design({ family: 'transactional', label: 'Hacked' }) }, settings });
    expect(html).toContain('&lt;!--mt:');
    expect(html).not.toContain('>Hacked<');
  });
});

describe.each([
  ['transactional', design({ family: 'transactional', status: 'cancelled', label: 'Reversed' })],
  ['lifecycle', design({ family: 'lifecycle' })],
  ['community', design({ family: 'community', pill: 'New reply', icon: 'message-circle' })],
])('%s shell', (family, marker) => {
  const { html } = render(marker);

  test('carries the copy, preview, button, reason and legal address', () => {
    expect(html).toContain('Body for Asha &lt;b&gt;');
    expect(html).toContain('Preview Asha');
    expect(html).toContain('>Open &amp; go<');
    expect(html).toContain('href="https://meeticulous.com/x?a=1&amp;b=9"');
    expect(html).not.toMatch(/&amp;amp;/);
    expect(html).toContain('Because.');
    expect(html).toMatch(/Rajmudra Media LLP, .*\b\d{6}, India/);
    expect(html).not.toContain('<!--mt:');
  });

  test('is safe for Gmail and Outlook: no svg, every image exists and has alt', () => {
    expect(html).not.toMatch(/<svg/i);
    expect(html.match(/<img\b(?![^>]*\balt=)[^>]*>/g)).toBeNull();
    const files = [...html.matchAll(/images\/email\/ds\/([a-z0-9-]+\.png)/g)].map((m) => m[1]);
    expect(files.length).toBeGreaterThan(0);
    expect(files.filter((f) => !fs.existsSync(path.join(DS, f)))).toEqual([]);
  });

  test('has no coloured line on top, and is light mode only', () => {
    expect(html).not.toMatch(/height:4px;line-height:4px/);
    expect(html).toContain('content="light only"');
  });

  test('puts the button where the copy asks for it', () => {
    const out = render(marker, { html_content: `${marker}<p>Before</p><!--cta--><p>After</p>` }).html;
    expect(out.indexOf('Before')).toBeLessThan(out.indexOf('Open &amp; go'));
    expect(out.indexOf('Open &amp; go')).toBeLessThan(out.indexOf('After'));
  });
});

test('marketing mail has a working unsubscribe link; transactional mail has none', () => {
  const life = design({ family: 'lifecycle' });
  expect(render(life, { event_key: 'REBOOK_NUDGE_CUSTOMER' }).html).toContain('https://meeticulous.com/unsubscribe?u=tok');
  expect(render(life).html).not.toContain('/unsubscribe');
  expect(render(design({ family: 'community' }), { event_key: 'COMMUNITY_REPLY' }).html).toContain('/unsubscribe?u=tok');
});

describe('images', () => {
  test('every drawing used by the 69 designs, and every status icon, has its PNG', () => {
    const html = [
      ...ALL_TEMPLATES.map((t) => renderEmailById(t.id, { assetBase: '' }).html),
      ...COMMUNITY_TEMPLATES.map((t) => t.renderHtml({}, { assetBase: '' })),
    ].join('');
    expect(html.match(/<svg\b(?![^>]*data-em=)/g)).toBeNull(); // an untagged svg would vanish in Gmail
    const names = [...new Set(findSvgs(html).map((s) => s.name))];
    for (const k of ['confirmed', 'paid', 'pending', 'reminder', 'rescheduled', 'cancelled', 'failed', 'verification', 'security', 'critical']) {
      const st = getStatusStyle(k);
      names.push(`ic-${st.icon}-${st.fg.slice(1).toLowerCase()}`);
    }
    expect(names.length).toBeGreaterThan(20);
    expect(names.filter((n) => !fs.existsSync(path.join(DS, `em-${n}.png`)))).toEqual([]);
  });

  test('keeps size and description', () => {
    const svg = '<svg role="img" aria-label="Pal waving" data-em="mascot-pal-happy" width="118" height="100" style="display:block;"><g/></svg>';
    expect(svgToImg(svg)).toBe('<img src="https://meeticulous.com/images/email/ds/em-mascot-pal-happy.png" width="118" height="100" alt="Pal waving" style="border:0;display:block;">');
  });
});

describe('booking details', () => {
  const base = { scheduledAt: '2026-12-18T05:30:00Z', durationMin: 45, hostName: 'Aastha Rao', guestName: 'Naman Acharya', online: true, meetLink: 'https://meet.google.com/abc' };

  test('come from the booking, in its own timezone', () => {
    expect(bookingFields(base)).toEqual({
      host_name: 'Aastha Rao', host_first_name: 'Aastha', guest_name: 'Naman Acharya', guest_first_name: 'Naman',
      day_of_week: 'Fri', day_number: '18', month_label: 'Dec', duration: '45 min', venue: 'Google Meet', meeting_url: 'https://meet.google.com/abc',
    });
    expect(bookingFields({ ...base, scheduledAt: '2026-12-18T20:00:00Z' }).day_number).toBe('19'); // 1:30 AM IST
    expect(bookingFields({ ...base, scheduledAt: '2026-12-18T20:00:00Z', tz: 'UTC' }).day_number).toBe('18');
  });

  test('unknown details are blank, never invented', () => {
    expect(bookingFields({ scheduledAt: 'nope', online: true })).toMatchObject({ day_number: '', duration: '', meeting_url: '', guest_first_name: 'there' });
    expect(bookingFields({ ...base, online: false, hostLocation: 'Dharampeth, Nagpur' })).toMatchObject({ venue: 'Dharampeth, Nagpur', meeting_url: '' });
  });

  test('a caller that says nothing about the venue gets none', () => {
    expect(bookingFields({ scheduledAt: base.scheduledAt }).venue).toBe('');
    expect(bookingFields({ scheduledAt: base.scheduledAt, online: false }).venue).toBe('In person');
  });

  test.each([[15, '15 min'], [60, '1 hr'], [90, '1 hr 30 min'], [0, ''], [null, ''], ['x', '']])('duration %s → "%s"', (min, label) => {
    expect(durationLabel(min)).toBe(label);
  });
});
