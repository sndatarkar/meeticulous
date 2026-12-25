/**
 * server/lib/pricingEngine.js
 *
 * Single source of truth for all money math. Pure functions, no DB access,
 * no side effects. Configuration (platform fee, GST rate, TDS/TCS rates) and the
 * commission percentage are injected by the caller — NOTHING about plans or rates
 * is hardcoded here (commission % comes from the vendor's subscription plan row).
 *
 * The money model (marketplace, final v4 — docs/payment-model.md v4):
 *
 * Meeticulous is an INTERMEDIARY. The host's listed price is the host's revenue,
 * NOT a sale on our books. We invoice only our own fee + commission.
 *
 *   Customer pays  = servicePrice + platformFeeGross
 *   platformFeeGross = flat, admin-configurable (default ₹10), GST-INCLUSIVE
 *                    (pricing v2): the stored setting IS what the guest pays.
 *                    0 for free services.
 *   platformFee    = taxable value = round2(gross / (1+gstRate))   (BACKED OUT)
 *   gst            = gross − platformFee   (the REMAINDER, so the two always
 *                    sum to gross exactly: ₹10 → ₹8.47 + ₹1.53)
 *   commission     = commissionPercentage × servicePrice   (from plan record).
 *                    GST-INCLUSIVE — the % the host bears (Starter 9%) already contains 18% GST.
 *   commissionGst  = commission − commission/(1+gstRate)   (EXTRACTED, not added)
 *   commissionTaxable = commission − commissionGst   (taxable value on host invoice)
 *   razorpayFee    = the ACTUAL fee Razorpay charged; borne by the host, except all-in
 *   tds            = 194-O withholding, tdsRate × servicePrice (base only). Govt's.
 *   tcs            = Sec 52 collection, tcsRate × servicePrice (base only). Govt's.
 *   Host payout    = servicePrice − commission − razorpayFee − tds − tcs
 *
 *   ALL-IN (goods; appointments on a plan with commission_rates.appointments_all_in):
 *   Host payout    = servicePrice − commission − (tds above the standard rate, i.e. no PAN)
 *   The payment charge and the standard TDS/TCS are paid out of our commission. TDS/TCS
 *   are still computed, recorded and deposited against the host in full.
 *
 *   Starter, all-in,      ₹1000, any PG:     payout = 1000 − 90 = 910
 *   Starter, before that, ₹1000, PG ₹20.24:  payout = 1000 − 90 − 20.24 − 10 − 10 = 869.76
 *   Pro (0% on appts),    ₹1000, PG ₹20.24:  payout = 1000 −  0 − 20.24 − 10 − 10 = 959.76
 *   (TDS/TCS shown at the legacy DEFAULTS 1% + 1%; with tds_tcs_v2 on, resolveWithholding
 *    picks the rates. All GST/TDS/TCS collected belongs to the government, not the
 *    platform. Host claims TDS/TCS credit and commission-GST input credit.)
 *
 *   Subscriptions (PRD §5.2): GST is charged ON TOP of the stored ex-GST plan price —
 *   Pro ₹168.64 → GST ₹30.36 → total charged ₹199.00 (computeSubscriptionBreakdown).
 */

'use strict';

const DEFAULTS = Object.freeze({
  platformFee: 10,   // ₹ flat, overridden by platform_settings.platform_fee
  feeFloorPrice: 300, // pricing v2 §4 item 3: no platform fee on an appointment under ₹300
  gstRate: 0.18,     // 18% GST — applied to platform fee, commission, and subscriptions
  tdsRate: 0.01,     // 194-O income-tax TDS on host gross sale; flat 1% for all (CA 2026-11-11, no §206AA 5%)
  tcsRate: 0.01,     // Sec 52 GST TCS on host gross sale
});

