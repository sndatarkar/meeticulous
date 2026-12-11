'use strict';
/**
 * END-TO-END: a paid digital product on the Razorpay Route payout rail.
 *
 * Real code throughout — paymentController (verify-product + webhook),
 * routeAutoPayoutService, payoutReconciler, the ledger templates + posting
 * service, pricingEngine withholding, payoutEligibility, paidMode. Only the edges
 * are faked:
 *   • Supabase → a small in-memory table store (below), incl. the
 *     post_journal_entry RPC with its (source_type, source_id) idempotency and
 *     balance check;
 *   • Razorpay → a stateful fake SDK client (orders / payments / transfers) behind
 *     razorpayConfig.getClient, i.e. at the network boundary the service talks to;
 *   • platformConfig / featureFlags → plain values, so each scenario sets them;
 *   • notification / email / analytics side channels → recorded jest.fn()s.
 * The clock is frozen with Date-only fake timers so "the hold elapsed" is real time.
 *
 * Withholding rates here are deliberately NON-statutory (CLAUDE.md "Withholding").
 */

jest.mock('../../config/supabase', () => ({ supabaseAdmin: require('./fakeSupabase').makeFakeSupabase() }));
jest.mock('../../services/razorpayConfig', () => ({
  getClient: jest.fn(), isConfigured: jest.fn(() => Promise.resolve(true)),
  getKeySecret: jest.fn(() => Promise.resolve('key_secret_test')), getKeyId: jest.fn(() => Promise.resolve('rzp_test_x')),
  getWebhookSecret: jest.fn(() => Promise.resolve('whsec_test')),
}));
jest.mock('../../services/platformConfig', () => ({ getConfig: jest.fn() }));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn() }));
jest.mock('../../services/routeAccountService', () => ({ createLinkedAccount: jest.fn() }));
jest.mock('../../utils/logger', () => ({ securityLog: jest.fn(), auditLog: jest.fn() }));
jest.mock('../../utils/adminAlert', () => ({ adminAlert: jest.fn(() => Promise.resolve()) }));
jest.mock('../../utils/inAppNotify', () => ({ inAppNotify: jest.fn() }));
jest.mock('../../services/notificationEngine', () => ({ send: jest.fn(() => Promise.resolve()) }));
jest.mock('../../utils/sendEmail', () => jest.fn());
jest.mock('../../utils/productEmail', () => ({ sendProductDownloadEmail: jest.fn() }));
jest.mock('../../utils/posthog', () => ({ capture: jest.fn(), resolveGuestId: jest.fn(() => 'guest') }));
jest.mock('../../utils/trackServer', () => ({ trackServer: jest.fn() }));
jest.mock('../../utils/background', () => ({ runInBackground: jest.fn() }));
jest.mock('../../config/google', () => ({ createCalendarEvent: jest.fn() }));

const crypto = require('crypto');
const { supabaseAdmin: db } = require('../../config/supabase');
const razorpayConfig = require('../../services/razorpayConfig');
const platformConfig = require('../../services/platformConfig');
const { isFeatureEnabled } = require('../../services/featureFlags');
const { adminAlert } = require('../../utils/adminAlert');
const { inAppNotify } = require('../../utils/inAppNotify');
const { verifyProductPayment, handleWebhook } = require('../../controllers/paymentController');
const { reconcile } = require('../../services/payoutReconciler');

const DAY = 86400000;
const T0 = new Date('2026-12-11T06:00:00Z').getTime();
const HOST = 'host-1';
const CFG = {
  feeOnlyMode: false, payoutReconcilerMode: 'live', clearingDays: 7, platformFee: 10, gstRate: 0.18,
  tdsRate: 0.02, tdsRateNoPan: 0.1, tcsRate: 0.03, tdsThresholdIndividual: 1,
};

// ── Stateful fake Razorpay SDK ───────────────────────────────────────────────
function makeRazorpay() {
  const rz = { orders: new Map(), transfers: new Map(), seq: 0 };
  const err = (description) => Object.assign(new Error(description), { error: { description } });
  rz.client = {
    orders: { fetch: async (id) => rz.orders.get(id) },
    payments: {
      fetch: async () => ({ fee: 2000, tax: 300 }), // ₹20 gateway, incl ₹3 tax
      fetchTransfer: async (pid) => ({ items: [...rz.transfers.values()].filter((t) => t.source === pid) }),
      transfer: async (pid, { transfers: [t] }) => {
        const tr = { id: `trf_${++rz.seq}`, source: pid, status: 'pending', settlement_status: null,
          recipient: t.account, amount: t.amount, on_hold: t.on_hold, on_hold_until: t.on_hold_until, notes: t.notes };
        rz.transfers.set(tr.id, tr);
        return { items: [tr] };
      },
    },
    transfers: {
      fetch: async (id) => rz.transfers.get(id),
      edit: async (id, { on_hold }) => Object.assign(rz.transfers.get(id), { on_hold, status: 'processed', settlement_status: 'pending' }),
      reverse: async (id) => {
        const t = rz.transfers.get(id);
        if (t.settlement_status === 'settled') throw err('The transfer has already been settled to the linked account');
        return Object.assign(t, { status: 'reversed' });
      },
      all: async ({ recipient_settlement_id: s }) => ({ items: [...rz.transfers.values()].filter((t) => t.recipient_settlement_id === s) }),
    },
  };
  return rz;
}

