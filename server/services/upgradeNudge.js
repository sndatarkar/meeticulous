'use strict';

/**
 * upgradeNudge.js — email version of the commission → upgrade nudge (Sujata).
 *
 * The free plan takes 9% commission on appointments; Pro takes 0%. So the more a free host earns,
 * the more they pay — the upgrade sells itself once they've felt it. Dashboard
 * already shows an in-app card; this adds the email (higher reach) when what Pro would
 * have SAVED a free host over the LAST 30 DAYS reaches Pro's monthly cost. The saving is
 * the commission less the payment charge and tax a Pro host pays (lib/proSaving). That is the point
 * where Pro pays for itself ("this pays for itself", not "you've paid us a lot").
 *
 * Guarantees:
 *   • Free-plan hosts only (paid hosts already pay 0% — nothing to nudge).
 *   • At most one email per host per REPEAT_DAYS — deduped on email_logs (no migration).
 *   • Never throws — runs as a fire-and-forget side-effect of a paid booking.
 */

const firstNameOf = require('../utils/firstName');
const { supabaseAdmin } = require('../config/supabase');
const NotificationEngine = require('./notificationEngine');
const { resolveVendorPlan, isFreeSlug, getRate } = require('./planService');
const { proSavingFromCommission } = require('../lib/proSaving');

// 30-day saving at which Pro pays for itself: Pro yearly ₹1,199 incl. GST / 12 = ₹99.92.
const THRESHOLD_INR = Number(process.env.UPGRADE_NUDGE_THRESHOLD_INR) || 100;
const WINDOW_DAYS = 30;
const REPEAT_DAYS = 60;
const DAY_MS = 86400000;
const EVENT = 'UPGRADE_COMMISSION_NUDGE';

const inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });

/**
 * Send the upgrade email the first time a free host crosses the commission
 * threshold. Safe to call on every paid booking confirmation.
 * @param {object} a
 * @param {object} a.host     host profile row ({ id, email, name, plan? }).
 * @param {object} a.booking  the just-confirmed paid booking.
 */
async function maybeSendUpgradeNudge({ host, booking }) {
  try {
    if (!host?.id || !host?.email) return { sent: false, reason: 'no_host' };

    // Resolve plan (host row may not carry it) → free plans only.
    const readProfile = async () => (await supabaseAdmin
      .from('profiles').select('plan, plan_expires_at, billing_details').eq('id', host.id).maybeSingle()).data || {};
    let profile = host.plan == null ? await readProfile() : null;
    const plan = resolveVendorPlan(profile || { plan: host.plan });
    if (!isFreeSlug(plan)) return { sent: false, reason: 'paid_plan' };

    // Commission this host has given up over the last 30 days.
    const since = new Date(Date.now() - WINDOW_DAYS * DAY_MS).toISOString();
    const { data: rows, error } = await supabaseAdmin
      .from('bookings')
      .select('commission_applied, vendor_amount')
      .eq('host_id', host.id)
      .eq('payment_status', 'paid')
      .gte('paid_at', since);
    if (error) return { sent: false, reason: 'query_error' };

    const list = rows || [];
    const commissionTotal = list.reduce((s, r) => s + Number(r.commission_applied || 0), 0);
    profile ??= await readProfile();
    const proSaving = proSavingFromCommission(commissionTotal, await getRate(plan, 'appointments'), { hasGstin: !!profile.billing_details?.gstin });
    if (proSaving < THRESHOLD_INR) return { sent: false, reason: 'below_threshold' };

    // Dedup: emailed this host recently? (email_logs is the queue + the record.)
    const { data: prior } = await supabaseAdmin
      .from('email_logs')
      .select('id')
      .eq('event_key', EVENT)
      .eq('recipient', host.email)
      .in('status', ['sent', 'queued', 'sending'])
      .gte('created_at', new Date(Date.now() - REPEAT_DAYS * DAY_MS).toISOString())
      .limit(1)
      .maybeSingle();
    if (prior) return { sent: false, reason: 'already_sent' };

    const bookingsCount = list.length;
    const base = process.env.CLIENT_URL || 'https://meeticulous.com';

    await NotificationEngine.send({
      event: EVENT,
      data: {
        email: host.email,
        name: host.name,
        emailUser: { name: host.name, email: host.email },
        emailData: {
          first_name: firstNameOf(host.name, 'there'),
          commission_total: inr(commissionTotal),
          pro_saving: inr(proSaving),
          bookings_count: bookingsCount,
          upgrade_url: `${base}/dashboard/upgrade?src=commission_email`,
        },
        recipientUserId: host.id,
      },
    });
    return { sent: true };
  } catch (err) {
    console.error('upgrade nudge (non-fatal):', err.message);
    return { sent: false, reason: 'error' };
  }
}

// ── Founding spots running low (docs/host-lifecycle-nurture.md stage 12) ────────
const SPOTS_EVENT = 'FOUNDING_SPOTS_LOW';
const SPOTS_LOW_AT = 20;

/**
 * Daily: once founding spots are down to SPOTS_LOW_AT, email each EARNING free
 * host (any commission paid) once — the honest last call before the price rises.
 * One email per host ever, deduped on email_logs. Never throws.
 */
