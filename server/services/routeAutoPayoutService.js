/**
 * routeAutoPayoutService.js — Razorpay Route Phase 2: automatic host payout.
 *
 * On booking capture we create a payment-linked HELD transfer of the host's
 * vendor_amount to their Route linked account, held until the service is over + a
 * buffer. It is later RELEASED (customer marks complete → instant, or Razorpay
 * auto-releases at on_hold_until) or REVERSED (refund / cancel / dispute). This
 * file owns creating the held transfer; release/reversal live in later slices.
 *
 * One rail, several sources (payoutSources.js): bookings, and — behind the
 * route_sale_payouts flag — product / course / membership sales. Every function
 * takes a `source` key; the original booking-named exports are thin wrappers with
 * source='booking', so booking callers are unchanged.
 *
 * Guardrails:
 *   • DORMANT while fee_only_mode is true (the safe default). No transfer created.
 *   • Only fires when the host has an ACTIVATED linked account; otherwise the money
 *     stays owed (tracked via bookings.vendor_amount) and the host is nudged to
 *     finish KYC — nothing is lost.
 *   • Idempotent — a booking that already has a transfer id is skipped.
 *   • Never throws to its caller — the capture hook is fire-and-forget; a transfer
 *     failure must never break (or delay) payment finalisation.
 *   • Schema-fallback — the v3.99 columns may not be applied yet; a missing column
 *     degrades to a logged no-op on the bookkeeping write, never a crash. A SALE
 *     whose v3.248 columns are missing is never transferred (see claimTransfer).
 */
'use strict';

const razorpayConfig = require('./razorpayConfig');
const { supabaseAdmin } = require('../config/supabase');
const { post } = require('./ledger/postingService');
const { formatInr } = require('../utils/bookingEmailExtras');
const { payoutEntry } = require('./ledger/journalTemplates');
const { securityLog } = require('../utils/logger');
const { isDemoPayment } = require('../lib/demoPayment');
const { SOURCES, SALE_FLAG, getSource } = require('./payoutSources');
const { PAYOUT_DUE_COLS, keepsPayout, hostPayoutDue, withPayoutDue } = require('../lib/hostPayoutDue');

const toPaise = (rupees) => Math.round(Number(rupees) * 100);
const HOLD_BUFFER_MS = 24 * 60 * 60 * 1000; // +24h after the service ends
// Razorpay lets you CREATE a transfer under ₹1 but refuses to REVERSE one
// ("amount must be atleast INR 1.00"). A sub-₹1 held transfer would therefore be
// un-reversible on cancel/dispute and auto-release anyway. So we don't create one
// below ₹1 — that payout just stays owed (accrues) instead.
const MIN_TRANSFER_RUPEES = 1;
const SKIP_SETTLE = new Set(['cancelled', 'not_eligible']);

const isMissingColumn = (err) => {
  const msg = (err?.message || err?.details || '').toLowerCase();
  return err?.code === '42703' || /column .* does not exist|could not find the .* column/.test(msg);
};

// The host's activated Route linked account id (set by routeAccountService onboarding).
async function getLinkedAccountId(hostId) {
  const { data } = await supabaseAdmin
    .from('kyc_submissions').select('razorpay_account_id').eq('user_id', hostId).maybeSingle();
  return data?.razorpay_account_id || null;
}

// Unix seconds at which Razorpay auto-releases the hold: service end + 24h,
// never in the past (Razorpay rejects a non-future on_hold_until).
async function computeHoldUntil(booking) {
  const startMs = new Date(booking.scheduled_at).getTime();
  let durationMin = Number(booking.services?.duration);
  if (!Number.isFinite(durationMin)) {
    const { data: svc } = await supabaseAdmin
      .from('services').select('duration').eq('id', booking.service_id).maybeSingle();
    durationMin = Number(svc?.duration) || 0;
  }
  const endMs = (Number.isFinite(startMs) ? startMs : Date.now()) + durationMin * 60000;
  const holdMs = Math.max(endMs + HOLD_BUFFER_MS, Date.now() + 60 * 60 * 1000); // ≥ +1h
  return Math.floor(holdMs / 1000);
}

