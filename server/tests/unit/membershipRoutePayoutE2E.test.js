'use strict';
/**
 * End to end: a paid membership charge rides the Razorpay Route payout rail.
 *
 * REAL service code throughout — membershipBillingService, membershipCharges,
 * pricingEngine, journalTemplates, postingService, routeAutoPayoutService,
 * payoutReconciler, payoutSources and the real Razorpay SDK. Mocked only at the
 * edges:
 *   • HTTP: axios (the SDK's transport) is a tiny in-memory Razorpay — payments,
 *     payment-linked transfers, hold edits, reversals, settlement lookups.
 *   • DB: an in-memory Supabase (query builder + the post_journal_entry RPC, which
 *     enforces the source-type list, balance and (source_type, source_id) idempotency).
 *   • config/flags/notifications/alerts.
 *
 * Flow: subscription charge + upgrade charge → MEMBERSHIP_PAYMENT entry → HELD
 * transfer (paid_at + 7 days) → reconciler releases after 7 days → SETTLEMENT entry
 * + host notice → settlement webhook marks it settled. Then the ways it must NOT
 * pay: refund, lost dispute, flag OFF, demo money, missing columns.
 */

// ── in-memory Razorpay behind axios ─────────────────────────────────────────
const mockRzp = { payments: {}, transfers: {}, seq: 0, calls: [] };
jest.mock('axios', () => {
  const ok = (data) => Promise.resolve({ data });
  const fail = (status, description) => Promise.reject({ response: { status, data: { error: { description } } } });
  const route = (method, url, body, params) => {
    mockRzp.calls.push(`${method} ${url}`);
    const path = url.replace(/^\/v1/, '');
    let m;
    if (method === 'get' && (m = path.match(/^\/payments\/([^/]+)$/))) {
      return mockRzp.payments[m[1]] ? ok(mockRzp.payments[m[1]]) : fail(400, 'payment not found');
    }
    if ((m = path.match(/^\/payments\/([^/]+)\/transfers$/))) {
      const pay = mockRzp.payments[m[1]];
      if (method === 'get') return ok({ items: Object.values(mockRzp.transfers).filter((t) => t.source === m[1]) });
      if (!pay || pay.status !== 'captured') return fail(400, 'payment must be captured');
      const items = body.transfers.map((tr) => {
        const id = `trf_${++mockRzp.seq}`;
        // The create response says 'pending'; Razorpay then executes it and reports
        // 'processed' even while the hold keeps the money (settlement_status on_hold).
        mockRzp.transfers[id] = { id, entity: 'transfer', source: m[1], recipient: tr.account, amount: tr.amount,
          currency: tr.currency, on_hold: tr.on_hold, on_hold_until: tr.on_hold_until, notes: tr.notes,
          status: 'processed', settlement_status: 'on_hold', recipient_settlement_id: null };
        return { ...mockRzp.transfers[id], status: 'pending' };
      });
      const total = items.reduce((s, t) => s + t.amount, 0);
      if (total > pay.amount) return fail(400, 'The sum of amount requested for transfer is greater than the captured amount');
      return ok({ entity: 'collection', count: items.length, items });
    }
    if ((m = path.match(/^\/transfers\/([^/]+)\/reversals$/)) && method === 'post') {
      const t = mockRzp.transfers[m[1]];
      t.status = 'reversed'; t.on_hold = false;
      return ok({ id: `rvrsl_${++mockRzp.seq}`, transfer_id: t.id, amount: t.amount });
    }
    if ((m = path.match(/^\/transfers\/([^/?]+)$/))) {
      const t = mockRzp.transfers[m[1]];
      if (method === 'patch') { Object.assign(t, body); if (body.on_hold === false) t.settlement_status = 'pending'; }
      return ok(t);
    }
    if (method === 'get' && path.startsWith('/transfers')) {
      return ok({ items: Object.values(mockRzp.transfers).filter((t) => t.recipient_settlement_id === params?.recipient_settlement_id) });
    }
    return fail(404, `no fake for ${method} ${url}`);
  };
  const create = () => ({
    get: (url, cfg) => route('get', url, null, cfg?.params),
    post: (url, body) => route('post', url, body),
    patch: (url, body) => route('patch', url, body),
    put: (url, body) => route('put', url, body),
    delete: (url) => route('delete', url),
  });
  return { __esModule: true, default: { create }, create };
});

