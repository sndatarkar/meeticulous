'use strict';
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
const { supabaseAdmin } = require('../../config/supabase');
const { computeSettlementBalance, computeAllSettlementBalances } = require('../../services/settlementService');

// Paged like PostgREST: range(from, to) yields that slice of result.data.
const chain = (result) => {
  const c = {};
  for (const m of ['select', 'eq', 'not', 'order']) c[m] = jest.fn(() => c);
  c.range = jest.fn((from, to) => Promise.resolve(
    result.error ? result : { ...result, data: (result.data || []).slice(from, to + 1) }));
  return c;
};

const NOW = Date.UTC(2026, 5, 20, 0, 0, 0); // 2026-06-20
const daysAgo = (d) => new Date(NOW - d * 86400000).toISOString();

const mockData = (bookings, payouts) => {
  supabaseAdmin.from.mockImplementation((t) => {
    if (t === 'bookings') return chain({ data: bookings });
    if (t === 'payout_requests') return chain({ data: payouts });
    return chain({ data: [] });
  });
};

beforeEach(() => jest.clearAllMocks());

test('matured eligible booking (completed > window ago) counts as available', async () => {
  mockData(
    [{ vendor_amount: 500, settlement_status: 'eligible_for_settlement', completed_at: daysAgo(10), payment_status: 'paid' }],
    []
  );
  const b = await computeSettlementBalance('h1', 7, NOW);
  expect(b.available).toBe(500);
  expect(b.clearing).toBe(0);
});

test('eligible booking still in clearing window is clearing, not available', async () => {
  mockData(
    [{ vendor_amount: 300, settlement_status: 'eligible_for_settlement', completed_at: daysAgo(2), payment_status: 'paid' }],
    []
  );
  const b = await computeSettlementBalance('h1', 7, NOW);
  expect(b.available).toBe(0);
  expect(b.clearing).toBe(300);
});

test('paid-but-not-completed booking is pendingCompletion only', async () => {
  mockData(
    [{ vendor_amount: 200, settlement_status: 'pending_completion', completed_at: null, payment_status: 'paid' }],
    []
  );
  const b = await computeSettlementBalance('h1', 7, NOW);
  expect(b.available).toBe(0);
  expect(b.clearing).toBe(0);
  expect(b.pendingCompletion).toBe(200);
});

test('cancelled and not_eligible bookings are excluded from all buckets', async () => {
  mockData(
    [
      { vendor_amount: 999, settlement_status: 'cancelled', completed_at: daysAgo(30), payment_status: 'paid' },
      { vendor_amount: 888, settlement_status: 'not_eligible', completed_at: daysAgo(30), payment_status: 'paid' },
    ],
    []
  );
  const b = await computeSettlementBalance('h1', 7, NOW);
  expect(b.available).toBe(0);
  expect(b.clearing).toBe(0);
  expect(b.pendingCompletion).toBe(0);
  expect(b.lifetimeEarned).toBe(0);
});

test('payouts (pending/approved/paid) reduce available; report inflight and paidOut', async () => {
  mockData(
    [{ vendor_amount: 1000, settlement_status: 'eligible_for_settlement', completed_at: daysAgo(10), payment_status: 'paid' }],
    [
      { amount: 200, status: 'paid' },
      { amount: 100, status: 'approved' },
      { amount: 50, status: 'pending' },
      { amount: 999, status: 'rejected' },
    ]
  );
  const b = await computeSettlementBalance('h1', 7, NOW);
  expect(b.available).toBe(650);
  expect(b.paidOut).toBe(200);
  expect(b.inflight).toBe(150);
});

test('available never negative when over-claimed', async () => {
  mockData(
    [{ vendor_amount: 100, settlement_status: 'eligible_for_settlement', completed_at: daysAgo(10), payment_status: 'paid' }],
    [{ amount: 500, status: 'paid' }]
  );
  const b = await computeSettlementBalance('h1', 7, NOW);
  expect(b.available).toBe(0);
});

test('negative vendor_amount is clamped to 0 (cannot suppress a real balance)', async () => {
  mockData(
    [
      { vendor_amount: 500, settlement_status: 'eligible_for_settlement', completed_at: daysAgo(10), payment_status: 'paid' },
      { vendor_amount: -400, settlement_status: 'eligible_for_settlement', completed_at: daysAgo(10), payment_status: 'paid' },
    ],
    []
  );
  const b = await computeSettlementBalance('h1', 7, NOW);
  expect(b.available).toBe(500); // the -400 row contributes 0, not -400
});

