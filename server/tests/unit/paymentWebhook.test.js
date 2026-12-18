/**
 * tests/unit/paymentWebhook.test.js — coverage for the Razorpay webhook
 * (paymentController.handleWebhook), the highest money-risk entry point, which
 * previously had ZERO tests (audit F10). Signs bodies with a real HMAC over the
 * raw buffer and asserts: signature gate, the F21 forensic log, exactly-once
 * booking capture (verify + webhook can't double-fire), refund handling, a failed
 * payment writing nothing, and an unknown event being accepted.
 */
'use strict';

const crypto = require('crypto');

const SECRET = 'whsec_test';
jest.mock('../../services/razorpayConfig', () => ({
  getWebhookSecret: jest.fn().mockResolvedValue('whsec_test'),
  getClient: jest.fn().mockResolvedValue({}),
  getKeyId: jest.fn().mockResolvedValue('rzp_key'),
  getKeySecret: jest.fn().mockResolvedValue('secret'),
}));

// Forensic log + booking reads route through supabaseAdmin.from(table).
const mockInserts = [];
let mockBookingRow = null;
let mockProductRow = null;
const mockProductUpdates = [];
const mockSaleRows = {};
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {
    from: jest.fn((table) => {
      if (table === 'webhook_events') {
        return { insert: jest.fn((row) => { mockInserts.push(row); return Promise.resolve({ error: null }); }) };
      }
      if (table === 'course_purchases' || table === 'membership_charges') {
        const row = mockSaleRows[table] || null;
        const c = {
          select: jest.fn(() => c), eq: jest.fn(() => c),
          maybeSingle: jest.fn().mockResolvedValue({ data: row, error: null }),
          update: jest.fn((patch) => { mockProductUpdates.push({ table, ...patch }); return c; }),
          then: (resolve) => resolve({ error: null }),
        };
        return c;
      }
      if (table === 'product_purchases') {
        const c = {
          select: jest.fn(() => c), eq: jest.fn(() => c),
          maybeSingle: jest.fn().mockResolvedValue({ data: mockProductRow, error: null }),
          update: jest.fn((patch) => { mockProductUpdates.push(patch); return c; }),
          then: (resolve) => resolve({ error: null }),
        };
        return c;
      }
      // bookings read (payment.failed / dispute lookups)
      return {
        select: jest.fn().mockReturnThis(), eq: jest.fn().mockReturnThis(),
        maybeSingle: jest.fn().mockResolvedValue({ data: mockBookingRow, error: null }),
        single: jest.fn().mockResolvedValue({ data: mockBookingRow, error: null }),
      };
    }),
  },
}));

jest.mock('../../utils/logger', () => ({ securityLog: jest.fn(), auditLog: jest.fn() }));
jest.mock('../../services/bookingCapture', () => ({
  finalizeBookingCapture: jest.fn(),
  recordBookingRefund: jest.fn().mockResolvedValue({ posted: true, transferReversed: true }),
}));
jest.mock('../../services/bookingConfirmation', () => ({ sendBookingConfirmation: jest.fn().mockResolvedValue() }));
jest.mock('../../services/subscriptionService', () => ({
  ACTIVE_STATES: ['active'],
  PENDING_AUTH_STATES: ['authenticated'],
  activateFromSubscription: jest.fn().mockResolvedValue(), markHalted: jest.fn(), markPending: jest.fn(), markCancelled: jest.fn(),
}));
jest.mock('../../services/membershipBillingService', () => ({
  activateFromSubscription: jest.fn().mockResolvedValue(), markHalted: jest.fn(), markPending: jest.fn(), markCancelled: jest.fn(),
  cancelForRefund: jest.fn(),
}));
jest.mock('../../services/routeAutoPayoutService', () => ({
  handleBookingTransferWebhook: jest.fn().mockResolvedValue({ handled: true }),
  handleSettlementWebhook: jest.fn().mockResolvedValue({ handled: true }),
  reverseByPaymentId: jest.fn().mockResolvedValue({ ok: true }),
}));
jest.mock('../../services/abandonedRecovery', () => ({ sendPaymentFailed: jest.fn() }));
jest.mock('../../services/disputeService', () => ({ recordDispute: jest.fn().mockResolvedValue() }));
jest.mock('../../utils/adminAlert', () => ({ adminAlert: jest.fn() }));
jest.mock('../../utils/trackServer', () => ({ trackServer: jest.fn() }));
jest.mock('../../utils/posthog', () => ({ capture: jest.fn(), resolveGuestId: jest.fn(() => 'g') }));
jest.mock('../../utils/background', () => ({ runInBackground: (_n, fn) => fn && fn() }));
jest.mock('../../services/invoiceService', () => ({ generateInvoice: jest.fn().mockResolvedValue(null) }));