// Sales have no completion step: hold until paidAt + settlement_clearing_days, the
// same moment settlementService matures them. Never in the past (≥ +1h), as above.
async function computeSaleHoldUntil(source, row) {
  const { clearingDays } = await require('./platformConfig').getConfig();
  const days = Number.isFinite(Number(clearingDays)) ? Number(clearingDays) : 7;
  const paidMs = new Date(row[getSource(source).paidAt]).getTime();
  const base = Number.isFinite(paidMs) ? paidMs : Date.now();
  return Math.floor(Math.max(base + days * 86400000, Date.now() + 60 * 60 * 1000) / 1000);
}

const holdUntilFor = (source, row) =>
  (getSource(source).sale ? computeSaleHoldUntil(source, row) : computeHoldUntil(row));

// Patch a row's transfer bookkeeping, swallowing a missing-column error.
async function patchRow(source, id, patch) {
  const { error } = await supabaseAdmin
    .from(getSource(source).table).update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id);
  if (error) {
    if (isMissingColumn(error)) { securityLog('route_auto_payout_schema_fallback', { source, id }); return; }
    throw error;
  }
}

// ── Double-transfer guard (ASH-35 S2-4) ─────────────────────────────────────
// Three paths call createHeldTransferForBooking: the fire-and-forget capture hook,
// the payout reconciler cron and the admin "reconcile" button. An in-memory
// razorpay_transfer_id check could not stop two of them racing, and a transfer
// that succeeded but failed to save was retried as a brand-new transfer. So:
//   1. claimTransfer — one atomic conditional UPDATE: only the caller that flips
//      transfer_status to 'creating' (on a row with no transfer id) proceeds.
//   2. findExistingTransfer — before creating, ask Razorpay for transfers already
//      on this payment tagged with this row, and ADOPT one instead of
//      creating a second (heals a crash between "Razorpay said yes" and our save).
// A claim left 'creating' by a crashed process goes stale after CLAIM_STALE_MS and
// can be re-claimed; step 2 makes that re-claim safe. Staleness is judged on
// transfer_last_attempt_at, which ONLY this claim writes: updated_at moves on any
// booking edit, so a crashed claim on a busy booking would never go stale.
const CLAIM_STALE_MS = 10 * 60 * 1000;

async function claimTransfer(source, id) {
  const now = new Date().toISOString();
  const staleIso = new Date(Date.now() - CLAIM_STALE_MS).toISOString();
  const { data, error } = await supabaseAdmin
    .from(getSource(source).table)
    .update({ transfer_status: 'creating', transfer_last_attempt_at: now, updated_at: now })
    .eq('id', id)
    .is('razorpay_transfer_id', null)
    .or(`transfer_status.is.null,transfer_status.neq.creating,transfer_last_attempt_at.lt."${staleIso}"`)
    .select('id');
  if (error) {
    // Pre-v3.99/v3.116 DB: no columns to claim on → old behaviour (schema fallback).
    // The double-transfer guard is OFF in this state, so leave a trace. A SALE
    // without its v3.248 columns is never transferred: no claim means no guard, and
    // nothing could record the transfer id afterwards.
    if (isMissingColumn(error)) {
      securityLog('route_auto_payout_claim_schema_fallback', { source, id });
      return !getSource(source).sale;
    }
    throw error;
  }
  return (data || []).length > 0;
}

// Transfers made before source notes existed carry only notes.booking_id; still adopt them.
const transferIsFor = (t, source, id) =>
  (t?.notes?.source === source && String(t?.notes?.source_id) === String(id))
  || (source === 'booking' && String(t?.notes?.booking_id) === String(id));

