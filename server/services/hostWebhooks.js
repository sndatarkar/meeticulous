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
const firstNameOf = require('../utils/firstName');
const crypto = require('crypto');
const { supabaseAdmin } = require('../config/supabase');
const { postJson } = require('../lib/webhookHttp');
const { decrypt } = require('../utils/cryptoTokens');
const { normalizeIndianMobile } = require('../utils/kycCrypto');
const planService = require('./planService');
const { isFeatureEnabled } = require('./featureFlags');
const NotificationEngine = require('./notificationEngine');
const { inAppNotify } = require('../utils/inAppNotify');
const { adminAlert } = require('../utils/adminAlert');

const EVENTS = ['booking.confirmed', 'booking.rescheduled', 'booking.cancelled'];
const RETRY_MINUTES = [5, 15, 60, 240, 1120]; // after failure 1..5; failure 6 is final
const MAX_ATTEMPTS = RETRY_MINUTES.length + 1;
const LEASE_MS = 2 * 60 * 1000;
const DEFAULT_TZ = 'Asia/Kolkata';
const PAUSE_AFTER_MS = 3 * 24 * 60 * 60 * 1000; // no success for 3 days
const KEEP_DELIVERIES_MS = 30 * 24 * 60 * 60 * 1000;
const EXPIRE_PENDING_MS = 48 * 60 * 60 * 1000; // a row left pending this long (flag was off) is not sent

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

/** Tell the host their webhook was paused: an email and a bell, each on its own so one failing keeps the other. */
async function notifyPaused(w, pausedAt) {
  let host = '';
  try { host = new URL(w.url).hostname; } catch (_) { /* the notice still goes without it */ } // never the full URL: its path is often a secret
  try {
    const { data: p, error } = await supabaseAdmin.from('profiles').select('name, email, username').eq('id', w.host_id).maybeSingle();
    if (error) throw error;
    if (p?.email) {
      await NotificationEngine.send({
        event: 'HOST_WEBHOOK_PAUSED',
        data: {
          email: p.email, name: p.name,
          emailData: { first_name: firstNameOf(p.name, 'there'), webhook_host: host },
          emailUser: { name: p.name, email: p.email, username: p.username },
          recipientUserId: w.host_id,
        },
      });
    }
  } catch (e) { console.error('[hostWebhooks] pause email failed:', e.code || 'error'); }
  try {
    inAppNotify({
      userId: w.host_id, role: 'host', type: 'HOST_WEBHOOK_PAUSED',
      title: 'Webhook paused',
      body: `${host || 'Your webhook address'} has not accepted our booking updates for 3 days, so we stopped sending. Bookings made while it is paused will not be sent later. Fix it and resume.`,
      link: '/dashboard/settings/integrations', data: { webhookId: w.id },
      dedupeKey: `host_webhook_paused:${w.id}:${pausedAt}`, // the pause time: a resume then a second pause still gets a notice
    });
  } catch (e) { console.error('[hostWebhooks] pause bell failed:', e.code || 'error'); }
}

/**
 * After a delivery's last try fails: pause the webhook once failing_since, as stored, is 3 days old.
 * The conditional active -> paused update decides who notifies; matching failing_since too
 * means a success that cleared it a moment ago wins. Never rejects.
 */
async function pauseIfStale(webhookId) {
  try {
    const { data: w, error } = await supabaseAdmin.from('host_webhooks')
      .select('id, host_id, url, status, failing_since').eq('id', webhookId).maybeSingle();
    if (error) throw error;
    if (!w || w.status !== 'active' || !w.failing_since || Date.now() - new Date(w.failing_since).getTime() < PAUSE_AFTER_MS) return;
    const pausedAt = new Date().toISOString();
    const { data: won, error: pauseErr } = await supabaseAdmin.from('host_webhooks')
      .update({ status: 'paused', updated_at: pausedAt })
      .eq('id', w.id).eq('status', 'active').eq('failing_since', w.failing_since).select('id');
    if (pauseErr) throw pauseErr;
    if (!won || !won.length) return; // another caller paused it, or a success cleared the clock
    // Keep the reason a row already failed for; webhook_paused only where there is none.
    const { error: reasonErr } = await supabaseAdmin.from('host_webhook_deliveries')
      .update({ last_error: 'webhook_paused' }).eq('webhook_id', w.id).eq('status', 'pending').is('last_error', null);
    if (reasonErr) console.error('[hostWebhooks] update failed:', reasonErr.code || 'error');
    const { error: failErr } = await supabaseAdmin.from('host_webhook_deliveries')
      .update({ status: 'failed' }).eq('webhook_id', w.id).eq('status', 'pending');
    if (failErr) console.error('[hostWebhooks] update failed:', failErr.code || 'error');
    await notifyPaused(w, pausedAt);
  } catch (e) {
    console.error('[hostWebhooks] pause failed:', e.code || 'error');
  }
}

/**
 * Sign and POST one payload. `hook` needs url and secret_enc. Never rejects (postJson never does).
 * decrypt() returns '' on failure and HMAC accepts an empty key: never sign with it.
 */
async function sendSigned(hook, event, payload) {
  const body = JSON.stringify(payload);
  const timestamp = Math.floor(Date.now() / 1000);
  const secret = decrypt(hook.secret_enc);
  if (!secret) return { ok: false, statusCode: null, error: 'secret_unavailable' };
  return postJson(hook.url, body, {
    'Meeticulous-Event': event,
    'Meeticulous-Delivery': payload.id,
    'Meeticulous-Signature': sign(secret, timestamp, body),
  });
}

