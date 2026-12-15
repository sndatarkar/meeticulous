'use strict';

/**
 * googleCalendarHealth.js — make a broken host calendar LOUD.
 *
 * 2026-12-10 incident: 7 of 10 hosts showed "calendar connected" while holding no
 * usable Google refresh token. Every booking then skipped the calendar event —
 * so no Meet link, no Google invite to host or guest — and nothing logged it.
 *
 * Three guards live here:
 *   - whyNoCalendar(host): the one reason check both booking paths use before
 *     creating an event, so a skip is always explained.
 *   - reportMissingMeetLink(): an online booking confirmed without a Meet link
 *     logs, alerts admin, and flips the host to disconnected (in-app reconnect
 *     nudge) — instead of silently doing nothing.
 *   - checkHostTokens(): daily job. Test-refreshes every connected host's token
 *     and flags the dead ones BEFORE a guest books them.
 */

const { supabaseAdmin } = require('../config/supabase');
const { decrypt: decryptToken } = require('../utils/cryptoTokens');
const { adminAlert } = require('../utils/adminAlert');
const { flagGoogleDisconnected } = require('./availabilityService');

// Reasons that mean the host's connection itself is dead (→ host must reconnect).
const TOKEN_REASONS = new Set(['not_connected', 'no_refresh_token', 'token_unreadable', 'google_auth_error']);

// Expects host tokens already attached (profileSecrets.attachGoogleTokens).
// Returns null when an event can be attempted, else a short reason code.
function whyNoCalendar(host) {
  if (!host?.google_calendar_connected) return 'not_connected';
  if (!host.google_refresh_token) return 'no_refresh_token';
  if (!decryptToken(host.google_refresh_token)) return 'token_unreadable';
  return null;
}

// Google rejects a dead grant with invalid_grant / 401; anything else (5xx,
// quota, network) is transient and must not disconnect the host.
function isAuthError(err) {
  const code = err?.code || err?.response?.status;
  const msg = `${err?.response?.data?.error || ''} ${err?.message || ''}`;
  return code === 401 || /invalid_grant|unauthorized_client|invalid_client/i.test(msg);
}

async function reportMissingMeetLink({ bookingId, host, reason }) {
  try {
    console.error(JSON.stringify({
      event: 'booking_without_meet_link', level: 'error',
      bookingId, hostId: host?.id, reason,
    }));
    if (host?.id && TOKEN_REASONS.has(reason)) await flagGoogleDisconnected(host);
    await adminAlert({
      subject: `Booking without Meet link — ${host?.username || host?.id || 'host'}`,
      lines: [
        `Booking: ${bookingId || 'n/a'}`,
        `Host: ${host?.name || ''} (${host?.email || host?.id || 'unknown'})`,
        `Reason: ${reason}`,
        TOKEN_REASONS.has(reason)
          ? 'The host must reconnect Google Calendar (Dashboard → Availability). Send the guest a meeting link manually.'
          : 'Google call failed — check Render logs; send the guest a meeting link manually.',
      ],
      key: `meet_missing:${bookingId || host?.id}`,
      category: 'bookings',
    });
  } catch (e) {
    console.error('reportMissingMeetLink failed (non-fatal):', e.message);
  }
}

// Daily: every host flagged connected must hold a refresh token Google accepts.
// `refresh` is injectable for tests; default asks Google for an access token.
async function checkHostTokens({ refresh } = {}) {
  const doRefresh = refresh || (async (rt) => {
    const { google } = require('googleapis');
    const auth = new google.auth.OAuth2(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET);
    auth.setCredentials({ refresh_token: rt });
    await auth.getAccessToken();
  });

  const { data: hosts, error } = await supabaseAdmin
    .from('profiles').select('id, name, username, email')
    .eq('google_calendar_connected', true);
  if (error) throw error;
  if (!hosts?.length) return { checked: 0, broken: 0 };

  const { data: secrets } = await supabaseAdmin
    .from('profile_private').select('user_id, google_refresh_token')
    .in('user_id', hosts.map((h) => h.id));
  const rtOf = new Map((secrets || []).map((s) => [s.user_id, s.google_refresh_token]));

  const broken = [];
  for (const h of hosts) {
    const reason = whyNoCalendar({ ...h, google_calendar_connected: true, google_refresh_token: rtOf.get(h.id) });
    let bad = reason;
    if (!bad) {
      try { await doRefresh(decryptToken(rtOf.get(h.id))); } catch (e) {
        if (isAuthError(e)) bad = 'google_auth_error';
        else console.error(`google token check: host ${h.id} transient error (skipped):`, e.message);
      }
    }
    if (bad) {
      broken.push(`${h.username || h.id} (${h.email || ''}): ${bad}`);
      await flagGoogleDisconnected(h);
    }
  }

  if (broken.length) {
    await adminAlert({
      subject: `${broken.length} host(s) lost Google Calendar access`,
      lines: [...broken, 'They were marked disconnected and nudged in-app to reconnect. Their bookings get no Meet link until they do.'],
      key: `gcal_health:${new Date().toISOString().slice(0, 10)}`,
      category: 'bookings',
    });
  }
  return { checked: hosts.length, broken: broken.length };
}

module.exports = { whyNoCalendar, isAuthError, reportMissingMeetLink, checkHostTokens };