async function findExistingTransfer(razorpay, paymentId, source, id) {
  const resp = await razorpay.payments.fetchTransfer(paymentId);
  return (resp?.items || []).find((t) =>
    transferIsFor(t, source, id) && !['failed', 'reversed'].includes(t?.status)) || null;
}

function transferNotes(source, row) {
  const notes = { source, source_id: String(row.id), host_id: String(row.host_id) };
  if (source === 'booking') notes.booking_id = String(row.id); // old adopt path + support lookups
  return notes;
}

/**
 * Create a held Route transfer for a freshly-paid row of any source. NOT flag-gated:
 * sale callers go through createHeldTransferForSale, which is.
 * @param {string} source  key in payoutSources.SOURCES
 * @param {object} row     the paid row (id, host_id; bookings also scheduled_at, service_id;
 *                         sales their paidAt column).
 * @param {object} opts    { paymentId, vendorAmount }
 * @returns {Promise<{ ok, transferId?, status?, onHoldUntil?, skipped?, error? }>}
 */
async function createHeldTransfer(source, row, { paymentId, vendorAmount } = {}) {
  getSource(source); // an unknown source is a programming error: throw to the caller
  let transferId = null; // set once Razorpay has a transfer for this row
  let claimed = false;   // only the claim holder may write transfer_status
  try {
    if (!row?.id) return { ok: false, skipped: 'no_booking' };
    if (row.razorpay_transfer_id) return { ok: true, transferId: row.razorpay_transfer_id, skipped: 'already_transferred' };
    const amount = Number(vendorAmount);
    if (!(amount > 0)) return { ok: false, skipped: 'no_payout_due' };
    // Below Razorpay's ₹1 reversal floor → don't hold a payout we couldn't reverse.
    if (amount < MIN_TRANSFER_RUPEES) return { ok: false, skipped: 'below_min_transfer' };
    if (!paymentId) return { ok: false, skipped: 'no_payment_id' };
    // Seeded demo money never went through Razorpay: never owed, never moved.
    if (isDemoPayment(paymentId)) return { ok: false, skipped: 'demo_payment' };

    if (await require('./paidMode').feeOnlyForHost(row.host_id)) return { ok: false, skipped: 'fee_only_mode' };
    if (!(await razorpayConfig.isConfigured())) return { ok: false, skipped: 'razorpay_unconfigured' };

    // No linked account → money stays owed (host nudged to finish KYC). Not an error.
    const account = await getLinkedAccountId(row.host_id);
    if (!account) return { ok: false, skipped: 'no_linked_account' };

    // Another caller is creating this transfer right now → stand down.
    if (!(await claimTransfer(source, row.id))) return { ok: false, skipped: 'claimed_elsewhere' };
    claimed = true;

    const razorpay = await razorpayConfig.getClient();
    let t = await findExistingTransfer(razorpay, paymentId, source, row.id);
    const adopted = Boolean(t);
    let onHoldUntil;
    if (adopted) {
      transferId = t.id; // exists at Razorpay: a failure below must not mark it 'failed'
      securityLog('route_auto_payout_adopted', { source, id: row.id, transferId: t.id });
      // A webhook for this transfer may have been dropped while no row held its
      // id, so the SETTLEMENT journal and host notice may never have run. Adopt as
      // 'pending' with a hold time: the reconciler then finalizes it once.
      onHoldUntil = t.on_hold_until || await holdUntilFor(source, row);
    } else {
      onHoldUntil = await holdUntilFor(source, row);
      const result = await razorpay.payments.transfer(paymentId, {
        transfers: [{
          account, amount: toPaise(amount), currency: 'INR',
          on_hold: true, on_hold_until: onHoldUntil,
          notes: transferNotes(source, row),
        }],
      });
      t = result?.items?.[0] || result;
    }
    transferId = t?.id || null;
    if (!transferId) throw new Error('Razorpay transfer returned no id');

    // partially_reversed stays as is: finalizing it would settle the full amount.
    const status = adopted && t.status !== 'partially_reversed' ? 'pending' : (t?.status || 'pending');
    await patchRow(source, row.id, {
      razorpay_transfer_id: transferId,
      transfer_status: status,
      transfer_error: null,
      transfer_hold_until: onHoldUntil ? new Date(onHoldUntil * 1000).toISOString() : null,
    });
    return { ok: true, transferId, status, onHoldUntil };
  } catch (err) {
    const reason = err?.error?.description || err?.message || 'unknown error';
    securityLog('route_auto_payout_error', { source, id: row?.id, transferId, reason });
    // The transfer EXISTS at Razorpay but we failed to save it: never mark it
    // 'failed' (that invites a retry). Leave the 'creating' claim; once it goes
    // stale the next run re-claims and findExistingTransfer adopts this transfer.
    if (transferId) return { ok: false, transferId, error: reason };
    // Failed BEFORE claiming: another caller may hold a live claim, so don't
    // overwrite its status. Only our own claim is released (→ 'failed', retryable).
    if (!claimed) return { ok: false, error: reason };
    try { await patchRow(source, row.id, { transfer_status: 'failed', transfer_error: reason.slice(0, 500) }); } catch (_) { /* logged */ }
    return { ok: false, error: reason };
  }
}
const createHeldTransferForBooking = (booking, opts) => createHeldTransfer('booking', booking, opts);