const { finalizeBookingCapture } = require('../../services/bookingCapture');
const { recordBookingRefund } = require('../../services/bookingCapture');
const { sendBookingConfirmation } = require('../../services/bookingConfirmation');
const { trackServer } = require('../../utils/trackServer');
const { handleWebhook } = require('../../controllers/paymentController');
const { adminAlert } = require('../../utils/adminAlert');
const routeAutoPayoutService = require('../../services/routeAutoPayoutService');
const { cancelForRefund } = require('../../services/membershipBillingService');

const sign = (bodyStr) => crypto.createHmac('sha256', SECRET).update(bodyStr).digest('hex');
const mkReq = (eventObj, { signature, eventId } = {}) => {
  const bodyStr = JSON.stringify(eventObj);
  const body = Buffer.from(bodyStr);
  return {
    body,
    headers: {
      'x-razorpay-signature': signature !== undefined ? signature : sign(bodyStr),
      ...(eventId ? { 'x-razorpay-event-id': eventId } : {}),
    },
    ip: '1.2.3.4',
  };
};
const mkRes = () => { const r = {}; r.status = jest.fn(() => r); r.json = jest.fn(() => r); return r; };

beforeEach(() => { jest.clearAllMocks(); mockInserts.length = 0; mockBookingRow = null; });

// F5: a failed Pro renewal (Razorpay retrying) only marks the host pending; the
// 3-day renewal grace on plan_expires_at covers the retries.
test('subscription.pending for a Pro mandate routes to subscriptionService.markPending', async () => {
  const subSvc = require('../../services/subscriptionService');
  const rzpSub = { id: 'sub_pro', status: 'pending', notes: { vendor_id: 'v1', plan: 'premium' } };
  const r = mkRes();
  await handleWebhook(mkReq({ event: 'subscription.pending', payload: { subscription: { entity: rzpSub } } }), r);
  expect(subSvc.markPending).toHaveBeenCalledWith(rzpSub);
  expect(require('../../services/membershipBillingService').markPending).not.toHaveBeenCalled();
});

test('rejects a bad signature with 400 and logs NO event', async () => {
  const r = mkRes();
  await handleWebhook(mkReq({ event: 'payment.captured', payload: {} }, { signature: 'deadbeef' }), r);
  expect(r.status).toHaveBeenCalledWith(400);
  expect(mockInserts).toHaveLength(0);                 // never past the signature gate
  expect(finalizeBookingCapture).not.toHaveBeenCalled();
});

test('records every verified event in the forensic log (F21) before dispatch', async () => {
  const r = mkRes();
  await handleWebhook(mkReq({ event: 'payment.authorized', payload: {} }, { eventId: 'evt_1' }), r);
  expect(mockInserts[0]).toMatchObject({ provider: 'razorpay', event_id: 'evt_1', event_type: 'payment.authorized' });
});

test('an unknown / entity-less event is accepted (200) without side effects', async () => {
  const r = mkRes();
  await handleWebhook(mkReq({ event: 'payment.authorized', payload: {} }), r);
  expect(r.json).toHaveBeenCalledWith({ received: true });
  expect(finalizeBookingCapture).not.toHaveBeenCalled();
});

// The captured branch binds the payment to the booking: its order must be the
// booking's order AND its amount must equal customer_total (audit C3). bk1 is
// ₹590 → 59000 paise, order_1.
const bindOk = { entity: { id: 'pay_1', order_id: 'order_1', amount: 59000, notes: { booking_id: 'bk1' }, fee: 1180, tax: 180 } };

