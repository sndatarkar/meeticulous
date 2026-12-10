'use strict';
/**
 * sendEmail — ad-hoc transactional email (contact form, enterprise-lead form,
 * password reset, Bolt 958 support escalation) that isn't a templated business
 * event and so doesn't go through communicationEngine.send(event, ...).
 *
 * It now routes through the SAME provider abstraction the Communication Engine
 * uses — `email_settings.provider` (Resend in prod) via getProvider — instead of
 * the raw nodemailer/SMTP transport this file used to own. That raw path went
 * stale when the platform moved transactional mail to Resend, so every request
 * that awaits sendEmail inline was hitting a dead SMTP host. One chokepoint here
 * fixes all inline callers at once and keeps them on the healthy provider.
 *
 * Signature ({ to, subject, html }) and throw-on-failure contract are unchanged,
 * so callers (which catch → 5xx, or swallow for fire-and-forget) are untouched.
 */
const { isLoadTestMode } = require('../config/loadTestMode');
const { loadSettings } = require('../services/email/communicationEngine');
const { getProvider } = require('../services/email/providers');
const senderRegistry = require('../services/email/senderRegistry');

const sendEmail = async ({ to, subject, html, text, attachments, fromName, fromEmail, replyTo, provider: providerName, internal = false }) => {
  if (isLoadTestMode()) return; // no email egress in load mode
  const settings = await loadSettings();
  // `internal` = mail to our own inboxes (alerts, digests, forwards). It rides the
  // 'news' sender's ESP (Brevo) so it never spends the transactional provider's
  // daily cap — on 2026-12-09 unlogged internal mail exhausted Resend's 100/day and
  // OTPs stopped. If that send fails, fall through to the normal path below so an
  // alert is never lost to one ESP being down.
  if (internal && !providerName) {
    const news = await senderRegistry.byKey('news');
    if (news?.provider && news.provider !== settings.provider) {
      const r = await getProvider(news.provider).sendEmail({
        to, subject, html, text, attachments,
        fromName: fromName || settings.from_name,
        fromEmail: news.fromEmail,
        replyTo: replyTo || settings.support_email || 'team@meeticulous.com',
      });
      if (r?.success) return r;
      console.warn(`sendEmail: internal mail via ${news.provider} failed, using ${settings.provider}:`, r?.error);
    }
  }
  // `provider` override lets a bulk caller (CRM sales automation) force the
  // marketing SMTP transport; ad-hoc transactional callers omit it → global provider.
  const provider = getProvider(providerName || settings.provider);
  const res = await provider.sendEmail({
    to, subject, html, text, attachments,
    // Optional per-send persona override (CRM Tithi/Sujata); else the global default.
    fromName: fromName || settings.from_name,
    fromEmail: fromEmail || settings.from_email,
    // Replies route to the only monitored inbox (bolt@) even when From is a persona.
    replyTo: replyTo || settings.support_email || 'team@meeticulous.com',
  });
  // Preserve the old raw-SMTP behaviour: a failed send throws so inline callers
  // (contactController etc.) still return their 5xx; fire-and-forget callers
  // (bot escalation) already swallow it.
  if (!res || !res.success) throw new Error(res && res.error ? res.error : 'email send failed');
  return res;
};

module.exports = sendEmail;
