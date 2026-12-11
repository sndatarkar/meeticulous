#!/usr/bin/env node
/**
 * qaRouteProductTestMode.js — MANUAL QA of the Razorpay calls the product Route
 * payout rail makes, against Razorpay TEST mode only. Touches NO database.
 *
 * It replays, by hand, what routeAutoPayoutService does for a product sale:
 *   1. payments.transfer   held transfer, notes { source: 'product', source_id }
 *   2. payments.fetchTransfer  the adopt-existing lookup finds it by its notes
 *   3. either `release` (transfers.edit on_hold:false — what the reconciler does
 *      once paid + clearing days pass) or `reverse` (transfers.reverse — refund /
 *      dispute), then fetches the transfer to show its final status.
 *
 * Prerequisites (Razorpay TEST dashboard):
 *   • a CAPTURED test payment (pay a test product on a local/staging checkout with a
 *     test card) — its id is PAYMENT_ID;
 *   • an activated TEST Route linked account — its id is ACCOUNT_ID (acc_…).
 *
 * Usage (from server/, with RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET = TEST keys in .env):
 *   node scripts/qaRouteProductTestMode.js <PAYMENT_ID> <ACCOUNT_ID> <AMOUNT_RUPEES> release|reverse
 *
 * Refuses to run with a live key (anything not starting rzp_test_).
 */
'use strict';

require('dotenv').config();
const Razorpay = require('razorpay');

async function main() {
  const [paymentId, account, rupees, action] = process.argv.slice(2);
  const keyId = process.env.RAZORPAY_KEY_ID || '';
  if (!keyId.startsWith('rzp_test_')) throw new Error('Refusing: RAZORPAY_KEY_ID is not a TEST key (rzp_test_…).');
  if (!paymentId || !account || !(Number(rupees) >= 1) || !['release', 'reverse'].includes(action)) {
    throw new Error('Usage: node scripts/qaRouteProductTestMode.js <PAYMENT_ID> <ACCOUNT_ID> <AMOUNT_RUPEES ≥ 1> release|reverse');
  }
  const rz = new Razorpay({ key_id: keyId, key_secret: process.env.RAZORPAY_KEY_SECRET });
  const sourceId = `qa-${Date.now()}`;

  const created = await rz.payments.transfer(paymentId, { transfers: [{
    account, amount: Math.round(Number(rupees) * 100), currency: 'INR',
    on_hold: true, on_hold_until: Math.floor(Date.now() / 1000) + 7 * 86400,
    notes: { source: 'product', source_id: sourceId, host_id: 'qa' },
  }] });
  const t = created.items?.[0] || created;
  console.log('1. held transfer:', t.id, t.status, 'on_hold', t.on_hold);

  const found = (await rz.payments.fetchTransfer(paymentId)).items
    .find((x) => x.notes?.source === 'product' && x.notes?.source_id === sourceId);
  console.log('2. adopt lookup finds it:', found?.id === t.id);

  if (action === 'release') await rz.transfers.edit(t.id, { on_hold: false });
  else await rz.transfers.reverse(t.id, {});
  const after = await rz.transfers.fetch(t.id);
  console.log(`3. after ${action}:`, after.status, 'on_hold', after.on_hold, 'settlement', after.settlement_status);
}

main().catch((e) => { console.error('QA failed:', e?.error?.description || e.message); process.exit(1); });