test('booking completed exactly at cutoff counts as matured (<= cutoff)', async () => {
  mockData(
    [{ vendor_amount: 400, settlement_status: 'eligible_for_settlement', completed_at: daysAgo(7), payment_status: 'paid' }],
    []
  );
  const b = await computeSettlementBalance('h1', 7, NOW);
  expect(b.available).toBe(400);
});

test('zero-day window makes eligible bookings immediately available', async () => {
  mockData(
    [{ vendor_amount: 250, settlement_status: 'eligible_for_settlement', completed_at: daysAgo(0), payment_status: 'paid' }],
    []
  );
  const b = await computeSettlementBalance('h1', 0, NOW);
  expect(b.available).toBe(250);
});

test('throws when the bookings query errors (no silent all-zeros)', async () => {
  supabaseAdmin.from.mockImplementation((t) => {
    if (t === 'bookings') return chain({ data: null, error: { message: 'connection refused' } });
    return chain({ data: [] });
  });
  await expect(computeSettlementBalance('h1', 7, NOW)).rejects.toThrow(/bookings query failed/);
});

test('scopes the bookings query to the given host_id', async () => {
  const calls = [];
  const spyChain = (result) => {
    const c = {};
    c.select = jest.fn(() => c);
    c.eq = jest.fn((col, val) => { calls.push([col, val]); return c; });
    c.order = jest.fn(() => c);
    c.range = jest.fn(() => Promise.resolve(result));
    return c;
  };
  supabaseAdmin.from.mockImplementation(() => spyChain({ data: [] }));
  await computeSettlementBalance('host-xyz', 7, NOW);
  expect(calls).toContainEqual(['host_id', 'host-xyz']);
});

test('eligible booking with null completed_at goes to clearing, not dropped', async () => {
  mockData(
    [{ vendor_amount: 150, settlement_status: 'eligible_for_settlement', completed_at: null, payment_status: 'paid' }],
    []
  );
  const b = await computeSettlementBalance('h1', 7, NOW);
  expect(b.available).toBe(0);
  expect(b.clearing).toBe(150);
});

// --- auto Route rail (v3.99 transfer_status) double-pay guard ---

test('a matured booking already PAID via auto transfer (processed) is paidOut, NOT available', async () => {
  mockData(
    [{ vendor_amount: 500, settlement_status: 'eligible_for_settlement', completed_at: daysAgo(10), payment_status: 'paid', transfer_status: 'processed' }],
    []
  );
  const b = await computeSettlementBalance('h1', 7, NOW);
  expect(b.available).toBe(0);       // cannot be withdrawn again
  expect(b.paidOut).toBe(500);       // reflected as already paid
  expect(b.clearing).toBe(0);
});

test('a HELD booking (pending transfer) reads as in-transit (clearing), NOT available', async () => {
  mockData(
    [{ vendor_amount: 400, settlement_status: 'eligible_for_settlement', completed_at: daysAgo(10), payment_status: 'paid', transfer_status: 'pending' }],
    []
  );
  const b = await computeSettlementBalance('h1', 7, NOW);
  expect(b.available).toBe(0);
  expect(b.clearing).toBe(400);
});

test('a transfer being CREATED (claim held) is in-transit, NOT manually withdrawable (ASH-35)', async () => {
  mockData(
    [{ vendor_amount: 350, settlement_status: 'eligible_for_settlement', completed_at: daysAgo(10), payment_status: 'paid', transfer_status: 'creating' }],
    []
  );
  const b = await computeSettlementBalance('h1', 7, NOW);
  expect(b.available).toBe(0);
  expect(b.clearing).toBe(350);
});

test('a FAILED / REVERSED transfer means the host was not paid — money stays owed', async () => {
  mockData(
    [
      { vendor_amount: 300, settlement_status: 'eligible_for_settlement', completed_at: daysAgo(10), payment_status: 'paid', transfer_status: 'failed' },
      { vendor_amount: 200, settlement_status: 'eligible_for_settlement', completed_at: daysAgo(10), payment_status: 'paid', transfer_status: 'reversed' },
    ],
    []
  );
  const b = await computeSettlementBalance('h1', 7, NOW);
  expect(b.available).toBe(500);     // both fall through to the manual rail
  expect(b.paidOut).toBe(0);
});

