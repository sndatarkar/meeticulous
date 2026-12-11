'use strict';
/**
 * End to end: a paid video course on the Razorpay Route payout rail.
 *
 * Real code all the way through — courseController.materializeCoursePurchase,
 * lib/pricingEngine, journalTemplates + postingService, routeAutoPayoutService,
 * payoutReconciler, ledgerReconciler and paymentController.handleWebhook (signed
 * webhooks). Only the edges are faked: Postgres is an in-memory table store that
 * enforces what the real DB enforces here (balanced journal entries, the
 * source_type CHECK, unique (source_type, source_id), missing columns), and
 * Razorpay is a fake SDK client that keeps its own transfers. Never touches a real
 * DB or Razorpay.
 *
 *   purchase → COURSE_PAYMENT → held transfer → reconciler release after the hold
 *   → settled webhook → SETTLEMENT; refund → reversed; dispute → reversed;
 *   flag OFF → nothing moves; demo → nothing; missing columns → skipped.
 *
 * Withholding rates are deliberately non-statutory (0.3% / 0.7%): statutory rates
 * are asserted only in pricingEngineWithholding.test.js.
 */
const crypto = require('crypto');

// ── In-memory Postgres ──────────────────────────────────────────────────────
const mockDb = { tables: {}, journal: [], sourceTypes: new Set(), missing: {}, seq: 0 };
jest.mock('../../config/supabase', () => {
  const db = mockDb;
  const missingErr = (table, col) => ({ code: '42703', message: `column ${table}.${col} does not exist` });
  const cmp = (a, b) => {
    const da = Date.parse(a), dbb = Date.parse(b);
    return Number.isFinite(da) && Number.isFinite(dbb) && typeof a === 'string' ? da - dbb : Number(a) - Number(b);
  };
  const orPart = (row, part) => {
    const [col, op, ...rest] = part.split('.');
    const val = rest.join('.').replace(/^"|"$/g, '');
    if (op === 'is') return row[col] == null;
    if (op === 'neq') return row[col] !== val;
    if (op === 'lt') return row[col] != null && cmp(row[col], val) < 0;
    throw new Error(`fake or(): ${part}`);
  };
  function from(table) {
    const q = { op: 'select', filters: [], cols: [], payload: null, ret: false };
    const rows = () => (db.tables[table] = db.tables[table] || []);
    const match = (r) => q.filters.every((f) => f(r));
    const filter = (col, fn) => { q.cols.push(col); q.filters.push(fn); return q; };
    q.select = (cols = '*') => {
      if (q.op !== 'select') q.ret = true;
      else q.cols.push(...String(cols).replace(/\([^)]*\)/g, '').split(',').map((c) => c.trim()).filter((c) => c && c !== '*' && !c.includes('!')));
      return q;
    };
    q.eq = (c, v) => filter(c, (r) => r[c] === v);
    q.neq = (c, v) => filter(c, (r) => r[c] !== v);
    q.is = (c) => filter(c, (r) => r[c] == null);
    q.not = (c) => filter(c, (r) => r[c] != null);
    q.in = (c, vs) => filter(c, (r) => vs.includes(r[c]));
    q.lt = (c, v) => filter(c, (r) => r[c] != null && cmp(r[c], v) < 0);
    q.gt = (c, v) => filter(c, (r) => r[c] != null && cmp(r[c], v) > 0);
    q.or = (s) => { q.filters.push((r) => s.split(',').some((p) => orPart(r, p))); s.split(',').forEach((p) => q.cols.push(p.split('.')[0])); return q; };
    q.order = () => q;
    q.limit = () => q;
    q.insert = (p) => { q.op = 'insert'; q.payload = p; return q; };
    q.update = (p) => { q.op = 'update'; q.payload = p; return q; };
    q.upsert = (p) => { q.op = 'upsert'; q.payload = p; return q; };
    const run = () => {
      const miss = db.missing[table] || [];
      const bad = [...q.cols, ...Object.keys(q.payload || {})].find((c) => miss.includes(c));
      if (bad) return { data: null, error: missingErr(table, bad) };
      if (q.op === 'insert') {
        const row = { id: `${table}-${++db.seq}`, created_at: new Date().toISOString(), ...q.payload };
        if (row.razorpay_order_id && rows().some((r) => r.razorpay_order_id === row.razorpay_order_id)) {
          return { data: null, error: { code: '23505', message: 'duplicate key value' } };
        }
        rows().push(row);
        return { data: [row], error: null };
      }
      if (q.op === 'upsert') { rows().push({ ...q.payload }); return { data: null, error: null }; }
      const hit = rows().filter(match);
      if (q.op === 'update') { hit.forEach((r) => Object.assign(r, q.payload)); return { data: q.ret ? hit : null, error: null }; }
      return { data: hit.map((r) => ({ ...r })), error: null };
    };
    q.maybeSingle = () => { const r = run(); return Promise.resolve(r.error ? r : { data: (r.data || [])[0] || null, error: null }); };
    q.single = () => { const r = run(); return Promise.resolve(r.error ? r : (r.data || [])[0] ? { data: r.data[0], error: null } : { data: null, error: { message: 'no rows' } }); };
    q.then = (resolve, reject) => Promise.resolve(run()).then(resolve, reject);
    return q;
  }
  const round2 = (n) => Math.round(n * 100) / 100;
  async function rpc(name, args) {
    if (name === 'increment_course_purchase_count') return { data: null, error: null };
    if (name !== 'post_journal_entry') throw new Error(`fake rpc: ${name}`);
    const p = args.p;
    if (!db.sourceTypes.has(p.source_type)) return { data: null, error: { message: 'new row violates check constraint "journal_entries_source_type_check"' } };
    const dup = db.journal.find((e) => e.source_type === p.source_type && e.source_id === p.source_id);
    if (dup) return { data: dup.id, error: null };
    if (p.lines.some((l) => !((l.debit > 0) !== (l.credit > 0)))) return { data: null, error: { message: 'each line must have exactly one of debit/credit > 0' } };
    const dr = round2(p.lines.reduce((s, l) => s + l.debit, 0));
    const cr = round2(p.lines.reduce((s, l) => s + l.credit, 0));
    if (dr !== cr) return { data: null, error: { message: `unbalanced entry ${dr} != ${cr}` } };
    const e = { id: `je-${++db.seq}`, ...p };
    db.journal.push(e);
    db.tables.journal_entries = db.tables.journal_entries || [];
    db.tables.journal_entries.push({ id: e.id, source_type: p.source_type, source_id: p.source_id });
    return { data: e.id, error: null };
  }
  return { supabaseAdmin: { from, rpc } };
});