// Fail-closed in featureFlags: a missing row or read error reads OFF.
const isSaleRailEnabled = () => require('./featureFlags').isFeatureEnabled(SALE_FLAG);

/**
 * THE entry point for the product / course / membership capture hooks. The same
 * gates as a booking (₹1 floor, demo money, fee-only, linked account, atomic claim,
 * adopt-existing) plus the route_sale_payouts flag. Never throws; fire-and-forget safe.
 * @param {'product'|'course'|'membership'} source
 * @param {object} row   the paid sale row (id, host_id, payment_status, its paidAt column)
 * @param {object} opts  { paymentId, vendorAmount }
 */
async function createHeldTransferForSale(source, row, opts = {}) {
  try {
    if (!SOURCES[source]?.sale) return { ok: false, skipped: 'not_a_sale_source' };
    if (!(await isSaleRailEnabled())) return { ok: false, skipped: 'flag_off' };
    if (row?.payment_status && row.payment_status !== 'paid') return { ok: false, skipped: 'not_paid' };
    if (SKIP_SETTLE.has(row?.settlement_status)) return { ok: false, skipped: 'not_eligible' };
    return await createHeldTransfer(source, row, opts);
  } catch (err) {
    securityLog('route_auto_payout_error', { source, id: row?.id, reason: err?.message });
    return { ok: false, error: err?.message || 'unknown error' };
  }
}

// Post the SETTLEMENT ledger entry (relieve Vendor Payables → Bank) and mark the
// row's transfer released. Idempotent on (SETTLEMENT, row.id) + the
// transfer_status guard, so calling from release AND the webhook settles once.
// A source with no ledgerSourceType (sales, until their surface wires one) posts
// no journal entry; the release is still recorded. Neither does one whose capture
// entry is missing (captureBooked) — the ledger reconciler catches that up.
// True when the row's capture entry (src.captureSourceType) is on the books, so its
// Vendor Payables credit exists for the SETTLEMENT to relieve. A source without one
// (bookings: ORDER_PAYMENT is part of capture itself) is always true. A miss or a
// read error defers the SETTLEMENT: ledgerReconciler posts both legs later.
async function captureBooked(src, id) {
  if (!src.captureSourceType) return true;
  const { data, error } = await supabaseAdmin.from('journal_entries').select('id')
    .eq('source_type', src.captureSourceType).eq('source_id', id).maybeSingle();
  if (data && !error) return true;
  securityLog('route_settlement_ledger_deferred', { source: src.key, id, reason: error?.message || 'no_capture_entry' });
  return false;
}