// ── helpers ──────────────────────────────────────────────────────────────────
const res = () => { const r = {}; r.status = jest.fn(() => r); r.json = jest.fn(() => r); return r; };
const flush = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r)); };
const hmac = (secret, s) => crypto.createHmac('sha256', secret).update(s).digest('hex');
const advance = (ms) => jest.setSystemTime(Date.now() + ms);

let rz;
let orderSeq = 0;

async function buy({ paymentId = `pay_${orderSeq + 1}`, price = 1000, commissionPct = 10 } = {}) {
  const orderId = `order_${++orderSeq}`;
  rz.orders.set(orderId, { id: orderId, amount: price * 100, notes: {
    product_id: 'prod-1', product_price: price, platform_fee: 0, platform_fee_gst: 0, gst_rate: 0.18,
    commission_pct: commissionPct, buyer_email: 'b@x.com', buyer_name: 'Bee', buyer_phone: '+91',
  } });
  const r = res();
  await verifyProductPayment({ body: {
    product_id: 'prod-1', razorpay_order_id: orderId, razorpay_payment_id: paymentId,
    razorpay_signature: hmac('key_secret_test', `${orderId}|${paymentId}`),
  } }, r);
  await flush(); // the Route capture hook is fire-and-forget
  expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Payment verified' }));
  return db._rows('product_purchases').find((p) => p.razorpay_order_id === orderId);
}

async function webhook(event, payload) {
  const raw = Buffer.from(JSON.stringify({ event, payload }));
  const r = res();
  await handleWebhook({ body: raw, headers: { 'x-razorpay-signature': hmac('whsec_test', raw) }, ip: '127.0.0.1' }, r);
  expect(r.status).not.toHaveBeenCalled(); // 200 { received: true }
  return r;
}

const journals = (type) => db._rows('journal_entries').filter((j) => j.source_type === type);
const flags = (on) => isFeatureEnabled.mockImplementation((k) => Promise.resolve(on.includes(k)));

beforeEach(() => {
  jest.useFakeTimers({ now: T0, doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout',
    'setInterval', 'clearInterval', 'queueMicrotask', 'hrtime', 'performance'] });
  db._reset({
    products: [{ id: 'prod-1', title: 'Guide', price: 1000, host_id: HOST, is_active: true, profiles: { username: 'h', name: 'Host' } }],
    profiles: [{ id: HOST, name: 'Host', email: 'h@x.com', host_entity_type: 'company', billing_details: { gstin: '27AAAAA0000A1Z5' } }],
    kyc_submissions: [{ id: 'kyc-1', user_id: HOST, status: 'approved', pan_number: 'enc', razorpay_account_id: 'acc_HOST',
      razorpay_product_id: 'acc_prd_1', route_activation_status: 'activated' }],
  });
  rz = makeRazorpay();
  razorpayConfig.getClient.mockResolvedValue(rz.client);
  platformConfig.getConfig.mockResolvedValue(CFG);
  flags(['route_sale_payouts', 'tds_tcs_v2']);
});
afterEach(() => jest.useRealTimers());

describe('purchase → held transfer → release after the hold → settled', () => {
  test('the full happy path, once each', async () => {
    const pp = await buy();

    // 1. Capture: withholding with the shared engine, vendor_amount net of it.
    //    1000 − 100 commission − 20 gateway − 20 TDS − 30 TCS (fixture rates)
    expect(pp).toMatchObject({ tds_amount: 20, tcs_amount: 30, vendor_amount: 830, payment_status: 'paid' });
    const [pay] = journals('PRODUCT_PAYMENT');
    expect(pay.source_id).toBe(pp.id);
    expect(pay.lines.some((l) => l.account_code === '2300' && l.credit === 20)).toBe(true); // TDS payable
    expect(pay.lines.some((l) => l.account_code === '2400' && l.credit === 30)).toBe(true); // TCS payable

    // 2. Held transfer of exactly vendor_amount to the host's linked account.
    const t = rz.transfers.get(pp.razorpay_transfer_id);
    expect(t).toMatchObject({ recipient: 'acc_HOST', amount: 83000, on_hold: true,
      notes: { source: 'product', source_id: pp.id, host_id: HOST } });
    expect(t.on_hold_until).toBe(Math.floor((new Date(pp.created_at).getTime() + 7 * DAY) / 1000));
    expect(pp.transfer_status).toBe('pending');

    // 3. Reconciler before the hold matures: moves nothing.
    await reconcile();
    expect(t.on_hold).toBe(true);
    expect(journals('SETTLEMENT')).toHaveLength(0);

    // 4. Hold elapsed → the reconciler lifts it and books the SETTLEMENT once.
    advance(7 * DAY + 60000);
    const s = await reconcile();
    expect(s).toMatchObject({ released: 1, finalized: 1 });
    expect(t.on_hold).toBe(false);
    expect(db._rows('product_purchases')[0]).toMatchObject({ transfer_status: 'processed' });
    const [settle] = journals('SETTLEMENT');
    expect(settle.source_id).toBe(pp.id);
    expect(settle.lines.find((l) => l.debit > 0)).toMatchObject({ account_code: '2000', debit: 830 }); // Vendor Payables relieved
    expect(inAppNotify).toHaveBeenCalledWith(expect.objectContaining({ userId: HOST, type: 'PAYOUT_UPDATE' }));

    // 5. Razorpay's own transfer.processed webhook (redelivery) adds nothing.
    await webhook('transfer.processed', { transfer: { entity: { ...t } } });
    expect(journals('SETTLEMENT')).toHaveLength(1);

    // 6. Money reaches the host's bank: settlement.processed stamps the row.
    Object.assign(t, { settlement_status: 'settled', recipient_settlement_id: 'setl_1' });
    await webhook('settlement.processed', { settlement: { entity: { id: 'setl_1' } } });
    expect(db._rows('product_purchases')[0]).toMatchObject({ transfer_settlement_status: 'settled', recipient_settlement_id: 'setl_1' });
    expect(db._rows('product_purchases')[0].transfer_settled_at).toBeTruthy();
  });
});

