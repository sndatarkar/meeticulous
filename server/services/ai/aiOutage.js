'use strict';
// aiOutage.js — tell the founder when Anthropic refuses us for a reason only they can fix:
// no credits, or a bad key. In December 2026 the credits were empty for a week and nobody
// knew, because every feature falls back quietly. One email a day, and it never throws.

const DAY = 24 * 60 * 60 * 1000;
const EVENT = 'AI_PROVIDER_DOWN';
let quietUntil = 0;

function reasonOf(err) {
  if (/credit balance is too low/i.test(err?.message || '')) return 'The Anthropic credits are used up.';
  if (err?.status === 401) return 'Anthropic does not accept our API key.';
  return null;
}

async function reportAiFailure(err) {
  try {
    const reason = reasonOf(err);
    if (!reason || Date.now() < quietUntil) return false;
    quietUntil = Date.now() + DAY;
    const { alreadyNotified } = require('../../utils/notificationDedupe');
    if (await alreadyNotified({ event: EVENT, sinceDays: 1 })) return false; // a restart forgets quietUntil
    const { sent } = await require('../../utils/adminAlert').adminAlert({
      subject: 'Tithi cannot use AI right now',
      key: EVENT,
      cooldownMs: DAY,
      lines: [
        reason,
        'Until this is fixed, Tithi answers only from ready-made answers and matching help articles, and the AI service writer does not work.',
        'Fix it in the Anthropic Console: check the API key, or add credits under Plans & Billing and turn on auto-reload.',
      ],
    });
    if (!sent) { quietUntil = 0; return false; }
    const { supabaseAdmin } = require('../../config/supabase');
    await supabaseAdmin.from('notification_logs').insert({ event_key: EVENT, channel: 'email', destination: 'admin', status: 'sent', payload: { reason } });
    return true;
  } catch (e) {
    console.warn('[ai] outage alert failed:', e?.message || e);
    return false;
  }
}

module.exports = { reportAiFailure, _reset: () => { quietUntil = 0; } };
