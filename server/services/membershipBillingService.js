'use strict';
// Paid membership billing (M6). Reuses the existing Razorpay Subscriptions rail
// (razorpaySubscriptions.js) — the only membership-specific pieces are:
//   1. a tier-scoped plan-ensure (ensureRazorpayPlan is hardcoded to subscription_plans),
//   2. activation that writes the community_membership_subscriptions row.
// Idempotency is keyed on razorpay_subscription_id (find-then-write) — no payments table.
//
// GAP (documented, brief §5): host payout + commission for membership revenue is NOT
// wired here. Funds settle to the platform; creator settlement reuses the booking Route
// path in a follow-up. Member-side billing (charge, entitlement, cancel, dunning) is complete.
const { supabaseAdmin } = require('../config/supabase');
const razorpayConfig = require('./razorpayConfig');
const { planStillExists, createSubscription, cancelSubscription } = require('./razorpaySubscriptions');
const membershipNotify = require('./community/membershipNotify');
const membershipCharges = require('./membershipCharges');
const { normCadence, tierPriceFor, cycleDays } = require('../lib/membershipCadence');

const unixToIso = (s) => (s ? new Date(s * 1000).toISOString() : null);

// Member No. (per host, kept forever) + seat on a capped tier — v3.255 SQL
// functions, both idempotent. Best-effort: a pass number must never cost a member
// the access they paid for, so a failure here is logged, not thrown.
async function assignPass({ hostId, memberId, subId }) {
  try {
    if (hostId && memberId) await supabaseAdmin.rpc('assign_membership_no', { p_host: hostId, p_member: memberId });
    if (subId) await supabaseAdmin.rpc('assign_membership_seat', { p_sub: subId });
  } catch (e) {
    console.warn(`membership pass numbering skipped: ${e?.message}`);
  }
}

const PLAN_COL = { monthly: 'razorpay_plan_id_monthly', annual: 'razorpay_plan_id_annual' };

// Ensure a Razorpay Plan for (paid tier, cadence); cache the id on the tier row.
// Yearly (v3.254) uses price_inr_yearly and its own plan column.
async function ensureTierPlan(tier, cadence = 'monthly') {
  const c = normCadence(cadence) || 'monthly';
  const col = PLAN_COL[c];
  if (tier[col]) {
    if ((await planStillExists(tier[col])) !== false) return tier[col];
    await supabaseAdmin.from('community_membership_tiers').update({ [col]: null }).eq('id', tier.id);
  }
  const amount = Math.round((tierPriceFor(tier, c) || 0) * 100); // paise; host price is the member charge
  if (!(amount > 0)) throw new Error(`tier has no ${c} price`);
  const razorpay = await razorpayConfig.getClient();
  const plan = await razorpay.plans.create({
    period: c === 'annual' ? 'yearly' : 'monthly', interval: 1,
    item: { name: `Membership — ${tier.name}${c === 'annual' ? ' (yearly)' : ''}`, amount, currency: 'INR' },
    notes: { kind: 'membership', tier_id: tier.id, cadence: c },
  });
  await supabaseAdmin.from('community_membership_tiers').update({ [col]: plan.id }).eq('id', tier.id);
  return plan.id;
}

// ponytail: schema-fallback for v3.254 — until billing_cadence exists, a write is
// retried without it so the webhook never fails a charge over a missing column.
const MISSING_COL_RE = /column .* does not exist|Could not find the '.*' column/i;
const withoutCadence = async (run, row) => {
  const first = await run(row);
  if (!first.error || !MISSING_COL_RE.test(first.error.message || '')) return first;
  const { billing_cadence, ...slim } = row; // eslint-disable-line no-unused-vars
  return run(slim);
};

// Create the Razorpay subscription for a member joining a paid tier. notes carry
// everything the webhook needs to grant entitlement (no pre-inserted DB row).
async function startPaidSubscription({ tier, memberId, hostId, cadence = 'monthly', consent }) {
  const c = normCadence(cadence) || 'monthly';
  const planId = await ensureTierPlan(tier, c);
  const sub = await createSubscription({
    planId, cadence: c,
    // cc = the cookie choice, for the sale event: the first charge arrives by webhook.
    notes: { kind: 'membership', tier_id: tier.id, host_id: hostId, member_id: memberId, cadence: c, ...(consent && { cc: consent }) },
  });
  return sub;
}

