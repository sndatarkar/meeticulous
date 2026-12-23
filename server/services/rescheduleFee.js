'use strict';

/**
 * rescheduleFee.js — keeps the guest's reschedule fee (₹10, from the second move) honest:
 * it is only asked for when the new time is free, and a fee that was paid but never used
 * (the slot went during checkout, the tab was closed) covers the guest's next try.
 *
 * Razorpay is the source of truth, so the unused payment is looked up there, not stored.
 */

const { supabaseAdmin } = require('../config/supabase');
const razorpayConfig = require('./razorpayConfig');
const availabilityService = require('./availabilityService');
const { checkBookingCaps } = require('../lib/bookingCaps');
const { hostOf } = require('../utils/hostOf');
const profileSecrets = require('../utils/profileSecrets');

const receiptFor = (bookingId) => `rsf_${String(bookingId).slice(0, 20)}`;

/**
 * Would rescheduleBooking accept this guest moving to `scheduledAt` right now?
 * Same checks, run before any money is taken. `booking` needs services(*) and the host profile.
 * @returns {{ok: true} | {ok: false, reason: string}}
 */
const checkGuestMove = async (booking, scheduledAt) => {
  if (['cancelled', 'completed', 'no_show'].includes(booking.status))
    return { ok: false, reason: "This booking is already closed and can't be rescheduled." };
  if (booking.scheduled_at && new Date(booking.scheduled_at).getTime() <= Date.now())
    return { ok: false, reason: "This session has already started or ended and can't be rescheduled." };

  const { data: avail } = await supabaseAdmin
    .from('availability').select('*').eq('host_id', booking.host_id).maybeSingle();
  const host = hostOf(booking);
  await profileSecrets.attachGoogleTokens(host);
  const slot = await availabilityService.validateSlot({
    host, service: booking.services, availability: avail,
    scheduledAtUTC: scheduledAt, excludeBookingId: booking.id,
  });
  if (!slot.ok) return slot;

  const caps = await checkBookingCaps({
    supabaseAdmin, hostId: booking.host_id, hostProfile: host, avail,
    scheduledAt, excludeBookingId: booking.id,
  });
  return caps.allowed ? { ok: true } : { ok: false, reason: caps.message };
};

/**
 * A captured, unrefunded fee payment for exactly this booking and amount that no move has used.
 * Throws when Razorpay or the database can't be read: the caller must not guess about money.
 * @returns {{orderId: string, paymentId: string} | null}
 */
const findUnusedFeePayment = async (bookingId, fee) => {
  const { orders } = await razorpayConfig.getClient();
  const paise = Math.round(fee * 100);
  const { items = [] } = await orders.all({ receipt: receiptFor(bookingId), count: 100 });
  // The receipt holds only part of the booking id, so the notes decide whose order it is.
  const paid = items.filter((o) => o.status === 'paid' && Number(o.amount) === paise
    && o.notes?.kind === 'reschedule_fee' && String(o.notes?.booking_id) === String(bookingId));
  for (const order of paid) {
    const { items: payments = [] } = await orders.fetchPayments(order.id);
    const payment = payments.find((p) => p.status === 'captured' && !Number(p.amount_refunded));
    if (!payment) continue;
    const { data: used, error } = await supabaseAdmin
      .from('reschedule_payments').select('id').eq('razorpay_payment_id', payment.id).limit(1).maybeSingle();
    if (error) throw new Error(error.message);
    if (!used) return { orderId: order.id, paymentId: payment.id };
  }
  return null;
};

module.exports = { receiptFor, checkGuestMove, findUnusedFeePayment };