// ── in-memory Supabase ──────────────────────────────────────────────────────
const mockDb = { tables: {}, journal: [], missingCols: new Set(), seq: 0 };
const mockLedgerSourceTypes = new Set(['ORDER_PAYMENT', 'SUBSCRIPTION_PAYMENT', 'PRODUCT_PAYMENT', 'COURSE_PAYMENT',
  'MEMBERSHIP_PAYMENT', 'SETTLEMENT', 'REFUND', 'ADJUSTMENT', 'REVERSAL', 'BANK_TRANSFER', 'BACKFILL',
  'BACKFILL_SETTLEMENT', 'RESCHEDULE_FEE']); // the CHECK list after v3.251
jest.mock('../../config/supabase', () => {
  const missing = (cols) => cols.find((c) => mockDb.missingCols.has(c));
  const colErr = (c) => ({ code: '42703', message: `column membership_charges.${c} does not exist` });
  const unq = (v) => (typeof v === 'string' ? v.replace(/^"|"$/g, '') : v);
  const cmp = (row, col, op, val) => {
    const v = row[col];
    if (op === 'eq') return v === val || String(v) === String(val);
    if (op === 'neq') return !(v === val || String(v) === String(val));
    if (op === 'is') return val === null || val === 'null' ? v == null : v === val;
    if (op === 'lt') return v != null && String(v) < String(val);
    if (op === 'gt') return v != null && Number(v) > Number(val);
    if (op === 'in') return val.includes(v);
    throw new Error(`fake: op ${op}`);
  };
  const from = (table) => {
    const q = { filters: [], cols: [], op: 'select', patch: null, single: false, limitN: null };
    const add = (col, fn) => { q.cols.push(col); q.filters.push(fn); return q; };
    q.select = () => q;
    q.eq = (c, v) => add(c, (r) => cmp(r, c, 'eq', v));
    q.neq = (c, v) => add(c, (r) => cmp(r, c, 'neq', v));
    q.is = (c, v) => add(c, (r) => cmp(r, c, 'is', v));
    q.lt = (c, v) => add(c, (r) => cmp(r, c, 'lt', v));
    q.gt = (c, v) => add(c, (r) => cmp(r, c, 'gt', v));
    q.in = (c, v) => add(c, (r) => cmp(r, c, 'in', v));
    q.not = (c, op, v) => add(c, (r) => !cmp(r, c, op, v));
    q.or = (expr) => {
      const parts = expr.split(',').map((p) => { const [c, op, ...rest] = p.split('.'); return [c, op, unq(rest.join('.'))]; });
      parts.forEach(([c]) => q.cols.push(c));
      q.filters.push((r) => parts.some(([c, op, v]) => cmp(r, c, op, v)));
      return q;
    };
    q.order = () => q;
    q.limit = (n) => { q.limitN = n; return q; };
    q.insert = (row) => { q.op = 'insert'; q.patch = row; return q; };
    q.update = (p) => { q.op = 'update'; q.patch = p; return q; };
    q.upsert = (row) => { q.op = 'upsert'; q.patch = row; return q; };
    const run = () => {
      const rows = (mockDb.tables[table] = mockDb.tables[table] || []);
      if (table === 'membership_charges') {
        const bad = missing([...q.cols, ...Object.keys(q.patch || {})]);
        if (bad) return { data: null, error: colErr(bad) };
      }
      if (q.op === 'insert') {
        if (table === 'membership_charges' && rows.some((r) => r.razorpay_payment_id && r.razorpay_payment_id === q.patch.razorpay_payment_id)) {
          return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint' } };
        }
        const row = { id: `${table}-${++mockDb.seq}`, settlement_status: 'pending_completion', transfer_attempts: 0, ...q.patch };
        rows.push(row);
        return { data: [row], error: null };
      }
      if (q.op === 'upsert') { rows.push({ ...q.patch }); return { data: [q.patch], error: null }; }
      let hit = rows.filter((r) => q.filters.every((f) => f(r)));
      if (q.op === 'update') hit.forEach((r) => Object.assign(r, q.patch));
      if (q.limitN != null) hit = hit.slice(0, q.limitN);
      return { data: hit.map((r) => ({ ...r })), error: null };
    };
    q.maybeSingle = async () => { const r = run(); return r.error ? r : { data: r.data[0] || null, error: null }; };
    q.single = async () => { const r = run(); return r.error ? r : { data: r.data[0] || null, error: r.data[0] ? null : { message: 'no rows' } }; };
    q.then = (resolve, reject) => Promise.resolve(run()).then(resolve, reject);
    return q;
  };
  const rpc = async (name, { p }) => {
    if (name !== 'post_journal_entry') return { data: null, error: { message: `no rpc ${name}` } };
    if (!mockLedgerSourceTypes.has(p.source_type)) return { data: null, error: { message: 'violates check constraint "journal_entries_source_type_check"' } };
    const dupe = mockDb.journal.find((e) => e.source_type === p.source_type && e.source_id === p.source_id);
    if (dupe) return { data: dupe.id, error: null };
    const d = p.lines.reduce((s, l) => s + l.debit, 0), c = p.lines.reduce((s, l) => s + l.credit, 0);
    if (Math.round(d * 100) !== Math.round(c * 100)) return { data: null, error: { message: `unbalanced ${d} != ${c}` } };
    if (p.lines.some((l) => !((l.debit > 0) !== (l.credit > 0)))) return { data: null, error: { message: 'bad line' } };
    const entry = { id: `je-${++mockDb.seq}`, ...p };
    mockDb.journal.push(entry);
    // journal_entries is readable too (routeAutoPayoutService checks the capture entry).
    (mockDb.tables.journal_entries = mockDb.tables.journal_entries || []).push({ id: entry.id, source_type: p.source_type, source_id: p.source_id });
    return { data: entry.id, error: null };
  };
  return { supabaseAdmin: { from, rpc } };
});