// ₹ this row pays the host. Only a booking can be cut down by a guest cancellation.
const amountDue = (source, row) => (getSource(source).sale ? Number(row.vendor_amount) || 0 : hostPayoutDue(row));

async function finalizeReleased(source, booking, createdBy = null) {
  const src = getSource(source);
  const amount = amountDue(source, booking);
  if (amount > 0 && src.ledgerSourceType && await captureBooked(src, booking.id)) {
    await post({
      sourceType: src.ledgerSourceType, sourceId: booking.id,
      journalDate: new Date().toISOString().slice(0, 10), createdBy,
      template: payoutEntry({ host_id: booking.host_id, amount, reference: booking.razorpay_transfer_id }),
    });
  }
  await patchRow(source, booking.id, {
    transfer_status: 'processed', transfer_released_at: new Date().toISOString(), transfer_error: null,
  });
  // Tell the host their money actually moved — the real settlement event was
  // previously silent (the loud "Payout paid" was the unverified manual one), so a
  // paid host had no confirmation. Fire-and-forget; never breaks finalisation.
  if (amount > 0 && booking.host_id) {
    require('../utils/inAppNotify').inAppNotify({
      userId: booking.host_id, role: 'host', type: 'PAYOUT_UPDATE',
      title: `Payout sent: ${formatInr(amount, { decimals: 2 })}`,
      body: 'Your earnings are on the way to your bank account.',
      link: '/dashboard/payments/payouts',
    });
    // Email the host too (deduped once per booking; fire-and-forget). Booking-only:
    // the dedupe flag lives on bookings and no sale template exists yet.
    if (!src.sale) require('./payoutEmails').sendPayoutSent(withPayoutDue(booking), amount).catch(() => {});
  }
}
const finalizeReleasedTransfer = (booking, createdBy = null) => finalizeReleased('booking', booking, createdBy);

/**
 * Release a row's held transfer NOW (host is paid). Called when the CUSTOMER
 * confirms the booking is complete. No-op if there's no held transfer.
 */
async function releaseHeld(source, booking, { createdBy = null } = {}) {
  try {
    if (!booking?.razorpay_transfer_id) return { ok: false, skipped: 'no_transfer' };
    if (booking.transfer_status === 'processed') return { ok: true, skipped: 'already_released' };
    if (booking.transfer_status === 'reversed') return { ok: false, skipped: 'reversed' };

    const razorpay = await razorpayConfig.getClient();
    await razorpay.transfers.edit(booking.razorpay_transfer_id, { on_hold: false });
    await finalizeReleased(source, booking, createdBy);
    return { ok: true, released: true };
  } catch (err) {
    const reason = err?.error?.description || err?.message || 'unknown error';
    securityLog('route_auto_payout_release_error', { source, id: booking?.id, reason });
    return { ok: false, error: reason };
  }
}
const releaseHeldTransfer = (booking, opts) => releaseHeld('booking', booking, opts);

/**
 * Reverse a row's held transfer so the host is NOT paid — used on refund,
 * cancellation, a customer "report a problem", or a payment dispute. Safe while
 * the transfer is held (the normal case, before the +24h release); a reversal of
 * an already-released transfer is attempted too but may be outside Razorpay's
 * window (recorded as an error for follow-up).
 * @returns {Promise<{ ok, reversed?, skipped?, error? }>}
 */