describe('the host must not be paid', () => {
  test('full refund reverses the held transfer; a later reconcile releases nothing', async () => {
    const pp = await buy();
    await webhook('refund.processed', { refund: { entity: { id: 'rfnd_1', payment_id: pp.razorpay_payment_id, amount: 100000 } } });
    expect(rz.transfers.get(pp.razorpay_transfer_id).status).toBe('reversed');
    expect(db._rows('product_purchases')[0]).toMatchObject({ payment_status: 'refunded', transfer_status: 'reversed' });
    expect(adminAlert.mock.calls.at(-1)[0].lines.join(' ')).toMatch(/held Route transfer reversed/);

    advance(8 * DAY);
    await reconcile();
    expect(journals('SETTLEMENT')).toHaveLength(0);
  });

  test('dispute reverses the held transfer', async () => {
    const pp = await buy();
    await webhook('payment.dispute.created', { dispute: { entity: { id: 'disp_1', payment_id: pp.razorpay_payment_id, reason_code: 'fraud' } } });
    expect(rz.transfers.get(pp.razorpay_transfer_id).status).toBe('reversed');
    expect(db._rows('product_purchases')[0].transfer_status).toBe('reversed');
    expect(adminAlert.mock.calls.at(-1)[0].lines.join(' ')).toMatch(/held Route transfer reversed/);
  });

  test('dispute after the money settled: reversal refused → alert asks for a manual clawback', async () => {
    const pp = await buy();
    advance(8 * DAY);
    await reconcile();
    Object.assign(rz.transfers.get(pp.razorpay_transfer_id), { settlement_status: 'settled' });
    await webhook('payment.dispute.created', { dispute: { entity: { id: 'disp_2', payment_id: pp.razorpay_payment_id } } });
    expect(adminAlert.mock.calls.at(-1)[0].lines.join(' ')).toMatch(/clawback/i);
  });
});

describe('nothing moves when it must not', () => {
  test('route_sale_payouts OFF → no transfer at capture, reconciler leaves products alone', async () => {
    flags(['tds_tcs_v2']);
    const pp = await buy();
    expect(pp.vendor_amount).toBe(830);           // withholding is independent of the payout flag
    expect(rz.transfers.size).toBe(0);
    advance(8 * DAY);
    await reconcile();
    expect(rz.transfers.size).toBe(0);
  });

  test('seeded demo payment → never paid out, by the hook or the reconciler', async () => {
    await buy({ paymentId: 'pay_demo_42' });
    advance(8 * DAY);
    await reconcile();
    expect(rz.transfers.size).toBe(0);
  });

  test('v3.248 columns missing → skipped at capture and in the reconciler, purchase still delivered', async () => {
    db._missing('product_purchases', ['razorpay_transfer_id', 'transfer_status', 'transfer_hold_until', 'transfer_last_attempt_at', 'transfer_attempts']);
    const pp = await buy();
    expect(pp.vendor_amount).toBe(830);
    expect(rz.transfers.size).toBe(0);
    await expect(reconcile()).resolves.toMatchObject({ mode: 'live' });
    expect(rz.transfers.size).toBe(0);
  });

  test('v3.249 columns missing → money snapshot kept, still paid net of withholding', async () => {
    db._missing('product_purchases', ['tds_amount', 'tcs_amount']);
    const pp = await buy();
    expect(pp.tds_amount).toBeUndefined();
    expect(pp.vendor_amount).toBe(830);
    expect(rz.transfers.get(pp.razorpay_transfer_id).amount).toBe(83000);
  });
});