// ── Fake Razorpay (the SDK boundary) ────────────────────────────────────────
const mockRzp = { transfers: [], calls: [] };
jest.mock('../../services/razorpayConfig', () => {
  const rz = mockRzp;
  const find = (id) => rz.transfers.find((t) => t.id === id);
  const client = {
    payments: {
      fetch: async () => ({ fee: 2360, tax: 360 }),             // ₹23.60 incl. ₹3.60 GST
      fetchTransfer: async (pid) => ({ items: rz.transfers.filter((t) => t.source === pid) }),
      transfer: async (pid, { transfers: [t] }) => {
        rz.calls.push({ op: 'transfer', pid, ...t });
        const tr = { id: `trf_${rz.transfers.length + 1}`, source: pid, status: 'pending', settlement_status: 'pending', ...t };
        rz.transfers.push(tr);
        return { items: [tr] };
      },
    },
    transfers: {
      fetch: async (id) => ({ ...find(id) }),
      edit: async (id, patch) => { rz.calls.push({ op: 'edit', id, ...patch }); Object.assign(find(id), patch, { status: 'processed' }); return find(id); },
      reverse: async (id) => {
        rz.calls.push({ op: 'reverse', id });
        const t = find(id);
        if (t.settlement_status === 'settled') { const e = new Error('settled'); e.error = { description: 'transfer already settled' }; throw e; }
        t.status = 'reversed'; return { id: `rvsl_${id}` };
      },
      all: async ({ recipient_settlement_id }) => ({ items: rz.transfers.filter((t) => t.recipient_settlement_id === recipient_settlement_id) }),
    },
  };
  return {
    isConfigured: async () => true, getClient: async () => client,
    getWebhookSecret: async () => 'whsec_e2e', getKeyId: async () => 'rzp_test', getKeySecret: async () => 's',
  };
});

