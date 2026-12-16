/**
 * directEmails.js — the few customer emails sent straight through utils/sendEmail, in the
 * same transactional design as everything else.
 *
 * They stay out of config/emailTemplates.js on purpose: they carry one-time codes,
 * download tokens or attachments, and the engine would keep the rendered mail in
 * email_logs. Use renderDirect(key, data) → { subject, html }, then sendEmail as before.
 */
'use strict';

const D = require('./p0/components');
const { design } = require('./emailShells');
const { htmlEscape } = require('./placeholderResolver');
const { renderEmail, loadSettings } = require('./communicationEngine');

const shell = (status, label) => design({ family: 'transactional', status, label });
const hero = (headline, subtext) => D.EmailHero({ variant: 'transactional', headline, subtext });
const small = (text) => D.EmailParagraph(text, { muted: true, size: 13 });

const DIRECT = {
  PRODUCT_DOWNLOAD: {
    subject: 'Your download: {{product_title}}',
    preview_text: 'The link works for 24 hours and up to 3 downloads.',
    email_reason: 'You received this email because you got a digital product on Meeticulous.',
    html_content:
      shell('confirmed', 'Ready') +
      hero('Your download is ready', '{{thanks_line}} Tap the button to download it.') +
      `{{#seller_name}}${D.EmailDetails([['Product', '{{product_title}}'], ['Seller', '{{seller_name}}']])}{{/seller_name}}` +
      `{{^seller_name}}${D.EmailDetails([['Product', '{{product_title}}']])}{{/seller_name}}` +
      '<!--cta-->' +
      D.EmailNotice({ title: 'For your security', body: 'This link works for 24 hours and up to 3 downloads.' }) +
      D.EmailFallbackLink({ url: '{{link}}' }),
    cta_label: 'Download now', cta_url: '{{link}}',
  },

  BOOKING_MANAGE_LINK: {
    subject: 'Manage your booking: {{service_name}}',
    preview_text: 'Your secure link. You will see the exact refund before you confirm.',
    email_reason: 'You received this email because you asked Meeticulous support for a link to manage your booking.',
    html_content:
      shell('confirmed', 'Your link') +
      hero('Manage your booking', 'Hi {{guest_name}}, here is your secure link for {{booking_label}}. You can cancel from there, and you will see the exact refund before you confirm.') +
      D.EmailNotice({ title: 'If you cancel now', body: 'You would get {{refund_text}}.' }),
    cta_label: 'Manage booking', cta_url: '{{link}}',
  },

  BOOKING_INVOICE: {
    subject: 'Your invoice{{#invoice_number}} {{invoice_number}}{{/invoice_number}} from Meeticulous',
    preview_text: 'Your invoice for {{booking_label}}.',
    email_reason: 'You received this email because you asked Meeticulous support for your invoice.',
    html_content:
      shell('paid', 'Invoice') +
      hero('Here is your invoice', 'Hi {{guest_name}}, this is your invoice for {{booking_label}}.'),
    cta_label: 'View invoice', cta_url: '{{link}}',
  },

  BOOKING_CALENDAR: {
    subject: 'Calendar invite: {{service_name}}',
    preview_text: 'Open the attached file to add it to your calendar.',
    email_reason: 'You received this email because you asked Meeticulous support for a calendar invite.',
    html_content:
      shell('confirmed', 'Calendar invite') +
      hero('Add it to your calendar', 'Hi {{guest_name}}, the invite for {{booking_label}} is attached to this email.') +
      small('Open the attachment in Apple, Google or Outlook Calendar.'),
    cta_label: '', cta_url: '',
  },

  SUPPORT_CHAT_CODE: {
    subject: 'Your Meeticulous verification code',
    preview_text: 'Enter it in the chat to reach our support team.',
    email_reason: 'You received this email because this address was entered in our support chat.',
    html_content:
      shell('verification', 'Verification') +
      hero('Your verification code', 'Enter this code in the chat to reach our support team.') +
      D.EmailOTP({ code: '{{otp}}', label: 'One-time verification code' }) +
      D.EmailNotice({ title: 'Did not ask for this?', body: 'You can safely ignore this email.' }),
    cta_label: '', cta_url: '',
  },

  SUPPORT_CHAT_REPLY: {
    subject: 'Re: your Meeticulous support request ({{reference}})',
    preview_text: 'Our support team replied to you.',
    email_reason: 'You received this email because you asked Meeticulous support for help.',
    html_content:
      shell('confirmed', 'New reply') +
      hero('A reply from our support team', 'This is about your request {{reference}}.') +
      // Built by us from escaped text (see renderDirect), so line breaks survive.
      D.EmailParagraph('{{reply_html}}') +
      small('Need anything else? Just reply to this email.'),
    cta_label: '', cta_url: '',
  },
};

/** data.reply_text (plain text, as typed) becomes escaped HTML with line breaks. */
async function renderDirect(key, data = {}) {
  const template = DIRECT[key];
  if (!template) throw new Error(`unknown direct email "${key}"`);
  const settings = await loadSettings();
  const full = { ...data };
  if (data.reply_text != null) full.reply_html = htmlEscape(data.reply_text).replace(/\r?\n/g, '<br>');
  const { subject, html } = renderEmail({ event_key: key, ...template }, { data: full, settings, marketing: false });
  return { subject, html };
}

module.exports = { renderDirect, DIRECT };