test('lifetimeEarned still counts auto-paid money (matured moved to paidOut, not lost)', async () => {
  mockData(
    [
      { vendor_amount: 500, settlement_status: 'eligible_for_settlement', completed_at: daysAgo(10), payment_status: 'paid', transfer_status: 'processed' },
      { vendor_amount: 100, settlement_status: 'eligible_for_settlement', completed_at: daysAgo(10), payment_status: 'paid' },
    ],
    []
  );
  const b = await computeSettlementBalance('h1', 7, NOW);
  expect(b.available).toBe(100);
  expect(b.lifetimeEarned).toBe(600);
});

test('F-04: refunded payment_status is excluded from withdrawable balance even if settlement_status lags', async () => {
  mockData(
    [{ vendor_amount: 500, settlement_status: 'eligible_for_settlement', completed_at: daysAgo(10), payment_status: 'refunded', transfer_status: 'reversed' }],
    []
  );
  const b = await computeSettlementBalance('h1', 7, NOW);
  expect(b.available).toBe(0);
  expect(b.lifetimeEarned).toBe(0);
});

test('pages past the 1,000-row cap: 2,500 matured bookings all count (single host)', async () => {
  const many = Array.from({ length: 2500 }, () => (
    { vendor_amount: 10, settlement_status: 'eligible_for_settlement', completed_at: daysAgo(10), payment_status: 'paid' }));
  mockData(many, []);
  const b = await computeSettlementBalance('h1', 7, NOW);
  expect(b.available).toBe(25000);
});

test('pages past the 1,000-row cap: batch balances include every booking and payout', async () => {
  const many = Array.from({ length: 2500 }, (_, i) => (
    { host_id: i % 2 ? 'h2' : 'h1', vendor_amount: 10, settlement_status: 'eligible_for_settlement', completed_at: daysAgo(10), payment_status: 'paid' }));
  const payouts = Array.from({ length: 1200 }, () => ({ host_id: 'h1', amount: 1, status: 'paid' }));
  mockData(many, payouts);
  const all = await computeAllSettlementBalances(7, NOW);
  expect(all.get('h1').available).toBe(12500 - 1200);
  expect(all.get('h2').available).toBe(12500);
});

test('a failed page surfaces as an error, never a partial balance', async () => {
  supabaseAdmin.from.mockImplementation(() => chain({ data: null, error: { message: 'boom' } }));
  await expect(computeSettlementBalance('h1', 7, NOW)).rejects.toThrow('bookings query failed: boom');
});

// ── Digital product earnings (startup audit F-03): paid product sales are owed to
// the host through the same manual payout rail. Delivered instantly, so they
// mature clearingDays after the sale (the refund/chargeback window).
const mockWithProducts = (bookings, payouts, products) => {
  supabaseAdmin.from.mockImplementation((t) => {
    if (t === 'bookings') return chain({ data: bookings });
    if (t === 'payout_requests') return chain({ data: payouts });
    if (t === 'product_purchases') return chain({ data: products });
    return chain({ data: [] });
  });
};

test('paid product sale older than the clearing window is available', async () => {
  mockWithProducts([], [], [{ vendor_amount: 400, payment_status: 'paid', created_at: daysAgo(10) }]);
  const b = await computeSettlementBalance('h1', 7, NOW);
  expect(b.available).toBe(400);
  expect(b.lifetimeEarned).toBe(400);
});

test('recent product sale is clearing, not available', async () => {
  mockWithProducts([], [], [{ vendor_amount: 250, payment_status: 'paid', created_at: daysAgo(2) }]);
  const b = await computeSettlementBalance('h1', 7, NOW);
  expect(b.available).toBe(0);
  expect(b.clearing).toBe(250);
});

test('refunded and unpaid product rows are never owed', async () => {
  mockWithProducts([], [], [
    { vendor_amount: 999, payment_status: 'refunded', created_at: daysAgo(30) },
    { vendor_amount: 888, payment_status: 'unpaid', created_at: daysAgo(30) },
  ]);
  const b = await computeSettlementBalance('h1', 7, NOW);
  expect(b.available).toBe(0);
  expect(b.clearing).toBe(0);
  expect(b.lifetimeEarned).toBe(0);
});