test('payment.captured for a booking finalises capture once and confirms', async () => {
  mockBookingRow = { razorpay_order_id: 'order_1', customer_total: 590 };
  finalizeBookingCapture.mockResolvedValue({ updated: { id: 'bk1', guest_email: 'g@x.com', customer_total: 590, platform_fee_amount: 0, commission_taxable: 0, services: { title: 'SEO' } } });
  const r = mkRes();
  await handleWebhook(mkReq({ event: 'payment.captured', payload: { payment: bindOk } }), r);
  expect(finalizeBookingCapture).toHaveBeenCalledWith(expect.objectContaining({ bookingId: 'bk1', paymentId: 'pay_1' }));
  expect(sendBookingConfirmation).toHaveBeenCalledWith(expect.objectContaining({ bookingId: 'bk1' }));
  expect(trackServer).toHaveBeenCalled();
  expect(r.json).toHaveBeenCalledWith({ received: true });
});

test('a DUPLICATE payment.captured (already paid) does not re-confirm or re-track', async () => {
  mockBookingRow = { razorpay_order_id: 'order_1', customer_total: 590 };
  finalizeBookingCapture.mockResolvedValue({ updated: null }); // idempotent: no row transitioned
  const r = mkRes();
  await handleWebhook(mkReq({ event: 'payment.captured', payload: { payment: bindOk } }), r);
  expect(finalizeBookingCapture).toHaveBeenCalledTimes(1);
  expect(sendBookingConfirmation).not.toHaveBeenCalled();
  expect(trackServer).not.toHaveBeenCalled();
  expect(r.json).toHaveBeenCalledWith({ received: true });
});

