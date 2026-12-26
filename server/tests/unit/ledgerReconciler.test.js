jest.mock('../../services/ledger/postingService', () => ({ postSafe: jest.fn() }));
jest.mock('../../services/ledger/journalTemplates', () => ({
  orderPaymentEntry: jest.fn(() => ({ description: 'o', lines: [] })),
  subscriptionPaymentEntry: jest.fn(() => ({ description: 's', lines: [] })),
  productPaymentEntry: jest.fn(() => ({ description: 'p', lines: [] })),
  membershipPaymentEntry: jest.fn(() => ({ description: 'm', lines: [] })),
  coursePaymentEntry: jest.fn(() => ({ description: 'c', lines: [] })),
  payoutEntry: jest.fn(() => ({ description: 'po', lines: [] })),
}));
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));

const { supabaseAdmin } = require('../../config/supabase');
const { postSafe } = require('../../services/ledger/postingService');
const { orderPaymentEntry } = require('../../services/ledger/journalTemplates');
const reconciler = require('../../services/ledger/ledgerReconciler');

// A chain whose terminal awaited value resolves to `result`. Every builder
// method returns the same chain; awaiting it (via .then) yields `result`.
const makeChain = (result) => {
  const chain = {};
  for (const m of ['select', 'eq', 'gt', 'is', 'not', 'in', 'order', 'limit']) {
    chain[m] = jest.fn(() => chain);
  }
  chain.then = (resolve) => resolve(result);
  return chain;
};

beforeEach(() => jest.clearAllMocks());

test('reposts a paid booking that has no journal entry', async () => {
  const booking = {
    id: 'b1', host_id: 'v1', paid_at: '2026-06-13T00:00:00Z',
    customer_total: 1011.8, vendor_amount: 917.4, platform_fee_amount: 10,
    platform_fee_gst: 1.8, commission_applied: 50, commission_gst: 9,
    razorpay_fee_actual: 20, razorpay_tax_actual: 3.6, services: { price: 1000 },
  };
  supabaseAdmin.from.mockImplementation((table) => {
    if (table === 'bookings') return makeChain({ data: [booking], error: null });
    if (table === 'journal_entries') return makeChain({ data: [], error: null }); // none posted yet
    if (table === 'subscription_payments') return makeChain({ data: [], error: null });
    return makeChain({ data: [], error: null });
  });
  postSafe.mockResolvedValue('entry-uuid');

  const result = await reconciler.reconcile();
  expect(postSafe).toHaveBeenCalledTimes(1);
  expect(postSafe.mock.calls[0][0].sourceType).toBe('ORDER_PAYMENT');
  expect(postSafe.mock.calls[0][0].sourceId).toBe('b1');
  expect(result.reposted).toBe(1);
});

test('skips a booking that already has a journal entry', async () => {
  const booking = { id: 'b1', host_id: 'v1', paid_at: '2026-06-13T00:00:00Z', customer_total: 1011.8, vendor_amount: 917.4, platform_fee_amount: 10, platform_fee_gst: 1.8, commission_applied: 50, commission_gst: 9, razorpay_fee_actual: 20, razorpay_tax_actual: 3.6, services: { price: 1000 } };
  supabaseAdmin.from.mockImplementation((table) => {
    if (table === 'bookings') return makeChain({ data: [booking], error: null });
    if (table === 'journal_entries') return makeChain({ data: [{ source_id: 'b1' }], error: null }); // already posted
    if (table === 'subscription_payments') return makeChain({ data: [], error: null });
    return makeChain({ data: [], error: null });
  });
  const result = await reconciler.reconcile();
  expect(postSafe).not.toHaveBeenCalled();
  expect(result.reposted).toBe(0);
});

test('reposts a paid product purchase with no journal entry', async () => {
  const purchase = {
    id: 'pp1', host_id: 'v1', created_at: '2026-06-25T00:00:00Z',
    amount_paid: 500, platform_fee: 10, customer_total: 510, vendor_amount: 487.96,
    razorpay_fee_actual: 10.2, razorpay_tax_actual: 1.84,
  };
  supabaseAdmin.from.mockImplementation((table) => {
    if (table === 'product_purchases') return makeChain({ data: [purchase], error: null });
    if (table === 'journal_entries') return makeChain({ data: [], error: null });
    return makeChain({ data: [], error: null });
  });
  postSafe.mockResolvedValue('e');
  const result = await reconciler.reconcile();
  expect(postSafe).toHaveBeenCalledTimes(1);
  expect(postSafe.mock.calls[0][0].sourceType).toBe('PRODUCT_PAYMENT');
  expect(postSafe.mock.calls[0][0].sourceId).toBe('pp1');
  expect(result.reposted).toBe(1);
});

