/**
 * Batch 3 of the email redesign: 44 welcome, tip, milestone and nudge emails, plus the
 * weekly host summary. Same guards as batches 1 and 2, plus the unsubscribe rule.
 */
'use strict';

jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() }, supabase: {} }));

const TEMPLATES = require('../../config/emailTemplates');
const { readDesign } = require('../../services/email/emailShells');
const { renderEmail, isMarketing } = require('../../services/email/communicationEngine');
const { settings, user, data: fixtures } = require('../../services/email/emailFixtures');

// Every {{field}} each email used before the redesign (frozen from that version).
const OLD_FIELDS = require('./email-batch3-fields.json');
const BATCH_3 = [...Object.keys(OLD_FIELDS), 'WEEKLY_HOST_RECAP'];
// Personal or sensitive notes carry no mascot; so do designs approved without one.
const NO_MASCOT = [
  'PRO_UPGRADE_FOUNDER', 'ACCOUNT_PAUSED_BY_USER', 'BOOKING_COMPLETED_CUSTOMER', 'GUEST_REVIEW_NUDGE', 'PRO_TASTE_ENDING',
  'ACCOUNT_ANNIVERSARY', 'HOST_DORMANT_60D', 'HOST_DORMANT_90D', 'MILESTONE_10_BOOKINGS', 'WEEKLY_HOST_RECAP',
];
const tpl = (key) => TEMPLATES.find((t) => t.event_key === key);
const render = (key, data = {}) => renderEmail(tpl(key), { data: { ...fixtures, ...data }, user, settings });

test('the batch is the 44 planned emails, the free first booking and the weekly summary', () => {
  expect(BATCH_3).toHaveLength(46);
});

describe.each(BATCH_3)('%s', (key) => {
  test('uses the lifecycle family and keeps every old detail', () => {
    const t = tpl(key);
    expect(t).toBeDefined();
    expect(readDesign(t.html_content)?.opts.family).toBe('lifecycle');
    const all = [t.subject, t.preview_text, t.html_content, t.cta_label, t.cta_url, JSON.stringify(readDesign(t.html_content).opts)].join(' ');
    expect((OLD_FIELDS[key] || []).filter((f) => !new RegExp(`\\{\\{\\s*${f}\\s*\\}\\}|"key":"${f}"`).test(all))).toEqual([]);
  });

  test('is safe to send', () => {
    const { subject, html, missing } = render(key);
    expect(missing).toEqual([]);
    expect(subject + html).not.toMatch(/\{\{|\}\}|undefined|href="#"/);
    expect(html).not.toMatch(/<svg/i);
    expect(subject + html).not.toContain('\u2014');
    expect(/em-mascot/.test(html)).toBe(!NO_MASCOT.includes(key));
    expect(/>Unsubscribe</.test(html)).toBe(isMarketing(key));
    for (const m of html.match(/0% (Meeticulous )?(platform )?commission[^.<]{0,40}/g) || []) expect(m).toMatch(/appointments/);
  });
});

describe('weekly summary', () => {
  test('can be unsubscribed from', () => expect(isMarketing('WEEKLY_HOST_RECAP')).toBe(true));
  test('a week with no earnings never says ₹0', () => {
    const { subject, html } = render('WEEKLY_HOST_RECAP', { earned_amount: '' });
    expect(subject).toBe('Your week on Meeticulous');
    expect(html).not.toMatch(/₹|Earned/);
  });
  test('a paid week shows the amount', () => {
    const { subject, html } = render('WEEKLY_HOST_RECAP', { earned_amount: '₹2,400' });
    expect(subject).toContain('₹2,400 earned');
    expect(html).toContain('Earned');
  });
});

test('the founder\'s notes keep his photo signature', () => {
  for (const key of ['GUEST_WELCOME', 'PRO_UPGRADE_FOUNDER']) expect(render(key).html).toMatch(/<img[^>]*alt="Shubham"/);
});

describe.each(['MILESTONE_FIRST_BOOKING', 'MILESTONE_FIRST_FREE_BOOKING'])('%s', (key) => {
  test('names the WhatsApp days that are real', () => {
    expect(render(key, { reminder_days: '60' }).html).toContain('For the next 60 days');
    expect(render(key).html).not.toMatch(/reschedule/i); // a Pro-only alert, never part of the free days
  });
  test('says nothing about WhatsApp or Pro when no free days start', () => {
    const { html, missing } = render(key, { reminder_days: '' });
    expect(missing).toEqual([]);
    expect(html).not.toMatch(/WhatsApp|\bPro\b|\/upgrade/);
    expect(html).toMatch(/dashboard\/bookings"[\s\S]*See your booking/);
  });
});

test('the first paid booking offers Pro only next to the free days', () => {
  expect(render('MILESTONE_FIRST_BOOKING').html).toMatch(/upgrade\?src=first_booking"[\s\S]*Keep WhatsApp reminders with Pro/);
});

// Reschedule alerts are Pro-only, so a free host never had them to lose.
test('the email that ends the free WhatsApp days does not take away reschedule alerts', () => {
  const { html } = render('PRO_TASTE_ENDED');
  expect(html).toContain('Your guests now get email reminders only.');
  expect(html).not.toMatch(/reschedule/i);
});

test('the email that starts them promises WhatsApp reminders only, until the real date', () => {
  const { html } = render('PRO_TASTE_STARTED', { taste_ends_on: '26 Feb' });
  expect(html).toContain('Your guests get WhatsApp reminders until 26 Feb. That is Pro, on us.');
  expect(html).not.toMatch(/reschedule|14 days/i); // the free days are 60 for some hosts
});
