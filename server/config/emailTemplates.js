/**
 * emailTemplates.js — seed definitions for every Communication Engine template.
 *
 * html_content is the BODY ONLY. Header (constant logo + accent category pill)
 * and footer (company info, links, address) are added by emailLayout.js. No
 * template carries its own layout chrome.
 *
 * Bodies compose hero blocks from emailComponents (otpBox, bookingCard, infoCard,
 * countdown, banner, celebration, amountRow). Since the 2026-11 redesign every
 * category resolves to the same crimson theme and the header pill is the one
 * status label. The crimson CTA is added by the layout.
 *
 * Placeholders use {{snake_case}} and are resolved at send time.
 * See placeholderResolver.js for globals always available.
 *
 * email_category: short label rendered in the header pill (right side) + the key
 *                 the theme/glyph is resolved from.
 * email_reason:   legal copy rendered at the bottom of the footer.
 */

const C = require('../services/email/emailComponents');
const { color: T, font: F, radius: R } = require('../services/email/emailTokens.generated');

// Prose helpers on the Loop & Slot tokens (2026-12). Spacing runs top-down: every block
// owns its top margin, so helpers and components stack without double gaps. The header
// sign is the only status label, so bodies carry no eyebrow repeating it.
// Fee disclosure under every Pro price claim (canonical-pricing brief, 2026-12-08).
const UPGRADE_DISCLOSURE = "Starter's 9% includes the payment charge, GST, TDS and TCS once your PAN is on file. On Pro, the payment charge and TDS/TCS come off your payout. Every payout statement shows the full breakdown. Your guests' ₹10 Platform Fee (GST included, appointments of ₹300 or more) is the same on both plans.";

// ── New design families (2026-12) ─────────────────────────────────────────────
const { PRO_PAYS_FROM } = require('../lib/planCopy');
const D = require('../services/email/p0/components');
const { design } = require('../services/email/emailShells');
const G = require('../services/email/community/components');
const { renderMascotSvg } = require('../services/email/p0/mascots');
const ADD_TO_CALENDAR = { label: 'Add to Google Calendar', key: 'calendar_url' };
// The booking card on live placeholders: join link, place and length appear only when known.
const bookingCard = ({ role, name, status = 'confirmed' }) => D.EmailBookingCard({
  live: true, status, counterpartRole: role, counterpartName: name, serviceName: '{{service_name}}',
  dayOfWeek: '{{day_of_week}}', dayNumber: '{{day_number}}', monthLabel: '{{month_label}}',
  dateLabel: '{{booking_date}}', timeLabel: '{{booking_time}}', timezone: '{{booking_tz}}{{#duration}} ({{duration}}){{/duration}}',
  location: '{{venue}}', meetingUrl: '{{meeting_url}}', bookingRef: '{{booking_ref}}',
});
const hero = (headline, subtext) => D.EmailHero({ variant: 'transactional', headline, subtext });
// Lifecycle family. With a tag: wordmark header + tag. Without: the signature ee header.
const CTA = '<!--cta-->';
const life = (tag = '', icon = '') => design(tag ? { family: 'lifecycle', style: 'wordmark', tag, icon } : { family: 'lifecycle' });
const top = (headline, subtext) => D.EmailHero({ headline, subtext });
const mascot = (preset, alt, eyebrow, caption) => D.EmailIllustration({ preset, alt, eyebrow, caption });
const para = (text) => D.EmailParagraph(text);
// First-booking emails: shown only to a host whose free WhatsApp days start now.
const WHATSAPP_DAYS = `{{#reminder_days}}${para('For the next {{reminder_days}} days your clients get those reminders on WhatsApp too. After that they come by email, unless you move to Pro.')}{{/reminder_days}}`;
const small = (text) => D.EmailParagraph(text, { muted: true, size: 13 });
const weekRow = (earned) => D.EmailMetricRow({ items: [
  earned, { label: 'Booked', value: '{{bookings_count}}', sub: 'This week' }, { label: 'Coming up', value: '{{upcoming_count}}', sub: 'Next 7 days' },
] });
const FOUNDER = C.signOff('Shubham', 'Founder, Meeticulous');
// Community family: wordmark + room tag on the left, pill on the right.
const community = (opts) => design({ family: 'community', ...opts });
const GST_INVOICE = { label: 'View GST invoice', key: 'invoice_url' }; // no invoice_url → no button
const planReceipt = (statusLabel) => D.EmailPaymentSummary({
  amount: '{{amount_charged}}', status: 'paid', statusLabel, rows: [['Plan', '{{plan_name}}'], ['Next renewal', '{{expiry_date}}']],
});
const timeChange = `{{#previous_time}}${D.EmailRescheduleDiff({ previousTime: '{{previous_time}}', newTime: '{{booking_date}} at {{booking_time}} {{booking_tz}}' })}{{/previous_time}}`;