test('skips a product purchase that already has a journal entry', async () => {
  const purchase = { id: 'pp1', host_id: 'v1', created_at: '2026-06-25T00:00:00Z', amount_paid: 500, platform_fee: 10, customer_total: 510, vendor_amount: 487.96, razorpay_fee_actual: 10.2, razorpay_tax_actual: 1.84 };
  supabaseAdmin.from.mockImplementation((table) => {
    if (table === 'product_purchases') return makeChain({ data: [purchase], error: null });
    if (table === 'journal_entries') return makeChain({ data: [{ source_id: 'pp1' }], error: null });
    return makeChain({ data: [], error: null });
  });
  const result = await reconciler.reconcile();
  expect(postSafe).not.toHaveBeenCalled();
  expect(result.reposted).toBe(0);
});

test('reposts a subscription payment with no journal entry', async () => {
  const sub = { id: 's1', vendor_id: 'v1', plan_price: 999, gst_amount: 179.82, total_charged: 1178.82, razorpay_fee: 23.58, razorpay_tax: 4.24, paid_at: '2026-06-13T00:00:00Z', status: 'paid', plan_type: 'creator' };
  supabaseAdmin.from.mockImplementation((table) => {
    if (table === 'bookings') return makeChain({ data: [], error: null });
    if (table === 'subscription_payments') return makeChain({ data: [sub], error: null });
    if (table === 'journal_entries') return makeChain({ data: [], error: null });
    return makeChain({ data: [], error: null });
  });
  postSafe.mockResolvedValue('e');
  const result = await reconciler.reconcile();
  expect(postSafe).toHaveBeenCalledTimes(1);
  expect(postSafe.mock.calls[0][0].sourceType).toBe('SUBSCRIPTION_PAYMENT');
  expect(result.reposted).toBe(1);
});

// LOOPHOLE REGRESSION: the heal used to drop v4 TDS/TCS/commission_taxable, so
// the healed ORDER_PAYMENT came out unbalanced and the DB RPC rejected it — the
// booking's money could NEVER reach the books. Assert the reconciler now passes
// those fields into the template.
test('order heal passes v4 TDS/TCS/commission_taxable into orderPaymentEntry', async () => {
  const booking = {
    id: 'b9', host_id: 'v1', paid_at: '2026-08-22T00:00:00Z',
    customer_total: 1011.8, vendor_amount: 959.76, platform_fee_amount: 10, platform_fee_gst: 1.8,
    commission_applied: 0, commission_gst: 0, commission_taxable: 0,
    tds_amount: 10, tcs_amount: 10, razorpay_fee_actual: 20.24, razorpay_tax_actual: 0,
    services: { price: 1000 },
  };
  supabaseAdmin.from.mockImplementation((table) => {
    if (table === 'bookings') return makeChain({ data: [booking], error: null });
    if (table === 'journal_entries') return makeChain({ data: [], error: null });
    if (table === 'subscription_payments') return makeChain({ data: [], error: null });
    return makeChain({ data: [], error: null });
  });
  postSafe.mockResolvedValue('e');
  await reconciler.reconcile();
  const snap = orderPaymentEntry.mock.calls[0][0];
  expect(snap.tds_amount).toBe(10);
  expect(snap.tcs_amount).toBe(10);
  expect(snap.commission_taxable).toBe(0);
  expect(snap.service_price).toBe(1000);
});

// The pure mapper builds a v4-complete snapshot.
test('orderSnapshotFromBooking carries the fields the heal used to drop', () => {
  const s = reconciler.orderSnapshotFromBooking({
    id: 'b1', host_id: 'v1', commission_taxable: 42.37, tds_amount: 10, tcs_amount: 10,
    services: { price: 1000 },
  });
  expect(s.tds_amount).toBe(10);
  expect(s.tcs_amount).toBe(10);
  expect(s.commission_taxable).toBe(42.37);
  expect(s.service_price).toBe(1000);
});

