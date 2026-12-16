'use strict';
/**
 * hostWebhooks.js — store, sign, send and retry the booking events a Pro host receives.
 *
 * enqueueBookingEvent is called from booking code, in the background, and never rejects:
 * a webhook problem must never touch a booking. It stores one delivery row per webhook and
 * sends at once; processDue (the 5-minute job) retries what failed.
 *
 * Exactly-once-ish: a row is CLAIMED by a conditional update (attempts n -> n+1, next try
 * pushed 2 minutes out), and only the caller that gets the row back sends. A crash mid-send
 * is retried after those 2 minutes. The body is always the stored payload as read back from
 * the database (jsonb does not keep key order), so the first send and every retry are
 * byte-identical; only the signature timestamp changes.
 */
const crypto = require('crypto');
const { supabaseAdmin } = require('../config/supabase');
const { postJson } = require('../lib/webhookHttp');
const { decrypt } = require('../utils/cryptoTokens');
const { normalizeIndianMobile } = require('../utils/kycCrypto');
const planService = require('./planService');
const { isFeatureEnabled } = require('./featureFlags');

const EVENTS = ['booking.confirmed', 'booking.rescheduled', 'booking.cancelled'];
const RETRY_MINUTES = [5, 15, 60, 240, 1120]; // after failure 1..5; failure 6 is final
const MAX_ATTEMPTS = RETRY_MINUTES.length + 1;
const LEASE_MS = 2 * 60 * 1000;
const DEFAULT_TZ = 'Asia/Kolkata';

const minutesFromNow = (m) => new Date(Date.now() + m * 60000).toISOString();

/** Webhooks this host's plan allows. subscription_plans.limits.webhooks: absent/0 none, -1 unlimited. */
async function webhookLimit(hostId) {
  const { data: profile, error } = await supabaseAdmin
    .from('profiles').select('plan, plan_expires_at').eq('id', hostId).maybeSingle();
  if (error) throw error; // a failed read must not look like the free plan
  return planService.getLimit(planService.resolveVendorPlan(profile || {}), 'webhooks'); // absent = 0, -1 = unlimited
}

/** Indian mobiles come in four stored forms; send +91XXXXXXXXXX. Anything else is sent as stored. */
function guestPhone(stored) {
  const raw = String(stored || '').trim();
  if (!raw) return null;
  // An international prefix (+ or 00) with a country code other than 91 is a foreign number: leave it.
  const intl = /^(?:\+|00)/.test(raw) ? raw.replace(/^(?:\+|00)/, '').replace(/\D/g, '') : null;
  if (intl && !intl.startsWith('91')) return raw;
  if (intl && intl.length !== 12) return raw; // +91 / 0091 must be followed by exactly 10 digits
  const n = normalizeIndianMobile(intl || raw);
  return /^[6-9]\d{9}$/.test(n) ? `+91${n}` : raw;
}

/** The exact JSON shape in the spec. Money internals and guest notes never go in. */
function buildPayload({ id, type, createdAt, booking, timezone, previousStart, cancelledBy }) {
  const svc = booking.services || {};
  const start = new Date(booking.scheduled_at).toISOString();
  const end = booking.end_at
    ? new Date(booking.end_at).toISOString()
    : new Date(new Date(start).getTime() + (Number(svc.duration) || 0) * 60000).toISOString();
  return {
    id: `evt_${id}`,
    type,
    created_at: createdAt,
    data: {
      booking_id: booking.id,
      booking_ref: String(booking.id || '').slice(0, 8).toUpperCase(),
      status: booking.status,
      service: { id: svc.id || booking.service_id || null, title: svc.title || null, duration_minutes: Number(svc.duration) || null, mode: svc.meeting_mode || 'online' },
      start,
      end,
      timezone,
      previous_start: type === 'booking.rescheduled' && previousStart ? new Date(previousStart).toISOString() : null,
      guest: { name: booking.guest_name || null, email: booking.guest_email || null, phone: guestPhone(booking.guest_phone) },
      amount_paid: Number(booking.customer_total) || 0, // what the guest paid, platform fee included
      currency: 'INR',
      meeting_link: booking.meeting_link || null,
      cancelled_by: type === 'booking.cancelled' ? (cancelledBy || null) : null,
    },
  };
}

