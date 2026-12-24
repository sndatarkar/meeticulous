'use strict';
/**
 * creditNotes.js: GST credit notes for refunded bookings (founder-CA rules, 2026-12-24).
 *
 *   commission reversed        -> note against the host's commission invoice (BAS-COM)
 *   platform fee refunded too  -> note against the guest's fee invoice (BAS-BKG)
 *
 * The amount is what the REFUND journal entry took off that income, never recalculated here.
 * The note is dated the day it is issued, so the refund lands in that month's GST figures and
 * the month of the invoice does not change. Bookings only: goods are not refunded.
 *
 * create_credit_note() (v3.278) keeps one note per refund and a gap-free BAS-CRN serial, so
 * calling this again (our own request, then the Razorpay webhook) is safe.
 */
const { currentFyStart, istMidnightUtc } = require('./gst/gstPeriod');

/** GST on an invoice can be reduced up to 30 November after its financial year ends (s.34(2)). */
const creditNoteDeadline = (issuedAt) => new Date(istMidnightUtc(currentFyStart(new Date(issuedAt).getTime()) + 1, 12, 1));

async function issueCreditNote({ sourceType, booking, recipientId, refundId, taxable, gst, reason, at }) {
  const { supabaseAdmin } = require('../config/supabase');
  const { adminAlert } = require('../utils/adminAlert');
  const { data: inv, error: invErr } = await supabaseAdmin
    .from('invoices').select('id, invoice_number, issued_at')
    .eq('source_type', sourceType).eq('source_id', booking.id).maybeSingle();
  if (invErr) throw new Error(invErr.message);
  // Never invoiced: nothing to credit. A missing invoice is its own item in the GST action center.
  if (!inv) return;

  if (at >= creditNoteDeadline(inv.issued_at)) {
    adminAlert({
      key: `credit_note_late:${inv.id}`, category: 'Payment Receipt',
      subject: `Refund after the credit note deadline: ${inv.invoice_number}`,
      lines: [
        `Refund ${refundId} on booking ${booking.id} takes back Rs ${taxable} plus Rs ${gst} GST from invoice ${inv.invoice_number}.`,
        'The last day to reduce GST on that invoice was 30 November after its financial year, so no credit note was issued and the GST stays paid.',
      ],
    });
    return;
  }

  const { error } = await supabaseAdmin.rpc('create_credit_note', {
    p_invoice_id: inv.id, p_refund_id: refundId, p_taxable: taxable, p_gst: gst,
    p_recipient_id: recipientId || null, p_reason: reason || 'Booking refund',
  });
  if (!error) return;
  // Database without v3.278 yet: refunds carry on, and the GST action center lists the gap.
  if (/could not find the function|does not exist|schema cache/i.test(error.message || '')) {
    console.warn('credit note skipped, v3.278 not applied:', inv.invoice_number);
    return;
  }
  throw new Error(`${inv.invoice_number}: ${error.message}`);
}

/** Issue every note one refund needs. Never throws: the refund itself has already gone out. */
async function issueCreditNotes({ booking, refundId, reversed = {}, reason, at = new Date() }) {
  for (const [sourceType, recipientId, taxable, gst] of [
    ['commission', booking.host_id, reversed.commission_taxable || 0, reversed.commission_gst || 0],
    ['booking', booking.guest_id, reversed.platform_fee_amount || 0, reversed.platform_fee_gst || 0],
  ]) {
    if (!(taxable + gst > 0)) continue;
    try {
      await issueCreditNote({ sourceType, booking, recipientId, refundId, taxable, gst, reason, at });
    } catch (e) {
      console.error('credit note failed (non-fatal):', booking.id, sourceType, e.message);
      require('../utils/adminAlert').adminAlert({
        key: `credit_note_failed:${booking.id}:${sourceType}`, category: 'Payment Receipt',
        subject: `Credit note not issued for booking ${booking.id}`,
        lines: [`Refund ${refundId} went through, but its GST credit note did not: ${e.message}`, 'It is listed under Admin > GST > Issues. To issue it, record the refund again under Finance with the same Razorpay refund id as the reference.'],
      });
    }
  }
}

module.exports = { issueCreditNotes, creditNoteDeadline };