test('reposts a paid membership charge with no MEMBERSHIP_PAYMENT entry', async () => {
  const charge = { id: 'mc1', host_id: 'v1', paid_at: '2026-12-01T10:00:00Z', customer_total: 500, vendor_amount: 459.38 };
  supabaseAdmin.from.mockImplementation((table) => {
    if (table === 'membership_charges') return makeChain({ data: [charge], error: null });
    return makeChain({ data: [], error: null });
  });
  postSafe.mockResolvedValue('e');
  const { membershipPaymentEntry } = require('../../services/ledger/journalTemplates');
  const result = await reconciler.reconcile();
  expect(postSafe).toHaveBeenCalledTimes(1);
  expect(postSafe.mock.calls[0][0]).toMatchObject({ sourceType: 'MEMBERSHIP_PAYMENT', sourceId: 'mc1', journalDate: '2026-12-01' });
  expect(membershipPaymentEntry).toHaveBeenCalledWith(charge);
  expect(result.reposted).toBe(1);
});

test('a membership scan failure (table missing) does not abort the run', async () => {
  supabaseAdmin.from.mockImplementation((table) => {
    if (table === 'membership_charges') return makeChain({ data: null, error: { message: 'relation "membership_charges" does not exist' } });
    return makeChain({ data: [], error: null });
  });
  await expect(reconciler.reconcile()).resolves.toEqual({ reposted: 0 });
});

// Route product payouts: a product heal must carry the withholding, or an entry
// whose vendor_amount is net of TDS/TCS would not balance.
test('product heal passes TDS/TCS into productPaymentEntry', async () => {
  const { productPaymentEntry } = require('../../services/ledger/journalTemplates');
  const pp = { id: 'pp1', host_id: 'v1', created_at: '2026-12-11T00:00:00Z', amount_paid: 500, platform_fee: 0,
    customer_total: 500, vendor_amount: 482.96, razorpay_fee_actual: 10.2, razorpay_tax_actual: 1.84,
    tds_amount: 3, tcs_amount: 2 };
  supabaseAdmin.from.mockImplementation((table) => {
    if (table === 'product_purchases') return makeChain({ data: [pp], error: null });
    return makeChain({ data: [], error: null });
  });
  postSafe.mockResolvedValue('entry-uuid');
  await reconciler.reconcile();
  expect(productPaymentEntry).toHaveBeenCalledWith(expect.objectContaining({ tds_amount: 3, tcs_amount: 2 }));
});