/** `t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<body>">` */
function sign(secret, timestamp, body) {
  return `t=${timestamp},v1=${crypto.createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')}`;
}

const newSecret = () => `whsec_${crypto.randomBytes(32).toString('base64url')}`;

async function hostTimezone(hostId) {
  const { data, error } = await supabaseAdmin.from('availability').select('timezone').eq('host_id', hostId).maybeSingle();
  if (error) throw error;
  return data?.timezone || DEFAULT_TZ;
}

/**
 * Store one delivery per matching webhook and send each at once. Never rejects.
 * Order is cheapest first; the booking is read before the webhooks only because it is
 * where the host id comes from.
 */
async function enqueueBookingEvent(type, bookingId, opts = {}) {
  try {
    if (!EVENTS.includes(type)) return { queued: 0 };
    if (!(await isFeatureEnabled('host_webhooks'))) return { queued: 0 };

    const { data: booking, error: bookingErr } = await supabaseAdmin
      .from('bookings').select('*, services(*)').eq('id', bookingId).maybeSingle();
    if (bookingErr) throw bookingErr;
    if (!booking) return { queued: 0 };

    const { data: hooks, error: hooksErr } = await supabaseAdmin
      .from('host_webhooks').select('id, events, status').eq('host_id', booking.host_id).order('created_at', { ascending: true });
    if (hooksErr) throw hooksErr;
    const active = (hooks || []).filter((h) => h.status === 'active');
    if (!active.length) return { queued: 0 };

    const limit = await webhookLimit(booking.host_id);
    if (limit === 0) return { queued: 0 };
    const allowed = limit > 0 ? active.slice(0, limit) : active;
    const targets = allowed.filter((h) => (h.events || []).includes(type));
    if (!targets.length) return { queued: 0 };

    const timezone = await hostTimezone(booking.host_id);
    const eventKey = `${type}:${bookingId}${opts.changeKey ? `:${opts.changeKey}` : ''}`;
    const createdAt = new Date().toISOString();

    const ids = await Promise.all(targets.map(async (h) => {
      try {
        const id = crypto.randomUUID();
        const { error } = await supabaseAdmin.from('host_webhook_deliveries').insert({
          id, webhook_id: h.id, host_id: booking.host_id, event: type, event_key: eventKey, status: 'pending', attempts: 0,
          payload: buildPayload({ id, type, createdAt, booking, timezone, previousStart: opts.previousStart, cancelledBy: opts.cancelledBy }),
          next_attempt_at: new Date(Date.now() + LEASE_MS).toISOString(), // the job must not race the send below
        });
        if (error) {
          if (error.code !== '23505') console.error('[hostWebhooks] store failed:', error.code || 'error'); // 23505 = already queued
          return null;
        }
        return id;
      } catch (e) {
        console.error('[hostWebhooks] store failed:', e.code || 'error');
        return null;
      }
    }));
    const queued = ids.filter(Boolean);
    await Promise.all(queued.map((id) => attemptDelivery(id)));
    return { queued: queued.length };
  } catch (e) {
    console.error('[hostWebhooks] enqueue failed:', e.code || 'error');
    return { queued: 0 };
  }
}