const TEMPLATES = [

  // ── Authentication ──────────────────────────────────────────────────────────
  // Batch 1 of the 2026-12 redesign: transactional family (services/email/emailShells.js),
  // composed from the approved design components. {{#key}}…{{/key}} drops out when the
  // booking has no such detail; {{^key}}…{{/key}} is the fallback.

  {
    event_key: 'BOOKING_OTP', sender_key: 'verify', audience: 'all', category: 'Authentication',
    name: 'OTP Verification', subject: 'Your Meeticulous verification code: {{otp}}',
    preview_text: 'Use {{otp}} to verify. It expires in 10 minutes.',
    email_category: 'Security Check',
    email_reason: 'You received this email because a verification code was requested for this address.',
    html_content:
      design({ family: 'transactional', status: 'verification', label: 'Verification' }) +
      D.EmailHero({ variant: 'transactional', headline: 'Your verification code', subtext: 'Enter this code to continue on Meeticulous. Do not share it with anyone.' }) +
      D.EmailOTP({ code: '{{otp}}', label: 'One-time verification code' }) +
      D.EmailNotice({ title: 'Keep this code to yourself', body: 'Meeticulous will never ask you for this code over a call, WhatsApp or email. If you did not request it, you can ignore this message.' }),
    cta_label: '', cta_url: '',
  },

  {
    event_key: 'AUTH_EMAIL_VERIFICATION', sender_key: 'verify', audience: 'all', category: 'Authentication',
    name: 'Email Verification', subject: 'Verify your Meeticulous email address',
    preview_text: 'Confirm your email address so we know where to send your bookings and receipts.',
    email_category: 'Security Check',
    email_reason: 'You received this email because email verification was requested for your Meeticulous account.',
    html_content:
      design({ family: 'transactional', status: 'verification', label: 'Verification' }) +
      D.EmailHero({ variant: 'transactional', headline: 'Confirm your email, {{first_name}}', subtext: 'Tap the button below to verify your email address. We will send your booking confirmations, reminders and receipts here.' }) +
      '<!--cta-->' +
      D.EmailParagraph('This link expires in 24 hours.', { muted: true, size: 13 }) +
      D.EmailNotice({ title: 'Did not sign up for Meeticulous?', body: 'You can safely ignore this email.' }),
    cta_label: 'Verify email', cta_url: '{{dashboard_url}}',
  },

  {
    event_key: 'PASSWORD_RESET', sender_key: 'verify', audience: 'all', category: 'Authentication',
    name: 'Password Reset', subject: 'Your Meeticulous password reset code',
    preview_text: 'Use {{otp}} to reset your password. It expires in 10 minutes.',
    email_category: 'Security Check',
    email_reason: 'You received this email because a password reset was requested for your account.',
    html_content:
      design({ family: 'transactional', status: 'security' }) +
      D.EmailHero({ variant: 'transactional', headline: 'Reset your password', subtext: 'We received a request to reset your Meeticulous password. Enter this code to set a new one.' }) +
      D.EmailOTP({ code: '{{otp}}', label: 'Password reset code' }) +
      D.EmailNotice({ title: 'Did not ask for a password reset?', body: 'Your password has not changed, and you can ignore this email. Reply to us if you think someone is trying to get into your account.' }),
    cta_label: '', cta_url: '',
  },

  // ── Security ────────────────────────────────────────────────────────────────

  {
    event_key: 'SECURITY_PASSWORD_CHANGED', sender_key: 'verify', audience: 'all', category: 'Security',
    name: 'Password Changed', subject: 'Your Meeticulous password was changed',
    preview_text: 'If this was you, there is nothing to do.',
    email_category: 'Security Alert',
    email_reason: 'You received this email because your account password was changed.',
    html_content:
      design({ family: 'transactional', status: 'security' }) +
      D.EmailHero({ variant: 'transactional', headline: 'Your password was changed', subtext: 'The password for your Meeticulous account was just changed. If this was you, there is nothing to do.' }) +
      D.EmailDetails([['Account', '{{email}}']]) +
      D.EmailNotice({ tone: 'error', title: 'Was this not you?', body: 'Reset your password right away, then write to {{support_email}}.' }),
    cta_label: 'Secure my account', cta_url: '{{dashboard_url}}',
  },

  {
    event_key: 'SECURITY_EMAIL_CHANGED', sender_key: 'verify', audience: 'all', category: 'Security',
    name: 'Sign-in Email Changed', subject: 'The sign-in email of your Meeticulous account was changed',
    preview_text: 'This address no longer signs in to your account.',
    email_category: 'Security Alert',
    email_reason: 'You received this email because this address was the sign-in email of a Meeticulous account.',
    html_content:
      design({ family: 'transactional', status: 'security' }) +
      D.EmailHero({ variant: 'transactional', headline: 'Your sign-in email was changed', subtext: 'Our team changed the email that signs in to your Meeticulous account. This address no longer works, and you are signed out on all devices.' }) +
      D.EmailDetails([['Old email', '{{email}}']]) +
      D.EmailNotice({ tone: 'error', title: 'Did you not ask for this?', body: 'Write to {{support_email}} right away, so that we can check it and secure your account.' }),
    cta_label: '', cta_url: '',
  },

  {
    event_key: 'SECURITY_LOGIN_ALERT', sender_key: 'verify', audience: 'all', category: 'Security',
    name: 'Login Alert', subject: 'New sign-in to your Meeticulous account',
    preview_text: 'Check that this sign-in was you.',
    email_category: 'Security Alert',
    email_reason: 'You received this email because there was a new sign-in to your account.',
    html_content:
      design({ family: 'transactional', status: 'security' }) +
      D.EmailHero({ variant: 'transactional', headline: 'New sign-in to your account', subtext: 'Someone just signed in to your Meeticulous account. If this was you, there is nothing to do.' }) +
      D.EmailDetails([['Time', '{{login_time}}'], ['Device', '{{device_name}}'], ['IP address', '{{ip_address}}']]) +
      D.EmailNotice({ tone: 'error', title: 'Was this not you?', body: 'Reset your password right away, then write to {{support_email}}.' }),
    cta_label: '', cta_url: '',
  },

  // ── Booking — Confirmed ─────────────────────────────────────────────────────

  {
    event_key: 'BOOKING_CONFIRMED_CUSTOMER', sender_key: 'bookings', audience: 'all', category: 'Booking',
    name: 'Booking Confirmed — Customer', subject: 'You are booked for {{booking_date}}: {{service_name}}',
    preview_text: '{{service_name}} with {{vendor_name}} at {{booking_time}} {{booking_tz}}.',
    email_category: 'Booking Confirmed',
    email_reason: 'You received this confirmation because you booked an appointment on Meeticulous.',
    html_content:
      design({ family: 'transactional', status: 'confirmed', second: ADD_TO_CALENDAR }) +
      D.EmailHero({ variant: 'transactional', headline: 'You are all set, {{first_name}}.', subtext: '{{vendor_name}} is expecting you for {{service_name}}. Add it to your calendar now so the time does not slip, and join a couple of minutes early.' }) +
      bookingCard({ role: 'Host', name: '{{vendor_name}}' }) +
      // Invoice line is caller-built (raw-HTML {{invoice_block}} token): the full
      // "GST tax invoice is ready — <a>…</a>" <p> for a paid booking, '' for a
      // free one. A free booking has no invoice, so the old hard-coded line left a
      // dead link AND fired an admin "unresolved placeholder: invoice_url" alert on
      // every free booking. Paid path builds the <p>; free path passes ''.
      '{{invoice_block}}' +
      '<!--cta-->' +
      D.EmailNotice({ title: 'Plans change?', body: 'Reschedule or cancel from the button above, no login needed. Cancel at least 24 hours ahead for a full refund; within 24 hours a partial refund applies, and within 6 hours the slot is non-refundable.' }),
    // CTA → the public manage/cancel page (works without a login, unlike the
    // dashboard) so anonymous OTP guests can self-serve (#516).
    cta_label: 'View or manage booking', cta_url: '{{manage_url}}',
  },

  {
    event_key: 'BOOKING_CONFIRMED_VENDOR', sender_key: 'bookings', audience: 'all', category: 'Booking',
    name: 'Booking Confirmed — Vendor', subject: 'New booking: {{service_name}} with {{user_name}}',
    preview_text: '{{user_name}} booked {{service_name}} for {{booking_date}} at {{booking_time}} {{booking_tz}}.',
    email_category: 'New Booking',
    email_reason: 'You received this email because a guest booked an appointment on your Meeticulous page.',
    html_content:
      design({ family: 'transactional', status: 'confirmed', label: 'New booking', second: ADD_TO_CALENDAR }) +
      D.EmailHero({ variant: 'transactional', headline: 'You have a new booking, {{first_name}}.', subtext: '{{user_name}} just booked {{service_name}}. It is confirmed and on your schedule.' }) +
      bookingCard({ role: 'Guest', name: '{{user_name}}' }) +
      '<!--cta-->' +
      D.EmailNotice({ title: 'Need a different time?', body: 'You can reschedule this booking from your dashboard.' }),
    cta_label: 'Open dashboard', cta_url: '{{dashboard_url}}',
  },

  // ── Booking — Reminder ──────────────────────────────────────────────────────

  {
    event_key: 'BOOKING_REMINDER_CUSTOMER', sender_key: 'bookings', audience: 'all', category: 'Booking',
    name: 'Booking Reminder — Customer', subject: 'Reminder: {{service_name}} on {{booking_date}} at {{booking_time}}',
    preview_text: 'Your session with {{vendor_name}} is coming up.',
    email_category: 'Reminder',
    email_reason: 'You received this reminder because you have an upcoming appointment on Meeticulous.',
    html_content:
      design({ family: 'transactional', status: 'reminder', second: { label: 'Manage booking', key: 'manage_url' } }) +
      D.EmailHero({ variant: 'transactional', headline: 'See you soon, {{first_name}}.', subtext: 'Your session with {{vendor_name}} is coming up. Be there a couple of minutes early.' }) +
      bookingCard({ role: 'Host', name: '{{vendor_name}}' }),
    cta_label: '{{action_label}}', cta_url: '{{action_link}}',
  },

  {
    event_key: 'BOOKING_REMINDER_VENDOR', sender_key: 'bookings', audience: 'all', category: 'Booking',
    name: 'Booking Reminder — Vendor', subject: 'Reminder: {{user_name}} on {{booking_date}} at {{booking_time}}',
    preview_text: 'Your {{service_name}} session is coming up.',
    email_category: 'Reminder',
    email_reason: 'You received this reminder because you have an upcoming session on Meeticulous.',
    html_content:
      design({ family: 'transactional', status: 'reminder', second: { label: 'Open dashboard', key: 'dashboard_url' } }) +
      D.EmailHero({ variant: 'transactional', headline: 'You have a session soon, {{first_name}}.', subtext: 'Your {{service_name}} session with {{user_name}} is coming up.' }) +
      bookingCard({ role: 'Guest', name: '{{user_name}}' }),
    cta_label: '{{action_label}}', cta_url: '{{action_link}}',
  },

  // ── Booking — Cancelled ─────────────────────────────────────────────────────

  {
    event_key: 'BOOKING_CANCELLED_CUSTOMER', sender_key: 'bookings', audience: 'all', category: 'Booking',
    name: 'Booking Cancelled — Customer', subject: 'Cancelled: {{service_name}} on {{booking_date}}',
    preview_text: 'Your booking with {{vendor_name}} was cancelled. Refund details are inside.',
    email_category: 'Booking Cancelled',
    email_reason: 'You received this notice because an appointment on your Meeticulous account was cancelled.',
    // Receipt frame, warm first line (PR-8 empathy reframe). The cancellation
    // itself is a known loss for the guest — acknowledge it, then show the record.
    html_content:
      design({ family: 'transactional', status: 'cancelled' }) +
      D.EmailHero({ variant: 'transactional', headline: 'Your booking was cancelled', subtext: 'Sorry you will not be meeting {{vendor_name}} this time. You do not need to show up for this slot.' }) +
      bookingCard({ role: 'Host', name: '{{vendor_name}}', status: 'cancelled' }) +
      D.EmailNotice({ title: 'Refund and next steps', body: 'If a refund is due on this booking, it is on its way. Most reach you within 5 to 7 working days. If anything looks wrong, reply to this email and we will take a look.' }),
    cta_label: 'Find another slot', cta_url: '{{dashboard_url}}',
  },

  {
    event_key: 'BOOKING_CANCELLED_VENDOR', sender_key: 'bookings', audience: 'all', category: 'Booking',
    name: 'Booking Cancelled — Vendor', subject: 'Cancelled: {{user_name}} on {{booking_date}} at {{booking_time}}',
    preview_text: '{{service_name}} with {{user_name}} is no longer on your schedule.',
    email_category: 'Booking Cancelled',
    email_reason: 'You received this notice because a booking on your Meeticulous page was cancelled.',
    html_content:
      design({ family: 'transactional', status: 'cancelled' }) +
      D.EmailHero({ variant: 'transactional', headline: 'A booking was cancelled', subtext: 'Hi {{first_name}}, the booking below with {{user_name}} is no longer active. You do not need to join this session.' }) +
      bookingCard({ role: 'Guest', name: '{{user_name}}', status: 'cancelled' }),
    cta_label: 'Open dashboard', cta_url: '{{dashboard_url}}',
  },

  // ── Booking — Completed ─────────────────────────────────────────────────────

  {
    event_key: 'BOOKING_COMPLETED_CUSTOMER', sender_key: 'bookings', audience: 'all', category: 'Booking',
    name: 'Booking Completed — Customer', subject: 'Thank you for booking with {{vendor_name}}',
    // No review_url = the host takes no reviews (services/hostReviews.js): thank them, ask for nothing.
    preview_text: '{{#review_url}}How was your session with {{vendor_name}}?{{/review_url}}{{^review_url}}Your session with {{vendor_name}} is complete.{{/review_url}}',
    email_category: 'Session Complete',
    email_reason: 'You received this email because your session was marked as complete.',
    html_content:
      life('Thank you', 'message-circle') + top('Hope your session went well, {{first_name}}.', 'Thank you for booking with {{vendor_name}}.{{#review_url}} A quick review helps them, and helps the next guest decide.{{/review_url}}') +
      D.EmailDetails([['Service', '{{service_name}}'], ['Host', '{{vendor_name}}'], ['When', '{{booking_date}} at {{booking_time}}']]) +
      CTA + small('Did something feel off? Reply to this email and we will take a look.'),
    cta_label: '{{#review_url}}Leave a review{{/review_url}}{{^review_url}}Book again{{/review_url}}',
    cta_url: '{{#review_url}}{{review_url}}{{/review_url}}{{^review_url}}{{profile_url}}{{/review_url}}',
  },

  {
    event_key: 'BOOKING_COMPLETED_VENDOR', sender_key: 'bookings', audience: 'all', category: 'Booking',
    name: 'Booking Completed — Vendor', subject: 'Session with {{user_name}} marked complete',
    preview_text: 'Your session with {{user_name}} is complete.',
    email_category: 'Session Complete',
    email_reason: 'You received this email because a session was marked complete on your account.',
    html_content:
      life('Session complete', 'calendar-plus') + top('That is another session done.', 'Your session with {{user_name}} has been marked complete.') +
      D.EmailDetails([['Guest', '{{user_name}}'], ['Service', '{{service_name}}'], ['When', '{{booking_date}} at {{booking_time}}']]) +
      mascot('pal-happy', 'Pal, a Meeticulous mascot, smiling', 'Good time to share', 'Keep your booking link handy for when they want the next one.'),
    cta_label: 'View earnings', cta_url: '{{dashboard_url}}/payments/transactions',
  },

  {
    event_key: 'REBOOK_NUDGE_CUSTOMER', audience: 'all', category: 'Marketing', sender_key: 'news',
    name: 'Rebook Nudge — Customer', subject: 'Ready for another session with {{vendor_name}}?',
    preview_text: 'Pick a new time with {{vendor_name}} in a tap.',
    email_category: 'Session Complete',
    email_reason: 'You received this because you recently booked a session on Meeticulous.',
    html_content:
      life() + top('Ready for another session, {{first_name}}?', 'Hope your session with {{vendor_name}} went well. When you want the next one, their open times are a tap away.') +
      D.EmailDetails([['Last session', '{{service_name}}'], ['Host', '{{vendor_name}}']]) +
      mascot('pal-happy', 'Pal, a Meeticulous mascot, smiling', 'Same simple booking', 'Pick a time, confirm, and we take care of the reminders.'),
    cta_label: 'Book again', cta_url: '{{profile_url}}',
  },

  // ── Booking — Rescheduled ───────────────────────────────────────────────────

  {
    event_key: 'BOOKING_RESCHEDULED_CUSTOMER', sender_key: 'bookings', audience: 'all', category: 'Booking',
    name: 'Booking Rescheduled — Customer', subject: 'Rescheduled: {{service_name}} is now {{booking_date}} at {{booking_time}}',
    preview_text: '{{#ack_url}}Please confirm the new time.{{/ack_url}}{{^ack_url}}Your updated details are inside.{{/ack_url}}',
    email_category: 'Rescheduled',
    email_reason: 'You received this update because your appointment on Meeticulous was rescheduled.',
    // ack_url is set only when the HOST moved the booking: the guest then confirms it.
    html_content:
      design({ family: 'transactional', status: 'rescheduled', second: ADD_TO_CALENDAR }) +
      D.EmailHero({ variant: 'transactional', headline: 'Your appointment time has changed.', subtext: 'Hi {{first_name}}, your session with {{vendor_name}} has a new time.{{#ack_url}} Please confirm that it works for you.{{/ack_url}}' }) +
      timeChange +
      bookingCard({ role: 'Host', name: '{{vendor_name}}', status: 'rescheduled' }),
    cta_label: '{{#ack_url}}Confirm new time{{/ack_url}}{{^ack_url}}View updated booking{{/ack_url}}',
    cta_url: '{{#ack_url}}{{ack_url}}{{/ack_url}}{{^ack_url}}{{manage_url}}{{/ack_url}}',
  },

  {
    event_key: 'BOOKING_RESCHEDULED_VENDOR', sender_key: 'bookings', audience: 'all', category: 'Booking',
    name: 'Booking Rescheduled — Vendor', subject: 'Rescheduled: {{user_name}} is now {{booking_date}} at {{booking_time}}',
    preview_text: '{{service_name}} with {{user_name}} has a new time.',
    email_category: 'Rescheduled',
    email_reason: 'You received this update because a booking on your Meeticulous page was rescheduled.',
    html_content:
      design({ family: 'transactional', status: 'rescheduled', second: ADD_TO_CALENDAR }) +
      D.EmailHero({ variant: 'transactional', headline: 'A booking has a new time.', subtext: 'Hi {{first_name}}, your session with {{user_name}} is now at the time below.' }) +
      timeChange +
      bookingCard({ role: 'Guest', name: '{{user_name}}', status: 'rescheduled' }),
    cta_label: 'Open dashboard', cta_url: '{{dashboard_url}}',
  },

  // ── Profile ─────────────────────────────────────────────────────────────────

  {
    event_key: 'PROFILE_COMPLETION_REMINDER', audience: 'all', category: 'Profile', sender_key: 'tithi',
    name: 'Profile Completion Reminder', subject: 'Your page is one step from live',
    preview_text: 'Your page is claimed. Finish it and start taking bookings.',
    email_category: 'Onboarding',
    email_reason: 'You received this email because your Meeticulous profile is incomplete.',
    html_content:
      life('Setup reminder', 'clock') + top('You are one step from live, {{first_name}}.', "You claimed meeticulous.com/{{slug}} but haven't published it yet. It's saved and waiting, and the last step takes two minutes.") +
      mascot('pal-curious', 'Pal, a Meeticulous mascot, peeking in', 'One step left', 'Finish and publish. Then your link works and people can book you.') +
      CTA + small('Stuck on something? Reply to this email and we will help you set it up.'),
    cta_label: 'Publish my page', cta_url: '{{dashboard_url}}',
  },

  {
    event_key: 'PROFILE_VERIFIED', sender_key: 'account', audience: 'all', category: 'Profile',
    name: 'Verification Approved', subject: "You're verified on Meeticulous",
    preview_text: 'Your verification was approved.',
    email_category: 'Onboarding',
    email_reason: 'You received this email because your account verification status was updated.',
    html_content:
      design({ family: 'transactional', status: 'confirmed', label: 'Verified' }) +
      hero('You are verified, {{first_name}}.', 'A verified badge now appears on your public page, so guests know it is really you.') +
      D.EmailDetails([['Verification', '{{verification_status}}']]),
    cta_label: 'View my page', cta_url: '{{profile_url}}',
  },

  {
    event_key: 'PROFILE_REJECTED', sender_key: 'account', audience: 'all', category: 'Profile',
    name: 'Verification Rejected', subject: 'Update needed on your verification',
    preview_text: 'Your verification needs another look.',
    email_category: 'Action Needed',
    email_reason: 'You received this email because your account verification needs your attention.',
    html_content:
      design({ family: 'transactional', status: 'pending' }) +
      hero('Your verification needs another look', 'We could not approve your verification this time. Check the requirements and send it again.') +
      D.EmailDetails([['Verification', '{{verification_status}}']]) +
      D.EmailNotice({ title: 'Need a hand?', body: 'Write to {{support_email}} and we will help you through it.' }),
    cta_label: 'Review and resubmit', cta_url: '{{dashboard_url}}',
  },

  {
    event_key: 'KYC_APPROVED', sender_key: 'account', audience: 'vendor', category: 'Profile',
    name: 'KYC Approved', subject: 'Your KYC is approved and payouts are unlocked',
    preview_text: 'Your identity check was approved. Payouts are unlocked.',
    email_category: 'Onboarding',
    email_reason: 'You received this email because your KYC verification status was updated.',
    html_content:
      design({ family: 'transactional', status: 'confirmed', label: 'KYC approved' }) +
      hero('You are verified, {{first_name}}.', 'Your identity check was approved, and payouts are now unlocked. You can follow every payout from your dashboard.') +
      D.EmailDetails([['KYC', 'Approved'], ['Payouts', 'Unlocked']]),
    cta_label: 'Go to payouts', cta_url: '{{dashboard_url}}/payments/payouts',
  },

  {
    event_key: 'KYC_REJECTED', sender_key: 'account', audience: 'vendor', category: 'Profile',
    name: 'KYC Rejected', subject: 'Action needed on your KYC verification',
    preview_text: 'See what to fix, then send it again.',
    email_category: 'Action Needed',
    email_reason: 'You received this email because your KYC verification needs your attention.',
    html_content:
      design({ family: 'transactional', status: 'pending' }) +
      hero('Your KYC needs another look', 'We could not approve your KYC this time. Here is what to fix before you send it again.') +
      D.EmailNotice({ tone: 'warning', title: 'What to fix', body: '{{review_note}}' }) +
      '<!--cta-->' +
      D.EmailParagraph('Questions? Write to {{support_email}}.', { muted: true, size: 13 }),
    cta_label: 'Review and resubmit', cta_url: '{{dashboard_url}}/kyc',
  },

  // Sent once by services/hostWebhooks.js when a webhook has had no success for 3 days.
  // webhook_host is the address's host name only: the full URL's path is often a secret.
  {
    event_key: 'HOST_WEBHOOK_PAUSED', sender_key: 'account', audience: 'vendor', category: 'Profile',
    name: 'Webhook Paused', subject: 'We paused one of your webhooks',
    preview_text: 'Your bookings are not affected. Fix the address and turn it back on.',
    email_category: 'Action Needed',
    email_reason: 'You received this email because a webhook on your Meeticulous account was paused.',
    html_content:
      design({ family: 'transactional', status: 'pending', label: 'Action required' }) +
      hero('We paused your webhook, {{first_name}}.', '{{#webhook_host}}{{webhook_host}}{{/webhook_host}}{{^webhook_host}}Your webhook address{{/webhook_host}} has not accepted our booking updates for 3 days, so we stopped sending to it.') +
      D.EmailNotice({ title: 'Your bookings are not affected', body: 'Guests can still book and pay as usual. Only the messages to your address have stopped, and bookings made while it is paused will not be sent later.' }) +
      '<!--cta-->' +
      D.EmailParagraph('Fix the address, then turn the webhook back on in Settings, under Integrations.', { muted: true, size: 13 }),
    cta_label: 'Open settings', cta_url: '{{dashboard_url}}/settings/integrations',
  },

  // ── Badge ────────────────────────────────────────────────────────────────────

  {
    event_key: 'BADGE_UNLOCKED', audience: 'all', category: 'Badge', sender_key: 'news',
    name: 'Badge Unlocked', subject: 'You earned the {{badge_name}} badge',
    preview_text: 'A new badge just landed on your profile.',
    email_category: 'Achievement Unlocked',
    email_reason: 'You received this email because you earned a new achievement on Meeticulous.',
    html_content:
      life('New badge', 'gift') + top('You earned the {{badge_name}} badge, {{first_name}}!', '{{badge_description}}') +
      mascot('ankur-pal-celebrate', 'Ankur and Pal, Meeticulous mascots, cheering', 'Nicely done', 'It just landed on your profile.'),
    cta_label: 'See my badges', cta_url: '{{profile_url}}/badges',
  },

  // Needs Improvement went public on the host's page (badgeNotify). Transactional:
  // a host must never learn this from a guest. Clears on its own (badge rules
  // only look at the last 10 reviews and 90 days of cancellations).
  {
    event_key: 'BADGE_NEEDS_IMPROVEMENT', sender_key: 'account', audience: 'vendor', category: 'Badge',
    name: 'Needs Improvement Badge', subject: 'A Needs Improvement badge is on your Meeticulous page',
    preview_text: 'It clears on its own as your reviews and cancellations improve.',
    email_category: 'Account Update',
    email_reason: 'You received this email because a badge on your public Meeticulous page changed.',
    html_content:
      life('Your page', 'users') + top('A Needs Improvement badge is on your page, {{first_name}}', 'Your recent guest reviews or cancellations crossed our line, so guests now see a Needs Improvement badge on your page.') +
      D.EmailNotice({ title: 'It is not permanent', body: 'It only looks at your last 10 reviews and the last 90 days of cancellations, so it clears on its own as things improve.' }) +
      CTA + mascot('pal-curious', 'Pal, a Meeticulous mascot, peeking in', 'Where to start', 'Your dashboard shows exactly what triggered it and what clears it.'),
    cta_label: 'See what to fix', cta_url: '{{dashboard_url}}/grow/badges',
  },

  // ── Milestones ───────────────────────────────────────────────────────────────

  {
    // Consolidated with PRO_TASTE_STARTED: one email on first booking, not two.
    // PRO_TASTE_STARTED now sends the in-app bell only — the Pro Taste gift is
    // announced here, in Shubham's voice. ENDING and ENDED keep their own emails.
    // reminder_days is filled only when the free WhatsApp days really start with this booking
    // (services/firstBookingEmail.js); a Pro host sees neither that line nor the Pro button.
    event_key: 'MILESTONE_FIRST_BOOKING', audience: 'all', category: 'Badge', sender_key: 'shubham',
    name: 'Milestone — First Paid Booking', subject: 'Your first paid booking on Meeticulous!',
    preview_text: 'A note from Shubham, and what happens next.',
    email_category: 'Achievement Unlocked',
    email_reason: 'You received this email because you reached a booking milestone on Meeticulous.',
    html_content:
      life() + top('Your first paid booking is in, {{first_name}}', 'This is the start of something. Someone found you on Meeticulous, and they chose you. That matters.') +
      mascot('ankur-pal-celebrate', 'Ankur and Pal, Meeticulous mascots, cheering', 'What happens next', 'We remind you and your client 24 hours and 1 hour before the session.') +
      WHATSAPP_DAYS + CTA +
      para('Nothing to do right now. Go run the booking. Hit reply any time, I read these.') + C.signOff('Shubham', 'Founder, Meeticulous'),
    cta_label: '{{#reminder_days}}Keep WhatsApp reminders with Pro{{/reminder_days}}{{^reminder_days}}See your booking{{/reminder_days}}',
    cta_url: '{{dashboard_url}}{{#reminder_days}}/upgrade?src=first_booking{{/reminder_days}}{{^reminder_days}}/bookings{{/reminder_days}}',
  },

  {
    // The same note for a host whose first booking is free. A host gets one of the two, never
    // both (services/firstBookingEmail.js). reminder_days is filled only when the WhatsApp
    // reminders really start with this booking.
    event_key: 'MILESTONE_FIRST_FREE_BOOKING', audience: 'all', category: 'Badge', sender_key: 'shubham',
    name: 'Milestone — First Booking (free)', subject: 'Your first booking on Meeticulous',
    preview_text: 'A note from Shubham, and what happens next.',
    email_category: 'Achievement Unlocked',
    email_reason: 'You received this email because you reached a booking milestone on Meeticulous.',
    html_content:
      life() + top('Your first booking is in, {{first_name}}', 'Someone picked a time with you: {{service_name}}, {{booking_date}} at {{booking_time}}. The first one is the hardest to get.') +
      mascot('ankur-pal-celebrate', 'Ankur and Pal, Meeticulous mascots, cheering', 'What happens next', 'We remind you and your client 24 hours and 1 hour before the session.') +
      WHATSAPP_DAYS + CTA +
      para('You don\'t need to do anything now. If something about the booking looks wrong, reply to this email. I read these.') + C.signOff('Shubham', 'Founder, Meeticulous'),
    cta_label: 'See your booking', cta_url: '{{dashboard_url}}/bookings',
  },

  {
    event_key: 'MILESTONE_10_BOOKINGS', audience: 'all', category: 'Badge', sender_key: 'news',
    name: 'Milestone — 10 Bookings', subject: '10 bookings and counting!',
    preview_text: "You've reached {{milestone_value}} bookings.",
    email_category: 'Achievement Unlocked',
    email_reason: 'You received this email because you reached a booking milestone on Meeticulous.',
    html_content:
      life() + top('10 bookings, {{first_name}}!', 'Momentum is building.') +
      D.EmailMetricRow({ items: [{ label: 'Bookings on Meeticulous', value: '{{milestone_value}}' }] }) +
      para('Keep your link handy wherever new clients find you.'),
    cta_label: 'View dashboard', cta_url: '{{dashboard_url}}',
  },

  {
    event_key: 'MILESTONE_50_BOOKINGS', audience: 'all', category: 'Badge', sender_key: 'news',
    name: 'Milestone — 50 Bookings', subject: '50 bookings. You are on a roll',
    preview_text: "You've reached {{milestone_value}} bookings.",
    email_category: 'Achievement Unlocked',
    email_reason: 'You received this email because you reached a booking milestone on Meeticulous.',
    html_content:
      life() + top('50 bookings, {{first_name}}!', 'Your clients clearly love working with you.') +
      D.EmailMetricRow({ items: [{ label: 'Bookings on Meeticulous', value: '{{milestone_value}}' }] }) +
      mascot('ankur-pal-celebrate', 'Ankur and Pal, Meeticulous mascots, cheering', 'On a roll', 'Halfway to a hundred.'),
    cta_label: 'View dashboard', cta_url: '{{dashboard_url}}',
  },

  {
    event_key: 'MILESTONE_100_BOOKINGS', audience: 'all', category: 'Badge', sender_key: 'news',
    name: 'Milestone — 100 Bookings', subject: '100 bookings, {{first_name}}!',
    preview_text: "You've reached {{milestone_value}} bookings.",
    email_category: 'Achievement Unlocked',
    email_reason: 'You received this email because you reached a booking milestone on Meeticulous.',
    html_content:
      life() + top('100 bookings, {{first_name}}!', "That's a serious achievement.") +
      D.EmailMetricRow({ items: [{ label: 'Bookings on Meeticulous', value: '{{milestone_value}}' }] }) +
      mascot('squad-wave', 'The four Meeticulous mascots waving', 'From all of us', 'Thank you for building your practice here.'),
    cta_label: 'View dashboard', cta_url: '{{dashboard_url}}',
  },

  // ── Subscription ─────────────────────────────────────────────────────────────

  {
    event_key: 'SUBSCRIPTION_PURCHASED', sender_key: 'payments', audience: 'all', category: 'Subscription',
    name: 'Premium Activated', subject: 'Your Meeticulous plan is now {{plan_name}}',
    preview_text: '{{plan_name}} is active on your account. Billing details are inside.',
    email_category: 'Payment Receipt',
    email_reason: 'You received this email because you bought a plan on Meeticulous.',
    html_content:
      design({ family: 'transactional', status: 'paid', label: 'Plan active', second: GST_INVOICE }) +
      hero('You are now on {{plan_name}}, {{first_name}}.', 'Your plan is active right away. Keep this email for your billing records.') +
      planReceipt('Active') +
      '<!--cta-->' +
      D.EmailNotice({ title: 'A good next step', body: 'Put your booking link in your bio. It takes bookings while you are busy, and every guest gets confirmations and reminders automatically.' }),
    cta_label: 'Set up your page', cta_url: '{{dashboard_url}}',
  },

  {
    event_key: 'SUBSCRIPTION_EXPIRING', audience: 'all', category: 'Subscription', sender_key: 'payments',
    // Sent only when the plan will NOT renew (no active mandate). Starter's terms come
    // from the free plan row: commission_pct, crm_limit (subscriptionExpiry.js).
    name: 'Premium Expiring', subject: 'Your {{plan_name}} plan ends on {{expiry_date}}',
    preview_text: 'Renew to keep 0% commission on appointments.',
    email_category: 'Action Needed',
    email_reason: 'You received this email because your Meeticulous plan ends soon and is not set to renew.',
    html_content:
      design({ family: 'transactional', status: 'pending', label: 'Ends soon' }) +
      hero('Your {{plan_name}} plan ends on {{expiry_date}}.', 'Hi {{first_name}}, it is not set to renew. After that, appointments carry {{commission_pct}}% commission, payment charge included, the client list shows your {{crm_limit}} most recent clients with phone numbers masked, and Day-21 rebook stops.') +
      D.EmailDetails([['Plan', '{{plan_name}}'], ['Ends on', '{{expiry_date}}']]) +
      '<!--cta-->' +
      D.EmailNotice({ tone: 'warning', title: 'Nothing is deleted', body: 'Your services, bookings and clients stay exactly as they are. Renew any time to get the Pro tools back.' }),
    cta_label: 'Renew {{plan_name}}', cta_url: '{{renew_url}}',
  },

  {
    event_key: 'SUBSCRIPTION_RENEWED', sender_key: 'payments', audience: 'all', category: 'Subscription',
    name: 'Premium Renewed', subject: 'Your {{plan_name}} plan is renewed',
    preview_text: 'Paid {{amount_charged}}. Next renewal on {{expiry_date}}.',
    email_category: 'Payment Receipt',
    email_reason: 'You received this email because your Meeticulous subscription was renewed.',
    html_content:
      design({ family: 'transactional', status: 'paid', label: 'Renewed', second: GST_INVOICE }) +
      hero('Your {{plan_name}} plan is renewed, {{first_name}}.', 'Nothing changes for you or your guests. Keep this email for your billing records.') +
      planReceipt('Paid'),
    cta_label: 'Open dashboard', cta_url: '{{dashboard_url}}',
  },

  {
    event_key: 'SUBSCRIPTION_HALTED', audience: 'vendor', category: 'Subscription', sender_key: 'payments',
    name: 'Subscription Payment Failed', subject: 'Action needed: your {{plan_name}} renewal did not go through',
    preview_text: 'Update your payment method to keep {{plan_name}}.',
    email_category: 'Action Needed',
    email_reason: 'You received this email because a renewal charge for your Meeticulous subscription could not be completed.',
    html_content:
      design({ family: 'transactional', status: 'failed', label: 'Action required' }) +
      hero('Your renewal did not go through', 'Hi {{first_name}}, we tried to charge your {{plan_name}} renewal a few times and it did not go through. Update your payment method to keep it, along with 0% commission on appointments.') +
      '<!--cta-->' +
      D.EmailNotice({ tone: 'warning', title: 'Meant to cancel?', body: 'Then there is nothing to do. Your plan ends with the period you already paid for, and your services, bookings and clients stay exactly as they are.' }),
    cta_label: 'Update payment method', cta_url: '{{dashboard_url}}/upgrade',
  },

  // ── Gifted Pro (v3.190, planGiftService) ─────────────────────────────────────
  // The gift itself comes from the founder (he gifted it); the lifecycle notices
  // that follow come from Tithi. Plain sender keys, never crm_* — these are
  // transactional and must send even while crm_admin_sends is off.

  {
    event_key: 'PLAN_GIFT_RECEIVED', audience: 'vendor', category: 'Subscription', sender_key: 'shubham',
    name: 'Gifted Pro Received', subject: '{{gift_headline}}',
    preview_text: 'Pro for {{tenure}}, on us. No card needed.',
    email_category: 'Offer',
    email_reason: 'You received this email because the Meeticulous team gifted your account a complimentary Pro plan.',
    html_content:
      design({ family: 'lifecycle', style: 'wordmark', tag: 'Gifted Pro', icon: 'gift' }) +
      D.EmailHero({ headline: '{{gift_headline}}, {{first_name}}', subtext: 'You now have Pro for {{tenure}}, on me. No card, no catch. It runs until {{end_date}}.' }) +
      D.EmailIllustration({ preset: 'tara-starry', alt: 'Tara, a Meeticulous mascot, cheering', eyebrow: 'Switched on for you', caption: '0% commission on appointments, every reminder flow, the full CRM and unlimited AI help.' }) +
      `{{#gift_note}}${D.EmailNotice({ title: 'A note from Shubham', body: '{{gift_note}}' })}{{/gift_note}}` +
      D.EmailParagraph('When the gift ends you go back to Starter. Your services, bookings and clients stay exactly as they are.') +
      '<!--cta-->' +
      C.signOff('Shubham', 'Founder, Meeticulous'),
    cta_label: 'Open your dashboard', cta_url: '{{dashboard_url}}',
  },

  {
    event_key: 'PLAN_GIFT_ENDING', audience: 'vendor', category: 'Subscription', sender_key: 'tithi',
    name: 'Gifted Pro Ending', subject: 'Your gifted Pro ends {{ends_in}}',
    preview_text: 'Go Pro to keep everything you have now.',
    email_category: 'Offer',
    email_reason: 'You received this email because your complimentary Pro plan from Meeticulous ends soon.',
    html_content:
      design({ family: 'lifecycle', style: 'wordmark', tag: 'Gift ending', icon: 'clock' }) +
      D.EmailHero({ headline: 'Your gifted Pro ends {{ends_in}}, {{first_name}}.', subtext: 'It runs until {{end_date}}. Go Pro before then and nothing changes for you or your clients.' }) +
      D.EmailIllustration({ preset: 'tara-starry', alt: 'Tara, a Meeticulous mascot, cheering', eyebrow: 'If you do nothing', caption: 'You go back to Starter and the Pro features switch off. There is no charge, and your services, bookings and clients stay.' }) +
      '<!--cta-->' +
      C.signOff('Tithi', 'Meeticulous'),
    cta_label: 'Keep Pro', cta_url: '{{upgrade_url}}',
  },

  {
    event_key: 'PLAN_GIFT_ENDED', audience: 'vendor', category: 'Subscription', sender_key: 'tithi',
    name: 'Gifted Pro Expired', subject: 'Your gifted Pro has ended',
    preview_text: 'You are on Starter now. Everything you built is still here.',
    email_category: 'Offer',
    email_reason: 'You received this email because your complimentary Pro plan from Meeticulous has ended.',
    html_content:
      design({ family: 'lifecycle', style: 'wordmark', tag: 'Gift ended', icon: 'gift' }) +
      D.EmailHero({ headline: 'Your gifted Pro has ended, {{first_name}}.', subtext: 'You are on Starter now. To keep using the Pro benefits, go Pro. It takes a minute.' }) +
      D.EmailIllustration({ preset: 'tara-starry', alt: 'Tara, a Meeticulous mascot, cheering', eyebrow: 'Still here', caption: 'Your services, bookings and clients are exactly where you left them.' }) +
      '<!--cta-->' +
      C.signOff('Tithi', 'Meeticulous'),
    cta_label: 'Go Pro', cta_url: '{{upgrade_url}}',
  },

  // Sent by services/weeklyHostRecap.js. earned_amount is '' in a week with no earnings.
  {
    event_key: 'WEEKLY_HOST_RECAP', audience: 'vendor', category: 'Engagement', sender_key: 'account',
    name: 'Weekly Host Summary', subject: 'Your week on Meeticulous{{#earned_amount}}: {{earned_amount}} earned{{/earned_amount}}',
    preview_text: '{{bookings_count}} booked this week, {{upcoming_count}} coming up.',
    email_category: 'Your week',
    email_reason: 'You received this weekly summary because your Meeticulous page has bookings.',
    html_content:
      life('Weekly summary', 'calendar-plus') + top('Your week, {{first_name}}.', 'Here is what happened on your page this week, and what is coming up next.') +
      `{{#earned_amount}}${weekRow({ label: 'Earned', value: '{{earned_amount}}', sub: 'This week' })}{{/earned_amount}}{{^earned_amount}}${weekRow()}{{/earned_amount}}` +
      CTA + small('Need to block off a few hours? Update your availability any time from your dashboard.'),
    cta_label: 'Open your dashboard', cta_url: '{{dashboard_url}}',
  },

  {
    event_key: 'REFERRAL_REWARD_RELEASED', sender_key: 'payments', audience: 'vendor', category: 'Payments',
    name: 'Referral Reward Released', subject: 'You earned a {{reward_amount}} referral reward',
    preview_text: 'It has been added to your payout balance.',
    email_category: 'Payout',
    email_reason: 'You received this email because a referral reward was credited to your Meeticulous account.',
    html_content:
      design({ family: 'transactional', status: 'paid', label: 'Reward' }) +
      hero('You earned {{reward_amount}}, {{first_name}}.', 'A host you referred stayed with us, so your reward has been added to your payout balance.') +
      D.EmailPaymentSummary({ amount: '{{reward_amount}}', status: 'paid', statusLabel: 'Released', rows: [['For', 'Referring a host'], ['Added to', 'Payout balance']] }),
    cta_label: 'View referrals', cta_url: '{{dashboard_url}}/referrals',
  },

  // ── Celebrations ─────────────────────────────────────────────────────────────

  {
    event_key: 'BIRTHDAY', audience: 'all', category: 'Celebrations', sender_key: 'shubham',
    name: 'Birthday', subject: 'Happy birthday, {{first_name}}!',
    preview_text: 'A little birthday note from Meeticulous.',
    email_category: 'Community Update',
    email_reason: 'You received this email because you are a valued member of the Meeticulous community.',
    html_content:
      life() + top('Happy birthday, {{first_name}}!', 'Everyone at Meeticulous wishes you a wonderful day. Thanks for being part of our community.') +
      mascot('squad-wave', 'The four Meeticulous mascots waving', 'From all of us', 'Have a good one.'),
    cta_label: '', cta_url: '',
  },

  {
    // ponytail: always the 1-year banner — nothing sends this event yet, so no
    // years value exists. anniversary-2/-3.png are shipped; pick by years once a sender passes it.
    event_key: 'ACCOUNT_ANNIVERSARY', audience: 'all', category: 'Celebrations', sender_key: 'shubham',
    name: 'Account Anniversary', subject: 'It is your Meeticulous anniversary, {{first_name}}',
    preview_text: 'Celebrating another year with you.',
    email_category: 'Community Update',
    email_reason: 'You received this email because you are a valued member of the Meeticulous community.',
    html_content:
      life() + top('Happy anniversary, {{first_name}}!', "It's been another year with Meeticulous. Thank you for trusting us with your bookings.") +
      CTA + small('Is there something you want us to build next? Reply and tell us.'),
    cta_label: 'View dashboard', cta_url: '{{dashboard_url}}',
  },

  // ── Vendor welcome ────────────────────────────────────────────────────────────

  {
    event_key: 'VENDOR_WELCOME', audience: 'all', category: 'Profile', sender_key: 'tithi',
    name: 'Vendor Welcome', subject: 'Welcome to Meeticulous, {{first_name}}',
    preview_text: 'Add one service, set your hours and share your link. About five minutes.',
    email_category: 'Welcome',
    email_reason: 'You received this email because you recently created a Meeticulous host account.',
    html_content:
      life() + top('Welcome aboard, {{first_name}}.', 'Your account is ready. Three quick steps and clients can book and pay you, in about 5 minutes.') +
      mascot('ankur-wave', 'Ankur, a Meeticulous mascot, waving hello', 'What you get', 'Guests pick an open slot, pay by UPI or card, and get their calendar invite automatically.') +
      D.EmailFeatureSteps({ title: 'Three quick steps to go live', steps: [
        { state: 'current', title: 'Add your first service', description: 'Name, duration and price. 2 minutes.' },
        { title: 'Set your availability', description: 'The hours clients can book. 1 minute.' },
        { title: 'Share your link', description: '{{profile_url}} in your WhatsApp and Instagram bio.' },
      ] }) +
      CTA + C.signOff('Tithi', 'Meeticulous'),
    cta_label: 'Set up my page', cta_url: '{{dashboard_url}}',
  },

  // ── Guest welcome (founder voice, from Shubham) ───────────────────────────────
  // Fired once when a brand-new guest account is created (OTP or email/password).
  // Plain, personal note in the Resend-founder-email spirit, wrapped in our shell.

  {
    event_key: 'GUEST_WELCOME', audience: 'all', category: 'Profile', sender_key: 'shubham',
    name: 'Guest Welcome', subject: 'Welcome to Meeticulous, {{first_name}}',
    preview_text: 'A quick hello from the founder, and three ways to get started.',
    email_category: 'Welcome',
    email_reason: 'You received this email because you recently created a Meeticulous account.',
    html_content:
      life() + top('Welcome in, {{first_name}}. Meeting plans? Sorted.', "I'm Shubham, founder of Meeticulous. I started it because booking time with the people you actually want to meet should feel effortless. No back-and-forth, no friction.") +
      mascot('ankur-wave', 'Ankur, a Meeticulous mascot, waving hello', 'Less back-and-forth. More booked.', 'Pick a time, confirm in seconds, and let us handle the reminders.') +
      D.EmailFeatureSteps({ title: 'Three ways to get started', steps: [
        { state: 'current', title: 'Explore creators', description: 'Find someone worth your time.' },
        { title: 'Book your first session', description: 'It takes a couple of taps.' },
        { title: 'Manage it all in one place', description: 'Every booking is in your bookings dashboard.' },
      ] }) +
      CTA + para('P.S. What brought you here? Just hit reply and let me know. I read every email.') + C.signOff('Shubham', 'Founder, Meeticulous'),
    cta_label: 'Explore creators', cta_url: '{{website_url}}/explore',
  },

  // ── First earning → payouts (reframed: lead with the win, KYC as how-to-claim) ─

  {
    event_key: 'KYC_EARN_NUDGE', audience: 'all', category: 'Payments', sender_key: 'tithi',
    name: 'First Earning — Set Up Payouts', subject: "You've earned {{earned_amount}}",
    preview_text: 'It is yours. Here is how to get it into your account.',
    email_category: 'Payment Receipt',
    email_reason: 'You received this email because you have earnings waiting on Meeticulous.',
    html_content:
      life('Payouts', 'credit-card') + top("You've earned {{earned_amount}}, {{first_name}}", 'Real money, from a real booking. One quick step to receive it: add your PAN and bank details so we can pay you out.') +
      D.EmailPaymentSummary({ amount: '{{earned_amount}}', status: 'pending', statusLabel: 'Waiting for you', rows: [['You need', 'PAN and bank details'], ['Takes', 'About 2 minutes, one time only']] }) +
      CTA + mascot('rupy-proud', 'Rupy, a Meeticulous mascot, looking proud', 'After this', 'Your earnings reach your bank account automatically after each booking settles.'),
    cta_label: 'Set up payouts', cta_url: '{{kyc_url}}',
  },

  // ── Payout / settlement lifecycle (host-facing) ──────────────────────────
  // A product sale or free download, to the host (product checkout, founder 2026-12-18). One
  // template for both: utils/productEmail.js fills status / status_label / headline /
  // action / price_note / list_noun / is_paid, so a free download is never called a sale.
  {
    event_key: 'PRODUCT_SOLD_VENDOR', audience: 'all', category: 'Products', sender_key: 'payments',
    name: 'Product — New Sale or Download', subject: '{{buyer_name}} {{action}} {{product_title}}',
    preview_text: 'The download link is already in their inbox.',
    email_category: 'New Sale',
    email_reason: 'You received this email because someone got your product on Meeticulous.',
    html_content:
      design({ family: 'transactional', status: '{{status}}', label: '{{status_label}}' }) +
      hero('{{headline}}, {{first_name}}.', '{{buyer_name}} just {{action}} {{product_title}}{{price_note}}. The download link is already in their inbox.') +
      `{{#is_paid}}${D.EmailPaymentSummary({ amount: '{{amount}}', status: 'paid', statusLabel: 'Paid', rows: [['Product', '{{product_title}}'], ['Buyer', '{{buyer_name}}']] })}{{/is_paid}}` +
      `{{^is_paid}}${D.EmailDetails([['Product', '{{product_title}}'], ['Buyer', '{{buyer_name}}'], ['Price', 'Free']])}{{/is_paid}}` +
      '<!--cta-->' +
      small('Every {{list_noun}} is listed in your dashboard.'),
    cta_label: 'Open your dashboard', cta_url: '{{dashboard_url}}',
  },

  {
    event_key: 'PAYOUT_SENT', audience: 'all', category: 'Payments', sender_key: 'payments',
    name: 'Payout — On The Way', subject: '{{payout_amount}} is on its way to your bank',
    preview_text: 'Your earnings are settling to your bank account.',
    email_category: 'Payout',
    email_reason: 'You received this email because a payout was sent to you on Meeticulous.',
    html_content:
      design({ family: 'transactional', status: 'paid', label: 'Payout sent' }) +
      hero('{{payout_amount}} is on its way, {{first_name}}.', 'Your earnings from a completed booking have been released and are settling to your bank account.') +
      D.EmailPaymentSummary({ amount: '{{payout_amount}}', status: 'paid', statusLabel: 'On its way', rows: [['To', 'Your bank account'], ['Usually lands in', '1 to 2 working days']] }) +
      `{{#commission_line}}${D.EmailNotice({ title: 'Commission on this booking', body: '{{commission_line}}' })}{{/commission_line}}` +
      '<!--cta-->' +
      D.EmailParagraph('It can take a little longer around bank holidays.', { muted: true, size: 13 }),
    cta_label: 'View payouts', cta_url: '{{dashboard_url}}',
  },

  {
    event_key: 'PAYOUT_VERIFICATION_NEEDED', audience: 'all', category: 'Payments', sender_key: 'payments',
    name: 'Payout — Verification Needed', subject: 'One more step to unlock your payouts',
    preview_text: 'Our payments partner needs a little more to verify your account.',
    email_category: 'Action Needed',
    email_reason: 'You received this email because your payout account needs verification on Meeticulous.',
    html_content:
      design({ family: 'transactional', status: 'pending' }) +
      hero('Almost there, {{first_name}}.', 'You have money waiting. Our payments partner needs a little more information to finish verifying your payout account before we can release it.') +
      D.EmailNotice({ tone: 'warning', title: 'What to do', body: 'Open your dashboard to see exactly what is needed and complete it. It only takes a few minutes.' }),
    cta_label: 'Complete verification', cta_url: '{{dashboard_url}}',
  },

  {
    event_key: 'PAYOUT_FAILED', audience: 'all', category: 'Payments', sender_key: 'payments',
    name: 'Payout — Could Not Complete', subject: 'Action needed: we could not send your payout',
    preview_text: 'Your money is safe. Check your bank details and we will try again.',
    email_category: 'Action Needed',
    email_reason: 'You received this email because a payout to you could not be completed on Meeticulous.',
    html_content:
      design({ family: 'transactional', status: 'failed', label: 'Action required' }) +
      hero('Your payout did not go through, {{first_name}}.', 'We tried to send {{payout_amount}} to your bank and it did not complete. Usually a bank or account detail needs updating.') +
      D.EmailPaymentSummary({ amount: '{{payout_amount}}', status: 'pending', statusLabel: 'Waiting to be paid', rows: [['Your money', 'Safe with us'], ['Next step', 'Check your payout details']] }) +
      '<!--cta-->' +
      D.EmailNotice({ title: 'What happens next', body: 'Once your details are updated, the next payout run picks it up automatically.' }),
    cta_label: 'Check payout details', cta_url: '{{dashboard_url}}',
  },

  {
    event_key: 'EARNING_REVERSED', audience: 'all', category: 'Payments', sender_key: 'payments',
    name: 'Earning Reversed', subject: 'A booking was refunded, so its earning was reversed',
    preview_text: '{{payout_amount}} was reversed. Your other earnings are unaffected.',
    email_category: 'Payout',
    email_reason: 'You received this email because a booking you earned on was refunded on Meeticulous.',
    html_content:
      design({ family: 'transactional', status: 'cancelled', label: 'Reversed' }) +
      hero('An earning was reversed, {{first_name}}.', 'A booking you earned on was cancelled or refunded. The money goes back to the guest, so your {{payout_amount}} for it was reversed too. You did nothing wrong.') +
      D.EmailPaymentSummary({ amount: '{{payout_amount}}', status: 'cancelled', statusLabel: 'Reversed', rows: [['Reason', 'Booking cancelled or refunded'], ['Your other earnings', 'Not affected']] }) +
      '<!--cta-->' +
      D.EmailNotice({ title: 'Does this look wrong?', body: 'Reply to this email and we will check it ourselves.' }),
    cta_label: 'View transactions', cta_url: '{{dashboard_url}}',
  },

  {
    event_key: 'PAYOUT_DELAY_HOLIDAY', audience: 'all', category: 'Payments', sender_key: 'payments',
    name: 'Payout — Bank Holiday Delay', subject: 'Your payout may take an extra day: {{holiday}}',
    preview_text: 'Banks are closed, so expect it by {{expected_date}}.',
    email_category: 'Payout',
    email_reason: 'You received this email because you have a payout settling around a bank holiday.',
    html_content:
      design({ family: 'transactional', status: 'reminder', label: 'Delayed' }) +
      hero('Your payout may take an extra day, {{first_name}}.', 'Banks are closed for {{holiday}} on {{holiday_date}}, so payouts do not settle that day. Nothing is wrong with yours.') +
      D.EmailPaymentSummary({ amount: '{{payout_amount}}', status: 'reminder', statusLabel: 'On its way', rows: [['Bank holiday', '{{holiday_date}}'], ['Expected by', '{{expected_date}}']] }),
    cta_label: 'View payouts', cta_url: '{{dashboard_url}}',
  },

  // ── Engagement ───────────────────────────────────────────────────────────────

  {
    event_key: 'FEEDBACK_STATUS_CHANGED', sender_key: 'account', audience: 'vendor', category: 'Engagement',
    name: 'Feedback Status Update', subject: 'Update on your feedback: {{feedback_subject}}',
    preview_text: 'Your feedback is now {{status_label}}.',
    email_category: 'Product Feedback',
    email_reason: 'You received this email because you sent us feedback on Meeticulous.',
    html_content:
      design({ family: 'transactional', status: 'confirmed', label: 'Updated' }) +
      hero('Your feedback has an update', 'Thank you for helping us improve Meeticulous. Here is where it stands.') +
      D.EmailDetails([['Feedback', '{{feedback_subject}}'], ['Status', '{{status_label}}']]) +
      `{{#admin_response}}${D.EmailNotice({ title: 'Our reply', body: '{{admin_response}}' })}{{/admin_response}}`,
    cta_label: 'Open my feedback', cta_url: '{{dashboard_url}}/feedback',
  },

  // ── Support ─────────────────────────────────────────────────────────────────
  // Added in the database by v3.237; templateSync adopts those rows (see ADOPT there).

  {
    event_key: 'SUPPORT_REPLY', sender_key: 'tithi', audience: 'all', category: 'Support',
    name: 'Support — Agent Replied', subject: '{{agent_name}} replied to {{reference}}',
    preview_text: 'Your support conversation has a new reply.',
    email_category: 'Product Feedback',
    email_reason: 'You received this email because you asked Meeticulous support for help.',
    html_content:
      design({ family: 'transactional', status: 'confirmed', label: 'New reply' }) +
      hero('You have a reply, {{first_name}}.', '{{agent_name}} answered your support request {{reference}}.') +
      D.EmailNotice({ title: '{{agent_name}}', body: '{{preview}}' }) +
      D.EmailParagraph('Open the conversation to read the full reply and write back.', { muted: true, size: 13 }),
    cta_label: 'Open conversation', cta_url: '{{chat_url}}',
  },

  {
    event_key: 'SUPPORT_RESOLVED', sender_key: 'tithi', audience: 'all', category: 'Support',
    name: 'Support — Request Resolved', subject: 'Your request {{reference}} is resolved',
    preview_text: 'Still stuck? Reply and it reopens.',
    email_category: 'Product Feedback',
    email_reason: 'You received this email because you asked Meeticulous support for help.',
    html_content:
      design({ family: 'transactional', status: 'confirmed', label: 'Resolved' }) +
      hero('All sorted, {{first_name}}.', 'We marked your support request {{reference}} as resolved.') +
      '<!--cta-->' +
      D.EmailNotice({ title: 'Still stuck?', body: 'Reply in the conversation and it reopens. No need to start over.' }),
    cta_label: 'View conversation', cta_url: '{{chat_url}}',
  },

  {
    // Founder frame: one voice, one ask, no grids. Shubham is the sender; the body
    // reads like a short personal note. The CTA is a convenience, not the point.
    event_key: 'GUEST_TO_HOST_INVITE', audience: 'all', category: 'Marketing', sender_key: 'shubham',
    name: 'Guest → Host Invite', subject: 'You have booked {{completed_count}} times. Ever thought about the other side?',
    preview_text: 'A quick note from Shubham. Your account is already set up to host.',
    email_category: 'Invitation',
    email_reason: 'You received this email because you are a Meeticulous guest.',
    html_content:
      life('Invitation', 'users') + top('{{first_name}}, a quick note from me', "You've booked {{completed_count}} times on Meeticulous. I noticed, and figured I'd write.") +
      para('The hosts you paid use the same platform to get paid: one link they share, and bookings that just show up.') +
      mascot('ankur-wave', 'Ankur, a Meeticulous mascot, waving hello', 'You are already set up', 'No new signup, no card, nothing to fill in.') +
      CTA + para("If you've been thinking of the other side, this is your opening. If not, ignore me, or hit reply and tell me why. Either way, good to have you here.") + C.signOff('Shubham', 'Founder, Meeticulous'),
    cta_label: 'Start hosting free', cta_url: '{{become_host_url}}',
  },

  // ── Booking — Abandoned recovery ──────────────────────────────────────────────

  {
    event_key: 'BOOKING_ABANDONED_CUSTOMER', audience: 'all', category: 'Booking', sender_key: 'tithi',
    name: 'Abandoned Booking — Recover', subject: 'Your slot with {{vendor_name}} is still held',
    preview_text: '{{service_name}}. Finish in one tap.',
    email_category: 'Held Slot',
    email_reason: 'You received this email because you started a booking on Meeticulous.',
    html_content:
      life('Slot held', 'clock') + top('Finish your booking, {{first_name}}', 'You were almost done booking {{service_name}} with {{vendor_name}}. We are holding your slot for a few more minutes, then it opens up to others.') +
      D.EmailDetails([['Service', '{{service_name}}'], ['Host', '{{vendor_name}}'], ['Date', '{{booking_date}}'], ['Time', '{{booking_time}}']]) +
      CTA + mascot('pal-curious', 'Pal, a Meeticulous mascot, peeking in', 'Not booked yet', 'Your slot is confirmed only once you finish.'),
    cta_label: 'Complete your booking', cta_url: '{{resume_url}}',
  },

  // ── Host activation nudges (sent by services/activationNudges.js) ──────────────
  // First seeded by migration v3.164; owned here since the 2026-11 redesign so a
  // reseed keeps them in step with the other templates. {{link}} is per-nudge.

  {
    event_key: 'HOST_ADD_SERVICE_NUDGE', audience: 'vendor', category: 'Onboarding', sender_key: 'tithi',
    name: 'Host — Add First Service', subject: 'Your Meeticulous page is empty, {{first_name}}',
    preview_text: 'Add one service with a price and you\'re live.',
    email_category: 'Getting Started',
    email_reason: 'You received this because you signed up as a host on Meeticulous.',
    html_content:
      life('Getting started', 'calendar-plus') + top('Add your first service, {{first_name}}', 'Your account is ready, but there is nothing on your page to book yet. Add one service with a price and you are live.') +
      mascot('ankur-wave', 'Ankur, a Meeticulous mascot, waving hello', 'About two minutes', 'A name, a length and a price is enough. You can change it later.') + CTA + C.signOff('Tithi', 'Meeticulous'),
    cta_label: 'Add my service', cta_url: '{{link}}',
  },

  {
    event_key: 'HOST_SHARE_LINK_NUDGE', audience: 'vendor', category: 'Onboarding', sender_key: 'tithi',
    name: 'Host — Share Booking Link', subject: 'Your page is live. Now share it, {{first_name}}',
    preview_text: 'A page nobody sees gets no bookings.',
    email_category: 'Getting Started',
    email_reason: 'You received this because you have a live booking page on Meeticulous.',
    html_content:
      life('Page live', 'users') + top('Your booking page is live, {{first_name}}', 'The only thing between you and your first booking is people seeing your link.') +
      mascot('pal-happy', 'Pal, a Meeticulous mascot, smiling', 'Five people today', 'Share it on WhatsApp, in your Instagram bio, anywhere your clients already are.') + CTA + C.signOff('Tithi', 'Meeticulous'),
    cta_label: 'Copy my link', cta_url: '{{link}}',
  },

  {
    event_key: 'HOST_FIRST_BOOKING_NUDGE', audience: 'vendor', category: 'Onboarding', sender_key: 'tithi',
    name: 'Host — Get First Booking', subject: 'No bookings yet? Here is the fastest fix',
    preview_text: 'The first booking usually comes from your own circle.',
    email_category: 'Getting Started',
    email_reason: 'You received this because you have a live booking page on Meeticulous.',
    html_content:
      life('Getting started', 'users') + top('No bookings yet is normal, {{first_name}}', 'The first one is the hardest. The fastest path: send your link to 3 people who have paid you before, or share it once in a group you are in.') +
      mascot('pal-happy', 'Pal, a Meeticulous mascot, smiling', 'Start close to home', 'First bookings almost always come from your own circle, not strangers.') + CTA + C.signOff('Tithi', 'Meeticulous'),
    cta_label: 'Share my link', cta_url: '{{link}}',
  },

  {
    event_key: 'HOST_PAYOUT_WAITING_NUDGE', audience: 'vendor', category: 'Payments', sender_key: 'tithi',
    name: 'Host — Payout Waiting (KYC)', subject: 'You have a payout waiting, {{first_name}}',
    preview_text: 'Finish KYC and we will send it to your bank.',
    email_category: 'Payment Receipt',
    email_reason: 'You received this because you have earnings waiting on Meeticulous.',
    html_content:
      life('Payouts', 'credit-card') + top('Your money is waiting, {{first_name}}', 'You have earned on Meeticulous. To send it to your bank we need a quick KYC: your PAN and bank details. It is a regulatory requirement.') +
      mascot('rupy-proud', 'Rupy, a Meeticulous mascot, looking proud', 'About three minutes', 'Keep your PAN and bank details ready.') + CTA + C.signOff('Tithi', 'Meeticulous'),
    cta_label: 'Finish KYC', cta_url: '{{link}}',
  },

  // ── 14-day Pro taste (sent by services/proTasteNudges.js) ───────────────────────
  // Free hosts get WhatsApp reminders (not reschedule alerts, those are Pro-only) for 14 days from their
  // first booking (60 for hosts grandfathered in; see services/proTaste.js). {{link}} is the dashboard / upgrade URL for each stage.

  {
    event_key: 'PRO_TASTE_STARTED', audience: 'vendor', category: 'Upgrade', sender_key: 'tithi',
    name: 'Pro Taste — Started', subject: 'Your first booking is in, {{first_name}}',
    preview_text: 'WhatsApp reminders are on for 14 days.',
    email_category: 'Your plan',
    email_reason: 'You received this because you are a Meeticulous host on the free plan.',
    html_content:
      life('Your plan', 'gift') + top('Your first booking is in, {{first_name}}', 'For the next 14 days your guests get WhatsApp reminders, and you both get reschedule alerts. That is Pro, on us.') +
      mascot('tara-starry', 'Tara, a Meeticulous mascot, cheering', 'After {{taste_ends_on}}', 'They switch to email unless you go Pro.') + CTA + C.signOff('Tithi', 'Meeticulous team. Just reply with any question.'),
    cta_label: 'See my bookings', cta_url: '{{link}}',
  },

  {
    event_key: 'PRO_TASTE_ENDING', audience: 'vendor', category: 'Upgrade', sender_key: 'tithi',
    name: 'Pro Taste — Ending Soon', subject: '{{days_left}} days left of WhatsApp reminders',
    preview_text: 'They switch to email on {{taste_ends_on}}.',
    email_category: 'Your plan',
    email_reason: 'You received this because you are a Meeticulous host on the free plan.',
    html_content:
      life('Your plan', 'clock') + top('{{days_left}} days left of WhatsApp reminders', 'Since your first booking, Meeticulous has sent WhatsApp reminders for {{reminded_count}} of your bookings. On {{taste_ends_on}} they switch to email.') +
      D.EmailNotice({ title: 'Keep them on with Pro', body: 'Founding price: ₹899 a year for the first 100 Pro customers, locked for life. After those 100 places, Pro is ₹1,199 a year. GST included. {{spots_line}}' }) +
      CTA + C.signOff('Tithi', 'Meeticulous team. Just reply with any question.'),
    cta_label: 'Keep WhatsApp reminders', cta_url: '{{link}}',
  },

  {
    event_key: 'PRO_TASTE_ENDED', audience: 'vendor', category: 'Upgrade', sender_key: 'tithi',
    name: 'Pro Taste — Ended', subject: 'WhatsApp reminders are now off',
    preview_text: 'Your guests now get email reminders only.',
    email_category: 'Your plan',
    email_reason: 'You received this because you are a Meeticulous host on the free plan.',
    html_content:
      life('Your plan', 'clock') + top('WhatsApp reminders are now off', 'Your guests now get email reminders only, and reschedule alerts are off for you.') +
      mascot('tara-starry', 'Tara, a Meeticulous mascot, cheering', 'Everything else stays', 'Your page, bookings and payments keep working. Turn WhatsApp back on any time with Pro.') +
      CTA + C.signOff('Tithi', 'Meeticulous team. Just reply with any question.'),
    cta_label: 'Turn WhatsApp back on', cta_url: '{{link}}',
  },

  // ── Marketing ─────────────────────────────────────────────────────────────────

  // ── Pro upgrade track (Starter → Pro, 2026-12-08) ─────────────────────────────
  // One track, four emails, sent by services/upgradeNudge.js:
  //   1 UPGRADE_COMMISSION_NUDGE  — "You've outgrown 9%": what Pro would have saved ({{pro_saving}})
  //   2 PRO_UPGRADE_CLIENTS       — +3 days: what Pro does for regulars
  //   3 FOUNDING_SPOTS_LOW        — founding offer, once spots run low
  //   4 PRO_UPGRADE_FOUNDER       — +12 days: Shubham's note, last email
  // 2 and 4 are behind the `pro_upgrade_followups` flag (ships OFF). Every price
  // claim carries UPGRADE_DISCLOSURE: never "no fees" / "keep every rupee".

  {
    event_key: 'UPGRADE_COMMISSION_NUDGE', audience: 'all', category: 'Marketing', sender_key: 'news',
    name: 'Upgrade — 0% Commission', subject: "You've outgrown 9%",
    preview_text: 'What Pro would have left with you in the last 30 days.',
    email_category: 'Upgrade',
    email_reason: 'You received this because you are a Meeticulous host on the free plan.',
    html_content:
      life('Your numbers', 'credit-card') + top("You've outgrown 9%, {{first_name}}", 'On your last 30 days of bookings, Pro would have left you about {{pro_saving}} more, before the price of the plan.') +
      D.EmailMetricRow({ items: [{ label: 'Pro would have saved', value: '{{pro_saving}}', sub: 'Before the plan price' }, { label: 'You paid on Starter', value: '{{commission_total}}', sub: 'Last 30 days' }, { label: 'Paid bookings', value: '{{bookings_count}}', sub: 'Last 30 days' }] }) +
      para('Starter is made for getting going: 9%, with the payment charge and tax included. At your pace, Pro costs you less. It takes 0% commission on appointments, with no monthly limit, and you pay only the payment charge and tax. Yearly, it costs ₹1,199, about ₹100 a month.') +
      D.EmailDetails([['Starter', '9%, payment charge and tax included'], ['Pro', '0% on appointments, plus the payment charge and tax'], ['Pro yearly', '₹1,199 incl. GST'], ['Pro pays for itself at', `About ${PRO_PAYS_FROM.yearly} a month in bookings`]]) +
      CTA + mascot('tara-starry', 'Tara, a Meeticulous mascot, cheering', 'The simple test', 'If your bookings pass that line most months, Pro is the cheaper plan for you.') + small(UPGRADE_DISCLOSURE),
    cta_label: 'See my numbers on Pro', cta_url: '{{upgrade_url}}',
  },

  {
    event_key: 'PRO_UPGRADE_CLIENTS', audience: 'vendor', category: 'Marketing', sender_key: 'news',
    name: 'Upgrade — Your Regulars', subject: 'Your regulars, remembered',
    preview_text: 'Every client, WhatsApp reminders on every booking, and a nudge on day 21.',
    email_category: 'Upgrade',
    email_reason: 'You received this because you are a Meeticulous host on the free plan.',
    html_content:
      life('Meeticulous Pro', 'users') + top('Fewer no-shows. More regulars.', 'Three things change the day you switch, {{first_name}}.') +
      D.EmailFeatureSteps({ steps: [
        { title: 'Every client, full history', description: 'Starter shows your 50 most recent clients with phone numbers masked. Pro keeps everyone, with notes, history and export.' },
        { title: 'WhatsApp reminders on every booking', description: 'Starter sends them for your first 14 days, then email. Pro keeps WhatsApp on for good, so fewer people forget.' },
        { title: 'A day-21 rebook nudge', description: 'On top of the day-3 follow-up, Pro reminds a guest to book again three weeks later. Guests can also reschedule themselves, and you get a WhatsApp alert.' },
      ] }) +
      mascot('tara-starry', 'Tara, a Meeticulous mascot, cheering', 'Also in Pro', '0% Meeticulous platform commission on appointments, unlimited AI service writing, and Creator Intelligence for your forecast and win-backs.') +
      CTA + small(UPGRADE_DISCLOSURE),
    cta_label: 'Upgrade to Pro', cta_url: '{{upgrade_url}}',
  },

  {
    event_key: 'FOUNDING_SPOTS_LOW', audience: 'vendor', category: 'Marketing', sender_key: 'news',
    name: 'Upgrade — Founding Spots Low', subject: '₹899 a year, locked for as long as you stay',
    preview_text: 'Founding pricing for the first 100 Pro hosts. {{spots_left}} spots left.',
    email_category: 'Upgrade',
    email_reason: 'You received this because you are a Meeticulous host on the free plan.',
    html_content:
      life('Founding price', 'gift') + top('{{spots_left}} of 100 founding spots left, {{first_name}}', 'The first 100 hosts who go Pro yearly pay ₹899 instead of ₹1,199, and keep that price for life.') +
      D.EmailDetails([['Founding yearly', '₹899 incl. GST, locked'], ['Standard yearly', '₹1,199 incl. GST'], ['Monthly', '₹199 either way'], ['Includes', 'Everything in Pro']]) +
      CTA + mascot('tara-starry', 'Tara, a Meeticulous mascot, cheering', 'Your numbers', "You've paid {{commission_total}} on Starter so far. On Pro you would have kept about {{pro_saving}} of it, before the plan price.") +
      para('When the 100 are taken, yearly goes back to ₹1,199. Nothing else about Pro changes.') + small(UPGRADE_DISCLOSURE),
    cta_label: 'Claim a founding spot', cta_url: '{{upgrade_url}}',
  },

  {
    event_key: 'PRO_UPGRADE_FOUNDER', audience: 'vendor', category: 'Marketing', sender_key: 'news',
    name: 'Upgrade — Founder Note', subject: 'A quick note from Shubham',
    preview_text: 'Why Pro exists, and what I would do in your place.',
    email_category: 'Upgrade',
    email_reason: 'You received this because you are a Meeticulous host on the free plan.',
    html_content:
      life('A note', 'message-circle') + D.EmailHero({ headline: 'Hi {{first_name}},' }) +
      para('I built Meeticulous so people who sell their time can stop chasing bookings. Starter is free and stays free. You can run your whole practice on it.') +
      para(`Starter's 9% includes the payment charge and tax, so there is one number to remember. Pro is for the point where you've outgrown it. On the yearly plan, that's about ${PRO_PAYS_FROM.yearly} a month in bookings. Past that, Pro costs less, and you get the client tools on top.`) +
      para("If you're not there yet, ignore this, honestly. If you are, the founding price is still open while spots last.") +
      para('Either way, hit reply and tell me what would make Meeticulous more useful to you. I read every one.') +
      CTA + C.signOff('Shubham', 'Founder, Meeticulous') + small(UPGRADE_DISCLOSURE),
    cta_label: 'Compare Starter and Pro', cta_url: '{{upgrade_url}}',
  },

  // ── Newsletter ────────────────────────────────────────────────────────────────

  {
    event_key: 'NEWSLETTER_WELCOME', audience: 'all', category: 'Newsletter', sender_key: 'news',
    name: 'Newsletter Welcome', subject: 'Welcome to the Collective',
    preview_text: 'Practical tips, templates and honest lessons, straight to your inbox.',
    email_category: 'Newsletter',
    email_reason: 'You received this email because you subscribed to the Meeticulous newsletter.',
    html_content:
      life('Newsletter', 'message-circle') + top("You're in.", 'Thanks for subscribing. Every week we send tips, templates and honest lessons on getting booked and paid.') +
      mascot('squad-wave', 'The four Meeticulous mascots waving', 'Welcome to the Collective', 'No noise, no spam. Just the good stuff.') +
      CTA + small('Not for you? You can unsubscribe any time using the link below.'),
    cta_label: 'Explore Meeticulous', cta_url: '{{website_url}}',
  },

  // ── Community (reply / mention / removal) ────────────────────────────────────

  {
    event_key: 'COMMUNITY_REPLY', audience: 'all', category: 'Community', sender_key: 'community',
    name: 'Community Reply', subject: '{{actor_name}} replied to your {{target_label}}',
    preview_text: '{{actor_name}} replied in the Meeticulous community.',
    email_category: 'Community Update',
    email_reason: 'You received this because someone replied to you in the Meeticulous community.',
    html_content:
      community({ word: 'Circle', pill: 'New reply', icon: 'message-circle' }) + hero('{{actor_name}} replied to your {{target_label}}', 'Hi {{first_name}}, here is what they said.') +
      G.CommunityQuote({ name: '{{actor_name}}', initials: '{{actor_initials}}', body: '{{excerpt}}', context: '{{thread_title}}', contextKey: 'thread_title' }),
    cta_label: 'View the reply', cta_url: '{{community_url}}',
  },

  {
    event_key: 'COMMUNITY_MENTION', audience: 'all', category: 'Community', sender_key: 'community',
    name: 'Community Mention', subject: '{{actor_name}} mentioned you',
    preview_text: '{{actor_name}} mentioned you in the Meeticulous community.',
    email_category: 'Community Update',
    email_reason: 'You received this because someone mentioned you in the Meeticulous community.',
    html_content:
      community({ word: 'Gang', pill: 'Mention', icon: 'message-circle' }) + hero('{{actor_name}} mentioned you', 'Hi {{first_name}}, you came up in the community.') +
      G.CommunityQuote({ name: '{{actor_name}}', initials: '{{actor_initials}}', body: '{{excerpt}}', context: '{{thread_title}}', contextKey: 'thread_title' }),
    cta_label: 'See the mention', cta_url: '{{community_url}}',
  },

  {
    event_key: 'COMMUNITY_ANSWER_ACCEPTED', audience: 'all', category: 'Community', sender_key: 'community',
    name: 'Community Answer Accepted', subject: '{{asker_name}} picked your answer',
    preview_text: 'Your answer was accepted in the Meeticulous community.',
    email_category: 'Community Update',
    email_reason: 'You received this because your answer was accepted in the Meeticulous community.',
    html_content:
      community({ word: 'Room', pill: 'Accepted', icon: 'badge-check', tone: 'success' }) + hero('{{asker_name}} picked your answer', 'Hi {{first_name}}, a real person got unstuck because you knew the thing. Thank you.') +
      G.CommunityAnswer({ question: '{{question_excerpt}}', answer: '{{answer_excerpt}}' }),
    cta_label: 'Open the thread', cta_url: '{{community_url}}',
  },

  {
    event_key: 'COMMUNITY_CONTENT_REMOVED', audience: 'all', category: 'Community', sender_key: 'community',
    name: 'Community Content Removed', subject: 'Your community {{target_label}} was removed',
    preview_text: 'A moderator removed your community {{target_label}}.',
    email_category: 'Community Update',
    email_reason: 'You received this email because a moderator removed your content from the Meeticulous community.',
    html_content:
      community({ word: 'Circle', pill: 'Guidelines', icon: 'shield-check', tone: 'warning', moderation: true }) + hero('We removed your {{target_label}}', 'Hi {{first_name}}, a moderator removed your {{target_label}} because it did not follow our community guidelines.') +
      D.EmailNotice({ title: 'Think this was a mistake?', body: 'Reply to this email and we will take another look.' }),
    cta_label: 'Read the guidelines', cta_url: '{{community_url}}',
  },

  // ── Community onboarding sequence (5-step, 14 days) ────────────────────────────
  // Placeholder copy — final copy to be edited in the admin editor (templateSync
  // keeps admin edits per v3.187). All share sender_key 'community' (v3.201).

  {
    event_key: 'COMMUNITY_WELCOME', audience: 'all', category: 'Community', sender_key: 'community',
    name: 'Community — Welcome', subject: 'You are in, {{first_name}}. Here is where to start.',
    preview_text: 'Three places to go first. Everything else can wait.',
    email_category: 'Community Update',
    email_reason: 'You received this because you joined the Meeticulous community.',
    html_content:
      community({ word: 'Circle', pill: 'Welcome', icon: 'users' }) +
      G.CommunityHeroBand({ eyebrow: 'Welcome to the Circle', headline: 'Ask, share, learn.', accentLine: 'You are in, {{first_name}}.', subtext: 'A small space where hosts and guests figure things out together. Here is the shortest useful tour.', mascotSvg: renderMascotSvg('ankur-pal-celebrate', 'Ankur and Pal, Meeticulous mascots, cheering') }) +
      D.EmailFeatureSteps({ title: 'Three places to go first', steps: [
        { state: 'current', title: 'Help & Questions', description: 'Ask anything about hosting, bookings or payments.' },
        { title: 'Host Corner', description: 'Pricing, growth and what actually works. Hosts only.' },
        { title: 'General', description: 'Say hi in one line. The lowest-stakes first post you can make.' },
      ] }) +
      CTA + small('The first post is the hardest one. After that, this gets easy.'),
    cta_label: 'Open the community', cta_url: '{{community_url}}',
  },

  {
    event_key: 'COMMUNITY_ONBOARD_HOW', audience: 'all', category: 'Community', sender_key: 'community',
    name: 'Community — How it works', subject: 'Three ways people use the community',
    preview_text: 'Post, ask, or start a thread. A small tour.',
    email_category: 'Community Update',
    email_reason: 'You received this because you joined the Meeticulous community.',
    html_content:
      community({ word: 'Table', pill: 'Quick tour', icon: 'users' }) +
      G.CommunityHeroBand({ eyebrow: 'How it works', headline: 'Three rhythms.', accentLine: 'Pick one, {{first_name}}.', subtext: 'A quick tour, so you do not have to figure it out from scratch.', mascotSvg: renderMascotSvg('pal-ankur-team', 'Pal and Ankur, Meeticulous mascots, side by side') }) +
      D.EmailFeatureSteps({ steps: [
        { title: 'Post', description: 'Share one thing you figured out this week. A paragraph is enough.' },
        { title: 'Ask', description: 'Stuck on something? Ask it in two lines.' },
        { title: 'Thread', description: 'Start an ongoing conversation that lives in a space.' },
      ] }) +
      G.CommunityDigestGrid({ items: [
        { tag: 'Help & Questions', title: 'Stuck on a step?', meta: 'Ask how things work.', url: '{{website_url}}/community/s/help', ctaLabel: 'Open' },
        { tag: 'Host Corner', title: 'Hosts talk shop', meta: 'Pricing, growth and what is working.', url: '{{website_url}}/community/s/host-corner', ctaLabel: 'Open' },
        { tag: 'Ideas & Feedback', title: 'Shape what we build', meta: 'Tell us what to build next.', url: '{{website_url}}/community/s/ideas', ctaLabel: 'Open' },
        { tag: 'Meeticulous Updates', title: 'What is new', meta: 'Product news from the team.', url: '{{website_url}}/community/s/updates', ctaLabel: 'Open' },
      ] }) +
      CTA + small('You do not have to pick one and stick with it. Use whichever fits what you want to say today.'),
    cta_label: 'Browse the spaces', cta_url: '{{community_url}}',
  },

  {
    event_key: 'COMMUNITY_ONBOARD_HOT', audience: 'all', category: 'Community', sender_key: 'community',
    name: 'Community — Hot this week', subject: 'Three threads worth your time this week',
    preview_text: 'What is catching attention in the community right now.',
    email_category: 'Community Update',
    email_reason: 'You received this because you joined the Meeticulous community.',
    html_content:
      community({ word: 'Circle', pill: 'This week', icon: 'message-circle' }) + hero('What is catching attention', 'Hi {{first_name}}, here are three threads with real replies. Pick one, and jump in if it is useful.') +
      [1, 2, 3].map((n) => G.CommunityThread({ title: `{{hot${n}_title}}`, author: `{{hot${n}_author}}`, likes: `{{hot${n}_likes}}`, replies: `{{hot${n}_replies}}`, url: `{{hot${n}_url}}`, top: n === 1 ? 20 : 12 })).join('') +
      CTA + small('The quiet way to get known in the community is to leave one good reply a week. That is it.'),
    cta_label: 'See all this week', cta_url: '{{community_url}}',
  },

  {
    event_key: 'COMMUNITY_ONBOARD_FIRSTPOST', audience: 'all', category: 'Community', sender_key: 'community',
    name: 'Community — First-post nudge', subject: 'Your first post, {{first_name}}',
    preview_text: 'Three low-stakes ways to start. Pick the easiest.',
    email_category: 'Community Update',
    email_reason: 'You received this because you joined the Meeticulous community and have not posted yet.',
    html_content:
      community({ second: { label: 'Open the community', key: 'community_url' }, word: 'Crew', pill: 'Say hi', icon: 'message-circle' }) + top('Your turn, {{first_name}}.', 'The next good thread in here is one you start. No judgement, promise.') +
      mascot('pal-ankur-team', 'Pal and Ankur, Meeticulous mascots, side by side', 'Two lines is enough', 'Pick the easiest of these three and post it as it is.') +
      D.EmailFeatureSteps({ steps: [
        { title: 'Introduce yourself', description: 'One line in General. "Hi, I am {{first_name}}. I run sessions on X." That is the whole post.' },
        { title: 'Ask the thing you Googled', description: 'If you Googled it last week, someone else here probably did too.' },
        { title: 'Share a small win', description: '"I tried X this week and Y happened." That counts as a post.' },
      ] }) +
      CTA + small('Stuck on what to write? Reply to this email and we will help you draft it.'),
    cta_label: 'Write your first post', cta_url: '{{website_url}}/community/new',
  },

  {
    event_key: 'COMMUNITY_ONBOARD_WINDDOWN', audience: 'all', category: 'Community', sender_key: 'community',
    name: 'Community — Sequence wind-down', subject: 'Last note from onboarding, {{first_name}}',
    preview_text: 'We will stop writing. Come back whenever.',
    email_category: 'Community Update',
    email_reason: 'You received this because you joined the Meeticulous community two weeks ago. This is the last message in the onboarding sequence.',
    html_content:
      community({ second: { label: 'Alert settings', key: 'alerts_url' }, word: 'Room', pill: 'Quiet mode', icon: 'clock' }) + top('One last note, {{first_name}}.', 'This is the last onboarding email from us. You are still a member; we just do not want to keep landing in your inbox if it is not useful to you.') +
      D.EmailNotice({ title: 'What you will still get', body: 'An email when someone replies to you or mentions you. Nothing else from this sequence.' }) +
      para('The community is here whenever you want it. No pressure either way.'),
    cta_label: 'Open the community', cta_url: '{{community_url}}',
  },

  // ── Humanity track — festival + calendar greetings ────────────────────────────
  // All Founder frame, Shubham sender. Zero or soft CTA — the greeting IS the
  // email (see docs/email-playbook.md §Frames · Founder). One line of Hindi is
  // welcome; no inline translation.

  {
    event_key: 'GREETING_DIWALI', audience: 'all', category: 'Celebrations', sender_key: 'shubham',
    name: 'Greeting — Diwali', subject: 'Diwali mubarak, {{first_name}}',
    preview_text: 'A quick note from Shubham, nothing to do.',
    email_category: 'Community Update',
    email_reason: 'You received this because you are on Meeticulous. Reply any time.',
    html_content:
      life() + top('{{first_name}}, Diwali mubarak', 'A short note. Thank you for being on Meeticulous this year.') +
      mascot('squad-wave', 'The four Meeticulous mascots waving', 'From all of us', 'Light one more today.') +
      para('The work you do (a session, a class, a conversation) lights something up for the people who find you. Today a lot of us light diyas; whatever you light, light one more.') +
      para('Phir milte hain.') + FOUNDER,
    cta_label: '', cta_url: '',
  },

  {
    event_key: 'GREETING_HOLI', audience: 'all', category: 'Celebrations', sender_key: 'shubham',
    name: 'Greeting — Holi', subject: 'Happy Holi, {{first_name}}',
    preview_text: 'From all of us, a happy Holi.',
    email_category: 'Community Update',
    email_reason: 'You received this because you are on Meeticulous. Reply any time.',
    html_content:
      life() + top('Happy Holi, {{first_name}}', "Colour makes everything better for a day. Whatever yours looks like, hope it's a good one.") +
      mascot('squad-wave', 'The four Meeticulous mascots waving', 'From all of us', 'Back to bookings tomorrow. Enjoy today.') + FOUNDER,
    cta_label: '', cta_url: '',
  },

  {
    event_key: 'GREETING_EID', audience: 'all', category: 'Celebrations', sender_key: 'shubham',
    name: 'Greeting — Eid', subject: 'Eid mubarak, {{first_name}}',
    preview_text: 'A short greeting from Shubham.',
    email_category: 'Community Update',
    email_reason: 'You received this because you are on Meeticulous. Reply any time.',
    html_content:
      life() + top('Eid mubarak, {{first_name}}', 'A quiet note, nothing to do. Thanks for being here.') +
      mascot('squad-wave', 'The four Meeticulous mascots waving', 'From all of us', 'Celebrate well, rest well.') + FOUNDER,
    cta_label: '', cta_url: '',
  },

  {
    event_key: 'GREETING_CHRISTMAS', audience: 'all', category: 'Celebrations', sender_key: 'shubham',
    name: 'Greeting — Christmas', subject: 'Merry Christmas, {{first_name}}',
    preview_text: 'A short note before the new year.',
    email_category: 'Community Update',
    email_reason: 'You received this because you are on Meeticulous. Reply any time.',
    html_content:
      life() + top('Merry Christmas, {{first_name}}', 'Hope today is warm, slow and spent with people you want to spend it with.') +
      mascot('squad-wave', 'The four Meeticulous mascots waving', 'Merry Christmas', "We'll be around if you need us.") + FOUNDER,
    cta_label: '', cta_url: '',
  },

  {
    event_key: 'GREETING_NEWYEAR', audience: 'all', category: 'Celebrations', sender_key: 'shubham',
    name: 'Greeting — New Year', subject: 'A new year, {{first_name}}',
    preview_text: 'A quick note before you start.',
    email_category: 'Community Update',
    email_reason: 'You received this because you are on Meeticulous. Reply any time.',
    html_content:
      life() + top('Happy new year, {{first_name}}', 'Short one. Thanks for sharing a year with Meeticulous.') +
      para("Last year worked because of what you shipped on your page: your sessions, your classes, your consults. Here's to another one like that.") +
      mascot('squad-wave', 'The four Meeticulous mascots waving', 'From all of us', 'Aage dekhte hain.') + FOUNDER,
    cta_label: '', cta_url: '',
  },

  {
    event_key: 'GREETING_PONGAL_SANKRANTI', audience: 'all', category: 'Celebrations', sender_key: 'shubham',
    name: 'Greeting — Pongal / Sankranti', subject: 'Happy Pongal, {{first_name}}',
    preview_text: 'Harvest season, new year, same wish from us.',
    email_category: 'Community Update',
    email_reason: 'You received this because you are on Meeticulous. Reply any time.',
    html_content:
      life() + top('Happy Pongal, {{first_name}}', 'Harvest season looks different everywhere. Pongal, Sankranti, Bihu, Lohri: same beat.') +
      mascot('squad-wave', 'The four Meeticulous mascots waving', 'From all of us', 'Hope yours is full of the people who make it matter.') + FOUNDER,
    cta_label: '', cta_url: '',
  },

  {
    event_key: 'GREETING_ONAM', audience: 'all', category: 'Celebrations', sender_key: 'shubham',
    name: 'Greeting — Onam', subject: 'Happy Onam, {{first_name}}',
    preview_text: 'A short greeting for Thiru Onam.',
    email_category: 'Community Update',
    email_reason: 'You received this because you are on Meeticulous. Reply any time.',
    html_content:
      life() + top('Happy Onam, {{first_name}}', 'Hope the sadya is good, the pookalam is better, and the week is spent with people you love.') +
      mascot('squad-wave', 'The four Meeticulous mascots waving', 'From all of us', 'Happy Onam.') + FOUNDER,
    cta_label: '', cta_url: '',
  },

  {
    event_key: 'GREETING_INDEPENDENCE_DAY', audience: 'all', category: 'Celebrations', sender_key: 'shubham',
    name: 'Greeting — Independence Day', subject: 'On this day, a quick note',
    preview_text: 'A short note on 15 August.',
    email_category: 'Community Update',
    email_reason: 'You received this because you are on Meeticulous. Reply any time.',
    html_content:
      life() + top('{{first_name}}, a short note', "Today we get to do our own work, in our own voice, for people we chose. That's worth saying out loud once a year.") +
      mascot('squad-wave', 'The four Meeticulous mascots waving', 'Jai Hind', 'Thanks for building on Meeticulous.') + FOUNDER,
    cta_label: '', cta_url: '',
  },

  {
    event_key: 'GREETING_REPUBLIC_DAY', audience: 'all', category: 'Celebrations', sender_key: 'shubham',
    name: 'Greeting — Republic Day', subject: 'On this day, a quick note',
    preview_text: 'A short note on 26 January.',
    email_category: 'Community Update',
    email_reason: 'You received this because you are on Meeticulous. Reply any time.',
    html_content:
      life() + top('Republic Day, {{first_name}}', 'Rules exist so people can do their own thing without asking.') +
      mascot('squad-wave', 'The four Meeticulous mascots waving', 'From all of us', 'Keep doing yours.') + FOUNDER,
    cta_label: '', cta_url: '',
  },

  {
    event_key: 'GREETING_TEACHERS_DAY', audience: 'vendor', category: 'Celebrations', sender_key: 'shubham',
    name: "Greeting — Teachers' Day", subject: 'Thank you, {{first_name}}',
    preview_text: "A quick note on Teachers' Day.",
    email_category: 'Community Update',
    email_reason: 'You received this because you teach or coach on Meeticulous. Reply any time.',
    html_content:
      life() + top('Thank you, {{first_name}}', "Today is a thank-you, from this side of the platform to yours. Someone learned something they didn't know yesterday because of a session with you.") +
      mascot('squad-wave', 'The four Meeticulous mascots waving', "Teachers' Day", 'That is the whole product.') +
      para('Guru Dakshina is reading your replies. Hit me back with one thing a student recently told you.') + FOUNDER,
    cta_label: '', cta_url: '',
  },

  {
    event_key: 'GREETING_MENTAL_HEALTH_DAY', audience: 'vendor', category: 'Celebrations', sender_key: 'shubham',
    name: 'Greeting — Mental Health Day', subject: 'A note on the work you do',
    preview_text: 'A quiet note from Shubham.',
    email_category: 'Community Update',
    email_reason: 'You received this because you do therapy / counselling work on Meeticulous. Reply any time.',
    html_content:
      life() + top('{{first_name}}, a note', 'World Mental Health Day. I know the work you do is often invisible and almost always underpaid for what it actually does.') +
      para('We built the booking side of Meeticulous so the quiet parts (scheduling, reminders, payouts) stop pulling at your attention. If any of it is still in your way, reply and tell me.') +
      para('Take care of yourself today, too.') + FOUNDER,
    cta_label: '', cta_url: '',
  },

  {
    event_key: 'GREETING_YOGA_DAY', audience: 'vendor', category: 'Celebrations', sender_key: 'shubham',
    name: 'Greeting — Yoga Day', subject: 'Happy International Yoga Day',
    preview_text: 'A short note for 21 June.',
    email_category: 'Community Update',
    email_reason: 'You received this because you teach yoga on Meeticulous. Reply any time.',
    html_content:
      life() + top('Happy Yoga Day, {{first_name}}', 'A short note to say thank you for teaching on Meeticulous this year.') +
      mascot('squad-wave', 'The four Meeticulous mascots waving', 'Enjoy the day', 'Teach one extra class today if you can.') + FOUNDER,
    cta_label: '', cta_url: '',
  },

  {
    event_key: 'GREETING_WOMENS_DAY', audience: 'all', category: 'Celebrations', sender_key: 'shubham',
    name: "Greeting — Women's Day", subject: 'A note, {{first_name}}',
    preview_text: 'A short note on 8 March.',
    email_category: 'Community Update',
    email_reason: 'You received this because you are on Meeticulous. Reply any time.',
    html_content:
      life() + top('{{first_name}}, a short one', "A lot of what Meeticulous runs on (the services, the voices, the hosts people come back for) is built by women. Today's a good day to say that plainly.") +
      mascot('squad-wave', 'The four Meeticulous mascots waving', 'From all of us', 'Thanks for being on this side of the internet.') + FOUNDER,
    cta_label: '', cta_url: '',
  },

  // ── Dormant / win-back track (sent by services/dormancyNudges.js) ──────────
  // Three stages escalating in voice and tone. All email-only, Founder frame.
  // 30d = soft nudge (Tithi), 60d = personal (Shubham), 90d = goodbye-or-stay.

  {
    event_key: 'HOST_DORMANT_30D', audience: 'vendor', category: 'Engagement', sender_key: 'tithi',
    name: 'Host — 30 days quiet', subject: 'Everything ok, {{first_name}}?',
    preview_text: "It's been a quiet month on your page.",
    email_category: 'Community Update',
    email_reason: 'You received this because you are a Meeticulous host and your page has had no bookings for 30 days.',
    html_content:
      life('Check-in', 'clock') + top('Everything ok, {{first_name}}?', "It's been a quiet month on your Meeticulous page, with no new bookings in the last 30 days.") +
      mascot('pal-curious', 'Pal, a Meeticulous mascot, peeking in', 'A quick check', 'Are your open hours up to date? Guests can only book the slots you open.') +
      CTA + para("Sometimes life gets in the way, sometimes a page needs a refresh. Either way, we'd love to help if there's anything we can do. Just reply to this email.") + C.signOff('Tithi', 'Meeticulous'),
    cta_label: 'Open my dashboard', cta_url: '{{dashboard_url}}',
  },

  {
    event_key: 'HOST_DORMANT_60D', audience: 'vendor', category: 'Engagement', sender_key: 'shubham',
    name: 'Host — 60 days quiet', subject: 'A note from Shubham',
    preview_text: 'I noticed your page has been quiet. Just checking in.',
    email_category: 'Community Update',
    email_reason: 'You received this because you are a Meeticulous host and your page has had no bookings for 60 days.',
    html_content:
      life('Check-in', 'clock') + top('{{first_name}}, a quick note', "It's been two months since your last booking on Meeticulous, so I figured I'd write.") +
      para("I don't know what changed: the work, the audience, the platform. I'd like to. If you have five minutes, hit reply and tell me what's going on. I read every one of these.") +
      para('No pitch. Just curious.') + CTA + C.signOff('Shubham', 'Founder, Meeticulous'),
    cta_label: 'Open my dashboard', cta_url: '{{dashboard_url}}',
  },

  {
    event_key: 'HOST_DORMANT_90D', audience: 'vendor', category: 'Engagement', sender_key: 'shubham',
    name: 'Host — 90 days quiet (final)', subject: 'Last note from me',
    preview_text: "Your page is still here whenever you are.",
    email_category: 'Community Update',
    email_reason: 'You received this because you are a Meeticulous host and your page has had no bookings for 90 days.',
    html_content:
      life('Last note', 'message-circle') + top('Last one, {{first_name}}', "Three months. I'll stop writing after this.") +
      para("Your page is still here: same link, same services, same rate. Come back whenever you're ready, or tell me to delete it. No wrong answer.") +
      para('Thanks for trying Meeticulous. Reply any time.') + CTA + C.signOff('Shubham', 'Founder, Meeticulous'),
    cta_label: 'Open my dashboard', cta_url: '{{dashboard_url}}',
  },

  // ── Onboarding — start KYC (sent by services/activationNudges.js) ─────────────
  // Fires 2 days after signup if onboarding is still pending. Ladder frame:
  // 3 crisp steps, one deep link per step, no decorative hero.

  {
    event_key: 'HOST_START_KYC_NUDGE', audience: 'vendor', category: 'Onboarding', sender_key: 'tithi',
    name: 'Host — start KYC', subject: 'Finish your Meeticulous setup, {{first_name}}',
    preview_text: 'Three short steps and your booking page goes live.',
    email_category: 'Onboarding',
    email_reason: 'You received this because you signed up as a Meeticulous host and have not completed setup.',
    html_content:
      life('Setup reminder', 'clock') + top('Three short steps, {{first_name}}', 'Your Meeticulous page is almost ready. Finish these and it goes live.') +
      D.EmailFeatureSteps({ steps: [
        { state: 'current', title: 'Verify KYC', description: 'A quick ID check so we can send you payouts.' },
        { title: 'Add your first service', description: 'Name it, price it. A line is enough.' },
        { title: 'Share your link', description: 'Send it to one person who already books with you.' },
      ] }) +
      CTA + mascot('rupy-proud', 'Rupy, a Meeticulous mascot, looking proud', 'Under five minutes', 'Any trouble, just reply to this email.'),
    cta_label: 'Finish setup', cta_url: '{{link}}',
  },

  // ── Guest review nudge (sent by services/reviewNudges.js) ─────────────────────
  // Fires 48h after a completed paid booking with no review row.

  {
    event_key: 'GUEST_REVIEW_NUDGE', audience: 'all', category: 'Engagement', sender_key: 'tithi',
    name: 'Guest — review nudge', subject: 'How was your session with {{vendor_name}}?',
    preview_text: 'A few words go a long way for an independent host.',
    email_category: 'Community Update',
    email_reason: 'You received this because you had a session on Meeticulous and have not left a review yet.',
    html_content:
      life('Feedback', 'message-circle') + top('How was it, {{first_name}}?', 'You had a session with {{vendor_name}} two days ago. If it went well, two lines from you mean a lot to an independent host.') +
      CTA + D.EmailNotice({ title: 'Was something off?', body: 'Reply to this email instead. We read every one, and we help sort it out.' }),
    cta_label: 'Leave a review', cta_url: '{{review_url}}',
  },

  // ── Humanity track — human-moment events (PR-7) ───────────────────────────────
  // All Shubham, Founder frame. Detail-led openers that prove the email is real.

  {
    event_key: 'HOST_FIRST_REVIEW', audience: 'vendor', category: 'Celebrations', sender_key: 'shubham',
    name: 'Host — first review', subject: 'Someone said something nice about you',
    preview_text: 'Your first review is live, {{first_name}}.',
    email_category: 'Community Update',
    email_reason: 'You received this because someone left a review for you on Meeticulous.',
    html_content:
      life('First review', 'message-circle') + top('{{first_name}}, your first review is in', '{{reviewer_first_name}} just left a review on your page. You can read it on your dashboard.') +
      mascot('ankur-pal-celebrate', 'Ankur and Pal, Meeticulous mascots, cheering', 'First ones mean the most', 'The stranger just told a future stranger you were worth it.') + CTA + C.signOff('Shubham', 'Founder, Meeticulous'),
    cta_label: 'Read it', cta_url: '{{dashboard_url}}',
  },

  {
    event_key: 'HOST_FIRST_FIVE_STAR', audience: 'vendor', category: 'Celebrations', sender_key: 'shubham',
    name: 'Host — first 5-star', subject: 'Your first five stars, {{first_name}}',
    preview_text: 'Your first 5-star review just landed.',
    email_category: 'Community Update',
    email_reason: 'You received this because you received a 5-star review on Meeticulous.',
    html_content:
      life('Five stars', 'gift') + top('Five stars, {{first_name}}', "{{reviewer_first_name}} rated your session five stars. That's not a number. That's someone saying they'd send a friend to you.") +
      mascot('tara-starry', 'Tara, a Meeticulous mascot, cheering', 'Mubarak', 'Take the win.') + CTA + C.signOff('Shubham', 'Founder, Meeticulous'),
    cta_label: 'Read the review', cta_url: '{{dashboard_url}}',
  },

  {
    event_key: 'HOST_PERFECT_MONTH', audience: 'vendor', category: 'Celebrations', sender_key: 'shubham',
    name: 'Host — perfect month', subject: 'A perfect month, {{first_name}}',
    preview_text: 'Every guest showed up in {{month_name}}. That is rare.',
    email_category: 'Community Update',
    email_reason: 'You received this because every booking on your page in the last month was completed.',
    html_content:
      life('Perfect month', 'calendar-plus') + top('A clean month, {{first_name}}', '{{completed_count}} bookings in {{month_name}}. Zero no-shows. Zero cancellations.') +
      D.EmailMetricRow({ items: [{ label: 'Completed', value: '{{completed_count}}' }, { label: 'No-shows', value: '0' }, { label: 'Cancellations', value: '0' }] }) +
      mascot('squad-wave', 'The four Meeticulous mascots waving', 'Harder than it looks', 'Your reminders landed, your guests showed up, and your session was worth the trip.') + C.signOff('Shubham', 'Founder, Meeticulous'),
    cta_label: '', cta_url: '',
  },

  {
    event_key: 'HOST_BOOKING_STREAK', audience: 'vendor', category: 'Celebrations', sender_key: 'shubham',
    name: 'Host — 3-week streak', subject: 'Three weeks in a row, {{first_name}}',
    preview_text: 'At least one booking every week for three weeks.',
    email_category: 'Community Update',
    email_reason: 'You received this because your page took bookings three weeks in a row.',
    html_content:
      life('On a roll', 'calendar-plus') + top('Three weeks, {{first_name}}', "At least one booking every week for the last three weeks on your Meeticulous page. That's a rhythm.") +
      mascot('ankur-pal-celebrate', 'Ankur and Pal, Meeticulous mascots, cheering', 'Keep it going', 'Reply if you want help pushing it to four.') + C.signOff('Shubham', 'Founder, Meeticulous'),
    cta_label: '', cta_url: '',
  },

  {
    event_key: 'HOST_FIRST_REPEAT', audience: 'vendor', category: 'Celebrations', sender_key: 'shubham',
    name: 'Host — first repeat guest', subject: 'They came back, {{first_name}}',
    preview_text: '{{guest_first_name}} booked you again.',
    email_category: 'Community Update',
    email_reason: 'You received this because a past guest booked you again on Meeticulous.',
    html_content:
      life('Repeat guest', 'users') + top('{{guest_first_name}} came back', '{{guest_first_name}} just booked a second session with you, {{first_name}}. The first repeat is the real signal: whatever you did the first time worked.') +
      mascot('pal-ankur-team', 'Pal and Ankur, Meeticulous mascots, side by side', 'Your first regular', 'Welcome them back.') + CTA + C.signOff('Shubham', 'Founder, Meeticulous'),
    cta_label: 'Open the booking', cta_url: '{{dashboard_url}}/bookings',
  },

  {
    event_key: 'GUEST_EXPLORER_5_HOSTS', audience: 'all', category: 'Celebrations', sender_key: 'shubham',
    name: 'Guest — explorer (5 hosts)', subject: 'Five hosts in, {{first_name}}',
    preview_text: "You've booked five different hosts on Meeticulous.",
    email_category: 'Community Update',
    email_reason: 'You received this because you have booked five different hosts on Meeticulous.',
    html_content:
      life('Explorer', 'users') + top('Five hosts, {{first_name}}', "You've booked five different hosts on Meeticulous. Most guests don't. Most settle into one.") +
      mascot('ankur-wave', 'Ankur, a Meeticulous mascot, waving hello', 'Thanks for exploring', 'If any of them is worth a friend knowing about, your words travel further than our ads do.') + C.signOff('Shubham', 'Founder, Meeticulous'),
    cta_label: '', cta_url: '',
  },

  {
    event_key: 'GUEST_COMEBACK', audience: 'all', category: 'Celebrations', sender_key: 'shubham',
    name: 'Guest — comeback', subject: 'Good to see you again, {{first_name}}',
    preview_text: 'Welcome back. It has been a while.',
    email_category: 'Community Update',
    email_reason: 'You received this because you returned to Meeticulous after a long break.',
    html_content:
      life('Welcome back', 'message-circle') + top('Good to see you, {{first_name}}', "It's been a while since your last booking on Meeticulous, and you just made another one. Noticed, and figured I'd write.") +
      mascot('pal-happy', 'Pal, a Meeticulous mascot, smiling', 'Nothing to do', 'Just wanted to say welcome back.') + C.signOff('Shubham', 'Founder, Meeticulous'),
    cta_label: '', cta_url: '',
  },

  {
    event_key: 'GUEST_REVIEW_LANDED', audience: 'all', category: 'Celebrations', sender_key: 'shubham',
    name: 'Guest — review landed', subject: 'Your words reached them',
    preview_text: 'Your review of {{vendor_name}} is live.',
    email_category: 'Community Update',
    email_reason: "You received this because your review is now live on the host's page.",
    html_content:
      life('Review live', 'message-circle') + top('{{first_name}}, your words are live', 'Your review of {{vendor_name}} is now on their page. A future guest will read it and decide to try them.') +
      mascot('pal-happy', 'Pal, a Meeticulous mascot, smiling', 'Thank you', "That's the whole flywheel.") + CTA + C.signOff('Shubham', 'Founder, Meeticulous'),
    cta_label: "See the host's page", cta_url: '{{host_url}}',
  },

  // ── Humanity track — empathy events (PR-8) ────────────────────────────────────
  // Shubham-sender, Founder frame, no CTA. These are notes, not nudges.

  {
    event_key: 'HOST_LOW_RATINGS_RUN', audience: 'vendor', category: 'Engagement', sender_key: 'shubham',
    name: 'Host — 3 low ratings', subject: 'Hey {{first_name}}, a private note',
    preview_text: 'Short and private. Just a check-in.',
    email_category: 'Community Update',
    email_reason: 'You received this because of a change in review pattern on your Meeticulous page. This email is private to you.',
    html_content:
      life('Private note', 'message-circle') + top('{{first_name}}, a private note', 'Your last three reviews on Meeticulous came in at three stars or below. Could mean nothing. Could mean something to fix.') +
      para("Not a nudge, not a performance email. If you want to look at it together (pricing, slot length, scheduling, whatever's in the way), hit reply and I'll set up a short call. On me.") +
      mascot('pal-curious', 'Pal, a Meeticulous mascot, peeking in', 'Just between us', 'Everything stays private.') + C.signOff('Shubham', 'Founder, Meeticulous'),
    cta_label: '', cta_url: '',
  },

  {
    event_key: 'ACCOUNT_PAUSED_BY_USER', audience: 'vendor', category: 'Engagement', sender_key: 'shubham',
    name: 'Host — paused by user', subject: "We'll keep it safe, {{first_name}}",
    preview_text: 'Your page is paused. Come back anytime.',
    email_category: 'Community Update',
    email_reason: 'You received this because you paused your hosting page on Meeticulous.',
    html_content:
      life('Page paused', 'clock') + top("We'll hold your spot, {{first_name}}", "You paused your Meeticulous page. That's fine, things happen.") +
      para("Nothing is deleted. Your link, services, reviews and history are all here when you're back. Flip hosting back on from your dashboard whenever that is: tomorrow, next month, next year.") +
      para('Take care.') + C.signOff('Shubham', 'Founder, Meeticulous'),
    cta_label: '', cta_url: '',
  },

  // ── New in the 2026-12 redesign ───────────────────────────────────────────────
  // Moments that had no email before. Every value is real data from the sender; a part with
  // no data drops out. Tests: tests/unit/newEmails.test.js.

  {
    event_key: 'BOOKING_PAYMENT_FAILED_CUSTOMER', audience: 'all', category: 'Booking', sender_key: 'bookings',
    name: 'Payment Failed — Customer', subject: 'Your payment of {{amount_due}} did not go through',
    preview_text: 'Your booking is not confirmed yet. Try again to keep your slot.',
    email_category: 'Action Needed',
    email_reason: 'You received this email because a payment for your booking on Meeticulous could not be completed.',
    html_content:
      design({ family: 'transactional', status: 'failed', label: 'Action required' }) +
      hero('Your payment did not go through', 'Hi {{first_name}}, your slot for {{service_name}} with {{vendor_name}} is not confirmed yet. We are holding it for a short while, so try again now to keep it.') +
      D.EmailPaymentSummary({ amount: '{{amount_due}}', status: 'failed', statusLabel: 'Failed', rows: [
        ['Service', '{{service_name}}'], ['Requested slot', '{{booking_date}} at {{booking_time}} {{booking_tz}}'], ['Reference', '{{booking_ref}}'],
      ] }) +
      '{{#reason}}' + small('What the payment company told us: {{reason}}') + '{{/reason}}' +
      CTA +
      D.EmailNotice({ title: 'Was money taken from your account?', body: 'If your bank took the amount for a failed payment, it normally goes back to the same account within 5 to 7 working days. Reply to this email if it does not. Already paid on a second try? Then your booking confirmation is on its way and you can ignore this email.' }),
    cta_label: 'Retry payment', cta_url: '{{resume_url}}',
  },

  {
    event_key: 'HOST_PAGE_READY', audience: 'all', category: 'Onboarding', sender_key: 'tithi',
    name: 'Host — Booking Page Ready', subject: 'You are live. Your booking page is ready',
    preview_text: '{{page_label}} is open. Put it where your clients already find you.',
    email_category: 'Page Live',
    email_reason: 'You received this because you published your Meeticulous booking page.',
    html_content:
      design({ family: 'lifecycle', style: 'wordmark', tag: 'You are live', icon: 'users', second: { label: 'Open dashboard', key: 'dashboard_url' } }) +
      top('Officially bookable, {{first_name}}.', 'Your booking page is live{{#service_name}} with {{service_name}} ready for guests. Send your link and let people pick their own time.{{/service_name}}{{^service_name}}. Add a service with a price, and guests can start booking.{{/service_name}}') +
      mascot('ankur-pal-celebrate', 'Ankur and Pal, Meeticulous mascots, celebrating', 'Your booking link', '{{page_label}}') + CTA +
      D.EmailFeatureSteps({ title: 'Three places your link works hardest', steps: [
        { title: 'WhatsApp greeting or status', description: 'It answers "are you free this week?" for you.' },
        { title: 'Instagram bio and LinkedIn profile', description: 'People can book while they are already looking at your work.' },
        { title: 'Your email signature', description: 'One quiet "Book a session with me" line.' },
      ] }) + C.signOff('Tithi', 'Meeticulous'),
    cta_label: 'View your booking page', cta_url: '{{page_url}}',
  },

  {
    event_key: 'COURSE_ENROLLED', audience: 'all', category: 'Courses', sender_key: 'bookings',
    name: 'Course Enrolled — Buyer', subject: 'You are in: {{course_title}}',
    preview_text: 'Your seat is ready. Start whenever you like.',
    email_category: 'Enrolled',
    email_reason: 'You received this because you enrolled in a course on Meeticulous.',
    html_content:
      life('Courses', 'message-circle') + top('Welcome in, {{first_name}}.', 'Your seat in {{course_title}} by {{host_name}} is ready.') +
      D.EmailDetails([['Course', '{{course_title}}'], ['Host', '{{host_name}}'], ['Paid', '{{amount_label}}']]) +
      '{{#shared_folder}}' + D.EmailNotice({ title: 'How you get in', body: 'Your host shares the folder with the Google email you gave at checkout. It usually arrives within a day.' }) + '{{/shared_folder}}' +
      CTA + small('You will find it any time under My courses in your account. Stuck somewhere? Reply to this email and we will help.'),
    cta_label: 'Open your course', cta_url: '{{course_url}}',
  },

  // At most one a day per host per member (membershipNotify.newPost); the bell shows every post.
  {
    event_key: 'MEMBERSHIP_NEW_POST', audience: 'all', category: 'Community', sender_key: 'community',
    name: 'Membership — New Members-Only Post', subject: '{{host_name}} posted for {{#tier_name}}{{tier_name}} {{/tier_name}}members',
    preview_text: 'A new members-only post is open to you.',
    email_category: 'Community Update',
    email_reason: 'You received this because you are a member of {{host_name}} on Meeticulous.',
    html_content:
      community({ word: 'Circle', pill: 'Members only', icon: 'users' }) + hero('{{host_name}} posted for {{#tier_name}}{{tier_name}} {{/tier_name}}members', 'Hi {{first_name}}, your membership opens this one for you.') +
      G.CommunityQuote({ name: '{{host_name}}', initials: '{{host_initials}}', body: '{{excerpt}}', context: '{{thread_title}}', contextKey: 'thread_title' }) +
      CTA + small('We send at most one of these a day for each host you are a member of.'),
    cta_label: 'Read the post', cta_url: '{{community_url}}',
  },

  {
    event_key: 'MEMBERSHIP_NEW_MEMBER', audience: 'all', category: 'Community', sender_key: 'community',
    name: 'Membership — New Member (Host)', subject: '{{member_name}} picked up your {{tier_name}} pass',
    preview_text: '{{member_line}}',
    email_category: 'New Member',
    email_reason: 'You received this because someone joined your membership on Meeticulous.',
    html_content:
      community({ word: 'Circle', pill: 'New member', icon: 'users', tone: 'success', second: { label: 'Post for members', key: 'community_url' } }) +
      hero('{{member_name}} picked up your {{tier_name}} pass', 'Hi {{first_name}}. {{member_line}} Here is the pass {{member_name}} now holds.') +
      G.MemberPassCard({ tierName: '{{tier_name}}', hostName: '{{host_name}}', hostInitials: '{{host_initials}}', memberSince: 'Held by {{member_name}}', priceLabel: '{{price_label}}', statusLabel: 'NEW MEMBER', perksLine: '', renewalLine: '', totalStamps: 0 }),
    cta_label: 'View your members', cta_url: '{{website_url}}/dashboard/memberships',
  },

  {
    event_key: 'MEMBERSHIP_RENEWED', audience: 'all', category: 'Payments', sender_key: 'payments',
    name: 'Membership — Renewed', subject: 'Your {{tier_name}} pass with {{host_name}} has renewed',
    preview_text: '{{amount_charged}} charged. Next renewal on {{renews_on}}.',
    email_category: 'Renewed',
    email_reason: 'You received this billing confirmation for your membership on Meeticulous.',
    html_content:
      community({ word: 'Circle', pill: 'Renewed', icon: 'badge-check', tone: 'success' }) + hero('Your {{tier_name}} pass has renewed', 'Hi {{first_name}}, your membership with {{host_name}} is good for another {{period_word}}. Members-only posts stay open to you.') +
      G.MemberPassCard({ tierName: '{{tier_name}}', hostName: '{{host_name}}', hostInitials: '{{host_initials}}', memberSince: '{{member_since}}', priceLabel: '{{price_label}}', statusLabel: 'ACTIVE', perksLine: '', renewalLine: '', totalStamps: 0 }) +
      D.EmailDetails([['Charged', '{{amount_charged}}'], ['Next renewal', '{{renews_on}}']]),
    cta_label: 'Open my memberships', cta_url: '{{website_url}}/user/memberships',
  },

  // ── The Collective, release 2 (2026-12-23): the member's side of a membership ──
  {
    event_key: 'MEMBERSHIP_WELCOME', audience: 'all', category: 'Community', sender_key: 'payments',
    name: 'Membership — Welcome (Free)', subject: 'Welcome to {{tier_name}} with {{host_name}}',
    preview_text: 'You are in. Here is where to find everything.',
    email_category: 'Welcome',
    email_reason: 'You received this because you joined a membership on Meeticulous.',
    html_content:
      community({ word: 'Circle', pill: 'Welcome', icon: 'users', tone: 'success' }) + hero('You are in', 'Hi {{first_name}}, you joined {{tier_name}} with {{host_name}}. It is free, and you can leave any time.') +
      CTA + small('Joining does not sign you up for marketing emails.'),
    cta_label: 'Open my membership', cta_url: '{{action_url}}',
  },

  {
    event_key: 'MEMBERSHIP_CONFIRMED', audience: 'all', category: 'Payments', sender_key: 'payments',
    name: 'Membership — Confirmed', subject: 'Your {{tier_name}} membership with {{host_name}} is confirmed',
    preview_text: '{{amount_charged}} paid. It renews on {{renews_on}}.',
    email_category: 'Confirmed',
    email_reason: 'You received this billing confirmation for your membership on Meeticulous.',
    html_content:
      community({ word: 'Circle', pill: 'Confirmed', icon: 'badge-check', tone: 'success' }) + hero('Your {{tier_name}} membership is confirmed', 'Hi {{first_name}}, your payment went through and everything {{host_name}} shares with {{tier_name}} members is open to you.') +
      G.MemberPassCard({ tierName: '{{tier_name}}', hostName: '{{host_name}}', hostInitials: '{{host_initials}}', memberSince: '', priceLabel: '{{price_label}}', statusLabel: 'ACTIVE', perksLine: '', renewalLine: '', totalStamps: 0 }) +
      D.EmailDetails([['Paid', '{{amount_charged}}'], ['Renews on', '{{renews_on}}'], ['Then', '{{price_label}}']]) +
      small('It renews by itself until you cancel. You can cancel any time from Your memberships and keep the days you have paid for.'),
    cta_label: '{{#receipt_url}}View your receipt{{/receipt_url}}{{^receipt_url}}Open my membership{{/receipt_url}}', cta_url: '{{#receipt_url}}{{receipt_url}}{{/receipt_url}}{{^receipt_url}}{{action_url}}{{/receipt_url}}',
  },

  {
    event_key: 'MEMBERSHIP_RENEWAL_REMINDER', audience: 'all', category: 'Payments', sender_key: 'payments',
    name: 'Membership — Renewal Reminder', subject: 'Your {{tier_name}} membership renews on {{renews_on}}',
    preview_text: '{{amount_due}} on {{renews_on}}. Nothing to do if you want to stay.',
    email_category: 'Renewal',
    email_reason: 'You received this because a membership you pay for on Meeticulous is about to renew.',
    html_content:
      design({ family: 'transactional', status: 'pending', label: 'Renews soon' }) +
      hero('{{tier_name}} renews on {{renews_on}}', 'Hi {{first_name}}, your membership with {{host_name}} renews by itself. If you want to stay, there is nothing to do.') +
      D.EmailDetails([['Amount', '{{amount_due}}'], ['Date', '{{renews_on}}']]) + CTA +
      small('To stop, cancel before that date. You keep the days you have paid for.'),
    cta_label: 'Manage my membership', cta_url: '{{action_url}}',
  },

  // amount_charged is set for an upgrade (it happened now) and empty for a change that waits.
  {
    event_key: 'MEMBERSHIP_PLAN_CHANGED', audience: 'all', category: 'Payments', sender_key: 'payments',
    name: 'Membership — Plan Changed', subject: '{{#amount_charged}}You are now on {{tier_name}}{{/amount_charged}}{{^amount_charged}}{{tier_name}} starts on {{starts_on}}{{/amount_charged}}',
    preview_text: '{{#amount_charged}}{{amount_charged}} paid for the days left.{{/amount_charged}}{{^amount_charged}}Nothing was charged today.{{/amount_charged}}',
    email_category: 'Plan Changed',
    email_reason: 'You received this because you changed your membership plan on Meeticulous.',
    html_content:
      community({ word: 'Circle', pill: 'Plan changed', icon: 'badge-check', tone: 'success' }) +
      '{{#amount_charged}}' + hero('You are now on {{tier_name}}', 'Hi {{first_name}}, you moved up from {{from_tier}} with {{host_name}}. Everything in {{tier_name}} is open now.') +
      D.EmailDetails([['Paid today', '{{amount_charged}}'], ['From {{starts_on}}', '{{price_label}}']]) + '{{/amount_charged}}' +
      '{{^amount_charged}}' + hero('Your change is booked', 'Hi {{first_name}}, your plan with {{host_name}} changes when the days you have paid for run out. Nothing was charged for it today.') +
      D.EmailDetails([['Until then', '{{from_tier}}'], ['New plan', '{{tier_name}}, {{price_label}}'], ['Starts on', '{{starts_on}}']]) + '{{/amount_charged}}',
    cta_label: '{{#receipt_url}}View your receipt{{/receipt_url}}{{^receipt_url}}Open my membership{{/receipt_url}}', cta_url: '{{#receipt_url}}{{receipt_url}}{{/receipt_url}}{{^receipt_url}}{{action_url}}{{/receipt_url}}',
  },

  {
    event_key: 'MEMBERSHIP_CANCELLED', audience: 'all', category: 'Payments', sender_key: 'payments',
    name: 'Membership — Cancelled', subject: 'Your {{tier_name}} membership is cancelled',
    preview_text: 'You keep access until {{ends_on}}. Nothing more will be charged.',
    email_category: 'Cancelled',
    email_reason: 'You received this because a membership on Meeticulous was cancelled.',
    html_content:
      design({ family: 'transactional', status: 'cancelled', label: 'Cancelled' }) +
      hero('Your membership is cancelled', 'Hi {{first_name}}, your {{tier_name}} membership with {{host_name}} will not renew. Nothing more will be charged.') +
      D.EmailNotice({ title: 'Your access', body: 'You keep everything in {{tier_name}} until {{ends_on}}.' }) + CTA +
      small('Changed your mind? Until that date you can keep the membership from the same page.'),
    cta_label: 'Open my membership', cta_url: '{{action_url}}',
  },

  {
    event_key: 'MEMBERSHIP_ENDED', audience: 'all', category: 'Payments', sender_key: 'payments',
    name: 'Membership — Ended', subject: 'Your {{tier_name}} membership has ended',
    preview_text: '{{#free_tier}}You are now on {{free_tier}}, which is free.{{/free_tier}}{{^free_tier}}{{#page_closed}}Your receipts stay in Your memberships.{{/page_closed}}{{^page_closed}}You can join again any time.{{/page_closed}}{{/free_tier}}',
    email_category: 'Ended',
    email_reason: 'You received this because a membership on Meeticulous ended.',
    html_content:
      design({ family: 'transactional', status: 'cancelled', label: 'Ended' }) +
      hero('Your membership has ended', 'Hi {{first_name}}, your {{tier_name}} membership with {{host_name}} has ended. You will not be charged again for it.') +
      '{{#free_tier}}' + para('You are now on {{free_tier}}, which is free, so you still hear from {{host_name}}.') + '{{/free_tier}}' + CTA +
      small('Your receipts stay in Your memberships.'),
    // page_closed: the host closed their public page, so join_url is the member's own list.
    cta_label: '{{#page_closed}}Open my memberships{{/page_closed}}{{^page_closed}}See the membership page{{/page_closed}}', cta_url: '{{join_url}}',
  },

  // Sent up to four times, always the same (services/community/suspendedHostEmails.js). renews_on
  // is empty while a failed payment is being retried. No reason for the suspension, no promises.
  {
    event_key: 'MEMBERSHIP_HOST_SUSPENDED', audience: 'all', category: 'Payments', sender_key: 'payments',
    name: 'Membership — Host Suspended', subject: 'Please cancel your {{tier_name}} membership payment',
    preview_text: "{{host_name}}'s account is suspended. Your next payment is {{#renews_on}}on {{renews_on}}{{/renews_on}}{{^renews_on}}due now{{/renews_on}}.",
    email_category: 'Action Needed',
    email_reason: 'You received this because you have an automatic payment for a membership on Meeticulous.',
    html_content:
      design({ family: 'transactional', status: 'pending', label: 'Action needed' }) +
      hero('Please cancel this payment', "Hi {{first_name}}, {{host_name}}'s account on Meeticulous is suspended, so their members-only posts are not available. Your automatic payment for {{tier_name}} is still on. To stop it, cancel it in your payment app.") +
      D.EmailDetails([['Next payment', '{{#renews_on}}{{renews_on}}{{/renews_on}}{{^renews_on}}Due now{{/renews_on}}'], ['Amount', '{{#amount_due}}{{amount_due}}{{/amount_due}}{{^amount_due}}See your payment app{{/amount_due}}']]) +
      D.EmailNotice({ title: 'How to cancel', body: 'UPI: open the app you paid with (Google Pay, PhonePe, Paytm or another), go to Autopay or Mandates, find this payment and cancel it.' }) +
      D.EmailNotice({ body: "Card: open your bank's app or website, find automatic or recurring card payments, and cancel this one.", top: 8 }) +
      small("Can't find it there? You can also cancel from your membership page.") + CTA,
    cta_label: 'Open my membership', cta_url: '{{action_url}}',
  },

  // will_retry: Razorpay is still retrying. Without it the retries have run out.
  {
    event_key: 'MEMBERSHIP_PAYMENT_FAILED', audience: 'all', category: 'Payments', sender_key: 'payments',
    name: 'Membership — Payment Failed', subject: 'Your {{tier_name}} membership payment did not go through',
    preview_text: '{{#access_until}}You keep your access until {{access_until}}.{{/access_until}}{{^access_until}}Here is what you can do.{{/access_until}}',
    email_category: 'Action Needed',
    email_reason: 'You received this email because a renewal payment for your membership on Meeticulous could not be completed.',
    html_content:
      design({ family: 'transactional', status: 'failed', label: 'Action required' }) +
      hero('Your membership payment did not go through', 'Hi {{first_name}}, we could not charge {{amount_due}} for your {{tier_name}} membership with {{host_name}}.') +
      '{{#will_retry}}' + para('We will try again automatically. Please check that your card or UPI account has enough balance and that the automatic payment is still switched on there.') + '{{/will_retry}}' +
      '{{^will_retry}}' + '{{^page_closed}}' + para('We have stopped trying for this payment. Once your access ends, you can join again any time from the membership page.') + '{{/page_closed}}' +
      '{{#page_closed}}' + para('We have stopped trying for this payment.{{#access_until}} To keep your membership, open it and choose Pay now before your access ends.{{/access_until}}') + '{{/page_closed}}' + '{{/will_retry}}' +
      '{{#access_until}}' + D.EmailNotice({ title: 'Your access', body: 'Members-only posts stay open to you until {{access_until}}.' }) + '{{/access_until}}' + CTA,
    cta_label: '{{#will_retry}}Open my memberships{{/will_retry}}{{^will_retry}}{{#page_closed}}Open my membership{{/page_closed}}{{^page_closed}}View the membership page{{/page_closed}}{{/will_retry}}', cta_url: '{{action_url}}',
  },

  {
    event_key: 'COMMUNITY_COLLABORATOR_ADDED', audience: 'all', category: 'Community', sender_key: 'community',
    name: 'Community — Added as Co-author', subject: '{{actor_name}} added you as a co-author',
    preview_text: 'Your name now shows next to theirs on this post.',
    email_category: 'Community Update',
    email_reason: 'You received this because you were added as a co-author in the Meeticulous community.',
    html_content:
      community({ word: 'Crew', pill: 'Co-author', icon: 'users' }) + hero('{{actor_name}} added you as a co-author', 'Hi {{first_name}}, your name now shows next to theirs on this post.') +
      G.CommunityQuote({ name: '{{actor_name}}', initials: '{{actor_initials}}', body: '{{excerpt}}', context: '{{thread_title}}', contextKey: 'thread_title' }) +
      CTA + small('Were you not expecting this? Reply to this email and we will help.'),
    cta_label: 'View the post', cta_url: '{{community_url}}',
  },

];

module.exports = TEMPLATES;