async function reverseHeld(source, booking, { reason = 'reversed' } = {}) {
  try {
    if (!booking?.razorpay_transfer_id) return { ok: false, skipped: 'no_transfer' };
    if (booking.transfer_status === 'reversed') return { ok: true, skipped: 'already_reversed' };

    const razorpay = await razorpayConfig.getClient();
    // Already cut down after a guest cancellation: name what is left to take back.
    const params = {};
    if (!getSource(source).sale && keepsPayout(booking)) {
      params.amount = leftOnTransfer(await razorpay.transfers.fetch(booking.razorpay_transfer_id));
    }
    await razorpay.transfers.reverse(booking.razorpay_transfer_id, params);
    await patchRow(source, booking.id, { transfer_status: 'reversed', transfer_error: reason.slice(0, 500) });
    // Tell the host their earning was reversed (deduped once per booking; booking-only, see finalize).
    if (!getSource(source).sale) require('./payoutEmails').sendEarningReversed(withPayoutDue(booking)).catch(() => {});
    return { ok: true, reversed: true };
  } catch (err) {
    const msg = err?.error?.description || err?.message || 'unknown error';
    securityLog('route_auto_payout_reverse_error', { source, id: booking?.id, reason: msg });
    // Record the attempt so an admin can reconcile a transfer we couldn't reverse.
    try { await patchRow(source, booking.id, { transfer_error: `reverse failed: ${msg}`.slice(0, 500) }); } catch (_) { /* logged */ }
    return { ok: false, error: msg };
  }
}
const reverseHeldTransfer = (booking, opts) => reverseHeld('booking', booking, opts);

const leftOnTransfer = (t) => (Number(t?.amount) || 0) - (Number(t?.amount_reversed) || 0); // paise

/**
 * Cut a booking's held transfer down to what the host is due after a guest cancellation.
 * Takes back only what Razorpay still holds above that amount, so repeating it is safe
 * (one at a time). The transfer stays held and pays out on its normal date. A failure is
 * alerted and retried by the payout reconciler before it lifts the hold.
 * @param {object} booking    the cancelled row, with PAYOUT_DUE_COLS
 * @param {object} [transfer] the Razorpay transfer, if the caller just fetched it
 * @returns {Promise<{ ok, reversed?, skipped?, error? }>}
 */
async function trimHeldTransfer(booking, transfer = null) {
  if (!booking?.razorpay_transfer_id) return { ok: false, skipped: 'no_transfer' };
  if (booking.transfer_status === 'reversed') return { ok: true, skipped: 'already_reversed' };
  try {
    const razorpay = await razorpayConfig.getClient();
    const t = transfer || await razorpay.transfers.fetch(booking.razorpay_transfer_id);
    const excess = leftOnTransfer(t) - toPaise(hostPayoutDue(booking));
    if (!(excess > 0)) return { ok: true, skipped: 'nothing_to_reverse' };
    await razorpay.transfers.reverse(booking.razorpay_transfer_id, { amount: excess });
    return { ok: true, reversed: true };
  } catch (err) {
    const msg = err?.error?.description || err?.message || 'unknown error';
    securityLog('route_auto_payout_trim_error', { id: booking.id, reason: msg });
    try { await patchRow('booking', booking.id, { transfer_error: `part reversal failed: ${msg}`.slice(0, 500) }); } catch (_) { /* logged */ }
    require('../utils/adminAlert').adminAlert({
      key: `payout_trim:${booking.id}`,
      subject: `Late cancellation — held payout could not be reduced (${booking.id})`,
      lines: [
        `Transfer: ${booking.razorpay_transfer_id}`,
        `It should pay the host ${formatInr(hostPayoutDue(booking), { decimals: 2 })} and still holds more.`,
        `Reason: ${msg}`,
        'Reverse the excess in the Razorpay dashboard before the hold ends.',
      ],
    });
    return { ok: false, error: msg };
  }
}

// Find the one row, across every source, whose `column` equals `value`. `preferred`
// (a transfer's notes.source) is tried first; bookings lead otherwise, as the common
// case. A table without the column yet (v3.248 not applied) is skipped.
// ponytail: up to 4 point reads on a miss; fine at webhook / refund volume.
async function findRowBy(column, value, preferred = null) {
  const keys = Object.keys(SOURCES);
  const order = SOURCES[preferred] ? [preferred, ...keys.filter((k) => k !== preferred)] : keys;
  for (const source of order) {
    const { data, error } = await supabaseAdmin
      .from(SOURCES[source].table).select('*').eq(column, value).maybeSingle();
    if (error) {
      if (!isMissingColumn(error)) securityLog('route_find_row_error', { source, column, reason: error.message });
      continue;
    }
    if (data) return { source, row: data };
  }
  return null;
}