// ── edges ───────────────────────────────────────────────────────────────────
const mockFlags = {};
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: async (k) => !!mockFlags[k] }));
jest.mock('../../services/platformConfig', () => ({
  getConfig: async () => ({ clearingDays: 7, gstRate: 0.18, feeOnlyMode: false, payoutReconcilerMode: 'live', tds_rate: 0.001, tcs_rate: 0.005 }),
}));
jest.mock('../../services/planService', () => ({ resolveVendorPlan: () => 'starter', getRate: async () => 5 }));
jest.mock('../../services/razorpayConfig', () => {
  const Razorpay = jest.requireActual('razorpay');
  const client = new Razorpay({ key_id: 'rzp_test_fake', key_secret: 'fake_secret' });
  return { getClient: async () => client, isConfigured: async () => true };
});
jest.mock('../../services/payoutEligibility', () => ({ isPayoutEligible: async () => ({ eligible: true, reasons: [] }) }));
jest.mock('../../services/routeAccountService', () => ({ createLinkedAccount: jest.fn() }));
jest.mock('../../services/razorpaySubscriptions', () => ({}));
jest.mock('../../services/community/membershipNotify', () => ({ renewed: jest.fn(), newMember: jest.fn(), welcome: jest.fn(), confirmed: jest.fn(), planChanged: jest.fn(), cancelled: jest.fn(), ended: jest.fn(), renewalReminder: jest.fn() }));
jest.mock('../../utils/inAppNotify', () => ({ inAppNotify: jest.fn() }));
jest.mock('../../utils/adminAlert', () => ({ adminAlert: jest.fn(() => Promise.resolve()) }));
jest.mock('../../utils/logger', () => ({ securityLog: jest.fn(), auditLog: jest.fn() }));
jest.mock('../../utils/sentry', () => ({ captureException: jest.fn() }));
jest.mock('../../services/payoutEmails', () => ({
  sendPayoutSent: jest.fn(() => Promise.resolve()), sendEarningReversed: jest.fn(() => Promise.resolve()),
  sendPayoutFailed: jest.fn(() => Promise.resolve()), sendVerificationNeeded: jest.fn(() => Promise.resolve()),
}));