test('payouts are netted against booking + product earnings together', async () => {
  mockWithProducts(
    [{ vendor_amount: 500, settlement_status: 'eligible_for_settlement', completed_at: daysAgo(10), payment_status: 'paid' }],
    [{ amount: 600, status: 'paid' }],
    [{ vendor_amount: 300, payment_status: 'paid', created_at: daysAgo(10) }],
  );
  const b = await computeSettlementBalance('h1', 7, NOW);
  expect(b.available).toBe(200);
  expect(b.paidOut).toBe(600);
});

test('batch balances include each host\'s product earnings', async () => {
  mockWithProducts(
    [{ host_id: 'h1', vendor_amount: 100, settlement_status: 'eligible_for_settlement', completed_at: daysAgo(10), payment_status: 'paid' }],
    [],
    [
      { host_id: 'h1', vendor_amount: 50, payment_status: 'paid', created_at: daysAgo(10) },
      { host_id: 'h2', vendor_amount: 70, payment_status: 'paid', created_at: daysAgo(1) },
      { host_id: 'h2', vendor_amount: 90, payment_status: 'refunded', created_at: daysAgo(10) },
    ],
  );
  const all = await computeAllSettlementBalances(7, NOW);
  expect(all.get('h1').available).toBe(150);
  expect(all.get('h2').clearing).toBe(70);
  expect(all.get('h2').available).toBe(0);
});

test('a product read failure fails soft: booking balance still returned', async () => {
  supabaseAdmin.from.mockImplementation((t) => {
    if (t === 'bookings') return chain({ data: [{ vendor_amount: 500, settlement_status: 'eligible_for_settlement', completed_at: daysAgo(10), payment_status: 'paid' }] });
    if (t === 'product_purchases') return chain({ data: null, error: { message: 'column does not exist' } });
    return chain({ data: [] });
  });
  const b = await computeSettlementBalance('h1', 7, NOW);
  expect(b.available).toBe(500);
});

// Demo/seed money (razorpay_payment_id 'pay_demo…') sits on real host accounts to
// populate dashboards. It never moved through Razorpay, so it is never owed.
test('demo bookings and demo product sales are never owed', async () => {
  mockWithProducts(
    [
      { vendor_amount: 500, settlement_status: 'eligible_for_settlement', completed_at: daysAgo(10), payment_status: 'paid', razorpay_payment_id: 'pay_demo_1' },
      { vendor_amount: 200, settlement_status: 'eligible_for_settlement', completed_at: daysAgo(10), payment_status: 'paid', razorpay_payment_id: 'pay_real1' },
      { vendor_amount: 100, settlement_status: 'eligible_for_settlement', completed_at: daysAgo(10), payment_status: 'paid', razorpay_payment_id: null },
    ],
    [],
    [
      { vendor_amount: 300, payment_status: 'paid', created_at: daysAgo(10), razorpay_payment_id: 'pay_demoXYZ' },
      { vendor_amount: 40, payment_status: 'paid', created_at: daysAgo(10), razorpay_payment_id: 'pay_real2' },
    ],
  );
  const b = await computeSettlementBalance('h1', 7, NOW);
  expect(b.available).toBe(340);
  expect(b.lifetimeEarned).toBe(340);
});

test('batch balances skip demo money too', async () => {
  mockWithProducts(
    [{ host_id: 'h1', vendor_amount: 500, settlement_status: 'eligible_for_settlement', completed_at: daysAgo(10), payment_status: 'paid', razorpay_payment_id: 'pay_demo_1' }],
    [],
    [{ host_id: 'h1', vendor_amount: 300, payment_status: 'paid', created_at: daysAgo(10), razorpay_payment_id: 'pay_demo_2' }],
  );
  const all = await computeAllSettlementBalances(7, NOW);
  expect(all.get('h1')?.available || 0).toBe(0);
  expect(all.get('h1')?.lifetimeEarned || 0).toBe(0);
});

