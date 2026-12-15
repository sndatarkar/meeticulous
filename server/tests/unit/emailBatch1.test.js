/**
 * Batch 1 of the email redesign: the 13 booking, login-code and security emails.
 * Guards what the move must not lose (links, refund tiers, invoice line) and the rows
 * that must vanish, not go blank, when a booking doesn't have that detail.
 */
'use strict';

jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() }, supabase: {} }));
jest.mock('../../services/notificationEngine', () => ({ send: jest.fn() }));
jest.mock('../../utils/inAppNotify', () => ({ inAppNotify: jest.fn() }));

const TEMPLATES = require('../../config/emailTemplates');
const { readDesign } = require('../../services/email/emailShells');
const { renderEmail } = require('../../services/email/communicationEngine');
const { resolveString } = require('../../services/email/placeholderResolver');
const { settings, user, data: fixtures } = require('../../services/email/emailFixtures');
const { bookingEmailData } = require('../../controllers/bookingController');

const BATCH_1 = [
  'BOOKING_OTP', 'AUTH_EMAIL_VERIFICATION', 'PASSWORD_RESET', 'SECURITY_PASSWORD_CHANGED', 'SECURITY_LOGIN_ALERT',
  'BOOKING_CONFIRMED_CUSTOMER', 'BOOKING_CONFIRMED_VENDOR', 'BOOKING_REMINDER_CUSTOMER', 'BOOKING_REMINDER_VENDOR',
  'BOOKING_CANCELLED_CUSTOMER', 'BOOKING_CANCELLED_VENDOR', 'BOOKING_RESCHEDULED_CUSTOMER', 'BOOKING_RESCHEDULED_VENDOR',
];
// Every {{field}} each email used before the redesign, minus `location`: its Meet link and
// venue now come from meeting_url and venue.
const OLD_FIELDS = {
  BOOKING_OTP: ['otp'],
  AUTH_EMAIL_VERIFICATION: ['first_name', 'dashboard_url'],
  PASSWORD_RESET: ['otp'],
  SECURITY_PASSWORD_CHANGED: ['email', 'support_email', 'dashboard_url'],
  SECURITY_LOGIN_ALERT: ['login_time', 'ip_address', 'device_name', 'support_email'],
  BOOKING_CONFIRMED_CUSTOMER: ['vendor_name', 'booking_ref', 'first_name', 'service_name', 'booking_date', 'booking_time', 'booking_tz', 'calendar_url', 'invoice_block', 'manage_url'],
  BOOKING_CONFIRMED_VENDOR: ['service_name', 'user_name', 'booking_date', 'booking_time', 'booking_tz', 'calendar_url', 'dashboard_url'],
  BOOKING_REMINDER_CUSTOMER: ['service_name', 'vendor_name', 'first_name', 'booking_time', 'booking_date', 'action_label', 'action_link'],
  BOOKING_REMINDER_VENDOR: ['user_name', 'booking_time', 'service_name', 'booking_date', 'action_label', 'action_link'],
  BOOKING_CANCELLED_CUSTOMER: ['vendor_name', 'service_name', 'booking_date', 'booking_time', 'dashboard_url'],
  BOOKING_CANCELLED_VENDOR: ['user_name', 'service_name', 'booking_date', 'booking_time', 'dashboard_url'],
  // dashboard_url → ack_url / manage_url: the dashboard never confirmed anything and needs a login.
  BOOKING_RESCHEDULED_CUSTOMER: ['vendor_name', 'service_name', 'booking_date', 'booking_time'],
  BOOKING_RESCHEDULED_VENDOR: ['user_name', 'service_name', 'booking_date', 'booking_time', 'dashboard_url'],
};

const tpl = (key) => TEMPLATES.find((t) => t.event_key === key);
const render = (key, data = {}) => renderEmail(tpl(key), { data: { ...fixtures, ...data }, user, settings });
const booking = (over = {}) => bookingEmailData({
  serviceTitle: 'Career chat', hostName: 'Aastha Rao', guestName: 'Naman Acharya', scheduledAt: '2026-12-18T05:30:00Z',
  tz: 'Asia/Kolkata', bookingId: '1a2b3c4d-0000', durationMin: 45, online: true, actionLink: 'https://meet.google.com/abc', ...over,
});
const send = (key, data) => renderEmail(tpl(key), { data, user: { name: 'Naman Acharya', email: 'n@example.com' }, settings });

