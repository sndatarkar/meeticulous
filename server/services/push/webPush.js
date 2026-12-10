'use strict';
/**
 * webPush.js — Web Push (VAPID) delivery to a user's installed-app devices.
 *
 * Standard Web Push, no Firebase: the browser hands us a push-service endpoint +
 * keys (POST /api/push/subscribe → push_subscriptions), and we send an encrypted
 * payload to it. client/public/sw.js shows it and sets the app icon badge.
 *
 * Contract:
 *   - Never throws. A push is a courtesy on top of the bell — the in-app row is
 *     the source of truth, so a push failure must never break the caller.
 *   - Gated by the `web_push` flag (fail-CLOSED) and by VAPID env being present.
 *   - Dead devices are pruned here: 404/410 from the push service = the browser
 *     dropped the subscription → delete. Any other failure counts up and the row
 *     goes after MAX_FAILURES in a row (a success resets the count).
 *
 * Phase 1 is transactional only. Which in-app types also push is PUSH_TYPES;
 * everything else stays bell-only so the phone isn't buzzed for a badge award.
 */
const crypto = require('crypto');
const webpush = require('web-push');
const { supabaseAdmin } = require('../../config/supabase');
const { isFeatureEnabled } = require('../featureFlags');
const { runInBackground } = require('../../utils/background');

const MAX_FAILURES = 5;
const TTL_SECONDS = 24 * 60 * 60; // a booking alert older than a day is noise

// in_app_notifications.type values that ALSO go out as a phone push. Booking
// reminders have no bell row; bookingController.sendBookingReminder pushes them
// directly.
const PUSH_TYPES = new Set([
  'BOOKING_NEW', 'BOOKING_CONFIRMED', 'BOOKING_CANCELLED', 'BOOKING_RESCHEDULED',
  'REFUND_ISSUED', 'PAYOUT_UPDATE',
]);

let _configured = null;
function configure() {
  if (_configured !== null) return _configured;
  const { VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv } = process.env;
  if (!pub || !priv) return (_configured = false);
  try {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:team@meeticulous.com', pub, priv);
    _configured = true;
  } catch (e) {
    console.error('webPush: bad VAPID keys:', e.message);
    _configured = false;
  }
  return _configured;
}

// Only our own paths: a notification tap must never leave the site.
const safeLink = (link) =>
  typeof link === 'string' && link.startsWith('/') && !link.startsWith('//') && !link.includes('\\')
    ? link : '/';

// Big picture (Android + desktop only; iOS drops it). HTTPS on our own hosts —
// a third-party image URL would let that host see who opened the alert.
const IMAGE_HOSTS = [/^(.+\.)?meeticulous\.com$/i, /^[a-z0-9-]+\.supabase\.co$/i];
function safeImage(url) {
  if (typeof url !== 'string' || url.length > 2048) return null;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && IMAGE_HOSTS.some((re) => re.test(u.hostname)) ? u.href : null;
  } catch { return null; }
}

// Up to 2 buttons (the platform max), each opening one of OUR paths.
// [{ title, link }] → [{ action: 'a0', title, url }]. Invalid entries are dropped.
// An entry with `optout: true` becomes the marketing "Turn off offers" button
// (action 'optout', no page): the service worker reports it instead of navigating.
function safeActions(actions) {
  if (!Array.isArray(actions)) return [];
  return actions
    .filter((a) => a && typeof a.title === 'string' && a.title.trim())
    .slice(0, 2)
    .map((a, i) => (a.optout
      ? { action: 'optout', title: a.title.trim().slice(0, 24) }
      : { action: `a${i}`, title: a.title.trim().slice(0, 24), url: safeLink(a.link) }));
}

// Signed tracking id for marketing pushes. The SW posts { r, t } back to
// /api/push/event on tap / dismiss / opt-out; t = HMAC(r) so those public calls
// can't be forged or enumerated. Secret: PUSH_TRACK_SECRET, else the VAPID private
// key (already a server-only secret), so no new env var is required.
const trackSecret = () => process.env.PUSH_TRACK_SECRET || process.env.VAPID_PRIVATE_KEY || '';
function trackToken(id) {
  return crypto.createHmac('sha256', trackSecret()).update(String(id)).digest('base64url').slice(0, 32);
}
function verifyTrackToken(id, token) {
  if (!trackSecret() || typeof id !== 'string' || typeof token !== 'string') return false;
  const a = Buffer.from(trackToken(id)); const b = Buffer.from(token);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function unreadCount(userId) {
  const { count } = await supabaseAdmin
    .from('in_app_notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId).is('read_at', null);
  return count || 0;
}

/**
 * Push to every device of one user. Resolves { sent, platforms, reason? }; never rejects.
 * Marketing sends pass `track` (a campaign_recipients id): the payload carries it +
 * its signature, and urgency drops to 'normal' (an offer must not wake the phone).
 */
async function sendToUser(userId, { title, body = '', link = '/', tag = null, image = null, actions = null, icon = null, track = null } = {}) {
  try {
    if (!userId || !title) return { sent: 0, reason: 'bad_input' };
    if (!configure()) return { sent: 0, reason: 'no_vapid' };
    if (!(await isFeatureEnabled('web_push'))) return { sent: 0, reason: 'flag_off' };

    const { data: subs, error } = await supabaseAdmin
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth, failure_count, platform')
      .eq('user_id', userId);
    if (error || !subs || subs.length === 0) return { sent: 0, reason: error ? 'db_error' : 'no_devices' };

    const payload = JSON.stringify({
      title: String(title).slice(0, 80),
      body: String(body || '').slice(0, 200),
      url: safeLink(link),
      tag,
      image: safeImage(image),
      actions: safeActions(actions),
      icon: safeImage(icon),
      trk: track ? { r: String(track), t: trackToken(track) } : undefined,
      badge: await unreadCount(userId).catch(() => 0),
    });

    let sent = 0;
    const platforms = new Set();
    await Promise.all(subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          payload,
          { TTL: TTL_SECONDS, urgency: track ? 'normal' : 'high' },
        );
        sent++;
        platforms.add(s.platform || 'unknown');
        if (s.failure_count > 0) {
          await supabaseAdmin.from('push_subscriptions').update({ failure_count: 0 }).eq('id', s.id);
        }
      } catch (e) {
        const gone = e.statusCode === 404 || e.statusCode === 410;
        if (gone || s.failure_count + 1 >= MAX_FAILURES) {
          await supabaseAdmin.from('push_subscriptions').delete().eq('id', s.id);
        } else {
          await supabaseAdmin.from('push_subscriptions')
            .update({ failure_count: s.failure_count + 1, last_failure_at: new Date().toISOString() })
            .eq('id', s.id);
        }
      }
    }));
    return { sent, platforms: [...platforms] };
  } catch (e) {
    console.error('webPush.sendToUser failed:', e.message);
    return { sent: 0, reason: 'error' };
  }
}

/** Fire-and-forget form for request paths. */
function pushNotify(userId, msg) {
  if (!userId) return;
  runInBackground('pushNotify', () => sendToUser(userId, msg));
}

module.exports = { sendToUser, pushNotify, safeLink, safeImage, safeActions, trackToken, verifyTrackToken, PUSH_TYPES, MAX_FAILURES, _reset: () => { _configured = null; } };