// The source a transfer entity says it belongs to (the notes we wrote at creation).
// Pre-source transfers only carry notes.booking_id, so they are bookings.
function sourceFromNotes(t) {
  const n = t?.notes || {};
  if (SOURCES[n.source]) return n.source;
  return n.booking_id ? 'booking' : null;
}

// Reverse the held transfer for the row (any source) paid by razorpay_payment_id
// (used by refund / dispute webhooks that carry a payment, not a booking).
async function reverseByPaymentId(paymentId, reason) {
  const hit = paymentId ? await findRowBy('razorpay_payment_id', paymentId) : null;
  if (!hit || !hit.row.razorpay_transfer_id) return { ok: false, skipped: 'no_held_transfer' };
  return reverseHeld(hit.source, hit.row, { reason });
}

// In-app "money reached your bank" — the settlement leg was previously silent.
// sendPayoutSent (release) said "on its way"; this is the actual arrival.
function notifySettled(source, booking) {
  const amt = amountDue(source, booking);
  require('../utils/inAppNotify').inAppNotify({
    userId: booking.host_id, role: 'host', type: 'PAYOUT_UPDATE',
    title: amt > 0 ? `Settled to your bank: ${formatInr(amt, { decimals: 2 })}` : 'Payout settled to your bank',
    body: 'Your earnings have reached your bank account.',
    link: '/dashboard/payments/payouts',
  });
}

/**
 * Record a Razorpay transfer's SETTLEMENT (linked-account balance -> host's bank) onto
 * its row. Idempotent; stamps transfer_settled_at exactly once (atomic first-writer)
 * on the 'settled' transition and notifies the host then. Schema-fallback (v3.124).
 * @param {object} t  a Razorpay transfer entity (id, settlement_status, recipient_settlement_id, notes)
 * ponytail: no new "settled" email — the release email already told the host it was
 * on its way; the in-app confirmation + UI badge close the loop without a new template.
 */
async function applyTransferSettlement(t) {
  if (!t?.id) return { skipped: 'no_id' };
  const status = t.settlement_status || null;   // 'pending' | 'on_hold' | 'settled'
  // Notes name the table; a transfer without notes is looked up, else taken as a booking.
  const source = sourceFromNotes(t) || (await findRowBy('razorpay_transfer_id', t.id))?.source || 'booking';
  const { table } = getSource(source);
  const { error } = await supabaseAdmin.from(table).update({
    transfer_settlement_status: status,
    recipient_settlement_id: t.recipient_settlement_id || null,
    updated_at: new Date().toISOString(),
  }).eq('razorpay_transfer_id', t.id);
  if (error) { if (isMissingColumn(error)) return { skipped: 'schema' }; throw error; }

  if (status === 'settled') {
    const { data } = await supabaseAdmin.from(table)
      .update({ transfer_settled_at: new Date().toISOString() })
      .eq('razorpay_transfer_id', t.id).is('transfer_settled_at', null)
      .select(getSource(source).sale ? 'id, host_id, vendor_amount' : `id, host_id, ${PAYOUT_DUE_COLS}`).maybeSingle();
    if (data) notifySettled(source, data);
    return { settled: true, firstSettle: !!data };
  }
  return { settled: false, status };
}

/**
 * Apply a Route settlement.processed webhook. The settlement entity references a
 * recipient settlement (setl_...); every transfer it settled carries that id in
 * recipient_settlement_id. We fetch those transfers (parent-scoped read) and mark
 * their rows settled-to-bank. Self-filtering: a settlement that isn't a Route
 * linked-account one (e.g. the parent merchant's own) has no matching transfers, so
 * this no-ops — safe to receive every settlement.processed event.
 * @returns {Promise<{ handled: boolean, transfers?: number, settled?: number, reason?: string }>}
 */