describe('batch 1 templates', () => {
  test('exactly these 13 use the transactional design', () => {
    const moved = TEMPLATES.filter((t) => readDesign(t.html_content));
    expect(moved.map((t) => t.event_key).sort()).toEqual([...BATCH_1].sort());
    expect(new Set(moved.map((t) => readDesign(t.html_content).opts.family))).toEqual(new Set(['transactional']));
  });

  test.each(BATCH_1)('%s keeps every detail the old email had', (key) => {
    const t = tpl(key);
    const all = [t.subject, t.preview_text, t.html_content, t.cta_label, t.cta_url, JSON.stringify(readDesign(t.html_content).opts)].join(' ');
    const lost = OLD_FIELDS[key].filter((f) => !new RegExp(`\\{\\{\\s*${f}\\s*\\}\\}|"key":"${f}"`).test(all));
    expect(lost).toEqual([]);
  });

  test.each(BATCH_1)('%s is safe to send', (key) => {
    const { subject, html, missing } = render(key);
    expect(missing).toEqual([]);
    expect(subject + html).not.toMatch(/\{\{|\}\}|undefined|href="#"/);
    expect(html).not.toMatch(/<svg|Unsubscribe|em-mascot/i);
    expect(subject + html).not.toContain('\u2014');
  });
});

describe('details that come and go', () => {
  test('online booking: join link and session length', () => {
    const { html, missing } = send('BOOKING_CONFIRMED_CUSTOMER', booking());
    expect(missing).toEqual([]);
    expect(html).toContain('href="https://meet.google.com/abc"');
    expect(html).toContain('11:00 am IST (45 min)');
    expect(html).not.toContain('>Location<');
  });

  test('in person: the place, and no join link', () => {
    const { html } = send('BOOKING_CONFIRMED_CUSTOMER', booking({ online: false, actionLink: '', hostLocation: 'Dharampeth, Nagpur' }));
    expect(html).toContain('>Location<');
    expect(html).toContain('Dharampeth, Nagpur');
    expect(html).not.toContain('>Join It<');
  });

  test('unknown length and venue leave no empty brackets or rows', () => {
    const { html } = send('BOOKING_CANCELLED_CUSTOMER', booking({ durationMin: undefined, online: undefined, actionLink: undefined }));
    expect(html).not.toContain('()');
    expect(html).not.toContain('>Location<');
  });

  test('paid booking shows the GST invoice link and the refund tiers', () => {
    const { html } = send('BOOKING_CONFIRMED_CUSTOMER', { ...booking(), invoice_block: '<p>Invoice <a href="https://x.test/inv">PDF</a></p>' });
    expect(html).toContain('<a href="https://x.test/inv">PDF</a>');
    expect(html).toMatch(/24 hours ahead for a full refund/);
    expect(html).toMatch(/within 24 hours a partial refund/i);
    expect(html).toMatch(/within 6 hours .*non-refundable/i);
  });

  test('reminder button follows the booking, and the guest can still manage it', () => {
    const { html } = send('BOOKING_REMINDER_CUSTOMER', booking({ online: false, actionLink: '', mapLink: 'https://maps.example/x' }));
    expect(html).toContain('>Get directions<');
    expect(html).toContain('href="https://maps.example/x"');
    expect(html).toContain('/manage-booking/');
  });

  test('host moved it: the guest gets a working confirm link and both times', () => {
    const { html } = send('BOOKING_RESCHEDULED_CUSTOMER', { ...booking(), ack_url: 'https://api.test/confirm?token=t', previous_time: 'Thu, 17 Dec 2026 at 4:00 pm IST' });
    expect(html).toContain('>Confirm new time<');
    expect(html).toContain('href="https://api.test/confirm?token=t"');
    expect(html).toContain('Thu, 17 Dec 2026 at 4:00 pm IST');
  });

  test('guest moved it: nothing to confirm', () => {
    const { html } = send('BOOKING_RESCHEDULED_CUSTOMER', { ...booking(), ack_url: '' });
    expect(html).not.toMatch(/confirm (the )?new time/i);
    expect(html).toContain('>View updated booking<');
    expect(html).toContain('/manage-booking/');
    expect(html).not.toContain('Previous time');
  });
});

describe('optional sections in templates', () => {
  const r = (s, ctx) => resolveString(s, ctx);
  test('show, hide, invert and nest', () => {
    expect(r('a{{#x}} b {{x}}{{/x}}', { x: '1' }).text).toBe('a b 1');
    expect(r('a{{#x}} b{{/x}}', { x: '' })).toEqual({ text: 'a', missing: [] });
    expect(r('a{{#x}} {{x}}{{/x}}', {})).toEqual({ text: 'a', missing: [] });
    expect(r('{{^x}}{{#y}}y{{/y}}{{/x}}', { y: '1' }).text).toBe('y');
  });
  test('a value cannot open a section', () => {
    expect(r('{{x}}', { x: '{{#y}}no{{/y}}' }).text).toBe('{{#y}}no{{/y}}');
  });
});
