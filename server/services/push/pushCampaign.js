'use strict';
/**
 * pushCampaign — the `push` channel of Admin → Campaigns (marketing push, Phase 2).
 * Plan: docs/push-marketing-phase2-plan.md. Founder decisions (2026-12-09):
 *   hosts only · 1 per person per IST day, 3 per rolling 7 days · 09:00–21:00 IST ·
 *   explicit "Offers & tips" opt-in (profiles.push_marketing_opt_in) · kill switch
 *   `marketing_push` (fail-closed).
 *
 * Recipients are USERS (campaign_recipients.user_id); sendToUser fans out to their
 * devices. Every send records devices + platforms; the SW reports tap / dismiss /
 * opt-out back through /api/push/event (signed), so each campaign leaves data.
 */
const crypto = require('crypto');
const { supabaseAdmin } = require('../../config/supabase');
const { isFeatureEnabled } = require('../featureFlags');
const { sendToUser, safeLink } = require('./webPush');

const QUIET = { start: 9, end: 21 };        // send only 09:00 ≤ IST hour < 21:00
const CAP_DAY = 1;
const CAP_WEEK = 3;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const IST_OFFSET_MS = 330 * 60 * 1000;
const OPTOUT_BUTTON = { title: 'Turn off offers', optout: true };

const istHour = (d) => new Date(d.getTime() + IST_OFFSET_MS).getUTCHours();
const istDay = (d) => new Date(d.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
const inSendWindow = (d = new Date()) => { const h = istHour(d); return h >= QUIET.start && h < QUIET.end; };

/** Cap check from the person's earlier push sends (ISO strings). Pure. */
function capReason(sentAts = [], now = new Date()) {
  const today = istDay(now);
  const week = sentAts.filter((t) => now - new Date(t) < WEEK_MS);
  if (week.filter((t) => istDay(new Date(t)) === today).length >= CAP_DAY) return 'frequency_cap_day';
  if (week.length >= CAP_WEEK) return 'frequency_cap_week';
  return null;
}

/** Landing URL with UTM + recipient id, so conversions can be joined later. */
function trackedLink(link, campaignId, recipientId) {
  const path = safeLink(link);
  const sep = path.includes('?') ? '&' : '?';
  return `${path}${sep}utm_source=push&utm_medium=push&utm_campaign=${encodeURIComponent(campaignId)}&r=${encodeURIComponent(recipientId)}`;
}

/** Buttons: the campaign's own (max 1 when room is needed) + "Turn off offers" always last. */
function campaignButtons(actions) {
  const own = (Array.isArray(actions) ? actions : []).filter((a) => a && !a.optout).slice(0, 1);
  return [...own, OPTOUT_BUTTON];
}

/**
 * Fingerprint of everything a recipient sees. The mandatory test send stores it
 * (email_campaigns.design_json.push_tested — design_json is otherwise unused by
 * push); launch refuses unless it still matches, so any edit needs a fresh test.
 */
function contentHash(c) {
  const seen = [c.push_title, c.push_body, c.push_image, c.push_icon, c.push_link, JSON.stringify(c.push_actions || [])];
  return crypto.createHash('sha256').update(JSON.stringify(seen)).digest('hex').slice(0, 16);
}

/** Base rule, per contact: hosts only, must be a registered user. */
const pushEligible = (c) => c.contact_type === 'vendor' && !!c.user_id;

/** Of these contacts, the ones whose user opted in AND has ≥1 device. Two batched reads. */
async function reachable(contacts) {
  const ids = [...new Set(contacts.filter(pushEligible).map((c) => c.user_id))];
  if (!ids.length) return [];
  const [{ data: opted }, { data: devs }] = await Promise.all([
    supabaseAdmin.from('profiles').select('id').in('id', ids).eq('push_marketing_opt_in', true),
    supabaseAdmin.from('push_subscriptions').select('user_id').in('user_id', ids),
  ]);
  const ok = new Set((opted || []).map((p) => p.id));
  const hasDevice = new Set((devs || []).map((d) => d.user_id));
  const seen = new Set();
  return contacts.filter((c) => {
    if (!pushEligible(c) || !ok.has(c.user_id) || !hasDevice.has(c.user_id) || seen.has(c.user_id)) return false;
    seen.add(c.user_id); // one recipient per person, even if two contacts share a user
    return true;
  });
}

async function mark(id, patch) {
  await supabaseAdmin.from('campaign_recipients')
    .update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id);
}