const mockFlags = new Set();
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: async (k) => mockFlags.has(k) }));
jest.mock('../../services/platformConfig', () => ({
  getConfig: async () => ({
    feeOnlyMode: false, clearingDays: 7, gstRate: 0.18, payoutReconcilerMode: 'live',
    tdsRate: 0.003, tdsRateNoPan: 0.02, tcsRate: 0.007,
  }),
}));
jest.mock('../../services/payoutEligibility', () => ({ isPayoutEligible: async () => ({ eligible: true, reasons: [] }) }));
jest.mock('../../services/routeAccountService', () => ({ createLinkedAccount: async () => ({}) }));
jest.mock('../../services/payoutEmails', () => ({
  sendPayoutSent: jest.fn(async () => {}), sendEarningReversed: jest.fn(async () => {}),
  sendVerificationNeeded: jest.fn(async () => {}), sendPayoutFailed: jest.fn(async () => {}),
}));
jest.mock('../../services/bookingCapture', () => ({
  finalizeBookingCapture: jest.fn(),
  // a course payment has no booking — exactly what the real lookup answers
  recordBookingRefund: async () => ({ posted: false, transferReversed: false, reason: 'no_booking_for_payment' }),
}));
jest.mock('../../services/disputeService', () => ({ recordDispute: jest.fn() }));
jest.mock('../../utils/inAppNotify', () => ({ inAppNotify: jest.fn() }));
jest.mock('../../utils/adminAlert', () => ({ adminAlert: jest.fn(async () => ({ sent: true })) }));
jest.mock('../../utils/logger', () => ({ securityLog: jest.fn(), auditLog: jest.fn() }));
jest.mock('../../utils/posthog', () => ({ capture: jest.fn(), resolveGuestId: () => 'g' }));
jest.mock('../../utils/trackServer', () => ({ trackServer: jest.fn() }));

const { materializeCoursePurchase } = require('../../controllers/courseController');
const payoutReconciler = require('../../services/payoutReconciler');
const ledgerReconciler = require('../../services/ledger/ledgerReconciler');
const { handleWebhook } = require('../../controllers/paymentController');
const { inAppNotify } = require('../../utils/inAppNotify');
const { adminAlert } = require('../../utils/adminAlert');
const { ACCOUNTS } = require('../../lib/ledgerAccounts');

const ALL_TYPES = ['ORDER_PAYMENT', 'SUBSCRIPTION_PAYMENT', 'PRODUCT_PAYMENT', 'SETTLEMENT', 'REFUND', 'ADJUSTMENT',
  'REVERSAL', 'BANK_TRANSFER', 'BACKFILL', 'BACKFILL_SETTLEMENT', 'RESCHEDULE_FEE', 'COURSE_PAYMENT'];

beforeEach(() => {
  jest.clearAllMocks();
  Object.assign(mockDb, { tables: {}, journal: [], sourceTypes: new Set(ALL_TYPES), missing: {}, seq: 0 });
  Object.assign(mockRzp, { transfers: [], calls: [] });
  mockFlags.clear();
  mockFlags.add('route_sale_payouts').add('tds_tcs_v2');
  mockDb.tables.profiles = [{ id: 'h1', host_entity_type: 'company', billing_details: { gstin: '27ABCDE1234F1Z5' } }];
  mockDb.tables.kyc_submissions = [{ id: 'k1', user_id: 'h1', pan_number: 'ABCDE1234F', razorpay_account_id: 'acc_h1', status: 'approved' }];
});

const flush = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r)); };
const buy = async (paymentId = 'pay_c1') => {
  await materializeCoursePurchase({
    course: { id: 'c1', host_id: 'h1' },
    notes: { course_price: 1000, platform_fee: 0, platform_fee_gst: 0, commission_pct: 5, gst_rate: 0.18, buyer_id: 'b1' },
    orderId: `order_${paymentId}`, paymentId,
  });
  await flush();
  return (mockDb.tables.course_purchases || []).find((r) => r.razorpay_payment_id === paymentId);
};
const webhook = async (event) => {
  const body = Buffer.from(JSON.stringify(event));
  const sig = crypto.createHmac('sha256', 'whsec_e2e').update(body).digest('hex');
  const res = { status: jest.fn(() => res), json: jest.fn(() => res) };
  await handleWebhook({ body, headers: { 'x-razorpay-signature': sig }, ip: '127.0.0.1' }, res);
  expect(res.status).not.toHaveBeenCalled();                       // acked 200
};
const matureHold = (row) => {
  const past = new Date(Date.now() - 60000).toISOString();
  row.transfer_hold_until = past;
  mockRzp.transfers.forEach((t) => { t.on_hold_until = Math.floor(Date.now() / 1000) - 60; });
};
const entries = (type) => mockDb.journal.filter((e) => e.source_type === type);
const balance = (account) => Math.round(mockDb.journal.flatMap((e) => e.lines)
  .filter((l) => l.account_code === account).reduce((s, l) => s + l.credit - l.debit, 0) * 100) / 100;