/** One send of one stored delivery. Never rejects. */
async function attemptDelivery(deliveryId) {
  try {
    const { data: row, error: rowErr } = await supabaseAdmin
      .from('host_webhook_deliveries').select('*').eq('id', deliveryId).maybeSingle();
    if (rowErr) throw rowErr;
    if (!row || row.status !== 'pending') return 'skipped';
    // A first send (attempts 0) goes now; a retry waits for its time. This also turns away
    // a sender that read the row just after another one claimed it.
    if (row.attempts > 0 && new Date(row.next_attempt_at) > new Date()) return 'skipped';

    // Six attempts is the ceiling even if a result update was lost after the sixth.
    if (row.attempts >= MAX_ATTEMPTS) {
      const { error } = await supabaseAdmin.from('host_webhook_deliveries').update({ status: 'failed' }).eq('id', row.id).eq('status', 'pending');
      if (error) console.error('[hostWebhooks] update failed:', error.code || 'error');
      return 'failed';
    }
    const { data: hook, error: hookErr } = await supabaseAdmin
      .from('host_webhooks').select('id, url, secret_enc, status').eq('id', row.webhook_id).maybeSingle();
    if (hookErr) throw hookErr;
    if (!hook) return 'skipped';
    if (hook.status !== 'active') {
      // Paused (an event queued just as it was paused): fail the row so it stops filling the batch.
      const { error } = await supabaseAdmin.from('host_webhook_deliveries')
        .update({ status: 'failed', last_error: 'webhook_paused' }).eq('id', row.id).eq('status', 'pending');
      if (error) console.error('[hostWebhooks] update failed:', error.code || 'error');
      return 'skipped';
    }

    const { data: claimed, error: claimErr } = await supabaseAdmin
      .from('host_webhook_deliveries')
      .update({ attempts: row.attempts + 1, next_attempt_at: new Date(Date.now() + LEASE_MS).toISOString() })
      .eq('id', row.id).eq('status', 'pending').eq('attempts', row.attempts)
      .select('id');
    if (claimErr) throw claimErr;
    if (!claimed || !claimed.length) return 'skipped';

    const attempt = row.attempts + 1;
    const body = JSON.stringify(row.payload);
    const timestamp = Math.floor(Date.now() / 1000);
    // decrypt() returns '' on failure and HMAC accepts an empty key: never sign with it.
    const secret = decrypt(hook.secret_enc);
    const res = secret
      ? await postJson(hook.url, body, {
        'Meeticulous-Event': row.event,
        'Meeticulous-Delivery': row.payload.id,
        'Meeticulous-Signature': sign(secret, timestamp, body),
      })
      : { ok: false, statusCode: null, error: 'secret_unavailable' };
    const logErr = ({ error }) => { if (error) console.error('[hostWebhooks] update failed:', error.code || 'error'); };
    const nowIso = new Date().toISOString();

    if (res.ok) {
      logErr(await supabaseAdmin.from('host_webhook_deliveries').update({
        status: 'delivered', delivered_at: nowIso, last_status_code: res.statusCode, last_error: null,
      }).eq('id', row.id));
      // The database decides: only a row that is still failing is touched.
      logErr(await supabaseAdmin.from('host_webhooks').update({ failing_since: null, updated_at: nowIso })
        .eq('id', hook.id).not('failing_since', 'is', null));
      return 'delivered';
    }

    const final = attempt >= MAX_ATTEMPTS;
    logErr(await supabaseAdmin.from('host_webhook_deliveries').update({
      status: final ? 'failed' : 'pending',
      ...(final ? {} : { next_attempt_at: minutesFromNow(RETRY_MINUTES[attempt - 1]) }),
      last_status_code: res.statusCode ?? null,
      last_error: res.error || 'network', // the code only: never the URL, secret or payload
    }).eq('id', row.id).eq('status', 'pending').eq('attempts', attempt)); // an in-flight failure must not undo a pause
    logErr(await supabaseAdmin.from('host_webhooks').update({ failing_since: nowIso, updated_at: nowIso })
      .eq('id', hook.id).is('failing_since', null));
    return final ? 'failed' : 'retry';
  } catch (e) {
    console.error('[hostWebhooks] attempt failed:', e.code || 'error');
    return 'skipped';
  }
}

/** The 5-minute job: send every pending delivery whose time has come. */
async function processDue(limit = 50) {
  const { data: due, error } = await supabaseAdmin
    .from('host_webhook_deliveries').select('id').eq('status', 'pending')
    .lte('next_attempt_at', new Date().toISOString()).order('next_attempt_at', { ascending: true }).limit(limit);
  if (error) throw error; // the cron wrapper logs it; a broken job must not look healthy
  const out = await Promise.all((due || []).map((d) => attemptDelivery(d.id)));
  return {
    sent: out.filter((r) => r === 'delivered').length,
    failed: out.filter((r) => r === 'retry' || r === 'failed').length,
  };
}

module.exports = { EVENTS, webhookLimit, buildPayload, sign, enqueueBookingEvent, attemptDelivery, processDue, newSecret };
