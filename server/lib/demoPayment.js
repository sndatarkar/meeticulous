'use strict';
/**
 * Demo / seed money. Some real host accounts carry seeded bookings, product and
 * course sales so their dashboards look populated. Those rows have a
 * razorpay_payment_id starting 'pay_demo' and never moved through Razorpay, so
 * they must never be owed to a host, put on a payout rail, or counted as revenue.
 */
const isDemoPayment = (paymentId) => typeof paymentId === 'string' && paymentId.startsWith('pay_demo');

module.exports = { isDemoPayment };