/**
 * The "Send a test" button: a booking.test event with obvious sample data, signed like a real one. Not stored.
 * A good test proves the address works, so it clears the failing clock. It never resumes a paused webhook.
 */
async function sendTest(hook) {
  const id = crypto.randomUUID();
  const start = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const payload = buildPayload({
    id, type: 'booking.test', createdAt: new Date().toISOString(), timezone: await hostTimezone(hook.host_id),
    booking: {
      id: '00000000-0000-4000-8000-000000000000', status: 'confirmed', scheduled_at: start.toISOString(),
      guest_name: 'Test Guest', guest_email: 'test@example.com', guest_phone: '+910000000000',
      customer_total: 0, meeting_link: null,
      services: { id: null, title: 'Test booking', duration: 30, meeting_mode: 'online' },
    },
  });
  const res = await sendSigned(hook, 'booking.test', payload);
  if (res.ok) {
    const { error } = await supabaseAdmin.from('host_webhooks').update({ failing_since: null, updated_at: new Date().toISOString() })
      .eq('id', hook.id).eq('host_id', hook.host_id).eq('url', hook.url).not('failing_since', 'is', null); // not if the address changed mid-send
    if (error) console.error('[hostWebhooks] update failed:', error.code || 'error');
  }
  return { ok: res.ok, status_code: res.statusCode ?? null, error: res.error || null };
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

    // Left pending while the switch was off: a booking from weeks ago must not reach the host now.
    // Not the host's fault, so nothing is recorded against the webhook.
    if (row.created_at && Date.now() - new Date(row.created_at).getTime() > EXPIRE_PENDING_MS) {
      const { error } = await supabaseAdmin.from('host_webhook_deliveries')
        .update({ status: 'failed', last_error: 'expired' }).eq('id', row.id).eq('status', 'pending');
      if (error) console.error('[hostWebhooks] update failed:', error.code || 'error');
      return 'skipped';
    }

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
        .update({ status: 'failed', ...(row.last_error ? {} : { last_error: 'webhook_paused' }) }).eq('id', row.id).eq('status', 'pending');
      if (error) console.error('[hostWebhooks] update failed:', error.code || 'error');
      return 'skipped';
    }

    // The plan is read again at send time: a retry queued on Pro must not go out once the
    // host's plan allows no webhooks (audit F23). Dropped, not held against the webhook.
    if ((await webhookLimit(row.host_id)) === 0) {
      const { error } = await supabaseAdmin.from('host_webhook_deliveries')
        .update({ status: 'failed', last_error: 'plan_limit' }).eq('id', row.id).eq('status', 'pending');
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
    const res = await sendSigned(hook, row.event, row.payload);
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
    if (res.error === 'secret_unavailable') {
      // Our fault, not the host's: no failing clock, no pause. Tell an admin, once per webhook per day.
      try {
        await adminAlert({
          subject: 'A host webhook secret cannot be read',
          lines: [
            `First affected webhook: ${hook.id} (host ${row.host_id})`,
            'Its signing secret did not decrypt, so nothing is being sent to it. Check GOOGLE_TOKEN_KEY on the server. Other webhooks may be affected too.',
          ],
          key: 'webhook_secret_unavailable', // our fault, hits every webhook at once: one alert a day in total
          cooldownMs: 24 * 60 * 60 * 1000,
          category: 'bookings',
        });
      } catch (e) { console.error('[hostWebhooks] alert failed:', e.code || 'error'); }
      return final ? 'failed' : 'retry';
    }
    logErr(await supabaseAdmin.from('host_webhooks').update({ failing_since: nowIso, updated_at: nowIso })
      .eq('id', hook.id).eq('url', hook.url).is('failing_since', null)); // not if the host saved a new address mid-send
    if (!final) return 'retry';
    // Only a booking that has used all its tries may pause: with few bookings failing_since can be
    // days old, and one short outage must not pause a webhook the host has since fixed.
    await pauseIfStale(hook.id);
    return 'failed';
  } catch (e) {
    console.error('[hostWebhooks] attempt failed:', e.code || 'error');
    return 'skipped';
  }
}

/**
 * The 5-minute job: send the pending deliveries whose time has come.
 * The 50-row batch is shared by all hosts; if volume grows, the fix is a cap per webhook.
 */
async function processDue(limit = 50) {
  if (!(await isFeatureEnabled('host_webhooks'))) return { sent: 0, failed: 0 }; // flag off: no delivery query at all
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

/**
 * Daily clean-up: delivery rows hold guest details, so they go after 30 days. Runs with the flag off too.
 * Until v3.263 is applied there is no table and nothing to clean: jobRunner records { skipped } as a skip.
 */
async function pruneDeliveries() {
  const { data, error } = await supabaseAdmin.from('host_webhook_deliveries')
    .delete().lt('created_at', new Date(Date.now() - KEEP_DELIVERIES_MS).toISOString()).select('id');
  if (error && ['PGRST205', '42P01'].includes(error.code)) return { skipped: 'no_table' };
  if (error) throw error;
  const n = (data || []).length;
  if (n) console.log(`Host webhooks prune: ${n} deleted`);
  return n;
}

module.exports = { EVENTS, webhookLimit, pruneDeliveries, buildPayload, sign, enqueueBookingEvent, attemptDelivery, processDue, newSecret, sendTest };