const billing = require('../../services/membershipBillingService');
const charges = require('../../services/membershipCharges');
const route = require('../../services/routeAutoPayoutService');
const payoutReconciler = require('../../services/payoutReconciler');
const ledgerReconciler = require('../../services/ledger/ledgerReconciler');
const { inAppNotify } = require('../../utils/inAppNotify');

const DAY = 86400000;
const flush = () => new Promise((r) => setImmediate(r));
const chargesTable = () => mockDb.tables.membership_charges || [];
const entries = (type) => mockDb.journal.filter((e) => e.source_type === type);
const net = (code, sourceId) => mockDb.journal
  .filter((e) => e.source_id === sourceId || e.lines.some((l) => l.order_item_id === sourceId))
  .flatMap((e) => e.lines).filter((l) => l.account_code === code)
  .reduce((s, l) => Math.round((s + l.credit - l.debit) * 100) / 100, 0);

const T0 = Date.UTC(2026, 11, 1, 10, 0, 0);
const subNotes = { kind: 'membership', member_id: 'm1', host_id: 'h1', tier_id: 't1' };
const capture = (id, amount, extra = {}) => {
  mockRzp.payments[id] = { id, entity: 'payment', amount, fee: 1180, tax: 180, status: 'captured', created_at: Math.floor(T0 / 1000), ...extra };
  return mockRzp.payments[id];
};
const subscriptionCharge = (payId = 'pay_sub1', amount = 49900) => billing.activateFromSubscription({
  rzpSub: { id: 'sub_1', notes: subNotes, current_end: Math.floor((T0 + 30 * DAY) / 1000) },
  rzpPayment: capture(payId, amount),
});

beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ['setImmediate', 'setTimeout', 'clearTimeout', 'nextTick', 'queueMicrotask', 'setInterval', 'clearInterval'] });
  jest.setSystemTime(T0);
  jest.clearAllMocks();
  Object.assign(mockRzp, { payments: {}, transfers: {}, seq: 0, calls: [] });
  mockDb.tables = {
    profiles: [{ id: 'h1', plan: 'starter', host_entity_type: 'individual_huf', billing_details: {}, paid_enabled: true }],
    kyc_submissions: [{ id: 'k1', user_id: 'h1', pan_number: 'ABCDE1234F', razorpay_account_id: 'acc_H',
      razorpay_product_id: 'acc_prd_1', route_activation_status: 'activated', status: 'approved' }],
    community_membership_subscriptions: [],
    platform_settings: [{ key: 'payout_alert_last_at', value: Date.now() }],
  };
  mockDb.journal = []; mockDb.missingCols = new Set(); mockDb.seq = 0;
  for (const k of Object.keys(mockFlags)) delete mockFlags[k];
  mockFlags.route_sale_payouts = true;
});
afterEach(() => jest.useRealTimers());

