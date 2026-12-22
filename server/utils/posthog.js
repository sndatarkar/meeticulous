// Server-side PostHog — product analytics for booking/payment events.
//
// distinct_id MUST match the frontend (client/src/context/AuthContext.jsx calls
// posthog.identify(user.id)), so server events for a logged-in user join that
// same person. Anonymous OTP guests have no account id → we key on an opaque id made
// from their email (it will not stitch to their browser's anonymous session, an
// accepted limitation).
//
// Disabled (no-op) when POSTHOG_PROJECT_TOKEN is unset, so local/dev and test
// runs without the key never error or send data.
const crypto = require('crypto');
const { PostHog } = require('posthog-node');

const KEY  = process.env.POSTHOG_PROJECT_TOKEN;
const HOST = process.env.POSTHOG_HOST || 'https://us.i.posthog.com';

let client = null;
// Never send during automated tests, even if a token leaks into the env.
if (KEY && process.env.NODE_ENV !== 'test') {
  // flushAt/flushInterval: batch events; the SIGTERM/SIGINT handler in server.js
  // calls shutdown() to flush the tail before the process exits (Render sends
  // SIGTERM on deploy/restart).
  client = new PostHog(KEY, { host: HOST, flushAt: 20, flushInterval: 10000 });
  // SDK never throws for background queue/network failures — surface them here
  // so a misconfigured key or network issue is visible in logs (docs recommend).
  client.on('error', (err) => console.error('posthog background error (non-fatal):', err?.message || err));
}

// Keyed hash, so the id is stable per guest but cannot be turned back into, or matched
// against a list of, email addresses. Same secret chain as unsubscribeToken.js; with no
// secret the event is skipped rather than sent under a guessable id.
function opaqueGuestId(email) {
  const secret = process.env.SUPER_ADMIN_JWT_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const e = String(email || '').toLowerCase().trim();
  if (!e || !secret) return null;
  return `g_${crypto.createHmac('sha256', secret).update(`analytics-guest:${e}`).digest('hex').slice(0, 32)}`;
}

// Resolve a stable distinct_id from a booking/guest shape. Logged-in user id first
// (joins frontend identity), else an opaque id, else null (skip). NEVER the email
// itself: this id is also GA4's user_id, where Google forbids personal data.
const resolveGuestId = ({ guestId, guestEmail } = {}) => guestId || opaqueGuestId(guestEmail);

// Fire-and-forget capture. Never throws — analytics must not break a money path.
function capture(distinctId, event, properties = {}) {
  if (!client || !distinctId || !event) return;
  try {
    client.capture({ distinctId: String(distinctId), event, properties });
  } catch (e) {
    console.error('posthog capture error (non-fatal):', e.message);
  }
}

// Flush + close on process exit so buffered events aren't lost.
async function shutdown() {
  if (!client) return;
  try { await client.shutdown(); } catch (_) { /* best-effort */ }
}

module.exports = { client, capture, resolveGuestId, shutdown };
