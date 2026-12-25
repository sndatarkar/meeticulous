/**
 * guestPrice — what a guest pays for a catalog item, for the HOST's own lists.
 *
 * The Kept Catalog shows each item's price "incl. fees" (founder call,
 * 2026-11-26). That figure must come from the server and must match checkout,
 * so this file adds NO money maths of its own: it calls the same pricingEngine
 * functions, with the same inputs, as the code that charges the guest:
 *
 *   service  bookingController.createBooking — price_on_request books as a ₹0
 *            enquiry with no fee; under fee-only mode a ₹0 service still owes the
 *            booking fee (chargeFeeOnFree), except price-on-request.
 *   product  paymentController.createProductOrder / productController public read
 *   course   courseController.createCourseOrder
 *            — no platform fee at all since pricing v2 (the guest fee is a
 *              BOOKING fee); the guest pays the listed price.
 *
 * A coupon is applied per booking, so it is never in this figure. Display only:
 * nothing here is stored or charged. Best-effort: if config can't be read, the
 * rows go back untouched and the client shows the listed price alone.
 */
'use strict';

const {
  calculatePlatformFee, splitInclusiveFee, calculateCommission, calculateTds, calculateAllInPayout, resolveWithholding, round2,
} = require('../lib/pricingEngine');
const { supabaseAdmin } = require('../config/supabase');
const platformConfig = require('./platformConfig');
const planService = require('./planService');
const { feeOnlyForHost } = require('./paidMode');
const featureFlags = require('./featureFlags');

/** Pure. `price` + the GST-inclusive booking fee, as checkout computes it. */
function guestPrice(price, { platformFee, gstRate, chargeFeeOnFree = false } = {}) {
  const p = Math.max(0, Number(price) || 0);
  const { gross } = splitInclusiveFee(calculatePlatformFee(p, { platformFee, chargeFeeOnFree }), { gstRate });
  return { guest_total: round2(p + gross), booking_fee: gross };
}

/** Pure. A service row → its guest price under the host's mode. */
function serviceGuestPrice(svc, cfg, feeOnly) {
  const onRequest = svc?.price_on_request === true;
  return guestPrice(onRequest ? 0 : svc?.price, {
    platformFee: cfg.platformFee, gstRate: cfg.gstRate, chargeFeeOnFree: !!feeOnly && !onRequest,
  });
}

/**
 * Pure. What the host gets from one service booking ("You'll get ₹X" on the
 * Catalog card, founder call 2026-11-27): the price less Meeticulous's
 * commission at the host's plan rate, and nothing else. TDS/TCS and the gateway
 * fee are deliberately NOT in this figure. Price on request has no price yet.
 *
 * On an all-in plan the commission already covers both, so this is the real payout. The
 * one thing the host still bears is the extra TDS while they have no PAN: pass `noPanTds`
 * and it comes off, named in host_extra_tds.
 */
function serviceHostEarnings(svc, commissionPct, noPanTds = null) {
  if (svc?.price_on_request === true) return { host_earnings: null };
  const p = Math.max(0, Number(svc?.price) || 0);
  const commission = calculateCommission(p, commissionPct);
  const beforeTax = round2(p - commission);
  if (!noPanTds) return { host_earnings: beforeTax };
  const host_earnings = calculateAllInPayout(p, commission, calculateTds(p, { tdsRate: noPanTds.rate }), noPanTds.standardRate);
  return { host_earnings, host_extra_tds: round2(beforeTax - host_earnings) };
}

/**
 * The TDS rates of a host who has no PAN on an all-in plan, else null. Same inputs as
 * bookingController.createBooking. Null too while a paid booking needs a PAN
 * (`paid_booking_without_pan` OFF): their first paid booking will then have one.
 */
async function noPanTdsRates(hostId, host, cfg) {
  if (!(await featureFlags.isFeatureEnabled('paid_booking_without_pan'))) return null;
  const { data: pan, error } = await supabaseAdmin
    .from('kyc_submissions').select('user_id').eq('user_id', hostId).not('pan_number', 'is', null).maybeSingle();
  if (error || pan) return null;
  const ctx = { enabled: await featureFlags.isFeatureEnabled('tds_tcs_v2'), entityType: host?.host_entity_type, fyGrossToDate: null, config: cfg };
  const rate = resolveWithholding({ ...ctx, hasPan: false }).tdsRate;
  const standardRate = resolveWithholding({ ...ctx, hasPan: true }).tdsRate;
  return rate > standardRate ? { rate, standardRate } : null;
}

/**
 * The host's commission %, read exactly as bookingController.createBooking reads
 * it: the plan resolveVendorPlan picks (an expired paid plan falls back to free),
 * then that plan's `appointments` rate (commission_rates, scalar fallback). Never
 * hard-coded. Shows the base rate (a plan's monthly band, if one is ever set, is
 * applied per booking at checkout and is not reflected in this display figure).
 */
async function hostPlanInfo(hostId, cfg) {
  const { data: host } = await supabaseAdmin
    .from('profiles').select('plan, plan_expires_at, host_entity_type').eq('id', hostId).maybeSingle();
  const slug = planService.resolveVendorPlan(host || {});
  const pct = await planService.getRate(slug, 'appointments');
  const waivesFee = typeof planService.waivesPlatformFee === 'function' && planService.waivesPlatformFee(slug);
  const allIn = typeof planService.getPlan === 'function'
    && (await planService.getPlan(slug))?.commission_rates?.appointments_all_in === true;
  return { pct, waivesFee, noPanTds: allIn ? await noPanTdsRates(hostId, host, cfg) : null };
}

/**
 * Add guest_total + booking_fee to each row of a host's own list
 * (services also get host_earnings, and host_extra_tds when a missing PAN lowers it).
 * kind: 'service' | 'product' | 'course'.
 */
async function withGuestPrices(rows, kind, hostId) {
  if (!Array.isArray(rows) || rows.length === 0) return rows || [];
  try {
    const cfg = await platformConfig.getConfig();
    const feeOnly = kind === 'service' ? await feeOnlyForHost(hostId) : false;
    // Best-effort on its own: a failed plan read drops only host_earnings, so the
    // card falls back to the listed price instead of losing the guest total too.
    const planInfo = kind === 'service' ? await hostPlanInfo(hostId, cfg).catch(() => null) : null;
    const pct = planInfo ? planInfo.pct : null;
    const effectiveCfg = planInfo?.waivesFee ? { ...cfg, platformFee: 0 } : cfg;
    const effectiveFeeOnly = planInfo?.waivesFee ? false : feeOnly;
    return rows.map((r) => ({
      ...r,
      ...(kind === 'service'
        ? { ...serviceGuestPrice(r, effectiveCfg, effectiveFeeOnly), ...(pct === null ? {} : serviceHostEarnings(r, pct, planInfo.noPanTds)) }
        // Products and courses carry no platform fee (pricing v2 §2.1 Change A).
        : guestPrice(r.price, { platformFee: 0, gstRate: cfg.gstRate })),
    }));
  } catch (_) {
    return rows;
  }
}

module.exports = { guestPrice, serviceGuestPrice, serviceHostEarnings, withGuestPrices };