// ─── Withholding rates for the tds_tcs_v2 rule engine (ships behind an OFF flag) ──
// FY2026-27 statutory defaults, pending CA sign-off (docs/tds-tcs-withholding-design.md).
// The LIVE values come from platform_settings via platformConfig; these are the engine
// fallbacks. DEFAULTS.tdsRate/tcsRate (1%+1%) remain the LEGACY path used while the flag
// is OFF, so turning the flag off restores exactly today's behaviour.
const WITHHOLDING_DEFAULTS = Object.freeze({
  tdsRate: 0.001,                 // 194-O, 0.1% (cut from 1% w.e.f. 01-Oct-2024)
  tdsRateNoPan: 0.05,             // 5% when the host has no PAN/Aadhaar (§206AA)
  tcsRate: 0.005,                 // Sec 52, 0.5% (cut from 1% w.e.f. 10-Jul-2024, Notif. 15/2024-CT)
  tdsThresholdIndividual: 500000, // ₹5L/FY TDS exemption for a resident individual/HUF with PAN
});
const LEGACY_WITHHOLDING = Object.freeze({ tdsRate: DEFAULTS.tdsRate, tcsRate: DEFAULTS.tcsRate });

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

const assertNonNegative = (value, label) => {
  if (typeof value !== 'number' || Number.isNaN(value) || value < 0) {
    throw new Error(`${label} cannot be negative`);
  }
};

// ─── Platform fee (charged to the customer, on top of the service price) ──────
/**
 * @param {number} servicePrice  service amount (≥ 0)
 * @param {object} [opts]        { platformFee, chargeFeeOnFree } override (e.g. from settings)
 *   chargeFeeOnFree — when true, a ₹0 service STILL carries the flat fee. Used by the
 *   interim fee-only mode (host prices forced to ₹0, no Route yet): Meeticulous collects
 *   only its own booking fee + GST and no host money moves. Default false (₹0 → no fee).
 *   feeFloorPrice — pricing v2: a service priced under this (default ₹300) carries no
 *   fee. Appointments are the only surface that charges a fee, so this is the
 *   "nothing under ₹300" rule. Fee-only mode (chargeFeeOnFree) bypasses it: there
 *   every price is ₹0 and the fee is the whole charge.
 * @returns {number} flat platform fee in ₹ (0 under the floor unless chargeFeeOnFree)
 */
function calculatePlatformFee(servicePrice, opts = {}) {
  assertNonNegative(servicePrice, 'servicePrice');
  const floor = opts.feeFloorPrice != null ? Number(opts.feeFloorPrice) : DEFAULTS.feeFloorPrice;
  if (!opts.chargeFeeOnFree && (servicePrice === 0 || servicePrice < floor)) return 0;
  const fee = opts.platformFee != null ? Number(opts.platformFee) : DEFAULTS.platformFee;
  assertNonNegative(fee, 'platformFee');
  return round2(fee);
}

// ─── GST on the platform fee (collected from customer, owed to government) ────
/**
 * @param {number} platformFee  flat platform fee (≥ 0)
 * @param {object} [opts]       { gstRate } override (e.g. from settings)
 * @returns {number} GST amount in ₹
 */
function calculateGst(platformFee, opts = {}) {
  assertNonNegative(platformFee, 'platformFee');
  const rate = opts.gstRate != null ? Number(opts.gstRate) : DEFAULTS.gstRate;
  assertNonNegative(rate, 'gstRate');
  return round2(platformFee * rate);
}

// ─── Platform fee split (pricing v2: the fee is GST-INCLUSIVE) ───────────────
/**
 * Back the GST out of a flat, GST-inclusive fee — the platform fee and the
 * reschedule fee alike. GST is the REMAINDER, never `taxable × rate`: computed
 * independently it can drift a paisa and the booking total stops reconciling.
 * Mirrors calculateCommissionGst/Taxable, which already work this way.
 * @param {number} gross   fee the guest pays (₹, GST-inclusive, ≥ 0)
 * @param {object} [opts]  { gstRate } override (default 18%)
 * @returns {{ gross: number, taxable: number, gst: number }}
 */
function splitInclusiveFee(gross, opts = {}) {
  assertNonNegative(gross, 'platformFee');
  const rate = opts.gstRate != null ? Number(opts.gstRate) : DEFAULTS.gstRate;
  assertNonNegative(rate, 'gstRate');
  const g = round2(gross);
  const taxable = round2(g / (1 + rate));
  return { gross: g, taxable, gst: round2(g - taxable) };
}

// ─── Commission (platform's cut, from the vendor's plan record) ──────────────
/**
 * @param {number} servicePrice          service amount (≥ 0)
 * @param {number} commissionPercentage  e.g. 9 for 9% (read from plan: Starter 9; Pro 0 on appointments)
 * @returns {number} commission in ₹
 */