describe('course purchases (COURSE_PAYMENT + deferred SETTLEMENT)', () => {
  const { coursePaymentEntry, payoutEntry } = require('../../services/ledger/journalTemplates');
  const course = (o = {}) => ({
    id: 'cp1', host_id: 'v1', created_at: '2026-12-01T00:00:00Z', razorpay_payment_id: 'pay_1',
    amount_paid: 1000, vendor_amount: 916.4, commission_applied: 50, commission_gst: 7.63, commission_taxable: 42.37,
    tds_amount: 3, tcs_amount: 7, razorpay_fee_actual: 20, razorpay_tax_actual: 3.6, ...o,
  });
  // journal_entries answers per source_type: posted[type] = [source ids already on the books].
  const wire = (rows, posted = {}) => {
    supabaseAdmin.from.mockImplementation((table) => {
      if (table === 'course_purchases') return makeChain({ data: rows, error: null });
      if (table !== 'journal_entries') return makeChain({ data: [], error: null });
      const c = makeChain(null);
      c.eq = jest.fn((col, val) => { if (col === 'source_type') c.type = val; return c; });
      c.then = (resolve) => resolve({ data: (posted[c.type] || []).map((id) => ({ source_id: id })), error: null });
      return c;
    });
    postSafe.mockResolvedValue('e');
  };
  const posts = () => postSafe.mock.calls.map((c) => `${c[0].sourceType}/${c[0].sourceId}`);

  test('heals a paid course with no COURSE_PAYMENT entry from its stored snapshot', async () => {
    wire([course()]);
    const r = await reconciler.reconcile();
    expect(posts()).toEqual(['COURSE_PAYMENT/cp1']);
    expect(coursePaymentEntry).toHaveBeenCalledWith(expect.objectContaining({ purchase_id: 'cp1', vendor_amount: 916.4, tds_amount: 3, tcs_amount: 7 }));
    expect(r.reposted).toBe(1);
  });

  test('skips posted, demo and not-owed (pre-v3.246, vendor_amount NULL) rows', async () => {
    wire([course(), course({ id: 'cp2', razorpay_payment_id: 'pay_demo_1' }), course({ id: 'cp3', vendor_amount: null })],
      { COURSE_PAYMENT: ['cp1'] });
    await reconciler.reconcile();
    expect(postSafe).not.toHaveBeenCalled();
  });

  test('a released transfer whose SETTLEMENT was deferred gets it once the capture is booked', async () => {
    wire([course({ transfer_status: 'processed', razorpay_transfer_id: 'trf_1' })]);
    await reconciler.reconcile();
    expect(posts()).toEqual(['COURSE_PAYMENT/cp1', 'SETTLEMENT/cp1']);
    expect(payoutEntry).toHaveBeenCalledWith({ host_id: 'v1', amount: 916.4, reference: 'trf_1' });
  });

  test('no SETTLEMENT while the capture still will not post, nor twice', async () => {
    wire([course({ transfer_status: 'processed' })]);
    postSafe.mockResolvedValue(null);                    // capture repost failed again
    await reconciler.reconcile();
    expect(posts()).toEqual(['COURSE_PAYMENT/cp1']);

    jest.clearAllMocks();
    wire([course({ transfer_status: 'processed' })], { COURSE_PAYMENT: ['cp1'], SETTLEMENT: ['cp1'] });
    await reconciler.reconcile();
    expect(postSafe).not.toHaveBeenCalled();
  });

  test('a held (not yet released) transfer gets no SETTLEMENT', async () => {
    wire([course({ transfer_status: 'pending' })], { COURSE_PAYMENT: ['cp1'] });
    await reconciler.reconcile();
    expect(postSafe).not.toHaveBeenCalled();
  });
});

test('a released membership charge whose SETTLEMENT was deferred gets it once the capture is booked', async () => {
  const charge = { id: 'mc1', host_id: 'v1', paid_at: '2026-12-01T10:00:00Z', customer_total: 500, vendor_amount: 459.38,
    razorpay_payment_id: 'pay_m', transfer_status: 'processed', razorpay_transfer_id: 'trf_m' };
  supabaseAdmin.from.mockImplementation((table) => (table === 'membership_charges'
    ? makeChain({ data: [charge, { ...charge, id: 'mc_demo', razorpay_payment_id: 'pay_demo_1' }], error: null })
    : makeChain({ data: [], error: null })));
  postSafe.mockResolvedValue('e');
  const { payoutEntry } = require('../../services/ledger/journalTemplates');
  await reconciler.reconcile();
  expect(postSafe.mock.calls.map((c) => `${c[0].sourceType}/${c[0].sourceId}`)).toEqual(['MEMBERSHIP_PAYMENT/mc1', 'SETTLEMENT/mc1']);
  expect(payoutEntry).toHaveBeenCalledWith({ host_id: 'v1', amount: 459.38, reference: 'trf_m' });
});

