'use strict';

/**
 * firstBookingEmail.js — one congratulation per host, matched to their first real booking
 * (founder, 2026-12-26): a free first booking gets the "first booking" email, a paid one the
 * "first paid booking" email. Never both, so a host who starts free gets no second one later.
 *
 * Real = booked (free bookings are stored as `paid` too) and not cancelled. Demo rows and
 * unpaid holds never count. A host whose first booking is already behind them gets nothing.
 *
 * Call it once the booking is confirmed: createBooking (nothing to pay) and
 * sendBookingConfirmation (paid). Never throws.
 */

const { supabaseAdmin } = require('../config/supabase');
const firstNameOf = require('../utils/firstName');
const NotificationEngine = require('./notificationEngine');
const planService = require('./planService');
const proTaste = require('./proTaste');

const PAID = 'MILESTONE_FIRST_BOOKING';
const FREE = 'MILESTONE_FIRST_FREE_BOOKING';
const DEMO_NOTE = 'demo-seed'; // bookings.notes on seeded demo rows

async function sendFirstBookingEmail({ host, booking, emailData = {} }) {
  try {
    if (!host?.id || !host.email) return { sent: false, reason: 'no_host' };
    if (booking?.payment_status !== 'paid' || booking.status === 'cancelled' || booking.notes === DEMO_NOTE) {
      return { sent: false, reason: 'not_real' };
    }

    // This booking is already saved, so two at the same moment see each other and neither
    // is "first": at worst a host misses the note, never gets it twice.
    const { data: others, error } = await supabaseAdmin
      .from('bookings').select('status')
      .eq('host_id', host.id).neq('id', booking.id)
      .in('payment_status', ['paid', 'refunded'])
      .or(`notes.is.null,notes.neq.${DEMO_NOTE}`); // a plain neq would drop rows without notes
    if (error) throw error;
    if (others.some((b) => b.status !== 'cancelled')) return { sent: false, reason: 'not_first' };

    // Congratulated before: a resent confirmation, or an earlier first booking since cancelled.
    const { data: past, error: logError } = await supabaseAdmin
      .from('email_logs').select('id')
      .eq('recipient_user_id', host.id).in('event_key', [PAID, FREE]).eq('is_test', false).limit(1);
    if (logError) throw logError;
    if (past.length) return { sent: false, reason: 'already_sent' };

    // WhatsApp reminders start with the host's first booking, free ones included, and only on
    // the free plan (services/proTaste.js). A cancelled earlier booking already started them,
    // so then the email leaves the line out rather than name a wrong number of days.
    const starts = !others.length && planService.isFreeSlug(planService.resolveVendorPlan(host));

    const event = Number(booking.vendor_amount ?? 0) > 0 ? PAID : FREE; // did the host earn from it?
    await NotificationEngine.send({
      event,
      data: {
        email: host.email, phone: host.phone, name: host.name,
        emailUser: { name: host.name, email: host.email, username: host.username },
        emailData: {
          ...emailData,
          first_name: firstNameOf(host.name, 'there'),
          reminder_days: starts ? String(proTaste.tasteDaysFor(booking.created_at)) : '',
        },
        recipientUserId: host.id, bookingId: booking.id,
      },
    });
    return { sent: true, event };
  } catch (err) {
    console.error('first booking email (non-fatal):', err.message);
    return { sent: false, reason: 'error' };
  }
}

module.exports = { sendFirstBookingEmail, PAID, FREE };
