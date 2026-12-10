'use strict';
// /api/push — register / unregister this browser for Web Push.
// The browser's PushSubscription (endpoint + keys) is bound to the signed-in user.
// Re-subscribing the same endpoint under another account MOVES it (upsert on
// endpoint) — a shared phone that switches accounts must stop getting the old
// account's bookings.
const { supabaseAdmin } = require('../config/supabase');
const { safeError } = require('../utils/httpError');
const { isFeatureEnabled } = require('../services/featureFlags');
const { verifyTrackToken } = require('../services/push/webPush');

const PLATFORMS = new Set(['ios', 'android', 'desktop']);
const isStr = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max;

// Exported for tests: returns the clean row fields or null.
function parseSubscription(body = {}) {
  const sub = body.subscription || {};
  const keys = sub.keys || {};
  if (!isStr(sub.endpoint, 2048) || !/^https:\/\//.test(sub.endpoint)) return null;
  if (!isStr(keys.p256dh, 256) || !isStr(keys.auth, 256)) return null;
  return {
    endpoint: sub.endpoint,
    p256dh: keys.p256dh,
    auth: keys.auth,
    platform: PLATFORMS.has(body.platform) ? body.platform : null,
  };
}

// GET /api/push/key — the VAPID public key the browser subscribes with.
// 404 when push is off or unconfigured, so the client hides the button.
const key = async (_req, res) => {
  const pub = process.env.VAPID_PUBLIC_KEY;
  if (!pub || !(await isFeatureEnabled('web_push'))) return res.status(404).json({ error: 'push_unavailable' });
  res.json({ publicKey: pub });
};

// POST /api/push/subscribe { subscription, platform }
const subscribe = async (req, res) => {
  try {
    if (!(await isFeatureEnabled('web_push'))) return res.status(404).json({ error: 'push_unavailable' });
    const row = parseSubscription(req.body);
    if (!row) return res.status(400).json({ error: 'invalid_subscription' });
    const { error } = await supabaseAdmin.from('push_subscriptions').upsert({
      ...row,
      user_id: req.user.id,
      user_agent: String(req.get('user-agent') || '').slice(0, 300) || null,
      failure_count: 0,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'endpoint' });
    if (error) return safeError(res, error);
    res.json({ ok: true });
  } catch (e) { safeError(res, e); }
};

// DELETE /api/push/subscribe { endpoint } — this device only (logout / turn off).
const unsubscribe = async (req, res) => {
  try {
    const endpoint = req.body && req.body.endpoint;
    if (!isStr(endpoint, 2048)) return res.status(400).json({ error: 'invalid_endpoint' });
    const { error } = await supabaseAdmin.from('push_subscriptions')
      .delete().eq('endpoint', endpoint).eq('user_id', req.user.id);
    if (error) return safeError(res, error);
    res.json({ ok: true });
  } catch (e) { safeError(res, e); }
};

// "Offers & tips" consent for marketing push (Phase 2, v3.244). Person-level,
// default OFF, on profiles — campaign launch reads it by user_id. Booking alerts
// never look at it. Schema fallback: before v3.244 is applied, GET reads false
// and PATCH answers 409 so the switch can't pretend to have saved.
const missingColumn = (e) => e && /push_marketing_opt_in/.test(String(e.message || ''));

// GET /api/push/preferences → { marketing }
const getPreferences = async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin.from('profiles')
      .select('push_marketing_opt_in').eq('id', req.user.id).maybeSingle();
    if (error && !missingColumn(error)) return safeError(res, error);
    res.json({ marketing: data?.push_marketing_opt_in === true });
  } catch (e) { safeError(res, e); }
};

// PATCH /api/push/preferences { marketing: boolean }
const updatePreferences = async (req, res) => {
  try {
    const marketing = req.body && req.body.marketing;
    if (typeof marketing !== 'boolean') return res.status(400).json({ error: 'invalid_preferences' });
    const { error } = await supabaseAdmin.from('profiles')
      .update({ push_marketing_opt_in: marketing }).eq('id', req.user.id);
    if (missingColumn(error)) return res.status(409).json({ error: 'not_ready' });
    if (error) return safeError(res, error);
    res.json({ marketing });
  } catch (e) { safeError(res, e); }
};

// POST /api/push/event { r, t, type, action } — public, from the service worker.
// What happened to a marketing push: 'click' (body or a button), 'dismiss' (swiped
// away), 'optout' ("Turn off offers"). t = HMAC(r), so nobody can forge events or
// opt a stranger out. First event of each kind wins (idempotent). Always 204 on a
// valid signature so the SW never retries; 400 otherwise.
const EVENT_TYPES = new Set(['click', 'dismiss', 'optout']);
const recordEvent = async (req, res) => {
  try {
    const { r, t, type, action } = req.body || {};
    if (!EVENT_TYPES.has(type) || !verifyTrackToken(r, t)) return res.status(400).json({ error: 'invalid_event' });
    const at = new Date().toISOString();
    const rows = supabaseAdmin.from('campaign_recipients');
    if (type === 'click') {
      const btn = typeof action === 'string' && /^(a[01])?$/.test(action) ? action : '';
      await rows.update({ clicked_at: at, clicked_action: btn }).eq('id', r).is('clicked_at', null);
    } else if (type === 'dismiss') {
      await rows.update({ dismissed_at: at }).eq('id', r).is('dismissed_at', null).is('clicked_at', null);
    } else {
      const { data: rc } = await rows.update({ opted_out_at: at }).eq('id', r).is('opted_out_at', null)
        .select('user_id').maybeSingle();
      if (rc && rc.user_id) {
        await supabaseAdmin.from('profiles').update({ push_marketing_opt_in: false }).eq('id', rc.user_id);
      }
    }
    res.status(204).end();
  } catch (e) { safeError(res, e); }
};

module.exports = { key, subscribe, unsubscribe, parseSubscription, getPreferences, updatePreferences, recordEvent };