function calculateCommission(servicePrice, commissionPercentage) {
  assertNonNegative(servicePrice, 'servicePrice');
  const pct = Number(commissionPercentage);
  if (Number.isNaN(pct) || pct < 0) throw new Error('commissionPercentage cannot be negative');
  return round2(servicePrice * (pct / 100));
}

// ─── GST inside the commission (EXTRACTED — commission is GST-inclusive) ─────
/**
 * The commission the host bears (e.g. Starter's 9%) already CONTAINS 18% GST (v4, inclusive).
 * We back the GST out of it rather than adding it on top.
 * @param {number} commission  commission amount (₹, GST-inclusive)
 * @param {object} [opts]      { gstRate } override (default 18%)
 * @returns {number} GST component inside the commission, in ₹
 */
function calculateCommissionGst(commission, opts = {}) {
  assertNonNegative(commission, 'commission');
  const rate = opts.gstRate != null ? Number(opts.gstRate) : DEFAULTS.gstRate;
  assertNonNegative(rate, 'gstRate');
  return round2(commission - commission / (1 + rate));
}

// ─── Taxable value of the commission (host-invoice line, ex-GST) ─────────────
/**
 * @param {number} commission  commission amount (₹, GST-inclusive)
 * @param {object} [opts]      { gstRate } override (default 18%)
 * @returns {number} taxable value (commission ex-GST) in ₹
 */
function calculateCommissionTaxable(commission, opts = {}) {
  assertNonNegative(commission, 'commission');
  const rate = opts.gstRate != null ? Number(opts.gstRate) : DEFAULTS.gstRate;
  assertNonNegative(rate, 'gstRate');
  return round2(commission / (1 + rate));
}

// ─── TDS (194-O) — income-tax withheld from the host, remitted to govt ───────
/**
 * @param {number} servicePrice  host gross sale / base (₹, ≥ 0)
 * @param {object} [opts]        { tdsRate } override (default flat 1% for all; override kept for configurability)
 * @returns {number} TDS amount in ₹ (pass-through; host claims credit)
 */
function calculateTds(servicePrice, opts = {}) {
  assertNonNegative(servicePrice, 'servicePrice');
  const rate = opts.tdsRate != null ? Number(opts.tdsRate) : DEFAULTS.tdsRate;
  assertNonNegative(rate, 'tdsRate');
  return round2(servicePrice * rate);
}

// ─── TCS (GST Sec 52) — collected from the host, remitted to govt ────────────
/**
 * @param {number} servicePrice  host gross sale / base (₹, ≥ 0)
 * @param {object} [opts]        { tcsRate } override (default 1%)
 * @returns {number} TCS amount in ₹ (pass-through; host claims credit)
 */
function calculateTcs(servicePrice, opts = {}) {
  assertNonNegative(servicePrice, 'servicePrice');
  const rate = opts.tcsRate != null ? Number(opts.tcsRate) : DEFAULTS.tcsRate;
  assertNonNegative(rate, 'tcsRate');
  return round2(servicePrice * rate);
}

// ─── Resolve the TDS + TCS rates for one paid booking (tds_tcs_v2) ───────────
/**
 * Pick the TDS and TCS rates to apply, from the host's tax situation.
 *
 * FAILS TOWARD DEDUCTING: a resident individual/HUF is TDS-exempt (₹5L threshold)
 * ONLY when we can PROVE their FY gross is at/below the threshold — i.e. a finite
 * `fyGrossToDate` is supplied. Unknown gross, or any other entity, deducts at the
 * standard rate. Under-deduction makes the operator liable; over-deduction only
 * holds the host's own reclaimable money, so when in doubt we deduct.
 *
 * TCS (Sec 52) has no threshold or entity carve-out, BUT is collected ONLY from a
 * GST-registered host (one with a GSTIN): an unregistered host below the ₹20L/₹10L
 * limit (Notif. 65/2017-CT) has no GSTIN to report GSTR-8 against and cannot reclaim
 * it, so deducting would be wrongly withheld (CA 2026-11-12). No GSTIN → TCS 0. TDS is
 * unaffected — it applies to registered and unregistered hosts alike.
 *
 * @param {object}  ctx
 * @param {boolean} ctx.enabled          tds_tcs_v2 flag; false → legacy 1% + 1%
 * @param {string}  [ctx.entityType]     'individual_huf' | 'company_firm_llp'
 * @param {boolean} [ctx.hasPan]         host PAN on file
 * @param {boolean} [ctx.hasGstin]       host GST-registered (GSTIN on file) — gates TCS
 * @param {number|null} [ctx.fyGrossToDate]  host's gross sales so far this FY (₹), or null/unknown
 * @param {object}  [ctx.config]         { tdsRate, tdsRateNoPan, tcsRate, tdsThresholdIndividual }
 * @returns {{ tdsRate:number, tcsRate:number }}
 */
