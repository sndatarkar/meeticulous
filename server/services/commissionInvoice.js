'use strict';
const { supabaseAdmin } = require('../config/supabase');
const { generateInvoice } = require('./invoiceService');
const { isDemoPayment } = require('../lib/demoPayment');

// Mint the commission tax invoice — BAS's platform service TO the host (v4).
// Commission is GST-inclusive: the host's % already contains the 18%, so the
// invoice states the taxable value + GST backed out of it (commission_taxable /
// commission_gst on the sale row) and never changes what the host is paid.
// Only when commission was charged. Best-effort, idempotent (create_invoice keeps
// one row per (sourceType, sale id)). buyer = the host; POS is the host's billing
// state (profiles.billing_details) so a registered host's GSTIN drives their ITC
// and the CGST/SGST-vs-IGST split, falling back to the seller state only when the
// host has no billing state on record.
//
// sourceType: 'commission' (a booking id) or, for goods sales, 'commission_product'
// / 'commission_course' / 'commission_membership' keyed on that sale row's id.
async function generateCommissionInvoice(sale, sourceType = 'commission') {
  const taxable = Number(sale.commission_taxable) || 0;
  if (taxable <= 0) return null; // no commission (Pro on appointments) → nothing to invoice
  // Seeded demo money is never booked or moved — and never takes a real serial.
  if (isDemoPayment(sale.razorpay_payment_id || sale.payment_id)) return null;
  let hostName = 'Host';
  let hostBilling = {};
  try {
    const { data: h } = await supabaseAdmin
      .from('profiles').select('*').eq('id', sale.host_id).single();
    hostName = h?.business_name || h?.name || h?.full_name || 'Host';
    hostBilling = h?.billing_details || {};
  } catch (_) { /* non-fatal — fall back to 'Host' + seller-state POS */ }
  return generateInvoice({
    sourceType,
    sourceId: sale.id,
    paymentId: sale.razorpay_payment_id || sale.payment_id || null,
    issuedAt: sale.paid_at || new Date().toISOString(),
    buyer: {
      name: hostName,
      address: hostBilling.address || null,
      stateCode: hostBilling.state_code || null,
      stateName: hostBilling.state || null,
      gstin: hostBilling.gstin || null,
      pan: hostBilling.pan || null,
    },
    taxableValue: taxable,
    gstAmount: Number(sale.commission_gst) || 0,
  });
}

module.exports = { generateCommissionInvoice };