describe('product purchases: deferred SETTLEMENT (Route product payouts)', () => {
  const { payoutEntry } = require('../../services/ledger/journalTemplates');
  const product = (o = {}) => ({
    id: 'pp1', host_id: 'v1', created_at: '2026-12-01T00:00:00Z', razorpay_payment_id: 'pay_1', payment_status: 'paid',
    amount_paid: 500, platform_fee: 0, customer_total: 500, vendor_amount: 482.96, tds_amount: 3, tcs_amount: 2,
    razorpay_fee_actual: 10.2, razorpay_tax_actual: 1.84, ...o,
  });
  const wire = (rows, posted = {}) => {
    supabaseAdmin.from.mockImplementation((table) => {
      if (table === 'product_purchases') return makeChain({ data: rows, error: null });
      if (table !== 'journal_entries') return makeChain({ data: [], error: null });
      const c = makeChain(null);
      c.eq = jest.fn((col, val) => { if (col === 'source_type') c.type = val; return c; });
      c.then = (resolve) => resolve({ data: (posted[c.type] || []).map((id) => ({ source_id: id })), error: null });
      return c;
    });
    postSafe.mockResolvedValue('e');
  };
  const posts = () => postSafe.mock.calls.map((c) => `${c[0].sourceType}/${c[0].sourceId}`);

  test('a released product whose SETTLEMENT was deferred gets it once PRODUCT_PAYMENT is booked', async () => {
    wire([product({ transfer_status: 'processed', razorpay_transfer_id: 'trf_1' })], { PRODUCT_PAYMENT: ['pp1'] });
    await reconciler.reconcile();
    expect(posts()).toEqual(['SETTLEMENT/pp1']);
    expect(payoutEntry).toHaveBeenCalledWith({ host_id: 'v1', amount: 482.96, reference: 'trf_1' });
  });

  test('no SETTLEMENT while PRODUCT_PAYMENT will not post, for a held transfer, demo money, or twice', async () => {
    wire([product({ transfer_status: 'processed' })]);
    postSafe.mockResolvedValue(null);
    await reconciler.reconcile();
    expect(posts()).toEqual(['PRODUCT_PAYMENT/pp1']);

    jest.clearAllMocks();
    wire([product({ transfer_status: 'pending' }), product({ id: 'pp2', transfer_status: 'processed', razorpay_payment_id: 'pay_demo_1' }),
      product({ id: 'pp3', transfer_status: 'processed' })], { PRODUCT_PAYMENT: ['pp1', 'pp2', 'pp3'], SETTLEMENT: ['pp3'] });
    await reconciler.reconcile();
    expect(postSafe).not.toHaveBeenCalled();
  });
});

describe('the booking scan reads the terms each booking was made on', () => {
  const real = jest.requireActual('../../services/ledger/journalTemplates');
  // ₹1,000 less a ₹200 coupon at 9%. The list price has changed since. Withholding is non-statutory.
  const coupon = {
    id: 'b9', host_id: 'v1', paid_at: '2026-06-13T00:00:00Z', service_price: 800, discount_amount: 200, services: { price: 1500 },
    customer_total: 810, platform_fee_amount: 8.47, platform_fee_gst: 1.53,
    commission_applied: 72, commission_gst: 10.98, commission_taxable: 61.02, tds_amount: 24, tcs_amount: 8,
    razorpay_fee_actual: 16.2, razorpay_tax_actual: 2.92, vendor_amount: 728, all_in: true,
  };
  const run = async (missing, over = {}) => {
    const selects = [];
    supabaseAdmin.from.mockImplementation((table) => {
      if (table !== 'bookings') return makeChain({ data: [], error: null });
      const chain = makeChain(null);
      chain.select = jest.fn((cols) => { selects.push(cols); return chain; });
      chain.then = (resolve) => {
        const cols = selects.at(-1);
        if (missing && missing.some((m) => cols.includes(m))) return resolve({ data: null, error: { message: `column bookings.${missing[0]} does not exist` } });
        const row = { ...coupon, ...over };
        for (const k of Object.keys(row)) if (k !== 'services' && !cols.includes(k)) delete row[k];
        return resolve({ data: [row], error: null });
      };
      return chain;
    });
    postSafe.mockResolvedValue('je-9');
    await reconciler.reconcile();
    return orderPaymentEntry.mock.calls.at(-1)?.[0];
  };
  const balance = (snap) => real.orderPaymentEntry(snap).lines.reduce((s, l) => s + Math.round(l.debit * 100) - Math.round(l.credit * 100), 0);

  test('uses the price charged after the coupon, not the current list price', async () => {
    const snap = await run();
    expect(snap).toMatchObject({ service_price: 800, all_in: true, borne_withholding: 32 });
    expect(balance(snap)).toBe(0);
  });

  test('the stored column wins over the amounts: false is rebuilt as host-borne', async () => {
    expect(await run(null, { all_in: false })).toMatchObject({ all_in: false, borne_withholding: 0 });
  });

  test('without the all_in column the scan still runs and the entry still balances', async () => {
    const snap = await run(['all_in']);
    expect(snap).toMatchObject({ service_price: 800, all_in: true, borne_withholding: 32 });
    expect(balance(snap)).toBe(0);
  });

  test('without the price snapshot either, it falls back to the original columns', async () => {
    expect(await run(['all_in', 'service_price'])).toMatchObject({ all_in: false, service_price: 1500 });
  });
});