/**
 * One worker tick for one sending push campaign. Leaves recipients 'queued' when the
 * kill switch is off or it is outside 09–21 IST (they go at the next allowed tick).
 * Resolves { sent, failed, waiting? }.
 */
async function processCampaign(campaign, { now = new Date(), claim } = {}) {
  if (!(await isFeatureEnabled('marketing_push'))) return { sent: 0, failed: 0, waiting: 'flag_off' };
  if (!(await isFeatureEnabled('web_push'))) return { sent: 0, failed: 0, waiting: 'web_push_off' };
  if (!inSendWindow(now)) return { sent: 0, failed: 0, waiting: 'quiet_hours' };

  const limit = Math.min(campaign.throttle_per_min || 100, 100);
  const { data: rcpts } = await supabaseAdmin.from('campaign_recipients')
    .select('id, user_id').eq('campaign_id', campaign.id).eq('status', 'queued').limit(limit);
  if (!rcpts || !rcpts.length) return { sent: 0, failed: 0 };

  const ids = [...new Set(rcpts.map((r) => r.user_id).filter(Boolean))];
  const since = new Date(now.getTime() - WEEK_MS).toISOString();
  const [{ data: opted }, { data: history }] = await Promise.all([
    supabaseAdmin.from('profiles').select('id').in('id', ids).eq('push_marketing_opt_in', true),
    supabaseAdmin.from('campaign_recipients').select('user_id, sent_at')
      .in('user_id', ids).eq('channel', 'push').eq('status', 'sent').gte('sent_at', since),
  ]);
  const optedIn = new Set((opted || []).map((p) => p.id));
  const sentAts = new Map();
  for (const h of history || []) sentAts.set(h.user_id, [...(sentAts.get(h.user_id) || []), h.sent_at]);

  const buttons = campaignButtons(campaign.push_actions);
  let sent = 0, failed = 0;
  for (const r of rcpts) {
    // Consent is re-checked at send time: the person may have opted out since launch.
    if (!r.user_id || !optedIn.has(r.user_id)) { await mark(r.id, { status: 'skipped', error: 'opted_out' }); continue; }
    const capped = capReason(sentAts.get(r.user_id), now);
    if (capped) { await mark(r.id, { status: 'skipped', error: capped }); continue; }
    if (claim && !(await claim(r.id))) continue; // another worker has it

    const res = await sendToUser(r.user_id, {
      title: campaign.push_title,
      body: campaign.push_body || '',
      link: trackedLink(campaign.push_link || '/', campaign.id, r.id),
      tag: `mkt:${campaign.id}`,
      image: campaign.push_image || null,
      icon: campaign.push_icon || null,
      actions: buttons,
      track: r.id,
    });
    if (res.sent > 0) {
      const at = new Date().toISOString();
      await mark(r.id, { status: 'sent', sent_at: at, error: null, devices: res.sent, platforms: res.platforms || [] });
      sentAts.set(r.user_id, [...(sentAts.get(r.user_id) || []), at]); // cap holds within this tick too
      sent++;
    } else if (res.reason === 'no_devices') {
      await mark(r.id, { status: 'skipped', error: 'no_devices' });
    } else {
      await mark(r.id, { status: 'failed', error: res.reason || 'push_failed', devices: 0 });
      failed++;
    }
  }
  return { sent, failed };
}

module.exports = {
  processCampaign, reachable, pushEligible, capReason, inSendWindow, trackedLink, campaignButtons, contentHash,
  QUIET, CAP_DAY, CAP_WEEK,
};
