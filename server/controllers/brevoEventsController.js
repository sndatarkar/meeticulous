'use strict';
/**
 * brevoEventsController — Brevo transactional delivery events (public, secret-gated).
 *
 * news.meeticulous.com (lifecycle / marketing) and mail.meeticulous.in (cold CRM)
 * send through Brevo's /v3/smtp/email, but until this route nothing recorded what
 * happened next: no delivered, bounce, complaint or open ever reached email_logs,
 * so the warm-up plan's stop rules had nothing to read (2026-12-09).
 *
 * Brevo events are translated to the same 'email.*' names the Resend webhook uses
 * and fed through the SAME two recorders, so status, suppression and lead scoring
 * stay in one place:
 *   - recordDeliveryEvent   → crm_messages + lead engagement + contact suppression
 *   - recordEmailLogDelivery → email_logs (status, delivered_at / bounced_at / opened_at …)
 * A Brevo 'unsubscribed' event joins email_unsubscribes (the list every send checks).
 *
 * Brevo webhooks carry no signature, so like the inbound route this is gated by a
 * shared secret (?secret= in the registered URL, or x-webhook-secret) and FAILS
 * CLOSED when no secret is set. Matches on Brevo's message-id, which is what
 * brevoProvider stores as provider_message_id. Always 200s a verified request so
 * Brevo doesn't retry a message we don't track.
 *
 * Env: BREVO_WEBHOOK_SECRET (falls back to BREVO_INBOUND_SECRET, already on Render).
 */
const crypto = require('crypto');
const { supabaseAdmin } = require('../config/supabase');
const { recordDeliveryEvent } = require('../services/crm/webhookEvents');
const { recordEmailLogDelivery } = require('../services/email/communicationEngine');

// Brevo event → our event name. Anything not listed (request, deferred, soft_bounce,
// proxy_open, error) is acknowledged and ignored: a soft bounce is retried by Brevo,
// and a proxy open is Apple Mail Privacy Protection, not a person reading.
const EVENT_MAP = {
  delivered: 'email.delivered',
  hard_bounce: 'email.bounced',
  invalid_email: 'email.bounced',
  blocked: 'email.bounced',
  spam: 'email.complained',
  opened: 'email.opened',
  unique_opened: 'email.opened',
  click: 'email.clicked',
};

const secretsMatch = (provided, expected) => {
  const a = Buffer.from(String(provided || ''));
  const b = Buffer.from(String(expected || ''));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

async function processEvent(e) {
  const kind = String(e?.event || '').toLowerCase();
  const email = String(e?.email || '').trim().toLowerCase();
  const messageId = e?.['message-id'] || e?.messageId || null;

  if (kind === 'unsubscribed' && email) {
    const { error } = await supabaseAdmin.from('email_unsubscribes')
      .upsert({ email, unsubscribed_at: new Date().toISOString(), source: 'brevo' }, { onConflict: 'email' });
    if (error) console.error('[brevo] unsubscribe upsert failed:', error.message);
    return 'unsubscribed';
  }

  const event = EVENT_MAP[kind];
  if (!event) return 'ignored';
  await recordDeliveryEvent({ channel: 'email', event, providerMessageId: messageId, email, payload: e });
  await recordEmailLogDelivery({ providerMessageId: messageId, event });
  return event;
}

const handleBrevoEvents = async (req, res) => {
  const expected = process.env.BREVO_WEBHOOK_SECRET || process.env.BREVO_INBOUND_SECRET;
  if (!expected) return res.status(503).json({ message: 'webhook not configured' });
  const provided = req.query?.secret || req.headers['x-webhook-secret'];
  if (!secretsMatch(provided, expected)) return res.status(401).json({ message: 'unauthorized' });

  // One event per POST, or an array when Brevo's batched delivery is on.
  const events = Array.isArray(req.body) ? req.body : [req.body];
  const results = [];
  for (const e of events) {
    try { results.push(await processEvent(e)); } catch (err) {
      console.error('[brevo] event failed (non-fatal):', err.message);
      results.push('error');
    }
  }
  return res.json({ ok: true, results });
};

module.exports = { handleBrevoEvents, EVENT_MAP, _processEvent: processEvent };