test('purchase → ledger → held transfer → release after hold → settled webhook → SETTLEMENT', async () => {
  const row = await buy();
  // Withholding from the engine; vendor_amount net of commission, gateway, TDS, TCS.
  expect(row).toMatchObject({ amount_paid: 1000, commission_applied: 50, tds_amount: 3, tcs_amount: 7, vendor_amount: 916.4 });

  // Capture: COURSE_PAYMENT credits the host's payable and the govt withholding.
  expect(entries('COURSE_PAYMENT')).toHaveLength(1);
  expect(balance(ACCOUNTS.VENDOR_PAYABLES)).toBe(916.4);
  expect(balance(ACCOUNTS.TDS_PAYABLE)).toBe(3);
  expect(balance(ACCOUNTS.TCS_PAYABLE)).toBe(7);

  // Held transfer of exactly vendor_amount to the host's linked account.
  expect(mockRzp.calls[0]).toMatchObject({ op: 'transfer', pid: 'pay_c1', account: 'acc_h1', amount: 91640, on_hold: true,
    notes: { source: 'course', source_id: row.id, host_id: 'h1' } });
  const sevenDays = Date.parse(row.created_at) / 1000 + 7 * 86400;
  expect(Math.abs(mockRzp.calls[0].on_hold_until - sevenDays)).toBeLessThan(5);
  expect(row).toMatchObject({ razorpay_transfer_id: 'trf_1', transfer_status: 'pending' });

  // Reconciler before the hold matures: nothing moves.
  await payoutReconciler.reconcile();
  expect(mockRzp.calls.filter((c) => c.op === 'edit')).toHaveLength(0);
  expect(entries('SETTLEMENT')).toHaveLength(0);

  // After paid_at + clearing days: the reconciler lifts the hold and settles the books.
  matureHold(row);
  await payoutReconciler.reconcile();
  expect(mockRzp.calls.filter((c) => c.op === 'edit')).toEqual([{ op: 'edit', id: 'trf_1', on_hold: false }]);
  expect(row.transfer_status).toBe('processed');
  expect(entries('SETTLEMENT')).toHaveLength(1);
  expect(balance(ACCOUNTS.VENDOR_PAYABLES)).toBe(0);              // owed → paid, nothing left over
  expect(inAppNotify).toHaveBeenCalledWith(expect.objectContaining({ userId: 'h1', type: 'PAYOUT_UPDATE', title: 'Payout sent: ₹916.40' }));

  // transfer.processed redelivered: idempotent, still one SETTLEMENT.
  await webhook({ event: 'transfer.processed', payload: { transfer: { entity: { ...mockRzp.transfers[0] } } } });
  expect(entries('SETTLEMENT')).toHaveLength(1);

  // Linked-account balance settled to the host's bank.
  Object.assign(mockRzp.transfers[0], { settlement_status: 'settled', recipient_settlement_id: 'setl_1' });
  await webhook({ event: 'settlement.processed', payload: { settlement: { entity: { id: 'setl_1' } } } });
  expect(row).toMatchObject({ transfer_settlement_status: 'settled', recipient_settlement_id: 'setl_1' });
  expect(row.transfer_settled_at).toBeTruthy();
  expect(inAppNotify).toHaveBeenCalledWith(expect.objectContaining({ title: 'Settled to your bank: ₹916.40' }));

  // The ledger reconciler finds nothing to heal.
  expect((await ledgerReconciler.reconcile()).reposted).toBe(0);
});

test('transfer.processed at capture (still on hold) is not a payout; a refund in the hold leaves clean books', async () => {
  const row = await buy();
  // Razorpay executes the held transfer straight away and says so.
  Object.assign(mockRzp.transfers[0], { status: 'processed' });
  await webhook({ event: 'transfer.processed', payload: { transfer: { entity: { ...mockRzp.transfers[0] } } } });
  expect(row.transfer_status).toBe('pending');
  expect(entries('SETTLEMENT')).toHaveLength(0);
  expect(inAppNotify).not.toHaveBeenCalledWith(expect.objectContaining({ title: expect.stringMatching(/^Payout sent/) }));

  // Refund inside the hold: transfer reversed, and no SETTLEMENT ever said it was paid.
  await webhook({ event: 'refund.processed', payload: { refund: { entity: { id: 'rfnd_h', payment_id: 'pay_c1', amount: 100000 } } } });
  expect(row).toMatchObject({ payment_status: 'refunded', transfer_status: 'reversed' });
  expect(entries('SETTLEMENT')).toHaveLength(0);
});