// Webhook: subscription.charged / .activated → grant/extend membership. Idempotent on
// razorpay_subscription_id. notes (signature-verified) carry member/host/tier.
async function activateFromSubscription({ rzpSub, rzpPayment = null }) {
  const notes = rzpSub?.notes || {};
  if (notes.kind !== 'membership' || !notes.member_id || !notes.host_id || !notes.tier_id) {
    return { activated: false, reason: 'missing membership notes' };
  }
  const cadence = normCadence(notes.cadence) || 'monthly';
  const periodEnd = unixToIso(rzpSub.current_end)
    || new Date(Date.now() + cycleDays(cadence) * 24 * 3600 * 1000).toISOString();
  const nowIso = new Date().toISOString();

  const { data: existing, error: selErr } = await supabaseAdmin
    .from('community_membership_subscriptions').select('id, current_period_end, started_at')
    .eq('razorpay_subscription_id', rzpSub.id).maybeSingle();
  if (selErr) throw selErr; // let Razorpay retry rather than half-process

  // Record the money BEFORE the entitlement write, while we still hold the payment
  // entity. It is idempotent on the payment id and never throws, so it cannot cost
  // the member the access they paid for — but a charge recorded with no entitlement
  // is recoverable, where entitlement with no record is money we cannot pay out.
  await membershipCharges.recordSubscriptionCharge({ rzpSub, rzpPayment, subscriptionRow: existing });

  const subs = () => supabaseAdmin.from('community_membership_subscriptions');
  if (existing) {
    const { error } = await withoutCadence((row) => subs().update(row).eq('id', existing.id),
      { status: 'active', tier_id: notes.tier_id, current_period_end: periodEnd, updated_at: nowIso, billing_cadence: cadence });
    if (error) throw error;
    await assignPass({ hostId: notes.host_id, memberId: notes.member_id, subId: existing.id });
    // Razorpay sends both 'activated' and 'charged' for the FIRST payment, so an existing row
    // alone is not a renewal: the paid period must have moved on.
    if (Date.parse(periodEnd) - Date.parse(existing.current_period_end) > 24 * 3600 * 1000) {
      membershipNotify.renewed({
        memberId: notes.member_id, hostId: notes.host_id, tierId: notes.tier_id, cadence, periodEnd,
        startedAt: existing.started_at, amountInr: Number(rzpPayment?.amount) / 100 || null,
        renewalKey: `${rzpSub.id}:${periodEnd.slice(0, 10)}`,
      });
    }
  } else {
    const { error } = await withoutCadence((row) => subs().insert(row), {
      member_id: notes.member_id, host_id: notes.host_id, tier_id: notes.tier_id,
      status: 'active', razorpay_subscription_id: rzpSub.id, current_period_end: periodEnd,
      billing_cadence: cadence,
    });
    let alreadyAnnounced = false;
    // A free-tier row for the same (member,host) blocks the partial unique index. Upgrade it:
    // flip the existing current row onto this paid subscription.
    if (error) {
      if (error.code === '23505') {
        // Or Razorpay's 'activated' and 'charged' arrived together and the other one won:
        // then the row already carries this subscription and the host has been told.
        const { data: own } = await subs().select('id').eq('razorpay_subscription_id', rzpSub.id).maybeSingle();
        alreadyAnnounced = !!own;
        const { error: upErr } = await withoutCadence(
          (row) => subs().update(row)
            .eq('member_id', notes.member_id).eq('host_id', notes.host_id).in('status', ['active', 'past_due']),
          { tier_id: notes.tier_id, status: 'active', razorpay_subscription_id: rzpSub.id, current_period_end: periodEnd, updated_at: nowIso, billing_cadence: cadence },
        );
        if (upErr) throw upErr;
      } else throw error;
    }
    const { data: row } = await subs().select('id').eq('razorpay_subscription_id', rzpSub.id).maybeSingle();
    await assignPass({ hostId: notes.host_id, memberId: notes.member_id, subId: row?.id });
    if (!alreadyAnnounced) membershipNotify.newMember({ // first paid activation = new member
      hostId: notes.host_id, memberId: notes.member_id, tierId: notes.tier_id, cadence, joinKey: rzpSub.id,
    });
  }
  return { activated: true };
}