describe('happy path: charge → ledger → held transfer → release → settled', () => {
  test('subscription charge', async () => {
    await subscriptionCharge();
    await flush();

    const [row] = chargesTable();
    expect(row).toMatchObject({ kind: 'subscription', razorpay_payment_id: 'pay_sub1', payment_status: 'paid' });
    expect(row.vendor_amount).toBeGreaterThan(0);

    // Ledger: one balanced MEMBERSHIP_PAYMENT, host share in Vendor Payables.
    expect(entries('MEMBERSHIP_PAYMENT')).toHaveLength(1);
    expect(net('2000', row.id)).toBe(row.vendor_amount);

    // Route: a held transfer of exactly vendor_amount to the host's linked account,
    // held until paid_at + 7 days, tagged with the charge.
    const t = mockRzp.transfers[row.razorpay_transfer_id];
    expect(t).toMatchObject({ source: 'pay_sub1', recipient: 'acc_H', amount: Math.round(row.vendor_amount * 100), on_hold: true,
      notes: { source: 'membership', source_id: row.id, host_id: 'h1' } });
    expect(t.on_hold_until).toBe(Math.floor((T0 + 7 * DAY) / 1000));
    expect(row.transfer_status).toBe('pending');

    // Day 6: not matured, the reconciler leaves it alone.
    jest.setSystemTime(T0 + 6 * DAY);
    await payoutReconciler.reconcile();
    expect(t.on_hold).toBe(true);
    expect(entries('SETTLEMENT')).toHaveLength(0);

    // Day 8: matured → hold lifted, SETTLEMENT posted, host told.
    jest.setSystemTime(T0 + 8 * DAY);
    await payoutReconciler.reconcile();
    expect(t.on_hold).toBe(false);
    expect(mockRzp.calls).toContain(`patch /v1/transfers/${t.id}`);
    expect(entries('SETTLEMENT')).toHaveLength(1);
    expect(entries('SETTLEMENT')[0].source_id).toBe(row.id);
    expect(chargesTable()[0].transfer_released_at).toBeTruthy();
    expect(inAppNotify).toHaveBeenCalledWith(expect.objectContaining({ userId: 'h1', type: 'PAYOUT_UPDATE',
      title: `Payout sent: ₹${row.vendor_amount.toFixed(2)}` }));

    // A late transfer.processed webhook does not post a second SETTLEMENT.
    await route.handleTransferWebhook({ ...t, status: 'processed' });
    expect(entries('SETTLEMENT')).toHaveLength(1);

    // settlement.processed: the money reached the host's bank.
    t.recipient_settlement_id = 'setl_1'; t.settlement_status = 'settled';
    const r = await route.handleSettlementWebhook({ id: 'setl_1' });
    expect(r).toMatchObject({ handled: true, settled: 1 });
    expect(chargesTable()[0]).toMatchObject({ transfer_settlement_status: 'settled', recipient_settlement_id: 'setl_1' });
    expect(chargesTable()[0].transfer_settled_at).toBeTruthy();
    expect(inAppNotify).toHaveBeenLastCalledWith(expect.objectContaining({ title: expect.stringMatching(/^Settled to your bank/) }));

    // Books: owed at capture, relieved at release → the host is owed nothing on this charge.
    expect(net('2000', row.id)).toBe(0);
  });

  test('upgrade charge (one-time order payment)', async () => {
    capture('pay_up1', 124950);
    await charges.recordUpgradeCharge({ notes: { member_id: 'm1', host_id: 'h1', tier_id: 't2' }, orderId: 'order_up1', paymentId: 'pay_up1', amountInr: 1249.5 });
    await flush();
    const [row] = chargesTable();
    expect(row.kind).toBe('upgrade');
    expect(row.razorpay_fee_actual + row.razorpay_tax_actual).toBe(11.8); // the real fee, fetched over the SDK
    expect(entries('MEMBERSHIP_PAYMENT')).toHaveLength(1);
    const t = mockRzp.transfers[row.razorpay_transfer_id];
    expect(t.amount).toBe(Math.round(row.vendor_amount * 100));

    jest.setSystemTime(T0 + 8 * DAY);
    await payoutReconciler.reconcile();
    expect(t.on_hold).toBe(false);
    expect(entries('SETTLEMENT')).toHaveLength(1);
  });

  test('a redelivered charge webhook neither posts nor transfers twice', async () => {
    await subscriptionCharge();
    await subscriptionCharge();
    await flush();
    expect(chargesTable()).toHaveLength(1);
    expect(entries('MEMBERSHIP_PAYMENT')).toHaveLength(1);
    expect(Object.keys(mockRzp.transfers)).toHaveLength(1);
  });

  test('a missed capture transfer is created by the reconciler; a missed entry by the ledger reconciler', async () => {
    mockFlags.route_sale_payouts = false;
    await subscriptionCharge();
    await flush();
    mockDb.journal = []; mockDb.tables.journal_entries = [];
    expect(Object.keys(mockRzp.transfers)).toHaveLength(0);

    mockFlags.route_sale_payouts = true;
    await payoutReconciler.reconcile();
    expect(Object.keys(mockRzp.transfers)).toHaveLength(1);
    await ledgerReconciler.reconcile();
    expect(entries('MEMBERSHIP_PAYMENT')).toHaveLength(1);
  });
});