test('full refund reverses the held transfer; the reconciler never releases it', async () => {
  const row = await buy();
  await webhook({ event: 'refund.processed', payload: { refund: { entity: { id: 'rfnd_1', payment_id: 'pay_c1', amount: 100000 } } } });
  expect(mockRzp.calls.filter((c) => c.op === 'reverse')).toEqual([{ op: 'reverse', id: 'trf_1' }]);
  expect(row).toMatchObject({ payment_status: 'refunded', transfer_status: 'reversed' });
  expect(adminAlert.mock.calls.at(-1)[0].lines.join('\n')).toMatch(/Route payout reversed/);

  matureHold(row);
  await payoutReconciler.reconcile();
  expect(mockRzp.calls.filter((c) => c.op === 'edit')).toHaveLength(0);
  expect(entries('SETTLEMENT')).toHaveLength(0);
});

test('refund after the host was paid and settled → manual clawback alert', async () => {
  const row = await buy();
  matureHold(row);
  await payoutReconciler.reconcile();
  mockRzp.transfers[0].settlement_status = 'settled';
  await webhook({ event: 'refund.processed', payload: { refund: { entity: { id: 'rfnd_2', payment_id: 'pay_c1', amount: 100000 } } } });
  expect(adminAlert.mock.calls.at(-1)[0].lines.join('\n')).toMatch(/NOT reversed \(transfer already settled\).*claw it back by hand/);
});

test('a non-won dispute reverses the held transfer', async () => {
  const row = await buy();
  await webhook({ event: 'payment.dispute.created', payload: { dispute: { entity: { id: 'disp_1', payment_id: 'pay_c1', reason_code: 'fraud' } } } });
  expect(mockRzp.calls.filter((c) => c.op === 'reverse')).toEqual([{ op: 'reverse', id: 'trf_1' }]);
  expect(row.transfer_status).toBe('reversed');
  expect(adminAlert).toHaveBeenCalledWith(expect.objectContaining({ key: 'sale_dispute:disp_1' }));
});

test('route_sale_payouts OFF: the sale is booked but no money moves', async () => {
  mockFlags.delete('route_sale_payouts');
  const row = await buy();
  expect(entries('COURSE_PAYMENT')).toHaveLength(1);
  expect(mockRzp.calls).toHaveLength(0);
  expect(row.razorpay_transfer_id).toBeUndefined();
  row.created_at = new Date(Date.now() - 30 * 86400000).toISOString();
  await payoutReconciler.reconcile();
  expect(mockRzp.calls).toHaveLength(0);
});

test('demo money: never booked, never moved', async () => {
  await buy('pay_demo_c1');
  expect(mockDb.journal).toHaveLength(0);
  expect(mockRzp.calls).toHaveLength(0);
  await ledgerReconciler.reconcile();
  expect(mockDb.journal).toHaveLength(0);
});

test('v3.248 columns missing: the transfer is skipped, nothing moves', async () => {
  mockDb.missing.course_purchases = ['razorpay_transfer_id', 'transfer_status', 'transfer_last_attempt_at'];
  await buy();
  expect(mockRzp.calls.filter((c) => c.op === 'transfer')).toHaveLength(0);
  await payoutReconciler.reconcile();
  expect(mockRzp.calls.filter((c) => c.op === 'transfer')).toHaveLength(0);
});

test('v3.250 not applied: no withholding taken or booked, and release never debits an uncredited payable', async () => {
  mockDb.missing.course_purchases = ['tds_amount', 'tcs_amount', 'tds_rate', 'tcs_rate'];
  mockDb.sourceTypes.delete('COURSE_PAYMENT');                       // CHECK not widened yet
  const row = await buy();
  expect(row.vendor_amount).toBe(926.4);                             // gross of withholding, as before
  expect(row.tds_amount).toBeUndefined();
  expect(entries('COURSE_PAYMENT')).toHaveLength(0);                 // post failed soft

  matureHold(row);
  await payoutReconciler.reconcile();
  expect(row.transfer_status).toBe('processed');                     // host is paid…
  expect(entries('SETTLEMENT')).toHaveLength(0);                     // …but no debit of an uncredited payable

  // Migration applied → the ledger reconciler books capture then release.
  mockDb.sourceTypes.add('COURSE_PAYMENT');
  expect((await ledgerReconciler.reconcile()).reposted).toBe(2);
  expect(entries('COURSE_PAYMENT')).toHaveLength(1);
  expect(entries('SETTLEMENT')).toHaveLength(1);
  expect(balance(ACCOUNTS.VENDOR_PAYABLES)).toBe(0);
});