function resolveWithholding({ enabled, entityType, hasPan, hasGstin, fyGrossToDate = null, config = {} } = {}) {
  if (!enabled) return { ...LEGACY_WITHHOLDING };
  // Per-field fallback (not a spread): an undefined/missing config member must fall back
  // to the default, never overwrite it with undefined — otherwise a sparse config would
  // yield an undefined rate that silently reverts the booking to the legacy 1%.
  const c = {
    tdsRate: config.tdsRate ?? WITHHOLDING_DEFAULTS.tdsRate,
    tdsRateNoPan: config.tdsRateNoPan ?? WITHHOLDING_DEFAULTS.tdsRateNoPan,
    tcsRate: config.tcsRate ?? WITHHOLDING_DEFAULTS.tcsRate,
    tdsThresholdIndividual: config.tdsThresholdIndividual ?? WITHHOLDING_DEFAULTS.tdsThresholdIndividual,
  };
  // TCS only from GST-registered hosts; nil for an unregistered below-threshold host.
  const tcsRate = hasGstin ? c.tcsRate : 0;
  if (!hasPan) return { tdsRate: c.tdsRateNoPan, tcsRate };
  const exempt =
    entityType === 'individual_huf' &&
    typeof fyGrossToDate === 'number' &&
    Number.isFinite(fyGrossToDate) &&
    fyGrossToDate <= c.tdsThresholdIndividual;
  return { tdsRate: exempt ? 0 : c.tdsRate, tcsRate };
}

// ─── Host payout (commission is GST-inclusive; PG + TDS + TCS host-borne) ────
/**
 * @param {number} servicePrice   host listed price / base
 * @param {number} commission     platform commission (₹, GST-inclusive — its GST is INSIDE)
 * @param {number} [razorpayFee]  ACTUAL Razorpay fee+tax total (₹), host-borne
 * @param {number} [tds]          194-O TDS (₹), remitted to govt
 * @param {number} [tcs]          Sec 52 TCS (₹), remitted to govt
 * @returns {number} net amount the host receives in ₹
 */
function calculateVendorPayout(servicePrice, commission, razorpayFee = 0, tds = 0, tcs = 0) {
  assertNonNegative(servicePrice, 'servicePrice');
  assertNonNegative(commission, 'commission');
  assertNonNegative(razorpayFee, 'razorpayFee');
  assertNonNegative(tds, 'tds');
  assertNonNegative(tcs, 'tcs');
  // Floor at 0: a payout is a share of the host's sale and can never be negative.
  // The only way this went negative was a ₹0 (fee-only) service where the gateway
  // fee was still subtracted — a host who sold nothing cannot owe the platform.
  // A negative value produced a negative journal line, which post_journal_entry
  // rejects outright ("line amounts cannot be negative"), so the ORDER_PAYMENT
  // entry never posted and the reconciler re-failed on it forever. When the payout
  // is 0 the gateway fee is BAS-borne — see orderPaymentEntry.
  return round2(Math.max(0, servicePrice - commission - razorpayFee - tds - tcs));
}

// ─── Host payout when the commission covers everything (all-in) ───────────────
/**
 * @param {number} servicePrice       what the client was charged for the service (after a coupon)
 * @param {number} commission         platform commission (₹, GST-inclusive)
 * @param {number} tds                TDS actually withheld (₹)
 * @param {number} [standardTdsRate]  the TDS rate a host with a PAN gets. Anything withheld
 *   above it stays the host's. Omitted (goods) → nothing extra is taken.
 * @returns {number} net amount the host receives in ₹
 */
function calculateAllInPayout(servicePrice, commission, tds = 0, standardTdsRate) {
  assertNonNegative(tds, 'tds');
  const extraTds = standardTdsRate == null ? 0 : Math.max(0, round2(tds - calculateTds(servicePrice, { tdsRate: standardTdsRate })));
  return calculateVendorPayout(servicePrice, commission, 0, extraTds);
}