test('v3.251 not applied: release defers SETTLEMENT; the ledger reconciler posts both legs once it is', async () => {
  mockLedgerSourceTypes.delete('MEMBERSHIP_PAYMENT');
  try {
    await subscriptionCharge();
    await flush();
    expect(entries('MEMBERSHIP_PAYMENT')).toHaveLength(0);          // capture post rejected, logged
    jest.setSystemTime(T0 + 8 * DAY);
    await payoutReconciler.reconcile();
    expect(chargesTable()[0].transfer_status).toBe('processed');      // money released
    expect(entries('SETTLEMENT')).toHaveLength(0);                    // never debit an uncredited payable
  } finally {
    mockLedgerSourceTypes.add('MEMBERSHIP_PAYMENT');
  }
  await ledgerReconciler.reconcile();
  expect(entries('MEMBERSHIP_PAYMENT')).toHaveLength(1);
  expect(entries('SETTLEMENT')).toHaveLength(1);
  expect(net('2000', chargesTable()[0].id)).toBe(0);
});

describe('when the host must NOT be paid', () => {
  test('full refund → held transfer reversed, never released', async () => {
    await subscriptionCharge();
    await flush();
    const row = chargesTable()[0];
    // markPurchaseRefunded (paymentController) does exactly this on a full refund.
    await route.reverseHeld('membership', row, { reason: 'refund rfnd_1' });
    row.payment_status = 'refunded';
    expect(mockRzp.transfers[row.razorpay_transfer_id].status).toBe('reversed');
    expect(chargesTable()[0].transfer_status).toBe('reversed');

    jest.setSystemTime(T0 + 8 * DAY);
    await payoutReconciler.reconcile();
    expect(entries('SETTLEMENT')).toHaveLength(0);
  });

  test('lost dispute → reversed via the payment id', async () => {
    await subscriptionCharge();
    await flush();
    const row = chargesTable()[0];
    const r = await route.reverseByPaymentId('pay_sub1', 'dispute disp_1 (payment.dispute.lost)');
    expect(r).toMatchObject({ ok: true, reversed: true });
    expect(mockRzp.transfers[row.razorpay_transfer_id].status).toBe('reversed');

    jest.setSystemTime(T0 + 8 * DAY);
    await payoutReconciler.reconcile();
    expect(entries('SETTLEMENT')).toHaveLength(0);
  });

  test('route_sale_payouts OFF → books the charge, moves no money', async () => {
    mockFlags.route_sale_payouts = false;
    await subscriptionCharge();
    await flush();
    expect(entries('MEMBERSHIP_PAYMENT')).toHaveLength(1);
    expect(mockRzp.calls.filter((c) => c.includes('/transfers'))).toEqual([]);
    jest.setSystemTime(T0 + 8 * DAY);
    await payoutReconciler.reconcile();
    expect(mockRzp.calls.filter((c) => c.includes('/transfers'))).toEqual([]);
  });

  test('demo money → never transferred', async () => {
    await subscriptionCharge('pay_demo_1');
    await flush();
    await payoutReconciler.reconcile();
    expect(Object.keys(mockRzp.transfers)).toHaveLength(0);
    expect(chargesTable()[0].razorpay_transfer_id).toBeUndefined();
  });

  test('transfer columns missing → skipped, never transferred', async () => {
    mockDb.missingCols = new Set(['transfer_status', 'razorpay_transfer_id']);
    await subscriptionCharge();
    await flush();
    expect(chargesTable()).toHaveLength(1);                 // the charge is still recorded
    expect(entries('MEMBERSHIP_PAYMENT')).toHaveLength(1);  // and booked
    await payoutReconciler.reconcile();
    expect(Object.keys(mockRzp.transfers)).toHaveLength(0);
  });
});
