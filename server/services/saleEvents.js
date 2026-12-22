'use strict';
/**
 * saleEvents.js — reports one completed sale to analytics.
 *
 * Call it exactly where the money row is INSERTED (never where a payment is merely
 * confirmed): the unique index there is what makes verify + webhook + reconciler
 * produce one event between them.
 *
 * Consent: the browser request (`req`), or the raw flags saved in the Razorpay notes at
 * checkout (`consent`, notes.cc), because subscriptions are confirmed by a webhook with
 * no visitor behind it. Neither → PostHog only (utils/trackServer).
 *
 * Fire-and-forget: never throws, never delays the caller's money path.
 */
const { supabaseAdmin } = require('../config/supabase');
const { trackServer, parseConsent, consentValue } = require('../utils/trackServer');
const { isDemoPayment } = require('../lib/demoPayment');

// GA4 and Meta stamp an event with the time it arrives. A charge healed days later by a
// reconciler would land on the wrong day, so it stays in our own numbers only.
const FRESH_MS = 72 * 60 * 60 * 1000;

async function trackSale({ userId, event, props = {}, amount, paymentId, paidAt, consent, req }) {
  try {
    const value = Number(amount) || 0;
    if (!paymentId || value <= 0 || isDemoPayment(paymentId)) return;

    const late = paidAt && Date.now() - new Date(paidAt).getTime() > FRESH_MS;
    const choice = late ? 'a0m0' : (consent || consentValue(req));

    let contact = {};
    if (userId && parseConsent(choice).marketing) { // Meta match keys, hashed in trackServer
      try {
        const { data } = await supabaseAdmin.from('profiles').select('email, name').eq('id', userId).maybeSingle();
        contact = { email: data?.email, name: data?.name };
      } catch (_) { /* the sale still counts without them */ }
    }

    trackServer(userId, event, { ...props, amount: value, currency: 'INR', razorpay_payment_id: paymentId }, {
      ...contact, value, currency: 'INR', eventId: paymentId, consent: choice, req,
      gaClientId: req?.body?.ga_client_id,
    });
  } catch (e) {
    console.error(`sale event ${event} (non-fatal):`, e.message);
  }
}

module.exports = { trackSale };