// ── Tier upgrade (immediate, prorated) ────────────────────────
// A member on a paid tier moving to a dearer one pays the difference for the days
// they have left today, and the new recurring subscription starts when the old
// period would have ended — so no day is billed twice.

/** One-time order for the prorated difference. notes carry everything verify needs. */
async function createUpgradeOrder({ tier, current, memberId, hostId, quote, cadence = 'monthly' }) {
  const razorpay = await razorpayConfig.getClient();
  return razorpay.orders.create({
    amount: Math.round(quote.dueNowInr * 100),
    currency: 'INR',
    receipt: `mup_${String(tier.id).slice(0, 20)}`,
    notes: {
      kind: 'membership_upgrade',
      member_id: memberId, host_id: hostId,
      tier_id: tier.id, from_tier_id: current.tier_id,
      due_now_inr: quote.dueNowInr, credit_inr: quote.creditInr,
      cadence: normCadence(cadence) || 'monthly',
    },
  });
}

/**
 * Move the member onto the dearer tier once the difference is paid.
 *
 * Order of operations is deliberate, because the member's money has already moved
 * by the time this runs:
 *   1. mint the new subscription, deferred to the old period end (nothing charged now),
 *   2. flip the membership row — this is the entitlement they just paid for,
 *   3. cancel the old subscription.
 * A failure at 1 or 2 leaves them on the old tier with the old subscription intact:
 * recoverable, and they are not short of access. A failure at 3 is the one that could
 * double-bill, so it is logged loudly rather than swallowed.
 */
