/**
 * server/services/email/p0/index.js
 *
 * Unified entrypoint for the complete Meeticulous Email System (P0 + P1 + P2).
 * Pure, side-effect-free rendering: never touches the database or triggers live sends.
 */
'use strict';

const { tokens, createAssetUrl } = require('./tokens');
const components = require('./components');
const layouts = require('./layouts');
const { P0_TEMPLATES, interpolate } = require('./templates');
const { P1_TEMPLATES } = require('./templatesP1');
const { P2_TEMPLATES } = require('./templatesP2');
const { auditColorPairs, contrastRatio } = require('./contrastAudit');

// Normalize priority field on P0 templates without mutating original definitions
const P0_NORMALIZED = P0_TEMPLATES.map((t) => ({ priority: 'P0', ...t }));
const ALL_TEMPLATES = [...P0_NORMALIZED, ...P1_TEMPLATES, ...P2_TEMPLATES];
const BY_ID = new Map(ALL_TEMPLATES.map((t) => [t.id, t]));

function getEmailTemplate(id) {
  return BY_ID.get(id) || null;
}

function renderEmailById(id, { data = {}, variant = null, assetBase } = {}) {
  const tpl = getEmailTemplate(id);
  if (!tpl) throw new Error(`Unknown email template: ${id}`);

  const variantOverrides =
    variant && tpl.variants && tpl.variants[variant]
      ? tpl.variants[variant].overrides
      : {};
  const merged = { ...tpl.sampleData, ...variantOverrides, ...data };

  const subject = interpolate(tpl.subjectBank.primary, merged);
  const preheader = interpolate(tpl.subjectBank.preheader, merged);
  const alternatives = tpl.subjectBank.alternatives.map((a) => interpolate(a, merged));
  const html = tpl.renderHtml(merged, { assetBase });
  const text = tpl.renderText(merged);

  return {
    id: tpl.id,
    priority: tpl.priority || 'P0',
    name: tpl.name,
    eventKey: tpl.eventKey,
    system: tpl.system,
    category: tpl.category,
    recipientType: tpl.recipientType,
    backendSupport: tpl.backendSupport,
    backendNotes: tpl.backendNotes,
    variant: variant || null,
    subject,
    preheader,
    alternatives,
    emotionalTone: tpl.subjectBank.emotionalTone,
    subjectRationale: tpl.subjectBank.rationale,
    timing: tpl.timing,
    placeholders: tpl.placeholders,
    html,
    text,
    byteSize: Buffer.byteLength(html, 'utf8'),
  };
}

