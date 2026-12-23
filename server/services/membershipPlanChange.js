'use strict';
// Membership plan changes: upgrade, downgrade, monthly <-> yearly, undo a cancel, new
// payment method. They are all the same thing, because a UPI mandate cannot be edited: a NEW
// Razorpay subscription the member approves, whose notes say what it replaces.
//
//   upgrade     dearer tier, same cycle. The difference for the days left is charged on
//               approval (a Razorpay "addon"); the full price starts at the old period end.
//   period_end  anything else. Nothing is charged on approval; the first charge, at the old
//               period end, makes the move (activateFromSubscription).
//   restart     the last renewal failed. The new mandate charges the full price at once.
//
// Opening checkout changes nothing. settlePlanChange is safe to run any number of times: the
// browser return, the webhook and the hourly reconciler all call it, and the update on
// pending_subscription_id lets exactly one of them make the move.
const { supabaseAdmin } = require('../config/supabase');
const razorpay = require('./razorpaySubscriptions');
const membershipCharges = require('./membershipCharges');
const membershipNotify = require('./community/membershipNotify');
const { quoteUpgrade } = require('../lib/membershipProration');
const { normCadence, tierPriceFor, cycleDays } = require('../lib/membershipCadence');
const { adminAlert } = require('../utils/adminAlert');
const { securityLog } = require('../utils/logger');

// Razorpay needs start_at comfortably in the future, and a renewal this close may already be
// on its way to the bank.
const LEAD_MS = 10 * 60 * 1000;
const APPROVED = ['authenticated', 'active'];
const NO_PENDING = { pending_subscription_id: null, pending_tier_id: null, pending_cadence: null, pending_approved_at: null };

const subs = () => supabaseAdmin.from('community_membership_subscriptions');
const GONE = /does not exist|not found|the id provided/i; // unknown to this Razorpay account
const errText = (e) => e?.error?.description || e?.message || '';

/**
 * Cancel a mandate now. Returns false (never throws) when it may still be alive. On an error
 * we ask Razorpay for the status instead of reading the message: "cannot be cancelled" and
 * "already cancelled" look alike, and guessing wrong bills somebody twice.
 */
async function cancelNow(subscriptionId) {
  if (!subscriptionId) return true;
  try {
    await razorpay.cancelSubscription(subscriptionId, false);
    return true;
  } catch (e) {
    try {
      const now = await razorpay.fetchSubscription(subscriptionId);
      if (['cancelled', 'completed', 'expired'].includes(now?.status)) return true;
    } catch (f) {
      if (GONE.test(errText(f))) return true;
    }
    securityLog('MEMBERSHIP_MANDATE_NOT_CANCELLED', { subscription_id: subscriptionId, error: errText(e) });
    return false;
  }
}

/** Stop the mandate a change replaced. Left alive it bills again, so a failure reaches a human. */
async function cancelReplaced(oldId, { newId, memberId, hostId }) {
  if (!oldId || oldId === newId || await cancelNow(oldId)) return;
  adminAlert({
    key: `membership_old_mandate:${oldId}`,
    subject: 'Membership: old AutoPay is still active',
    lines: [`Cancel ${oldId} in Razorpay by hand.`, `It was replaced by ${newId}. Left alone, the member is billed twice.`, `Member ${memberId}, host ${hostId}`],
  });
}

/** What moving `current` (row + its tier) to tier/cadence means today. Pure. */
function planChange({ current, tier, cadence, now = new Date() }) {
  const held = normCadence(current.billing_cadence) || 'monthly';
  const price = tierPriceFor(tier, cadence);
  if (current.status === 'past_due') return { kind: 'restart', dueNowInr: price, remainingDays: 0 };
  const end = Date.parse(current.current_period_end);
  if (!(end > now.getTime() + LEAD_MS)) return { kind: 'wait', dueNowInr: 0, remainingDays: 0 };
  const startAt = Math.floor(end / 1000);
  const heldPrice = tierPriceFor(current.tier, held) || 0;
  if (cadence === held && price > heldPrice) {
    const q = quoteUpgrade({ currentPriceInr: heldPrice, newPriceInr: price, periodEndIso: current.current_period_end, now, cycleDays: cycleDays(cadence) });
    return { kind: 'upgrade', startAt, ...q };
  }
  return { kind: 'period_end', startAt, dueNowInr: 0, remainingDays: 0 };
}

/** Forget an unfinished change and stop its mandate. */
async function dropPending(row) {
  if (!row?.pending_subscription_id) return true;
  if (!(await cancelNow(row.pending_subscription_id))) return false;
  const { error } = await subs().update({ ...NO_PENDING, updated_at: new Date().toISOString() })
    .eq('id', row.id).eq('pending_subscription_id', row.pending_subscription_id);
  if (error) throw error;
  return true;
}