async function handleSettlementWebhook(settlement) {
  const settlementId = settlement?.id;
  if (!settlementId) return { handled: false, reason: 'no_settlement_id' };
  let items = [];
  try {
    const razorpay = await razorpayConfig.getClient();
    const resp = await razorpay.transfers.all({ recipient_settlement_id: settlementId, count: 100 });
    items = resp?.items || [];
  } catch (err) {
    securityLog('route_settlement_fetch_error', { settlementId, reason: err?.error?.description || err?.message });
    return { handled: false, reason: 'fetch_failed' };
  }
  if (!items.length) return { handled: true, reason: 'no_route_transfers' };
  let settled = 0;
  for (const t of items) {
    try { const r = await applyTransferSettlement(t); if (r.firstSettle) settled++; }
    catch (err) { securityLog('route_settlement_apply_error', { transferId: t?.id, reason: err?.message }); }
  }
  return { handled: true, transfers: items.length, settled };
}

/**
 * Apply a Route transfer.* webhook for a held transfer of any source (row found via
 * the transfer's notes, else by razorpay_transfer_id in each table).
 * transfer.processed with the hold lifted (releaseHeld, the reconciler, or Razorpay's
 * on_hold_until auto-release) → finalise the payout; processed while still on_hold
 * (execution at capture) → nothing yet; failed/reversed → record it.
 * @returns {Promise<{ handled: boolean, reason?: string }>}
 */
async function handleTransferWebhook(transfer) {
  const transferId = transfer?.id;
  if (!transferId) return { handled: false, reason: 'no_transfer_id' };
  const hit = await findRowBy('razorpay_transfer_id', transferId, sourceFromNotes(transfer));
  // Reason kept for log/alert continuity: "no row of ours holds this transfer".
  if (!hit) return { handled: false, reason: 'not_a_booking_transfer' };
  const { source, row } = hit;

  const status = transfer.status;
  if (status === 'processed') {
    // Seed the settlement leg from the transfer entity (usually 'pending' at processed);
    // settlement.processed later flips it to 'settled'. Best-effort, never blocks finalise.
    await applyTransferSettlement({ ...transfer, notes: { ...(transfer.notes || {}), source } }).catch(() => {});
    if (row.transfer_status === 'processed') return { handled: true, reason: 'already' };
    // Razorpay sends transfer.processed when a HELD transfer executes — at capture,
    // with the money parked in the linked account until the hold lifts. That is not
    // a payout: finalising here posted SETTLEMENT and told the host "Payout sent"
    // days early, and a refund inside the hold then reversed a transfer the books
    // called paid. Leave the row 'pending'; releaseHeld (completion) or the
    // reconciler (matured hold) lifts it and finalises.
    if (transfer.on_hold === true) return { handled: true, reason: 'still_on_hold' };
    await finalizeReleased(source, row, null);
    return { handled: true };
  }
  if (status === 'failed' || status === 'reversed') {
    await patchRow(source, row.id, {
      transfer_status: status,
      transfer_error: transfer.error?.description || status,
    });
    return { handled: true };
  }
  return { handled: true, reason: `ignored_status_${status || 'none'}` };
}
const handleBookingTransferWebhook = handleTransferWebhook; // name kept for paymentController

module.exports = {
  // booking-named API (existing callers, unchanged)
  createHeldTransferForBooking, releaseHeldTransfer, reverseHeldTransfer, trimHeldTransfer, reverseByPaymentId,
  handleBookingTransferWebhook, finalizeReleasedTransfer, computeHoldUntil, toPaise,
  handleSettlementWebhook, applyTransferSettlement, isMissingColumn,
  // source-generic API (sale surfaces: createHeldTransferForSale, reverseHeld)
  createHeldTransfer, createHeldTransferForSale, releaseHeld, reverseHeld, finalizeReleased,
  handleTransferWebhook, findRowBy, holdUntilFor, isSaleRailEnabled, SOURCES,
};