// ─── Customer total (what is actually charged) ───────────────────────────────
/**
 * @param {number} servicePrice  service amount
 * @param {number} platformFee   flat platform fee (₹)
 * @param {number} gst           GST on the platform fee (₹)
 * @returns {number} total charged to the customer in ₹
 */
function calculateCustomerTotal(servicePrice, platformFee, gst) {
  assertNonNegative(servicePrice, 'servicePrice');
  assertNonNegative(platformFee, 'platformFee');
  assertNonNegative(gst, 'gst');
  return round2(servicePrice + platformFee + gst);
}

/**
 * Convenience: compute the full money breakdown for a booking in one call.
 * razorpayFee defaults to 0 (unknown until payment capture).
 * allIn: true → vendorPayout = calculateAllInPayout (platform bears gateway + standard TDS/TCS).
 *
 * @returns {{ servicePrice, platformFee, gst, commission, commissionGst,
 *             razorpayFee, customerTotal, vendorPayout, platformRevenue }}
 */
function computeBreakdown({ servicePrice, commissionPercentage, platformFee, gstRate, razorpayFee = 0, tdsRate, tcsRate, chargeFeeOnFree = false, allIn = false, standardTdsRate }) {
  // The setting is the gross the guest pays; `fee` is its taxable value, so every
  // existing reader of platformFee / platform_fee_amount keeps meaning "ex-GST".
  const { gross: feeGross, taxable: fee, gst } = splitInclusiveFee(
    calculatePlatformFee(servicePrice, { platformFee, chargeFeeOnFree }), { gstRate });
  const commission = calculateCommission(servicePrice, commissionPercentage);
  const commissionGst = calculateCommissionGst(commission, { gstRate });        // GST inside commission
  const commissionTaxable = calculateCommissionTaxable(commission, { gstRate }); // commission ex-GST
  // TDS/TCS apply to the host's gross sale only, and only to a paid (non-free) booking.
  const tds = servicePrice > 0 ? calculateTds(servicePrice, { tdsRate }) : 0;
  const tcs = servicePrice > 0 ? calculateTcs(servicePrice, { tcsRate }) : 0;
  // allIn (products / courses / memberships, founder 2026-12-11): the host gets
  // exactly servicePrice − commission. Meeticulous bears the gateway fee and the
  // host's TDS/TCS out of its commission; both are still computed, recorded and
  // deposited as before. Appointments pass allIn when the host's plan says so
  // (commission_rates.appointments_all_in, founder 2026-12-25), with standardTdsRate
  // so a host without a PAN still bears the TDS above the standard rate.
  const vendorPayout = allIn
    ? calculateAllInPayout(servicePrice, commission, tds, standardTdsRate)
    : calculateVendorPayout(servicePrice, commission, razorpayFee, tds, tcs);
  const customerTotal = calculateCustomerTotal(servicePrice, fee, gst);
  return {
    servicePrice: round2(servicePrice),
    platformFee: fee,            // taxable (ex-GST)
    platformFeeGross: feeGross,  // what the guest pays for the fee
    gst,                         // feeGross − fee
    commission,
    commissionGst,
    commissionTaxable,
    tds,
    tcs,
    razorpayFee: round2(razorpayFee),
    customerTotal,
    vendorPayout,
    // Platform keeps platform fee + commission NET of GST (GST/TDS/TCS are pass-through).
    platformRevenue: round2(fee + commissionTaxable),
  };
}

// ─── Platform revenue kept from a stored booking row ─────────────────────────
/**
 * Net (ex-GST) platform revenue for one booking, from its snapshot columns.
 *
 * The two money columns are stored on DIFFERENT tax bases and must never be
 * added directly:
 *   platform_fee_amount  EX-GST  (its tax sits in platform_fee_gst)
 *   commission_applied   GST-INCLUSIVE (its tax is INSIDE, per the v4 model)
 *
 * `platform_fee_amount + commission_applied` therefore reports the commission's
 * GST as revenue — while the same rupees are also reported under taxes, and
 * added a third time when gross is computed as revenue + taxes. For a ₹1,000
 * free-plan booking that overstates net revenue by ₹7.63 (₹60 vs ₹52.37).
 *
 * Prefers the stored commission_gst snapshot; derives it from the booking's own
 * gst_rate only when that column wasn't selected or predates the v2.8 snapshot.
 *
 * @param {object} row  booking row with platform_fee_amount, commission_applied,
 *                      and ideally commission_gst (else gst_rate)
 * @returns {number} ex-GST platform revenue in ₹
 */
