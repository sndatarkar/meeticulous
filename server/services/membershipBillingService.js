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
const { planStillExists, createSubscription, fetchSubscription } = require('./razorpaySubscriptions');
const membershipNotify = require('./community/membershipNotify');
const membershipCharges = require('./membershipCharges');
const { normCadence, tierPriceFor, cycleDays } = require('../lib/membershipCadence');
const { adminAlert } = require('../utils/adminAlert');

// Lazy: the two modules use each other.
const planChange = () => require('./membershipPlanChange');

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
async function startPaidSubscription({ tier, memberId, hostId, cadence = 'monthly', termsVersion, consent }) {
  const c = normCadence(cadence) || 'monthly';
  const planId = await ensureTierPlan(tier, c);
  const sub = await createSubscription({
    planId, cadence: c,
    // cc = the cookie choice, for the sale event: the first charge arrives by webhook.
    notes: { kind: 'membership', tier_id: tier.id, host_id: hostId, member_id: memberId, cadence: c, ...(termsVersion && { terms: termsVersion }), ...(consent && { cc: consent }) },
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
  // A change that has been approved but not yet had its first full charge is not a renewal:
  // the payment here (if any) is the upgrade difference. membershipPlanChange owns that step.
  if (['upgrade', 'period_end'].includes(notes.change) && !rzpSub.current_end) {
    const r = await planChange().settlePlanChange({ rzpSub });
    return { activated: !!r.settled, reason: r.reason };
  }
  // The row this subscription was waiting on also drops the waiting. Only that one: a replay of
  // an older change must not wipe a newer one, or a cancel. (Columns from v3.272.)
  const cleared = (row) => (row?.pending_subscription_id === rzpSub.id ? { ...planChange().NO_PENDING, cancel_at_period_end: false } : {});
  const cadence = normCadence(notes.cadence) || 'monthly';
  const periodEnd = unixToIso(rzpSub.current_end)
    || new Date(Date.now() + cycleDays(cadence) * 24 * 3600 * 1000).toISOString();
  const nowIso = new Date().toISOString();

  const { data: existing, error: selErr } = await supabaseAdmin
    .from('community_membership_subscriptions').select('*')
    .eq('razorpay_subscription_id', rzpSub.id).maybeSingle();
  if (selErr) throw selErr; // let Razorpay retry rather than half-process

  // Record the money BEFORE the entitlement write, while we still hold the payment
  // entity. It is idempotent on the payment id and never throws, so it cannot cost
  // the member the access they paid for — but a charge recorded with no entitlement
  // is recoverable, where entitlement with no record is money we cannot pay out.
  const charge = await membershipCharges.recordSubscriptionCharge({ rzpSub, rzpPayment, subscriptionRow: existing });

  const subs = () => supabaseAdmin.from('community_membership_subscriptions');
  if (rzpPayment?.id && charge?.recorded) {
    await membershipCharges.annotateCharge?.(charge.id, { cadence, periodStart: unixToIso(rzpSub.current_start), periodEnd });
  }
  // A membership is confirmed once its first money is in, whichever event brings it. A change's
  // first charge is a renewal: the member has been here all along.
  const paidNow = !!rzpPayment?.id && !charge?.duplicate;
  const facts = { memberId: notes.member_id, hostId: notes.host_id, tierId: notes.tier_id, cadence, periodEnd, amountInr: Number(rzpPayment?.amount) / 100 || null };
  const confirmFirst = () => { if (paidNow && !notes.change) membershipNotify.confirmed({ ...facts, chargeId: charge?.id, joinKey: rzpSub.id }); };
  // What they agreed to at checkout, from the signed notes. Best-effort: columns from v3.273.
  const keepTerms = async (rowId) => {
    if (!notes.terms || !rowId) return;
    const { error } = await subs().update({ terms_version: notes.terms, terms_accepted_at: unixToIso(rzpSub.created_at) || nowIso }).eq('id', rowId);
    if (error) console.warn(`membership terms not stored: ${error.message}`);
  };

  const currentRow = async () => (await subs().select('*')
    .eq('member_id', notes.member_id).eq('host_id', notes.host_id).in('status', ['active', 'past_due']).maybeSingle()).data;
  // Money on a mandate that is not the member's live one. The membership must not move: stop the
  // mandate, and ask a human to refund, unless this is only a replay of a charge already booked.
  const refuseCharge = async (liveId) => {
    await planChange().cancelNow(rzpSub.id);
    if (rzpPayment?.id && !charge?.duplicate) {
      adminAlert({
        key: `membership_double_mandate:${rzpSub.id}`,
        subject: 'Membership charged twice',
        lines: [`Refund payment ${rzpPayment.id} on subscription ${rzpSub.id}.`, `The member's live subscription is ${liveId || 'none (the membership had ended)'}.`, `Member ${notes.member_id}, host ${notes.host_id}`],
      });
    }
    return { activated: false, reason: 'another mandate is live' };
  };

  if (existing && ['canceled', 'expired'].includes(existing.status)) {
    // Ended here. A replay changes nothing; only a new paid period brings it back.
    if (!(Date.parse(periodEnd) - Date.parse(existing.current_period_end) > 24 * 3600 * 1000)) return { activated: false, reason: 'ended' };
    const cur = await currentRow();
    if (cur?.razorpay_subscription_id) return refuseCharge(cur.razorpay_subscription_id);
    if (cur) await subs().update({ status: 'canceled', updated_at: nowIso }).eq('id', cur.id); // the free row gives up the slot
  }
  if (existing) {
    const { error } = await withoutCadence((row) => subs().update(row).eq('id', existing.id),
      { ...cleared(existing), status: 'active', tier_id: notes.tier_id, current_period_end: periodEnd, updated_at: nowIso, billing_cadence: cadence });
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
    } else if (paidNow && notes.change && notes.change !== 'upgrade') {
      // The new mandate's row was opened before its money arrived. An upgrade told them already.
      membershipNotify.renewed({ ...facts, startedAt: existing.started_at, renewalKey: `${rzpSub.id}:${periodEnd.slice(0, 10)}` });
    } else confirmFirst();
  } else {
    const { error } = await withoutCadence((row) => subs().insert(row), {
      member_id: notes.member_id, host_id: notes.host_id, tier_id: notes.tier_id,
      status: 'active', razorpay_subscription_id: rzpSub.id, current_period_end: periodEnd,
      billing_cadence: cadence,
    });
    let alreadyAnnounced = false;
    let moving = null; // the row this subscription takes over
    // A free-tier row for the same (member,host) blocks the partial unique index. Upgrade it:
    // flip the existing current row onto this paid subscription.
    if (error) {
      if (error.code === '23505') {
        // Or Razorpay's 'activated' and 'charged' arrived together and the other one won:
        // then the row already carries this subscription and the host has been told.
        const { data: own } = await subs().select('id').eq('razorpay_subscription_id', rzpSub.id).maybeSingle();
        alreadyAnnounced = !!own;
        // Or another live mandate holds the slot: this one was replaced and should have been
        // cancelled, or two checkouts were both paid.
        const cur = own ? null : await currentRow();
        const heldBy = cur?.razorpay_subscription_id;
        const expected = cur?.pending_subscription_id === rzpSub.id || heldBy === notes.from_sub;
        if (heldBy && heldBy !== rzpSub.id && !expected) return refuseCharge(heldBy);
        // "Pay now" after a failed renewal, but the old mandate's retry got there first.
        if (notes.change === 'restart' && cur?.status === 'active' && Date.parse(cur.current_period_end) > Date.now()) {
          const r = await refuseCharge(heldBy);
          await subs().update(planChange().NO_PENDING).eq('id', cur.id).eq('pending_subscription_id', rzpSub.id);
          return r;
        }
        moving = cur;
        const { error: upErr } = await withoutCadence(
          (row) => subs().update(row)
            .eq('member_id', notes.member_id).eq('host_id', notes.host_id).in('status', ['active', 'past_due']),
          { ...cleared(moving), tier_id: notes.tier_id, status: 'active', razorpay_subscription_id: rzpSub.id, current_period_end: periodEnd, updated_at: nowIso, billing_cadence: cadence },
        );
        if (upErr) throw upErr;
      } else throw error;
    }
    if (notes.change) await planChange().cancelReplaced(notes.from_sub, { newId: rzpSub.id, memberId: notes.member_id, hostId: notes.host_id });
    const { data: row } = await subs().select('id').eq('razorpay_subscription_id', rzpSub.id).maybeSingle();
    await assignPass({ hostId: notes.host_id, memberId: notes.member_id, subId: row?.id });
    await keepTerms(row?.id);
    if (notes.change) {
      if (paidNow) membershipNotify.renewed({ ...facts, startedAt: moving?.started_at, renewalKey: `${rzpSub.id}:${periodEnd.slice(0, 10)}` });
    } else {
      if (!alreadyAnnounced) membershipNotify.newMember({ // first paid activation = new member
        hostId: notes.host_id, memberId: notes.member_id, tierId: notes.tier_id, cadence, joinKey: rzpSub.id,
      });
      confirmFirst();
    }
  }
  return { activated: true };
}

// subscription.pending (a renewal charge failed, Razorpay is retrying) and
// subscription.halted (retries exhausted) → past_due + tell the member. past_due keeps
// access only until current_period_end + MEMBERSHIP_GRACE_DAYS (entitlement.hasAccessNow);
// a successful retry fires subscription.charged, which sets active + a new period end.
async function markHalted(rzpSub) {
  // Events can arrive late. If the charge has since gone through, past_due would be wrong and
  // the member would be asked to pay again.
  try {
    if ((await fetchSubscription(rzpSub.id))?.status === 'active') return;
  } catch (_) { /* cannot tell: believe the event */ }
  await supabaseAdmin.from('community_membership_subscriptions')
    .update({ status: 'past_due', updated_at: new Date().toISOString() })
    .eq('razorpay_subscription_id', rzpSub.id);
  // The first charge of a scheduled change failed: same grace, still on the old tier. (Before
  // v3.272 the column is missing; the error is ignored, as no change can exist.)
  await supabaseAdmin.from('community_membership_subscriptions')
    .update({ status: 'past_due', updated_at: new Date().toISOString() })
    .eq('pending_subscription_id', rzpSub.id);
  membershipNotify.paymentFailed({ memberId: rzpSub?.notes?.member_id, rzpSub });
}

// Everything that could still charge for this row, stopped. Throws if anything may be alive, so
// the caller never closes a membership that keeps billing.
async function stopMandates(row) {
  if (!(await planChange().dropPending(row))) throw new Error('could not cancel the scheduled change at Razorpay');
  if (!(await planChange().cancelNow(row.razorpay_subscription_id))) throw new Error('could not cancel at Razorpay');
}

// Paid access is over. Close the row, then keep them as a free member if the host has a free
// tier. Leaving on purpose from a free tier never comes through here.
async function endMembership(row) {
  let freeTierName = null;
  const { error } = await supabaseAdmin.from('community_membership_subscriptions')
    .update({ status: 'canceled', updated_at: new Date().toISOString() }).eq('id', row.id);
  if (error) throw error;
  try {
    const { data: program } = await supabaseAdmin.from('community_membership_programs').select('id').eq('host_id', row.host_id).eq('status', 'live').maybeSingle();
    const { data: free } = program ? await supabaseAdmin.from('community_membership_tiers').select('id, name')
      .eq('program_id', program.id).eq('type', 'free').eq('status', 'live').maybeSingle() : { data: null };
    if (free) {
      const { error: insErr } = await supabaseAdmin.from('community_membership_subscriptions').insert({ member_id: row.member_id, host_id: row.host_id, tier_id: free.id, status: 'active' });
      if (!insErr) freeTierName = free.name;
    }
  } catch (e) { console.warn(`membership free fallback skipped: ${e?.message}`); }
  membershipNotify.ended({ memberId: row.member_id, hostId: row.host_id, tierId: row.tier_id, freeTierName, key: `${row.id}:${String(row.current_period_end).slice(0, 10)}` });
}

// One email per cancel. The day is in the key because they can undo it and cancel again.
const tellCancelled = (row) => membershipNotify.cancelled({
  memberId: row.member_id, hostId: row.host_id, tierId: row.tier_id, endsOn: row.current_period_end,
  key: `${row.id}:${String(row.current_period_end).slice(0, 10)}:${new Date().toISOString().slice(0, 10)}`,
});

// The money behind the current period was given back, so no paid days are owed.
// Looked up both ways, because a charge that arrived before its membership row has no link to
// it. An upgrade difference is not the period: refunding one keeps the membership.
async function lastChargeRefunded(row) {
  const last = async (col, val) => (await supabaseAdmin.from('membership_charges').select('payment_status')
    .eq(col, val).eq('kind', 'subscription').order('paid_at', { ascending: false }).limit(1).maybeSingle()).data;
  const found = await Promise.all([last('subscription_row_id', row.id), last('razorpay_subscription_id', row.razorpay_subscription_id)]);
  return found.some((c) => c?.payment_status === 'refunded');
}

// subscription.cancelled. Fires at the period end for an ordinary cancel, but also when a
// mandate is stopped early (replaced by a change, or cancelled in Razorpay or a UPI app).
// Days already paid for are kept either way; only a refund takes them away.
async function markCancelled(rzpSub) {
  const subs = () => supabaseAdmin.from('community_membership_subscriptions');
  const live = ['active', 'past_due'];
  const { data: row, error } = await subs().select('*').eq('razorpay_subscription_id', rzpSub.id).in('status', live).maybeSingle();
  if (error) throw error;
  if (row) {
    if (row.pending_approved_at) return; // the approved change takes over at the period end
    if (Date.parse(row.current_period_end) > Date.now() && !(await lastChargeRefunded(row))) {
      const { error: e } = await subs().update({ cancel_at_period_end: true, updated_at: new Date().toISOString() }).eq('id', row.id);
      if (e) throw e;
      if (!row.cancel_at_period_end) tellCancelled(row); // stopped in Razorpay or a UPI app
      return;
    }
    await endMembership(row);
    return;
  }
  // A scheduled change was called off: its old mandate is already stopped, so nothing renews.
  const { data: waiting } = await subs().select('*').eq('pending_subscription_id', rzpSub.id).in('status', live).maybeSingle();
  if (!waiting) return;
  const { error: e } = await subs().update({
    ...planChange().NO_PENDING, ...(waiting.pending_approved_at ? { cancel_at_period_end: true } : {}), updated_at: new Date().toISOString(),
  }).eq('id', waiting.id);
  if (e) throw e;
}

// Rejoin after a lapse (renewal failed, grace over): the old row still holds the
// (member, host) slot and its Razorpay subscription may still be retrying. Cancel it
// immediately (same call the upgrade path uses), then close the row, so a new
// subscription never bills alongside the old one. A cancel failure throws before the
// row is touched and the caller must not start anything new.
// keepFree: the hourly check ends it for good, so they fall back to the free tier; a rejoin
// does not, because the new membership is about to take the slot.
async function endLapsedMembership(row, { keepFree = false } = {}) {
  await stopMandates(row);
  if (keepFree) { await endMembership(row); return; }
  const { error } = await supabaseAdmin.from('community_membership_subscriptions')
    .update({ status: 'canceled', updated_at: new Date().toISOString() })
    .eq('id', row.id);
  if (error) throw error;
}

// Member cancels. Default: no more charges, access to the end of the paid period.
// now: access ends at once, no automatic refund. A failed renewal has no paid days left, so
// cancelling it is always "now". Resume = a new mandate (membershipPlanChange).
async function cancelForMember({ memberId, hostId, now = false }) {
  const { data: sub } = await supabaseAdmin
    .from('community_membership_subscriptions')
    .select('*')
    .eq('member_id', memberId).eq('host_id', hostId).in('status', ['active', 'past_due']).maybeSingle();
  if (!sub) return { canceled: false, reason: 'no active membership' };
  if (sub.razorpay_subscription_id) {
    // Stopped at Razorpay now, not "at cycle end": that is refused before a subscription's first
    // full charge (right after an upgrade). The paid days are ours to keep, by current_period_end;
    // the hourly check closes the row when they run out.
    await stopMandates(sub);
    if (now || sub.status === 'past_due') {
      await endMembership(sub);
      return { canceled: true, ended: true };
    }
    // Access runs to the period end; the pass shows "Cancels on …" until then.
    const { error } = await supabaseAdmin.from('community_membership_subscriptions')
      .update({ cancel_at_period_end: true, updated_at: new Date().toISOString() }).eq('id', sub.id);
    if (error) console.warn(`cancel_at_period_end not stored: ${error.message}`);
    if (!sub.cancel_at_period_end) tellCancelled(sub);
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
  const [col, val] = charge?.subscription_row_id
    ? ['id', charge.subscription_row_id] : ['razorpay_subscription_id', charge?.razorpay_subscription_id];
  if (!val) return { canceled: false, reason: 'no membership linked to the charge' };
  const { data: sub, error } = await supabaseAdmin.from('community_membership_subscriptions')
    .select('*').eq(col, val).maybeSingle();
  if (error) throw error;
  if (!sub || !['active', 'past_due'].includes(sub.status)) return { canceled: false, reason: 'already ended' };
  await stopMandates(sub);
  await endMembership(sub);
  return { canceled: true, subscriptionId: sub.razorpay_subscription_id || null };
}

module.exports = {
  ensureTierPlan, assignPass, endMembership, startPaidSubscription, activateFromSubscription, markHalted, markPending: markHalted, markCancelled, cancelForMember,
  cancelForRefund, endLapsedMembership,
};