// Courses and memberships (startup audit F-03): same rail as products.
const mockAll = ({ bookings = [], payouts = [], products = [], courses = [], members = [] }) => {
  supabaseAdmin.from.mockImplementation((t) => chain({ data: ({
    bookings, payout_requests: payouts, product_purchases: products,
    course_purchases: courses, membership_charges: members,
  })[t] || [] }));
};

test('paid course sales with a vendor_amount are owed; rows without one (pre-v3.246) are not', async () => {
  mockAll({ courses: [
    { vendor_amount: 800, payment_status: 'paid', created_at: daysAgo(10), razorpay_payment_id: 'pay_c1' },
    { vendor_amount: null, payment_status: 'paid', created_at: daysAgo(10), razorpay_payment_id: 'pay_c2' },
    { vendor_amount: 100, payment_status: 'paid', created_at: daysAgo(1), razorpay_payment_id: 'pay_c3' },
    { vendor_amount: 900, payment_status: 'paid', created_at: daysAgo(10), razorpay_payment_id: 'pay_demo_c' },
  ] });
  const b = await computeSettlementBalance('h1', 7, NOW);
  expect(b.available).toBe(800);
  expect(b.clearing).toBe(100);
});

test('membership charges mature on paid_at; cancelled / moving ones are skipped', async () => {
  mockAll({ members: [
    { vendor_amount: 300, payment_status: 'paid', paid_at: daysAgo(10), settlement_status: 'pending_completion', transfer_status: null },
    { vendor_amount: 50, payment_status: 'paid', paid_at: daysAgo(2), settlement_status: 'pending_completion', transfer_status: null },
    { vendor_amount: 999, payment_status: 'paid', paid_at: daysAgo(10), settlement_status: 'cancelled', transfer_status: null },
    { vendor_amount: 777, payment_status: 'paid', paid_at: daysAgo(10), settlement_status: 'pending_completion', transfer_status: 'processed' },
  ] });
  const b = await computeSettlementBalance('h1', 7, NOW);
  expect(b.available).toBe(300);
  expect(b.clearing).toBe(50);
});

test('batch balances include course and membership earnings per host', async () => {
  mockAll({
    courses: [{ host_id: 'h1', vendor_amount: 800, payment_status: 'paid', created_at: daysAgo(10) }],
    members: [{ host_id: 'h2', vendor_amount: 300, payment_status: 'paid', paid_at: daysAgo(10), settlement_status: 'pending_completion' }],
  });
  const all = await computeAllSettlementBalances(7, NOW);
  expect(all.get('h1').available).toBe(800);
  expect(all.get('h2').available).toBe(300);
});

// Route sale rail (route_sale_payouts): a sale already paid or in flight by its own
// Route transfer is never withdrawable here too (double-pay guard, as for bookings).
test('product / course sales on the Route rail are not available', async () => {
  mockAll({
    products: [
      { vendor_amount: 100, payment_status: 'paid', created_at: daysAgo(10), transfer_status: 'pending' },
      { vendor_amount: 200, payment_status: 'paid', created_at: daysAgo(10), transfer_status: 'creating' },
      { vendor_amount: 40, payment_status: 'paid', created_at: daysAgo(10), transfer_status: 'failed' },
    ],
    courses: [
      { vendor_amount: 300, payment_status: 'paid', created_at: daysAgo(10), transfer_status: 'processed' },
      { vendor_amount: 60, payment_status: 'paid', created_at: daysAgo(10), transfer_status: null },
    ],
  });
  const b = await computeSettlementBalance('h1', 7, NOW);
  expect(b.available).toBe(100); // 40 failed + 60 untouched
});

test('product sales read falls back to the pre-v3.248 columns', async () => {
  const selects = [];
  supabaseAdmin.from.mockImplementation((t) => {
    if (t !== 'product_purchases') return chain({ data: [] });
    const c = chain({ data: [{ vendor_amount: 70, payment_status: 'paid', created_at: daysAgo(10) }] });
    c.select = jest.fn((cols) => {
      selects.push(cols);
      return cols.includes('transfer_status')
        ? chain({ data: null, error: { code: '42703', message: 'column product_purchases.transfer_status does not exist' } })
        : c;
    });
    return c;
  });
  const b = await computeSettlementBalance('h1', 7, NOW);
  expect(b.available).toBe(70);
  expect(selects).toEqual([expect.stringContaining('transfer_status'), expect.not.stringContaining('transfer_status')]);
});