async function applyUpgrade({ notes, current, tier, orderId = null, paymentId = null, req }) {
  // The prorated difference is membership revenue like any other charge, and it is
  // the host's money too. Recorded first, for the same reason a recurring charge is.
  await membershipCharges.recordUpgradeCharge({
    notes, orderId, paymentId, amountInr: Number(notes.due_now_inr) || 0, subscriptionRow: current, req,
  });

  const cadence = normCadence(notes.cadence) || 'monthly';
  const planId = await ensureTierPlan(tier, cadence);
  const periodEndMs = current.current_period_end ? new Date(current.current_period_end).getTime() : 0;
  // Razorpay rejects a start_at that is not comfortably in the future; if the paid
  // period has already run out there is nothing left to defer past, so bill from now.
  const startAt = Number.isFinite(periodEndMs) && periodEndMs > Date.now() + 5 * 60 * 1000
    ? Math.floor(periodEndMs / 1000)
    : undefined;

  const newSub = await createSubscription({
    planId, cadence, startAt,
    notes: { kind: 'membership', tier_id: tier.id, host_id: notes.host_id, member_id: notes.member_id, cadence, from_upgrade: '1' },
  });

  const { error } = await supabaseAdmin.from('community_membership_subscriptions')
    .update({
      tier_id: tier.id, status: 'active', razorpay_subscription_id: newSub.id,
      ...(current.billing_cadence !== undefined ? { billing_cadence: cadence } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq('id', current.id);
  if (error) throw error;

  if (current.razorpay_subscription_id) {
    try {
      await cancelSubscription(current.razorpay_subscription_id, false); // immediate
    } catch (e) {
      // They are on the new tier and have been charged for it. An old mandate left
      // alive bills again next cycle, so this needs a human, not a silent retry.
      console.error(
        `MEMBERSHIP_UPGRADE_OLD_SUB_NOT_CANCELLED sub=${current.razorpay_subscription_id} `
        + `member=${notes.member_id} host=${notes.host_id}: ${e?.error?.description || e?.message}`,
      );
    }
  }

  await assignPass({ subId: current.id }); // re-seat on the new tier (if it is capped)
  membershipNotify.newMember({ hostId: notes.host_id, memberId: notes.member_id, tierId: tier.id, tierName: tier.name, cadence, joinKey: newSub.id });
  return { upgraded: true, subscription_id: newSub.id };
}

// subscription.pending (a renewal charge failed, Razorpay is retrying) and
// subscription.halted (retries exhausted) → past_due + tell the member. past_due keeps
// access only until current_period_end + MEMBERSHIP_GRACE_DAYS (entitlement.hasAccessNow);
// a successful retry fires subscription.charged, which sets active + a new period end.
async function markHalted(rzpSub) {
  await supabaseAdmin.from('community_membership_subscriptions')
    .update({ status: 'past_due', updated_at: new Date().toISOString() })
    .eq('razorpay_subscription_id', rzpSub.id);
  membershipNotify.paymentFailed({ memberId: rzpSub?.notes?.member_id, rzpSub });
}

// subscription.cancelled (fires at cycle end for an at-cycle-end cancel) → expire access.
async function markCancelled(rzpSub) {
  await supabaseAdmin.from('community_membership_subscriptions')
    .update({ status: 'canceled', updated_at: new Date().toISOString() })
    .eq('razorpay_subscription_id', rzpSub.id);
}

// Rejoin after a lapse (renewal failed, grace over): the old row still holds the
// (member, host) slot and its Razorpay subscription may still be retrying. Cancel it
// immediately (same call the upgrade path uses), then close the row, so a new
// subscription never bills alongside the old one. A cancel failure throws before the
// row is touched and the caller must not start anything new.
async function endLapsedMembership(row) {
  if (row.razorpay_subscription_id) await cancelSubscription(row.razorpay_subscription_id, false);
  const { error } = await supabaseAdmin.from('community_membership_subscriptions')
    .update({ status: 'canceled', updated_at: new Date().toISOString() })
    .eq('id', row.id);
  if (error) throw error;
}

// Member cancels: Razorpay cancels at cycle end; access continues until the
// 'cancelled' webhook fires at period end. Resume = rejoin (cancel+resubscribe model).
async function cancelForMember({ memberId, hostId }) {
  const { data: sub } = await supabaseAdmin
    .from('community_membership_subscriptions')
    .select('id, razorpay_subscription_id')
    .eq('member_id', memberId).eq('host_id', hostId).in('status', ['active', 'past_due']).maybeSingle();
  if (!sub) return { canceled: false, reason: 'no active membership' };
  if (sub.razorpay_subscription_id) {
    await cancelSubscription(sub.razorpay_subscription_id, true);
    // Access runs to the period end; the pass shows "Cancels on …" until then.
    // Best-effort (v3.255 column) — the Razorpay cancel above is what matters.
    const { error } = await supabaseAdmin.from('community_membership_subscriptions')
      .update({ cancel_at_period_end: true, updated_at: new Date().toISOString() }).eq('id', sub.id);
    if (error) console.warn(`cancel_at_period_end not stored: ${error.message}`);
  } else { // free membership: no Razorpay object, drop it directly
    await supabaseAdmin.from('community_membership_subscriptions')
      .update({ status: 'canceled', updated_at: new Date().toISOString() }).eq('id', sub.id);
  }
  return { canceled: true };
}

// A charge was FULLY refunded (refund.processed webhook): end the membership now,
// not at cycle end, or the member keeps access and Razorpay bills again next month.
// Same immediate cancel an upgrade uses on the old mandate. Idempotent: only an
// active / past_due row is touched, so a redelivered webhook is a no-op. If the
// Razorpay cancel fails the row is left as is: access then ends when an admin
// cancels by hand and the subscription.cancelled webhook runs markCancelled.
async function cancelForRefund(charge) {
  if (!charge?.subscription_row_id) return { canceled: false, reason: 'no membership linked to the charge' };
  const { data: sub, error } = await supabaseAdmin.from('community_membership_subscriptions')
    .select('id, razorpay_subscription_id, status').eq('id', charge.subscription_row_id).maybeSingle();
  if (error) throw error;
  if (!sub || !['active', 'past_due'].includes(sub.status)) return { canceled: false, reason: 'already ended' };
  if (sub.razorpay_subscription_id) await cancelSubscription(sub.razorpay_subscription_id, false); // immediate
  const { error: upErr } = await supabaseAdmin.from('community_membership_subscriptions')
    .update({ status: 'canceled', updated_at: new Date().toISOString() }).eq('id', sub.id);
  if (upErr) throw upErr;
  return { canceled: true, subscriptionId: sub.razorpay_subscription_id || null };
}

module.exports = {
  ensureTierPlan, startPaidSubscription, activateFromSubscription, markHalted, markPending: markHalted, markCancelled, cancelForMember,
  cancelForRefund, endLapsedMembership,
  createUpgradeOrder, applyUpgrade,
};
