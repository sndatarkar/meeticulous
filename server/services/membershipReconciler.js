'use strict';
// Hourly: make our membership rows agree with Razorpay when a webhook never arrived. It only
// decides WHICH rows to look at; every effect goes through the same idempotent functions the
// webhook uses, so running it beside a live webhook is safe.
//   1. changes in flight       paid or approved -> settled; abandoned -> dropped
//   2. rows past their period  renewed -> extended; ended -> ended; failing -> past due
//   3. recent subscriptions    charged but with no membership -> membership created
const { supabaseAdmin } = require('../config/supabase');
const razorpay = require('./razorpaySubscriptions');
const razorpayConfig = require('./razorpayConfig');
const billing = require('./membershipBillingService');
const planChange = require('./membershipPlanChange');
const { hasAccessNow } = require('./community/entitlement');
const membershipNotify = require('./community/membershipNotify');
const { closedCode, SUSPENDED } = require('./hostPage');

const ABANDONED_MS = 2 * 60 * 60 * 1000;
const LOOK_BACK_DAYS = 30; // past this a lapsed row is history; access already ended at read time
const BATCH = 200; // ponytail: per run; anything over waits an hour. Page it if programmes outgrow it.
const subs = () => supabaseAdmin.from('community_membership_subscriptions');

async function latestPayment(subscriptionId) {
  const paid = (await razorpay.fetchSubscriptionInvoices(subscriptionId))
    .filter((i) => i.status === 'paid' && i.payment_id).sort((a, b) => (b.paid_at || 0) - (a.paid_at || 0));
  return paid.length ? razorpay.fetchPayment(paid[0].payment_id) : null;
}
const activate = async (rzpSub) => billing.activateFromSubscription({ rzpSub, rzpPayment: await latestPayment(rzpSub.id) });

async function reconcile() {
  const out = { checked: 0, healed: 0, dropped: 0 };
  const each = async (rows, fn) => {
    for (const r of rows || []) {
      out.checked += 1;
      // Not found = minted under another Razorpay account; leave it, access ends at read time.
      try { await fn(r); } catch (e) { console.error('membership reconcile error', r.id, e?.error?.description || e?.message); }
    }
  };

  // Missing pending_* columns (v3.272 not applied) come back as an error: nothing to do yet.
  const { data: pending } = await subs().select('*').not('pending_subscription_id', 'is', null).in('status', ['active', 'past_due']).limit(BATCH);
  await each(pending, async (row) => {
    const s = await razorpay.fetchSubscription(row.pending_subscription_id);
    if (s.status === 'active' && s.current_end) { if ((await activate(s)).activated) out.healed += 1; return; }
    if (s.status === 'authenticated') {
      // Again even when already approved: it re-checks that the replaced mandate is stopped.
      const r = await planChange.settlePlanChange({ rzpSub: s });
      if (r.settled && !row.pending_approved_at) out.healed += 1;
      return;
    }
    if (['cancelled', 'expired', 'completed'].includes(s.status)) {
      await planChange.settlePlanChange({ rzpSub: s }); // tells a human if it had been paid
      await billing.markCancelled(s);
      return;
    }
    if (s.status === 'halted' && !hasAccessNow(row)) { await billing.endLapsedMembership(row, { keepFree: true }); return; }
    if (s.status === 'created' && Date.now() - Date.parse(row.updated_at) > ABANDONED_MS) { await planChange.dropPending(row); out.dropped += 1; }
  });

  const now = Date.now();
  const { data: due, error } = await subs().select('*').not('razorpay_subscription_id', 'is', null).in('status', ['active', 'past_due'])
    .lt('current_period_end', new Date(now).toISOString()).gt('current_period_end', new Date(now - LOOK_BACK_DAYS * 864e5).toISOString()).limit(BATCH);
  if (error) throw error;
  await each(due, async (row) => {
    const s = await razorpay.fetchSubscription(row.razorpay_subscription_id);
    if (s.status === 'active' && s.current_end * 1000 > Date.parse(row.current_period_end) + 60000) { if ((await activate(s)).activated) out.healed += 1; }
    else if (['cancelled', 'completed', 'expired'].includes(s.status)) await billing.markCancelled(s);
    // Razorpay has given up and the grace is over: end it, and keep them on the free tier.
    else if (s.status === 'halted' && !hasAccessNow(row)) await billing.endLapsedMembership(row, { keepFree: true });
    else if (['halted', 'pending'].includes(s.status) && row.status === 'active') await billing.markHalted(s);
  });

  const client = await razorpayConfig.getClient();
  const recent = await client.subscriptions.all({ from: Math.floor(now / 1000) - 3 * 86400, count: 100 });
  await each((recent?.items || []).filter((s) => s.status === 'active' && s.notes?.kind === 'membership' && !s.notes.change), async (s) => {
    const { data, error: readErr } = await subs().select('id').eq('razorpay_subscription_id', s.id).limit(1);
    if (readErr) throw readErr;
    // A membership with no money recorded: the browser opened it and the charge event never came.
    const { data: paid } = data?.length
      ? await supabaseAdmin.from('membership_charges').select('id').eq('razorpay_subscription_id', s.id).limit(1) : { data: [] };
    if (!(data?.length && paid?.length) && (await activate(s)).activated) out.healed += 1;
  });
  // Renewals coming up. Told once each: the key is the period.
  const { data: soon } = await subs().select('*').not('razorpay_subscription_id', 'is', null).eq('status', 'active')
    .gt('current_period_end', new Date(now).toISOString()).lt('current_period_end', new Date(now + 7 * 864e5).toISOString()).limit(BATCH);
  for (const row of soon || []) {
    if (row.cancel_at_period_end) continue;
    const days = row.billing_cadence === 'annual' ? 7 : 3;
    if (Date.parse(row.current_period_end) - now > days * 864e5) continue;
    // A suspended host's members are asked to cancel instead (community/suspendedHostEmails.js).
    if (await closedCode({ id: row.host_id }) === SUSPENDED) continue;
    // Say what their AutoPay will really charge. If that is unknown, ask again next hour.
    const amountInr = await razorpay.mandateAmount((row.pending_approved_at && row.pending_subscription_id) || row.razorpay_subscription_id);
    if (amountInr) membershipNotify.renewalReminder(row, amountInr);
  }
  return out;
}

module.exports = { reconcile };