async function sendFoundingSpotsLow() {
  const out = { sent: 0 };
  try {
    const status = await require('./foundingSpots').getFoundingStatus({ fresh: true });
    if (!status?.open || status.left > SPOTS_LOW_AT) return out;

    // Earning free hosts = hosts with commission on a paid booking.
    // ponytail: scans every paid booking — fine for years at this volume; move to
    // a SQL group-by when paid bookings pass ~100k.
    const { data: paid } = await supabaseAdmin
      .from('bookings').select('host_id, commission_applied')
      .eq('payment_status', 'paid').gt('commission_applied', 0);
    const commissionBy = new Map();
    for (const b of paid || []) commissionBy.set(b.host_id, (commissionBy.get(b.host_id) || 0) + Number(b.commission_applied || 0));
    if (!commissionBy.size) return out;

    const { data: hosts } = await supabaseAdmin
      .from('profiles').select('id, name, email, plan, plan_expires_at, billing_details').in('id', [...commissionBy.keys()]);
    const base = process.env.CLIENT_URL || 'https://meeticulous.com';
    const starterPct = await getRate('free', 'appointments');
    for (const h of hosts || []) {
      if (!h.email || !isFreeSlug(resolveVendorPlan(h))) continue;
      const { data: prior } = await supabaseAdmin
        .from('email_logs').select('id').eq('event_key', SPOTS_EVENT).eq('recipient', h.email).limit(1).maybeSingle();
      if (prior) continue;
      await NotificationEngine.send({
        event: SPOTS_EVENT,
        data: {
          email: h.email, name: h.name, audience: 'vendor',
          emailUser: { name: h.name, email: h.email },
          emailData: {
            first_name: firstNameOf(h.name, 'there'),
            spots_left: String(status.left),
            commission_total: inr(commissionBy.get(h.id)),
            pro_saving: inr(proSavingFromCommission(commissionBy.get(h.id), starterPct, { hasGstin: !!h.billing_details?.gstin })),
            upgrade_url: `${base}/dashboard/upgrade?src=founding_low`,
          },
          recipientUserId: h.id,
        },
      });
      out.sent++;
    }
  } catch (err) {
    console.error('founding spots low (non-fatal):', err.message);
  }
  return out;
}

// ── Follow-ups to the commission nudge (emails 2 + 4 of the Pro track) ─────────
// [event, days after the commission nudge]. Each fires once per nudge cycle.
const FOLLOW_UPS = [['PRO_UPGRADE_CLIENTS', 3], ['PRO_UPGRADE_FOUNDER', 12]];
const TASTE_EVENTS = ['PRO_TASTE_ENDING', 'PRO_TASTE_ENDED'];
const TASTE_QUIET_DAYS = 7;

/**
 * Daily: for each free host whose commission nudge went out this cycle, send the
 * follow-up that is due. Gated by `pro_upgrade_followups` (ships OFF). Skips hosts
 * who upgraded, and hosts who got a Pro Taste ending/ended email in the last week
 * (one upsell voice at a time). Deduped on email_logs since the nudge, so a new
 * 60-day cycle starts the follow-ups fresh. Never throws.
 */
async function sendUpgradeFollowUps({ now = Date.now() } = {}) {
  const out = { sent: 0 };
  try {
    if (!(await require('./featureFlags').isFeatureEnabled('pro_upgrade_followups'))) return { ...out, skipped: 'flag_off' };

    const { data: nudges } = await supabaseAdmin
      .from('email_logs').select('recipient, created_at')
      .eq('event_key', EVENT).eq('status', 'sent')
      .gte('created_at', new Date(now - REPEAT_DAYS * DAY_MS).toISOString());
    // Latest nudge per recipient.
    const latest = new Map();
    for (const n of nudges || []) if (!latest.has(n.recipient) || Date.parse(n.created_at) > Date.parse(latest.get(n.recipient))) latest.set(n.recipient, n.created_at);
    if (!latest.size) return out;

    const { data: hosts } = await supabaseAdmin
      .from('profiles').select('id, name, email, plan, plan_expires_at').in('email', [...latest.keys()]);
    const base = process.env.CLIENT_URL || 'https://meeticulous.com';
    const quietSince = new Date(now - TASTE_QUIET_DAYS * DAY_MS).toISOString();

    for (const h of hosts || []) {
      try {
        if (!h.email || !isFreeSlug(resolveVendorPlan(h))) continue;
        const nudgedAt = latest.get(h.email);
        const age = (now - new Date(nudgedAt).getTime()) / DAY_MS;
        // Only the latest due step; a missed earlier step is never sent late.
        const due = FOLLOW_UPS.filter(([, d]) => age >= d).pop();
        if (!due) continue;
        const [event] = due;

        const { data: logs } = await supabaseAdmin
          .from('email_logs').select('event_key, created_at')
          .eq('recipient', h.email)
          .in('event_key', [...FOLLOW_UPS.map(([e]) => e), ...TASTE_EVENTS])
          .in('status', ['sent', 'queued', 'sending'])
          .gte('created_at', Date.parse(nudgedAt) < Date.parse(quietSince) ? nudgedAt : quietSince);
        const rows = logs || [];
        if (rows.some((l) => l.event_key === event && Date.parse(l.created_at) >= Date.parse(nudgedAt))) continue;
        if (rows.some((l) => TASTE_EVENTS.includes(l.event_key) && Date.parse(l.created_at) >= Date.parse(quietSince))) continue;

        await NotificationEngine.send({
          event,
          data: {
            email: h.email, name: h.name, audience: 'vendor',
            emailUser: { name: h.name, email: h.email },
            emailData: {
              first_name: firstNameOf(h.name, 'there'),
              upgrade_url: `${base}/dashboard/upgrade?src=${event.toLowerCase()}`,
            },
            recipientUserId: h.id,
          },
        });
        out.sent++;
      } catch (err) {
        console.error(`pro upgrade follow-up ${h.id} (non-fatal):`, err.message);
      }
    }
  } catch (err) {
    console.error('pro upgrade follow-ups (non-fatal):', err.message);
  }
  return out;
}

module.exports = { maybeSendUpgradeNudge, sendFoundingSpotsLow, sendUpgradeFollowUps, FOLLOW_UPS, THRESHOLD_INR, EVENT, SPOTS_EVENT };
