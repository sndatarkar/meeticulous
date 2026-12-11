'use strict';
/**
 * Demo / seed money. Some real host accounts carry seeded bookings, product and
 * course sales so their dashboards look populated. Those rows have a
 * razorpay_payment_id starting 'pay_demo' and never moved through Razorpay, so
 * they must never be owed to a host, put on a payout rail, or counted as revenue.
 */
const isDemoPayment = (paymentId) => typeof paymentId === 'string' && paymentId.startsWith('pay_demo');

// Seeded rows that never got a payment id (unpaid / refunded demo bookings) are
// recognisable by the seed buyer domain. Used to keep admin KPIs to real activity.
const DEMO_EMAIL_DOMAIN = '@demo.meeticulous.test';
const isDemoRow = (r) => !!r && (isDemoPayment(r.razorpay_payment_id)
  || [r.guest_email, r.buyer_email].some((e) => typeof e === 'string' && e.toLowerCase().endsWith(DEMO_EMAIL_DOMAIN)));
const realRows = (rows) => (rows || []).filter((r) => !isDemoRow(r));

module.exports = { isDemoPayment, isDemoRow, realRows };