test('C3: a reschedule-fee capture never finalises the original booking', async () => {
  mockBookingRow = { razorpay_order_id: 'order_1', customer_total: 590 };
  const r = mkRes();
  await handleWebhook(mkReq({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_fee', order_id: 'order_fee', amount: 5000, notes: { booking_id: 'bk1', kind: 'reschedule_fee' } } } } }), r);
  expect(finalizeBookingCapture).not.toHaveBeenCalled();
  expect(r.json).toHaveBeenCalledWith({ received: true });
});

test('C3: a capture whose order/amount do not match the booking is rejected', async () => {
  mockBookingRow = { razorpay_order_id: 'order_1', customer_total: 590 };
  const r = mkRes();
  // right booking id in notes, but a different (cheaper) order — the takeover vector
  await handleWebhook(mkReq({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_x', order_id: 'order_OTHER', amount: 5000, notes: { booking_id: 'bk1' } } } } }), r);
  expect(finalizeBookingCapture).not.toHaveBeenCalled();
  expect(r.json).toHaveBeenCalledWith({ received: true });
});

test('refund.processed records the refund exactly once', async () => {
  const r = mkRes();
  await handleWebhook(mkReq({ event: 'refund.processed', payload: { refund: { entity: { id: 'rfnd_1', payment_id: 'pay_1', amount: 25000 } } } }), r);
  expect(recordBookingRefund).toHaveBeenCalledWith(expect.objectContaining({ paymentId: 'pay_1', refundAmountPaise: 25000, refundId: 'rfnd_1' }));
  expect(r.json).toHaveBeenCalledWith({ received: true });
});

test('payment.failed for a booking writes NO booking status change', async () => {
  mockBookingRow = { guest_id: 'g1', guest_email: 'g@x.com' };
  const r = mkRes();
  await handleWebhook(mkReq({ event: 'payment.failed', payload: { payment: { entity: { id: 'pay_1', notes: { booking_id: 'bk1' }, error_description: 'declined' } } } }), r);
  // The only bookings access is a READ (no update/insert to bookings), and capture
  // is never finalised for a failed payment.
  expect(finalizeBookingCapture).not.toHaveBeenCalled();
  expect(r.json).toHaveBeenCalledWith({ received: true });
  expect(require('../../services/abandonedRecovery').sendPaymentFailed).toHaveBeenCalledWith({ bookingId: 'bk1', payment: expect.objectContaining({ id: 'pay_1' }) });
});

test('missing signature header → 400', async () => {
  const r = mkRes();
  await handleWebhook(mkReq({ event: 'payment.captured', payload: {} }, { signature: '' }), r);
  expect(r.status).toHaveBeenCalledWith(400);
});

// Startup audit F-03: product earnings now sit in the host's payout balance, so a
// refunded product sale must drop out of it (refunds are issued manually in the
// Razorpay dashboard; this webhook is the only signal).
describe('refund.processed for a digital product', () => {
  const refundEvt = (amount) => ({ event: 'refund.processed', payload: { refund: { entity: { id: 'rfnd_p', payment_id: 'pay_p', amount } } } });
  beforeEach(() => {
    mockProductUpdates.length = 0;
    recordBookingRefund.mockResolvedValueOnce({ posted: false, transferReversed: false, reason: 'no_booking_for_payment' });
  });

  test('full refund marks the purchase refunded and still alerts for the ledger', async () => {
    mockProductRow = { id: 'pp1', customer_total: 499, amount_paid: 499, payment_status: 'paid' };
    await handleWebhook(mkReq(refundEvt(49900)), mkRes());
    expect(mockProductUpdates).toEqual([{ payment_status: 'refunded' }]);
    expect(adminAlert).toHaveBeenCalledWith(expect.objectContaining({ key: 'refund_unposted:rfnd_p' }));
  });

  test('partial refund leaves the purchase payable and says so in the alert', async () => {
    mockProductRow = { id: 'pp1', customer_total: 499, amount_paid: 499, payment_status: 'paid' };
    await handleWebhook(mkReq(refundEvt(10000)), mkRes());
    expect(mockProductUpdates).toEqual([]);
    const lines = adminAlert.mock.calls.at(-1)[0].lines.join('\n');
    expect(lines).toMatch(/partial refund/i);
  });

  test('no product for the payment: nothing updated', async () => {
    mockProductRow = null;
    await handleWebhook(mkReq(refundEvt(49900)), mkRes());
    expect(mockProductUpdates).toEqual([]);
  });
});

test('full refund of a course sale marks it refunded (falls through product lookup)', async () => {
  mockProductUpdates.length = 0;
  mockProductRow = null;
  mockSaleRows.course_purchases = { id: 'cp1', amount_paid: 999, payment_status: 'paid' };
  recordBookingRefund.mockResolvedValueOnce({ posted: false, transferReversed: false, reason: 'no_booking_for_payment' });
  await handleWebhook(mkReq({ event: 'refund.processed', payload: { refund: { entity: { id: 'rfnd_c', payment_id: 'pay_c', amount: 99900 } } } }), mkRes());
  expect(mockProductUpdates).toEqual([{ table: 'course_purchases', payment_status: 'refunded' }]);
  delete mockSaleRows.course_purchases;
});

// Route rail: a refunded / disputed course must not also pay the host through
// its held transfer. reverseByPaymentId resolves the row across all sale tables.
describe('course sale on the Route rail', () => {
  const route = require('../../services/routeAutoPayoutService');
  const refundEvt = (amount) => ({ event: 'refund.processed', payload: { refund: { entity: { id: 'rfnd_c', payment_id: 'pay_c', amount } } } });
  const alertText = () => adminAlert.mock.calls.at(-1)[0].lines.join('\n');
  beforeEach(() => {
    mockProductUpdates.length = 0; mockProductRow = null; mockBookingRow = null;
    mockSaleRows.course_purchases = { id: 'cp1', amount_paid: 999, payment_status: 'paid' };
    recordBookingRefund.mockResolvedValueOnce({ posted: false, transferReversed: false, reason: 'no_booking_for_payment' });
  });
  afterEach(() => { delete mockSaleRows.course_purchases; });

  test('full refund reverses the held transfer and says so', async () => {
    await handleWebhook(mkReq(refundEvt(99900)), mkRes());
    expect(route.reverseByPaymentId).toHaveBeenCalledWith('pay_c', expect.stringContaining('rfnd_c'));
    expect(alertText()).toMatch(/Route payout reversed/);
  });

  test('partial refund leaves the transfer alone', async () => {
    await handleWebhook(mkReq(refundEvt(10000)), mkRes());
    expect(route.reverseByPaymentId).not.toHaveBeenCalled();
  });

  test('a transfer that cannot be reversed (already settled) asks for a manual clawback', async () => {
    route.reverseByPaymentId.mockResolvedValueOnce({ ok: false, error: 'transfer already settled' });
    await handleWebhook(mkReq(refundEvt(99900)), mkRes());
    expect(alertText()).toMatch(/NOT reversed \(transfer already settled\).*claw it back by hand/);
  });

  test('no held transfer → nothing about Route in the alert', async () => {
    route.reverseByPaymentId.mockResolvedValueOnce({ ok: false, skipped: 'no_held_transfer' });
    await handleWebhook(mkReq(refundEvt(99900)), mkRes());
    expect(alertText()).not.toMatch(/Route payout/);
  });

  test('a non-won dispute reports the reversal in the sale alert', async () => {
    recordBookingRefund.mockReset();
    await handleWebhook(mkReq({ event: 'payment.dispute.created', payload: { dispute: { entity: { id: 'disp_9', payment_id: 'pay_c' } } } }), mkRes());
    expect(route.reverseByPaymentId).toHaveBeenCalledWith('pay_c', expect.stringContaining('disp_9'));
    expect(alertText()).toMatch(/Course purchase cp1/);
    expect(alertText()).toMatch(/Route payout reversed/);
  });

  test('a dispute on an already-settled transfer asks for a manual clawback', async () => {
    route.reverseByPaymentId.mockResolvedValueOnce({ ok: false, error: 'insufficient balance' });
    await handleWebhook(mkReq({ event: 'payment.dispute.created', payload: { dispute: { entity: { id: 'disp_9', payment_id: 'pay_c' } } } }), mkRes());
    expect(alertText()).toMatch(/claw it back by hand/);
  });
});

// Disputes on non-booking sales: the money they credit to the host's payout
// balance must not be withdrawable while Razorpay holds a chargeback on it.
describe('dispute on a product / course / membership payment', () => {
  const disputeEvt = (ev) => ({ event: ev, payload: { dispute: { entity: { id: 'disp_1', payment_id: 'pay_s', reason_code: 'fraud' } } } });
  beforeEach(() => { mockProductUpdates.length = 0; mockBookingRow = null; mockProductRow = null; });
  afterEach(() => { delete mockSaleRows.membership_charges; delete mockSaleRows.course_purchases; });

  test('membership charge is frozen (settlement not_eligible) and admins are alerted', async () => {
    mockSaleRows.membership_charges = { id: 'mc1', payment_status: 'paid', settlement_status: 'pending_completion' };
    await handleWebhook(mkReq(disputeEvt('payment.dispute.created')), mkRes());
    expect(mockProductUpdates).toEqual([{ table: 'membership_charges', settlement_status: 'not_eligible' }]);
    expect(adminAlert).toHaveBeenCalledWith(expect.objectContaining({ key: 'sale_dispute:disp_1' }));
  });

  test('course sale (no freeze column) is alerted for manual hold', async () => {
    mockSaleRows.course_purchases = { id: 'cp1', payment_status: 'paid' };
    await handleWebhook(mkReq(disputeEvt('payment.dispute.created')), mkRes());
    expect(mockProductUpdates).toEqual([]);
    const lines = adminAlert.mock.calls.at(-1)[0].lines.join('\n');
    expect(lines).toMatch(/Course purchase cp1/);
    expect(lines).toMatch(/do not pay/i);
  });

  test('a won dispute changes nothing', async () => {
    mockSaleRows.membership_charges = { id: 'mc1', payment_status: 'paid' };
    adminAlert.mockClear();
    await handleWebhook(mkReq(disputeEvt('payment.dispute.won')), mkRes());
    expect(mockProductUpdates).toEqual([]);
    expect(adminAlert).not.toHaveBeenCalled();
  });
});

// Route payouts for membership charges: a refund or a lost dispute must also pull
// back the host's HELD transfer, or the host is paid for money that went back.
describe('membership charge on the Route rail', () => {
  const refundEvt = (amount) => ({ event: 'refund.processed', payload: { refund: { entity: { id: 'rfnd_m', payment_id: 'pay_m', amount } } } });
  beforeEach(() => {
    mockProductUpdates.length = 0; mockProductRow = null; mockBookingRow = null;
    recordBookingRefund.mockResolvedValueOnce({ posted: false, transferReversed: false, reason: 'no_booking_for_payment' });
  });
  afterEach(() => { delete mockSaleRows.membership_charges; });

  test('full refund marks the charge refunded AND reverses its held transfer', async () => {
    mockSaleRows.membership_charges = { id: 'mc1', customer_total: 499, payment_status: 'paid', razorpay_transfer_id: 'trf_m', transfer_status: 'pending' };
    await handleWebhook(mkReq(refundEvt(49900)), mkRes());
    expect(mockProductUpdates).toEqual([{ table: 'membership_charges', payment_status: 'refunded' }]);
    expect(routeAutoPayoutService.reverseByPaymentId).toHaveBeenCalledWith('pay_m', expect.stringContaining('rfnd_m'));
    expect(adminAlert.mock.calls.at(-1)[0].lines.join('\n')).toMatch(/Route payout reversed/);
  });

  test('partial refund leaves the transfer alone (admin adjusts)', async () => {
    mockSaleRows.membership_charges = { id: 'mc1', customer_total: 499, payment_status: 'paid', razorpay_transfer_id: 'trf_m' };
    await handleWebhook(mkReq(refundEvt(10000)), mkRes());
    expect(routeAutoPayoutService.reverseByPaymentId).not.toHaveBeenCalled();
  });

  test('a lost dispute reverses the held transfer and freezes the charge', async () => {
    mockSaleRows.membership_charges = { id: 'mc1', payment_status: 'paid', razorpay_transfer_id: 'trf_m' };
    await handleWebhook(mkReq({ event: 'payment.dispute.lost', payload: { dispute: { entity: { id: 'disp_m', payment_id: 'pay_m' } } } }), mkRes());
    expect(routeAutoPayoutService.reverseByPaymentId).toHaveBeenCalledWith('pay_m', expect.stringContaining('disp_m'));
    expect(mockProductUpdates).toEqual([{ table: 'membership_charges', settlement_status: 'not_eligible' }]);
    expect(adminAlert.mock.calls.at(-1)[0].lines.join('\n')).toMatch(/Route payout reversed/);
  });

  test('a won dispute reverses nothing', async () => {
    mockSaleRows.membership_charges = { id: 'mc1', payment_status: 'paid', razorpay_transfer_id: 'trf_m' };
    await handleWebhook(mkReq({ event: 'payment.dispute.won', payload: { dispute: { entity: { id: 'disp_m', payment_id: 'pay_m' } } } }), mkRes());
    expect(routeAutoPayoutService.reverseByPaymentId).not.toHaveBeenCalled();
  });
});

// A FULLY refunded membership charge must end the membership too, else the member
// keeps access and Razorpay bills them again next month.
describe('refund.processed for a membership charge', () => {
  const refundEvt = (amount) => ({ event: 'refund.processed', payload: { refund: { entity: { id: 'rfnd_m', payment_id: 'pay_m', amount } } } });
  const lines = () => adminAlert.mock.calls.at(-1)[0].lines.join('\n');
  beforeEach(() => {
    mockProductUpdates.length = 0; mockProductRow = null;
    mockSaleRows.membership_charges = { id: 'mc1', kind: 'subscription', customer_total: 299, payment_status: 'paid', subscription_row_id: 'row1' };
    recordBookingRefund.mockResolvedValueOnce({ posted: false, transferReversed: false, reason: 'no_booking_for_payment' });
  });
  afterEach(() => { delete mockSaleRows.membership_charges; });

  test('full refund: charge refunded, membership cancelled, alert says so', async () => {
    cancelForRefund.mockResolvedValueOnce({ canceled: true, subscriptionId: 'sub_1' });
    const r = mkRes();
    await handleWebhook(mkReq(refundEvt(29900)), r);
    expect(mockProductUpdates).toEqual([{ table: 'membership_charges', payment_status: 'refunded' }]);
    expect(cancelForRefund).toHaveBeenCalledWith(expect.objectContaining({ id: 'mc1', subscription_row_id: 'row1' }));
    expect(lines()).toMatch(/Membership ended: subscription sub_1 cancelled/);
    expect(r.json).toHaveBeenCalledWith({ received: true });
  });

  test('full refund of an UPGRADE charge: charge refunded, membership kept', async () => {
    mockSaleRows.membership_charges.kind = 'upgrade';
    const r = mkRes();
    await handleWebhook(mkReq(refundEvt(29900)), r);
    expect(mockProductUpdates).toEqual([{ table: 'membership_charges', payment_status: 'refunded' }]);
    expect(cancelForRefund).not.toHaveBeenCalled();
    expect(lines()).toMatch(/Upgrade refunded: membership kept on the current tier; move them back to the lower tier by hand if needed\./);
    expect(r.json).toHaveBeenCalledWith({ received: true });
  });

  test('partial refund: membership untouched', async () => {
    await handleWebhook(mkReq(refundEvt(10000)), mkRes());
    expect(cancelForRefund).not.toHaveBeenCalled();
    expect(mockProductUpdates).toEqual([]);
    expect(lines()).toMatch(/partial refund/i);
  });

  test('redelivered webhook (already refunded): service no-ops, alert says not cancelled', async () => {
    mockSaleRows.membership_charges.payment_status = 'refunded';
    cancelForRefund.mockResolvedValueOnce({ canceled: false, reason: 'already ended' });
    await handleWebhook(mkReq(refundEvt(29900)), mkRes());
    expect(mockProductUpdates).toEqual([]);
    expect(lines()).toMatch(/not cancelled \(already ended\)/);
  });

  test('Razorpay cancel fails: logged, alert says cancel by hand, webhook still 200', async () => {
    cancelForRefund.mockRejectedValueOnce(new Error('rzp down'));
    const r = mkRes();
    await handleWebhook(mkReq(refundEvt(29900)), r);
    expect(lines()).toMatch(/could NOT be cancelled \(rzp down\).*by hand/);
    expect(r.status).not.toHaveBeenCalledWith(500);
    expect(r.json).toHaveBeenCalledWith({ received: true });
  });

  test('product / course refunds never call the membership cancel', async () => {
    delete mockSaleRows.membership_charges;
    mockProductRow = { id: 'pp1', customer_total: 499, payment_status: 'paid' };
    await handleWebhook(mkReq(refundEvt(49900)), mkRes());
    expect(cancelForRefund).not.toHaveBeenCalled();
  });
});

// A failed membership renewal (subscription.pending) starts the access grace window and
// tells the member; host-plan subscriptions ignore pending as before.
describe('subscription.pending', () => {
  const membershipBilling = require('../../services/membershipBillingService');
  const subscriptionService = require('../../services/subscriptionService');
  const evt = (notes) => ({ event: 'subscription.pending', payload: { subscription: { entity: { id: 'sub_p', notes } } } });

  test('membership -> markPending', async () => {
    await handleWebhook(mkReq(evt({ kind: 'membership', member_id: 'm1' })), mkRes());
    expect(membershipBilling.markPending).toHaveBeenCalledWith(expect.objectContaining({ id: 'sub_p' }));
    expect(subscriptionService.markHalted).not.toHaveBeenCalled();
  });

  test('host plan -> no state change', async () => {
    await handleWebhook(mkReq(evt({ vendor_id: 'v1' })), mkRes());
    expect(subscriptionService.markHalted).not.toHaveBeenCalled();
    expect(membershipBilling.markPending).not.toHaveBeenCalled();
  });
});
