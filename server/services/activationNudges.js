/**
 * activationNudges.js — stage-based host activation nudges (WhatsApp/email).
 *
 * Reads the host_activation view (v3.161/162), maps each stall stage to a
 * NotificationEngine event, and sends via the existing engine (AiSensy + email).
 *
 * Channels: email reaches everyone; WhatsApp joins in once the provider is live and
 * the host has a phone. A phone is NOT required (no host had one saved on
 * 2026-12-23, so four of the five reminders had never gone out).
 *
 * SAFETY — sends nothing unless the feature flag `activation_nudges` AND the event's
 * own switches (notification_events) are on. Plus: 09–20 IST only, not within a day of
 * signing up, each reminder at most MAX_SENDS times per host and DEDUPE_DAYS apart,
 * internal/test accounts excluded, opt-out honoured inside the engine. A check that
 * cannot be read counts as "do not send".
 *
 * WhatsApp template params (all events): [ firstName, deepLink ].
 */
const firstNameOf = require('../utils/firstName');
const { supabaseAdmin } = require('../config/supabase');
const { isFeatureEnabled } = require('./featureFlags');
const notificationEngine = require('./notificationEngine');

const BASE = 'https://meeticulous.com';
const DAY_MS = 86400000;
const DEDUPE_DAYS = 14;
const MAX_SENDS = 2;
const MIN_SIGNUP_DAYS = 1;

// The stage alone does not prove what the email says, so these two are checked first.
// '2_onboarded' means "no live service" since v3.288; before it, "no PRICED service".
async function hasNoLiveService(h) {
  const { data, error } = await supabaseAdmin
    .from('services').select('id').eq('host_id', h.host_id).eq('is_active', true).limit(1);
  return !error && Array.isArray(data) && data.length === 0;
}
// '5_paid' counted free bookings before v3.288, and stays until the first payout even when KYC is done.
async function earnedWithoutKyc(h) {
  if (!(Number(h.gmv) > 0)) return false;
  const { data: kyc, error } = await supabaseAdmin
    .from('kyc_submissions').select('status, razorpay_account_id').eq('user_id', h.host_id).maybeSingle();
  return !error && !kyc?.razorpay_account_id && kyc?.status !== 'approved';
}

// stage → event + link builder. needsUsername = link points at the host's page.
// minSignupDays / minSharedDays throttle a stage so we don't ping the instant
// someone lands there — only after they've genuinely stalled.
const RULES = [
  { stage: '1_signed_up',  event: 'HOST_START_KYC_NUDGE',      needsUsername: false, link: () => `${BASE}/dashboard`, minSignupDays: 2 },
  { stage: '2_onboarded',  event: 'HOST_ADD_SERVICE_NUDGE',    needsUsername: false, link: () => `${BASE}/dashboard`, applies: hasNoLiveService },
  { stage: '3_listed',     event: 'HOST_SHARE_LINK_NUDGE',     needsUsername: true,  link: (u) => `${BASE}/${u}` },
  { stage: '3b_shared',    event: 'HOST_FIRST_BOOKING_NUDGE',  needsUsername: true,  link: (u) => `${BASE}/${u}`, minSharedDays: 7 },
  { stage: '5_paid',       event: 'HOST_PAYOUT_WAITING_NUDGE', needsUsername: false, link: () => `${BASE}/dashboard/kyc`, applies: earnedWithoutKyc },
];

// Only 09:00–20:00 Asia/Kolkata (IST = UTC+5:30), regardless of server TZ.
function withinQuietHours(now = new Date()) {
  const istHour = new Date(now.getTime() + (330 + now.getTimezoneOffset()) * 60000).getHours();
  return istHour >= 9 && istHour < 20;
}

// The engine logs a row per channel under that channel's address, so look for both:
// checking the phone alone misses every email and would repeat it each run.
async function mayNudge(event, h) {
  const { data, error } = await supabaseAdmin
    .from('notification_logs')
    .select('created_at, status')
    .eq('event_key', event)
    .in('destination', [h.email, h.phone].filter(Boolean))
    .order('created_at', { ascending: false })
    .limit(20);
  if (error || !Array.isArray(data)) return false;
  if (data.some((l) => Date.now() - new Date(l.created_at).getTime() < DEDUPE_DAYS * DAY_MS)) return false;
  const days = new Set(data.filter((l) => l.status !== 'failed').map((l) => String(l.created_at).slice(0, 10)));
  return days.size < MAX_SENDS;
}

async function runActivationNudges() {
  if (!(await isFeatureEnabled('activation_nudges'))) return { skipped: 'flag_off' };
  if (!withinQuietHours()) return { skipped: 'quiet_hours' };

  let processed = 0, skipped = 0;
  for (const rule of RULES) {
    const { data: rows, error } = await supabaseAdmin
      .from('host_activation')
      .select('host_id,name,email,phone,first_shared_at,signed_up_at,stage,gmv')
      .eq('stage', rule.stage)
      .eq('is_internal', false);
    if (error || !rows) continue;

    for (const h of rows) {
      if (!h.email && !h.phone) { skipped++; continue; }
      if (rule.minSharedDays && h.first_shared_at) {
        const ageDays = (Date.now() - new Date(h.first_shared_at).getTime()) / (24 * 3600 * 1000);
        if (ageDays < rule.minSharedDays) { skipped++; continue; }
      }
      if (h.signed_up_at) {
        const ageDays = (Date.now() - new Date(h.signed_up_at).getTime()) / DAY_MS;
        if (ageDays < (rule.minSignupDays || MIN_SIGNUP_DAYS)) { skipped++; continue; }
      }
      if (!(await mayNudge(rule.event, h))) { skipped++; continue; }
      if (rule.applies && !(await rule.applies(h))) { skipped++; continue; }

      let username = null;
      if (rule.needsUsername) {
        const { data: p } = await supabaseAdmin.from('profiles').select('username').eq('id', h.host_id).single();
        username = p?.username;
        if (!username) { skipped++; continue; }
      }
      const firstName = firstNameOf(h.name, 'there');
      const link = rule.link(username);

      // The engine gates each channel on the event's own switches. WhatsApp uses
      // templateParams; email renders the Tithi template with emailData.
      await notificationEngine.send({
        event: rule.event,
        data: {
          phone: h.phone || undefined,
          email: h.email || undefined,
          name: firstName,
          audience: 'vendor', // resolves the vendor email template + vendor layout shell
          templateParams: [firstName, link],
          emailData: { first_name: firstName, link },
          recipientUserId: h.host_id,
        },
      });
      processed++;
    }
  }
  return { processed, skipped };
}

module.exports = { runActivationNudges };