/**
 * Open a change: mint the subscription the member will approve and remember it on their row.
 * @returns {{subscription, change}} or {{refused}}: 'unavailable' (v3.272 not applied),
 *   'wait' (a renewal is being charged), 'scheduled' (an approved change is waiting),
 *   'settled' (the earlier checkout had been paid after all; it is applied now).
 */
async function startPlanChange({ current, tier, cadence, memberId, hostId, termsVersion, consent }) {
  if (!('pending_subscription_id' in current)) return { refused: 'unavailable' };
  if (current.pending_subscription_id && current.pending_approved_at) {
    // Its first charge failed: that change is dead, and what they want now is to pay.
    if (current.status !== 'past_due') return { refused: 'scheduled' };
    if (!(await dropPending(current))) return { refused: 'wait' };
    current = { ...current, ...NO_PENDING }; // eslint-disable-line no-param-reassign
  }
  const change = planChange({ current, tier, cadence });
  if (change.kind === 'wait') return { refused: 'wait' };

  if (current.pending_subscription_id) { // an earlier checkout: finished, or walked away from?
    let earlier = null;
    try { earlier = await razorpay.fetchSubscription(current.pending_subscription_id); } catch (e) {
      if (!GONE.test(errText(e))) return { refused: 'wait' }; // it may have been paid
    }
    if (earlier && APPROVED.includes(earlier.status)) {
      const s = await settlePlanChange({ rzpSub: earlier });
      return { refused: s.settled ? 'settled' : 'wait' };
    }
    if (!(await cancelNow(current.pending_subscription_id))) return { refused: 'wait' };
  }

  const duePaise = change.kind === 'upgrade' ? Math.round(change.dueNowInr * 100) : 0;
  const planId = await require('./membershipBillingService').ensureTierPlan(tier, cadence);
  const subscription = await razorpay.createSubscription({
    planId, cadence, startAt: change.startAt,
    ...(duePaise ? { addons: [{ item: { name: `Upgrade to ${tier.name}: ${change.remainingDays} days left`, amount: duePaise, currency: 'INR' } }] } : {}),
    notes: {
      kind: 'membership', tier_id: tier.id, host_id: hostId, member_id: memberId, cadence,
      change: change.kind, from_sub: current.razorpay_subscription_id, from_tier_id: current.tier_id,
      from_upgrade: '1', // not a new sale: see membershipCharges.isFirstCharge
      from_cadence: normCadence(current.billing_cadence) || 'monthly',
      ...(duePaise ? { due_paise: duePaise } : {}), ...(termsVersion ? { terms: termsVersion } : {}), ...(consent ? { cc: consent } : {}),
    },
  });

  // Conditional on the mandate we priced against, so a change never lands on a row that moved.
  const { data, error } = await subs().update({
    pending_subscription_id: subscription.id, pending_tier_id: tier.id, pending_cadence: cadence,
    pending_approved_at: null, updated_at: new Date().toISOString(),
  }).eq('id', current.id).eq('razorpay_subscription_id', current.razorpay_subscription_id).select('id');
  if (error || !data?.length) {
    await cancelNow(subscription.id);
    return { refused: 'unavailable' };
  }
  return { subscription, change };
}

/** The paid upfront invoice for exactly this amount, or null. */
async function upfrontInvoice(rzpSub, duePaise) {
  const invoices = await razorpay.fetchSubscriptionInvoices(rzpSub.id);
  return invoices.find((i) => i.status === 'paid' && i.payment_id && Number(i.amount) === duePaise) || null;
}