function wrapComponentPreview(innerHtml, { isTableRow = false } = {}) {
  const C = tokens.color;
  const F = tokens.font.family;
  const content = isTableRow
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:${C.surface};border-radius:${tokens.radius.md};overflow:hidden;border:1px solid ${C.border};">${innerHtml}</table>`
    : `<div style="max-width:540px;margin:0 auto;background:${C.surface};border-radius:${tokens.radius.md};padding:24px;border:1px solid ${C.border};">${innerHtml}</div>`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link href="${tokens.font.googleUrl}" rel="stylesheet">
<style>body{margin:0;padding:16px;background:${C.background};font-family:${F};}</style>
</head>
<body>${content}</body>
</html>`;
}

function renderComponentShowcase({ assetBase } = {}) {
  return [
    {
      name: 'EmailHeader (System A — Lifecycle)',
      responsibility: 'Maroon brand header with official inverse wordmark and signature ee thread.',
      html: wrapComponentPreview(
        components.EmailHeader({ variant: 'lifecycle', lifecycleStyle: 'ee', assetBase }),
        { isTableRow: true }
      ),
    },
    {
      name: 'EmailHeader (System B — Transactional)',
      responsibility: 'Crisp white product-interface header with a status pill. No coloured line on top.',
      html: wrapComponentPreview(
        components.EmailHeader({ variant: 'transactional', status: 'confirmed', statusLabel: 'Confirmed', assetBase }),
        { isTableRow: true }
      ),
    },
    {
      name: 'EmailEyebrow',
      responsibility: 'Uppercase email-category identifier with optional sequence marker.',
      html: wrapComponentPreview(
        components.EmailEyebrow({ label: 'Host onboarding', sequence: 'Step 01 of 03' })
      ),
    },
    {
      name: 'EmailHero',
      responsibility: 'Poppins 700 headline and supporting copy (lifecycle & transactional scales).',
      html: wrapComponentPreview(
        components.EmailHero({
          headline: 'Welcome in, Aastha. Meeting plans? Sorted.',
          subtext: 'Less back-and-forth. More booked. Everything lives in one calm link.',
          variant: 'lifecycle',
        })
      ),
    },
    {
      name: 'EmailIllustration',
      responsibility: 'Official api.meeticulous.com Server Room SVG mascots with poses and duo/squad combos.',
      html: wrapComponentPreview(
        components.EmailIllustration({
          preset: 'ankur-pal-celebrate',
          alt: 'Ankur and Pal cheering for your live booking page',
          eyebrow: 'Four minutes to live',
          caption: 'Guests pick an open slot, pay via UPI, and receive calendar invites automatically.',
          top: 0,
        })
      ),
    },
    {
      name: 'EmailAction',
      responsibility: 'Bulletproof Outlook VML + HTML primary CTA with optional secondary CTA.',
      html: wrapComponentPreview(
        components.EmailAction({
          label: 'View or manage booking',
          url: 'https://meeticulous.com/manage-booking/mt-8492a',
          secondaryLabel: 'Add to Google Calendar',
          secondaryUrl: 'https://calendar.google.com',
          hint: 'No login required to reschedule or cancel.',
          top: 0,
        })
      ),
    },
    {
      name: 'EmailStatus',
      responsibility: 'WCAG AA functional status accents for confirmed, reminder, pending, rescheduled, and cancelled.',
      html: wrapComponentPreview(
        components.EmailStatus({ status: 'confirmed', label: 'Confirmed', note: 'Calendar invite sent to both host and guest.', top: 0 }) +
        components.EmailStatus({ status: 'reminder', label: 'Upcoming · Starts in 1 hour', top: 10 }) +
        components.EmailStatus({ status: 'cancelled', label: 'Cancelled', note: 'This slot is no longer active.', top: 10 })
      ),
    },
    {
      name: 'EmailBookingCard',
      responsibility: 'Loop & Slot calendar tile (maroon + pink booked dot) with full appointment metadata.',
      html: wrapComponentPreview(
        components.EmailBookingCard({
          dayOfWeek: 'Thu',
          dayNumber: '18',
          monthLabel: 'Dec',
          serviceName: 'Career Direction Consultation',
          counterpartRole: 'Host',
          counterpartName: 'Aastha Rao',
          dateLabel: 'Thu, 18 Dec 2026',
          timeLabel: '11:00 AM',
          timezone: 'IST',
          duration: '45 min',
          location: 'Google Meet',
          meetingUrl: 'https://meet.google.com/mtc-demo-482',
          bookingRef: 'MT-8492A',
          status: 'confirmed',
          top: 0,
        })
      ),
    },
    {
      name: 'EmailRescheduleDiff',
      responsibility: 'Unmistakable comparison of previous struck-through slot vs new confirmed slot.',
      html: wrapComponentPreview(
        components.EmailRescheduleDiff({
          previousTime: 'Thu, 18 Dec 2026 · 11:00 AM IST',
          newTime: 'Fri, 19 Dec 2026 · 4:30 PM IST',
          top: 0,
        })
      ),
    },
    {
      name: 'EmailFeatureSteps',
      responsibility: 'Numbered explanations and setup progress using slot-state indicators (done, current, todo).',
      html: wrapComponentPreview(
        components.EmailFeatureSteps({
          title: 'Your setup progress',
          steps: [
            { number: '1', state: 'done', title: 'Claimed your Meeticulous link', description: 'meeticulous.com/aastha is yours.' },
            { number: '2', state: 'current', title: 'Set your weekly hours', description: 'Pick when guests can book you.' },
            { number: '3', state: 'todo', title: 'Share your link', description: 'Drop it in WhatsApp, bio, or email.' },
          ],
          top: 0,
        })
      ),
    },
    {
      name: 'EmailMetricRow',
      responsibility: 'High-contrast 2–3 column honest metric tiles for weekly recaps, milestones, and progress.',
      html: wrapComponentPreview(
        components.EmailMetricRow({
          items: [
            { label: 'Upcoming', value: '6', sub: 'This week' },
            { label: 'Completed', value: '4', sub: 'Last week' },
            { label: 'Cancelled', value: '1', sub: 'Reopened' },
          ],
          top: 0,
        })
      ),
    },
    {
      name: 'EmailOTP',
      responsibility: 'Large, copyable text-only OTP presentation with prominent expiry pill.',
      html: wrapComponentPreview(
        components.EmailOTP({ code: '482916', expiresIn: '10 minutes', top: 0 })
      ),
    },
    {
      name: 'EmailPaymentSummary',
      responsibility: 'Audit-ready payment amount, currency, status pill, and itemized reference rows.',
      html: wrapComponentPreview(
        components.EmailPaymentSummary({
          amount: '₹1,499',
          currency: 'INR',
          status: 'paid',
          statusLabel: 'Paid',
          rows: [
            ['Service', 'Career Direction Consultation'],
            ['Booking reference', '#MT-8492A'],
            ['Payment ID', 'pay_P9xK2mN4qR8vL1'],
            ['Method', 'UPI (Google Pay)'],
          ],
          top: 0,
        })
      ),
    },
    {
      name: 'EmailHelp',
      responsibility: 'Human-first reply prompt and support contact block.',
      html: wrapComponentPreview(components.EmailHelp({ top: 0 })),
    },
    {
      name: 'EmailFooter (System A — Lifecycle)',
      responsibility: 'Branded footer with wordmark, legal floor, conditional unsubscribe, and ee thread bleed.',
      html: wrapComponentPreview(
        components.EmailFooter({
          variant: 'lifecycle',
          reason: 'You received this because you created a Meeticulous account.',
          unsubscribeUrl: 'https://meeticulous.com/unsubscribe?u=sample',
          assetBase,
        }),
        { isTableRow: true }
      ),
    },
    {
      name: 'EmailFooter (System B — Transactional)',
      responsibility: 'Minimal, quiet transactional footer with legal entity and support link (no unsubscribe).',
      html: wrapComponentPreview(
        components.EmailFooter({
          variant: 'transactional',
          reason: 'This is a mandatory transactional email regarding your Meeticulous booking.',
          assetBase,
        }),
        { isTableRow: true }
      ),
    },
  ];
}

module.exports = {
  tokens,
  createAssetUrl,
  components,
  layouts,
  P0_TEMPLATES: P0_NORMALIZED,
  P1_TEMPLATES,
  P2_TEMPLATES,
  ALL_TEMPLATES,
  getP0Template: getEmailTemplate,
  getEmailTemplate,
  renderP0Email: renderEmailById,
  renderEmailById,
  renderComponentShowcase,
  auditColorPairs,
  contrastRatio,
};