function platformNetFromBooking(row) {
  const fee = Number(row?.platform_fee_amount) || 0;
  const commission = Number(row?.commission_applied) || 0;
  const commissionGst = row?.commission_gst != null
    ? Number(row.commission_gst) || 0
    : calculateCommissionGst(commission, {
        gstRate: row?.gst_rate != null ? Number(row.gst_rate) : undefined,
      });
  // Floor at 0: a malformed snapshot must not produce negative revenue.
  return round2(fee + Math.max(0, round2(commission - commissionGst)));
}

// ─── Subscription breakdown (GST charged ON TOP of plan price — PRD §5.2) ────
function computeSubscriptionBreakdown({ planPrice, gstRate }) {
  assertNonNegative(planPrice, 'planPrice');
  const rate = gstRate != null ? Number(gstRate) : DEFAULTS.gstRate;
  assertNonNegative(rate, 'gstRate');
  const gstAmount = round2(planPrice * rate);
  return {
    planPrice: round2(planPrice),
    gstAmount,
    totalCharged: round2(planPrice + gstAmount),
  };
}

/**
 * Authoritative net service price for a booking row.
 * Prefers the immutable `bookings.service_price` snapshot (v3.233, discounted),
 * then falls back to `services.price - discount_amount` for pre-v3.233 rows,
 * then derives from `customer_total - fee_gross` if service price isn't loaded.
 */
function resolveBookingServicePrice(bk) {
  if (bk?.service_price != null) return Math.max(0, round2(Number(bk.service_price) || 0));
  if (bk?.services?.price != null) {
    return Math.max(0, round2((Number(bk.services.price) || 0) - (Number(bk?.discount_amount) || 0)));
  }
  if (bk?.customer_total != null) {
    const feeGross = bk.platform_fee_gross != null
      ? (Number(bk.platform_fee_gross) || 0)
      : (Number(bk.platform_fee_amount) || 0) + (Number(bk.platform_fee_gst) || 0);
    return Math.max(0, round2(Number(bk.customer_total) - feeGross));
  }
  return 0;
}

// ─── Who bore the withholding on a stored booking ────────────────────────────
/**
 * ₹ of a booking's TDS + TCS that we bore, from its own stored amounts: what was withheld
 * less what actually came off the host. 0 on a host-borne booking.
 *
 * Works on a row read without `all_in` too (payout and refund reads never ask for it, so a
 * database without v3.283 cannot break them): a host-borne payout is always at least the
 * whole TDS + TCS below price − commission. That needs the exact price snapshot, so a row
 * without `service_price` is only trusted when `all_in` says so.
 */
function borneWithholding(bk) {
  if (!bk || bk.all_in === false || bk.vendor_amount == null) return 0;
  if (bk.all_in !== true && bk.service_price == null) return 0;
  const withheld = round2((Number(bk.tds_amount) || 0) + (Number(bk.tcs_amount) || 0));
  const offHost = resolveBookingServicePrice(bk) - (Number(bk.commission_applied) || 0) - Number(bk.vendor_amount);
  return Math.min(withheld, Math.max(0, round2(withheld - offHost)));
}

/** Was this booking made on all-in terms? The stored answer, else what its amounts say. */
const isAllInBooking = (bk) => (typeof bk?.all_in === 'boolean' ? bk.all_in : borneWithholding(bk) > 0);

module.exports = {
  DEFAULTS,
  WITHHOLDING_DEFAULTS,
  LEGACY_WITHHOLDING,
  resolveWithholding,
  calculatePlatformFee,
  calculateGst,
  splitInclusiveFee,
  calculateCommission,
  calculateCommissionGst,
  calculateCommissionTaxable,
  calculateTds,
  calculateTcs,
  calculateVendorPayout,
  calculateAllInPayout,
  borneWithholding,
  isAllInBooking,
  calculateCustomerTotal,
  computeBreakdown,
  platformNetFromBooking,
  computeSubscriptionBreakdown,
  resolveBookingServicePrice,
  round2,
};