/** Apply an approved change. Idempotent. `pending` = nothing to apply yet. */
async function settlePlanChange({ rzpSub, req }) {
  const notes = rzpSub?.notes || {};
  if (notes.kind !== 'membership' || !['upgrade', 'period_end'].includes(notes.change)) return { settled: false, reason: 'not_a_change' };
  if (['cancelled', 'expired', 'completed'].includes(rzpSub.status)) {
    // Called off (another tab, a cancel, the hourly clean-up) at the very moment it was paid.
    const late = notes.change === 'upgrade' ? await upfrontInvoice(rzpSub, Number(notes.due_paise)) : null;
    if (late) {
      const { data: done } = await subs().select('id').eq('razorpay_subscription_id', rzpSub.id).limit(1);
      if (!done?.length) {
        adminAlert({
          key: `membership_upgrade_late:${rzpSub.id}`,
          subject: 'Membership upgrade paid after it was cancelled',
          lines: [`Refund payment ${late.payment_id} (₹${Number(notes.due_paise) / 100}).`, `Subscription ${rzpSub.id} was already cancelled, so the tier did not change.`, `Member ${notes.member_id}, host ${notes.host_id}`],
        });
      }
    }
    return { settled: false, reason: 'cancelled' };
  }
  if (!APPROVED.includes(rzpSub.status)) return { settled: false, pending: true };

  const { data: row, error } = await subs().select('*').eq('pending_subscription_id', rzpSub.id).maybeSingle();
  if (error) throw error; // the caller retries rather than half-applying
  const ids = { newId: rzpSub.id, memberId: notes.member_id, hostId: notes.host_id };

  let invoice = null;
  if (notes.change === 'upgrade') {
    if (!row) { // settled before, or the membership is gone
      const { data: done } = await subs().select('id, tier_id').eq('razorpay_subscription_id', rzpSub.id).maybeSingle();
      if (done) {
        await cancelReplaced(notes.from_sub, ids); // heals a crash between the move and the cancel
        return { settled: true, tierId: done.tier_id };
      }
    }
    invoice = await upfrontInvoice(rzpSub, Number(notes.due_paise));
    if (!invoice) return { settled: false, pending: true };
  }
  if (!row) {
    await cancelNow(rzpSub.id);
    adminAlert({
      key: `membership_change_orphan:${rzpSub.id}`,
      subject: 'Membership change approved, but there is no membership to change',
      lines: [`Subscription ${rzpSub.id} was cancelled.`, invoice ? `Refund payment ${invoice.payment_id}.` : 'Nothing was charged.', `Member ${notes.member_id}, host ${notes.host_id}`],
    });
    return { settled: false, reason: 'no_membership' };
  }

  const nowIso = new Date().toISOString();
  if (notes.change === 'period_end') {
    if (!row.pending_approved_at) {
      const { error: e } = await subs().update({ pending_approved_at: nowIso, cancel_at_period_end: false, updated_at: nowIso })
        .eq('id', row.id).eq('pending_subscription_id', rzpSub.id);
      if (e) throw e;
      // Undoing a cancel or changing how they pay is not a plan change, so it gets no email.
      if (notes.tier_id !== row.tier_id || normCadence(notes.cadence) !== (normCadence(row.billing_cadence) || 'monthly')) {
        membershipNotify.planChanged({
          memberId: notes.member_id, hostId: notes.host_id, fromTierId: row.tier_id, tierId: notes.tier_id,
          cadence: notes.cadence, startsOn: row.current_period_end, key: rzpSub.id,
        });
      }
    }
    // Stop the old mandate now: it would renew on the very day the new one starts.
    await cancelReplaced(notes.from_sub, ids);
    return { settled: true, tierId: notes.tier_id, startsAt: row.current_period_end };
  }

  // Upgrade. The row moves first (it is what they paid for), and only one caller wins it.
  const { data: moved, error: e } = await subs().update({
    ...NO_PENDING, tier_id: notes.tier_id, razorpay_subscription_id: rzpSub.id, status: 'active',
    billing_cadence: normCadence(notes.cadence) || 'monthly', cancel_at_period_end: false, updated_at: nowIso,
  }).eq('id', row.id).eq('pending_subscription_id', rzpSub.id).select('id');
  if (e) throw e;
  if (moved?.length) {
    if (notes.terms) { // apart from the move, so a missing column (v3.273) cannot stop it
      const { error: termsErr } = await subs().update({ terms_version: notes.terms, terms_accepted_at: nowIso }).eq('id', row.id);
      if (termsErr) console.warn(`membership terms not stored: ${termsErr.message}`);
    }
    const charge = await membershipCharges.recordUpgradeCharge({
      notes, orderId: invoice.order_id, paymentId: invoice.payment_id, amountInr: Number(notes.due_paise) / 100, subscriptionRow: row, req,
    });
    await require('./membershipBillingService').assignPass({ subId: row.id });
    await membershipCharges.annotateCharge?.(charge?.id, { cadence: notes.cadence, periodStart: nowIso, periodEnd: row.current_period_end });
    membershipNotify.newMember({ hostId: notes.host_id, memberId: notes.member_id, tierId: notes.tier_id, cadence: notes.cadence, joinKey: rzpSub.id });
    membershipNotify.planChanged({
      memberId: notes.member_id, hostId: notes.host_id, fromTierId: row.tier_id, tierId: notes.tier_id, cadence: notes.cadence,
      paidInr: Number(notes.due_paise) / 100, chargeId: charge?.id, startsOn: row.current_period_end, key: rzpSub.id,
    });
  }
  await cancelReplaced(notes.from_sub, ids);
  return { settled: true, tierId: notes.tier_id };
}

/** payment.captured for an upgrade carries only an invoice id. True when it was one of ours. */
async function settleByInvoice(invoiceId) {
  const client = await require('./razorpayConfig').getClient();
  const invoice = await client.invoices.fetch(invoiceId);
  if (!invoice?.subscription_id) return false;
  const rzpSub = await razorpay.fetchSubscription(invoice.subscription_id);
  if (rzpSub?.notes?.kind !== 'membership' || rzpSub.notes.change !== 'upgrade') return false;
  await settlePlanChange({ rzpSub });
  return true;
}

module.exports = { planChange, startPlanChange, settlePlanChange, settleByInvoice, dropPending, cancelNow, cancelReplaced, NO_PENDING };
