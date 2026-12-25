/**
 * tests/unit/pricingEngine.test.js
 *
 * Marketplace money model (v4 — docs/payment-model.md v4):
 *   Guest pays     = servicePrice + platformFee + GST(platformFee)   (GST ON TOP of fee)
 *   platformFee    = flat configurable (default ₹10), 0 for free services
 *   commission     = commissionPercentage % of servicePrice — GST-INCLUSIVE (GST inside)
 *   commissionGst  = GST extracted from inside the commission
 *   razorpayFee    = always host-borne (actual recorded fee)
 *   tds            = 194-O, 1% of servicePrice (base only). Pass-through to govt.
 *   tcs            = Sec 52,  1% of servicePrice (base only). Pass-through to govt.
 *   Host payout    = servicePrice − commission − razorpayFee − tds − tcs
 *
 * Worked reference: host lists ₹1000, PG ₹20.24 (illustrative).
 *   Scenario B — free-plan host  (5% commission): payout 909.76
 *   Scenario A — Atish, paid plan (0% commission): payout 959.76
 */

'use strict';

const {
  calculatePlatformFee,
  calculateGst,
  calculateCommission,
  calculateCommissionGst,
  calculateCommissionTaxable,
  calculateTds,
  calculateTcs,
  calculateVendorPayout,
  calculateCustomerTotal,
  computeBreakdown,
  splitInclusiveFee,
  calculateAllInPayout,
  borneWithholding,
  isAllInBooking,
  computeSubscriptionBreakdown,
  round2,
} = require('../../lib/pricingEngine');

// ─── calculatePlatformFee ─────────────────────────────────────────────────────
describe('calculatePlatformFee', () => {
  test('flat ₹10 default for any paid service at or above the ₹300 floor', () => {
    expect(calculatePlatformFee(300)).toBe(10);
    expect(calculatePlatformFee(5000)).toBe(10);
  });
  // Pricing v2 §4 item 3 / acceptance test 4: "nothing under ₹300".
  test('no fee on a service priced under ₹300', () => {
    expect(calculatePlatformFee(250)).toBe(0);
    expect(calculatePlatformFee(299.99)).toBe(0);
    expect(calculatePlatformFee(1)).toBe(0);
  });
  test('the floor is overridable, and fee-only mode bypasses it', () => {
    expect(calculatePlatformFee(100, { feeFloorPrice: 0 })).toBe(10);
    expect(calculatePlatformFee(100, { chargeFeeOnFree: true })).toBe(10);
  });
  test('₹0 for a free service', () => {
    expect(calculatePlatformFee(0)).toBe(0);
  });
  test('chargeFeeOnFree: a ₹0 service still carries the flat fee (interim fee-only mode)', () => {
    expect(calculatePlatformFee(0, { chargeFeeOnFree: true })).toBe(10);
    expect(calculatePlatformFee(0, { chargeFeeOnFree: true, platformFee: 12 })).toBe(12);
  });
  test('admin-configurable override is honoured', () => {
    expect(calculatePlatformFee(500, { platformFee: 15 })).toBe(15);
    expect(calculatePlatformFee(500, { platformFee: 0 })).toBe(0);
  });
  test('negative service price throws', () => {
    expect(() => calculatePlatformFee(-1)).toThrow('servicePrice cannot be negative');
  });
});

// ─── calculateGst (on the platform fee, ADDED on top) ─────────────────────────
describe('calculateGst', () => {
  test('18% of ₹10 platform fee = ₹1.80', () => {
    expect(calculateGst(10)).toBe(1.8);
  });
  test('₹0 fee → ₹0 GST', () => {
    expect(calculateGst(0)).toBe(0);
  });
  test('configurable rate', () => {
    expect(calculateGst(10, { gstRate: 0.05 })).toBe(0.5);
  });
});

// ─── calculateCommission (GST-inclusive gross) ────────────────────────────────
describe('calculateCommission', () => {
  test('5% of ₹1000 = ₹50 (free plan, GST-inclusive)', () => {
    expect(calculateCommission(1000, 5)).toBe(50);
  });
  test('0% = ₹0 (paid plans)', () => {
    expect(calculateCommission(1000, 0)).toBe(0);
    expect(calculateCommission(5000, 0)).toBe(0);
  });
  test('percentage is flat on full price (no floor, no grace)', () => {
    expect(calculateCommission(500, 5)).toBe(25);
    expect(calculateCommission(100, 5)).toBe(5);
  });
  test('free service → ₹0', () => {
    expect(calculateCommission(0, 5)).toBe(0);
  });
  test('negative inputs throw', () => {
    expect(() => calculateCommission(-1, 5)).toThrow('servicePrice cannot be negative');
    expect(() => calculateCommission(100, -5)).toThrow('commissionPercentage cannot be negative');
  });
});

// ─── commission GST is EXTRACTED from inside (inclusive) ──────────────────────
describe('calculateCommissionGst / calculateCommissionTaxable (inclusive split)', () => {
  test('₹50 commission = ₹42.37 taxable + ₹7.63 GST', () => {
    expect(calculateCommissionTaxable(50)).toBe(42.37);
    expect(calculateCommissionGst(50)).toBe(7.63);
  });
  test('taxable + GST reconstitutes the gross commission', () => {
    const gross = 50;
    expect(calculateCommissionTaxable(gross) + calculateCommissionGst(gross)).toBe(50);
  });
  test('₹5 commission = ₹4.24 taxable + ₹0.76 GST', () => {
    expect(calculateCommissionTaxable(5)).toBe(4.24);
    expect(calculateCommissionGst(5)).toBe(0.76);
  });
  test('₹0 commission → ₹0 both', () => {
    expect(calculateCommissionGst(0)).toBe(0);
    expect(calculateCommissionTaxable(0)).toBe(0);
  });
});

// ─── TDS (194-O) + TCS (Sec 52) — 1% each of base ─────────────────────────────
describe('calculateTds / calculateTcs', () => {
  test('1% of ₹1000 = ₹10 each (default rates)', () => {
    expect(calculateTds(1000)).toBe(10);
    expect(calculateTcs(1000)).toBe(10);
  });
  test('TDS rate override (0.05) flows through calculateTds = ₹50', () => {
    expect(calculateTds(1000, { tdsRate: 0.05 })).toBe(50);
  });
  test('₹0 base → ₹0', () => {
    expect(calculateTds(0)).toBe(0);
    expect(calculateTcs(0)).toBe(0);
  });
  test('negative base throws', () => {
    expect(() => calculateTds(-1)).toThrow('servicePrice cannot be negative');
    expect(() => calculateTcs(-1)).toThrow('servicePrice cannot be negative');
  });
});

// ─── calculateVendorPayout (commission inclusive; PG + TDS + TCS host-borne) ──
describe('calculateVendorPayout', () => {
  test('Atish free plan ₹1000: 1000 − 50 − 20.24 − 10 − 10 = ₹909.76', () => {
    expect(calculateVendorPayout(1000, 50, 20.24, 10, 10)).toBe(909.76);
  });
  test('Atish paid plan ₹1000: 1000 − 0 − 20.24 − 10 − 10 = ₹959.76', () => {
    expect(calculateVendorPayout(1000, 0, 20.24, 10, 10)).toBe(959.76);
  });
  test('PG / TDS / TCS default to 0 when unknown', () => {
    expect(calculateVendorPayout(500, 25)).toBe(475);
  });
  test('negative TDS / TCS throw', () => {
    expect(() => calculateVendorPayout(100, 0, 0, -1)).toThrow('tds cannot be negative');
    expect(() => calculateVendorPayout(100, 0, 0, 0, -1)).toThrow('tcs cannot be negative');
  });
  test('negative fee throws', () => {
    expect(() => calculateVendorPayout(100, 0, -1)).toThrow('razorpayFee cannot be negative');
  });
});

// ─── calculateCustomerTotal ───────────────────────────────────────────────────
describe('calculateCustomerTotal', () => {
  test('₹1000 + ₹10 + ₹1.80 = ₹1011.80', () => {
    expect(calculateCustomerTotal(1000, 10, 1.8)).toBe(1011.8);
  });
  test('free service totals ₹0', () => {
    expect(calculateCustomerTotal(0, 0, 0)).toBe(0);
  });
});

// ─── computeBreakdown — worked examples from payment-model.md §2 ──────────────
describe('computeBreakdown — marketplace v4 worked examples (₹1000 listing)', () => {
  // PG ₹20.24 = illustrative 2% of the ₹1011.80 guest total.
  const PG = 20.24;

  test('Scenario B — free-plan host, 5% commission → payout ₹909.76', () => {
    const b = computeBreakdown({ servicePrice: 1000, commissionPercentage: 5, razorpayFee: PG });
    expect(b.platformFee).toBe(8.47);           // ₹10 GST-inclusive fee, taxable part (pricing v2)
    expect(b.gst).toBe(1.53);
    expect(b.platformFeeGross).toBe(10);
    expect(b.commission).toBe(50);
    expect(b.commissionTaxable).toBe(42.37);
    expect(b.commissionGst).toBe(7.63);
    expect(b.tds).toBe(10);
    expect(b.tcs).toBe(10);
    expect(b.customerTotal).toBe(1010);
    expect(b.vendorPayout).toBe(909.76);       // 1000 − 50 − 20.24 − 10 − 10 (fee never touches payout)
    expect(b.platformRevenue).toBe(50.84);      // fee ex-GST 8.47 + commission ex-GST 42.37
  });

  test('Scenario A — Atish (paid plan), 0% commission → payout ₹959.76', () => {
    const b = computeBreakdown({ servicePrice: 1000, commissionPercentage: 0, razorpayFee: PG });
    expect(b.commission).toBe(0);
    expect(b.commissionGst).toBe(0);
    expect(b.tds).toBe(10);
    expect(b.tcs).toBe(10);
    expect(b.customerTotal).toBe(1010);
    expect(b.vendorPayout).toBe(959.76);        // 1000 − 0 − 20.24 − 10 − 10
    expect(b.platformRevenue).toBe(8.47);       // platform fee only, ex-GST
  });

  test('no-PAN host (paid_booking_without_pan ON) → flat 1% TDS, payout ₹909.76', () => {
    // CA-confirmed 2026-11-11: 1% TDS + 1% TCS for ALL professions, PAN or not (no
    // §206AA 5% no-PAN rate). A no-PAN host taking a paid booking is withheld the same
    // 1% as anyone else — identical to Scenario B — the money is just held until KYC.
    const b = computeBreakdown({ servicePrice: 1000, commissionPercentage: 5, razorpayFee: PG });
    expect(b.tds).toBe(10);                      // 1% of 1000 (flat, not §206AA 5%)
    expect(b.tcs).toBe(10);                      // 1% of 1000
    expect(b.customerTotal).toBe(1010);          // guest total unchanged — TDS/TCS host-borne
    expect(b.vendorPayout).toBe(909.76);         // 1000 − 50 − 20.24 − 10 − 10
  });

  test('razorpay fee unknown at booking time → payout excludes PG (finalised at capture)', () => {
    const b = computeBreakdown({ servicePrice: 1000, commissionPercentage: 5 });
    expect(b.razorpayFee).toBe(0);
    expect(b.tds).toBe(10);
    expect(b.tcs).toBe(10);
    expect(b.vendorPayout).toBe(930);           // 1000 − 50 − 0 − 10 − 10; PG deducted at capture
  });

  test('free service (₹0) accrues no fee, commission, TDS or TCS', () => {
    const b = computeBreakdown({ servicePrice: 0, commissionPercentage: 5 });
    expect(b.platformFee).toBe(0);
    expect(b.commission).toBe(0);
    expect(b.tds).toBe(0);
    expect(b.tcs).toBe(0);
    expect(b.customerTotal).toBe(0);
    expect(b.vendorPayout).toBe(0);
  });

  test('interim fee-only: ₹0 service with chargeFeeOnFree charges only the (inclusive) fee', () => {
    const b = computeBreakdown({ servicePrice: 0, commissionPercentage: 5, chargeFeeOnFree: true });
    expect(b.platformFee).toBe(8.47);
    expect(b.gst).toBe(1.53);
    expect(b.commission).toBe(0);        // no host price → no commission
    expect(b.tds).toBe(0);               // no host sale → no TDS/TCS
    expect(b.tcs).toBe(0);
    expect(b.customerTotal).toBe(10);    // 0 + ₹10 gross
    expect(b.vendorPayout).toBe(0);      // host gets nothing (no host money moves)
    expect(b.platformRevenue).toBe(8.47); // BAS keeps the fee, ex-GST
  });

  test('custom platform fee + GST rate flow through', () => {
    const b = computeBreakdown({ servicePrice: 400, commissionPercentage: 5, platformFee: 20, gstRate: 0.18, razorpayFee: 4.72 });
    expect(b.platformFee).toBe(16.95);
    expect(b.gst).toBe(3.05);
    expect(b.commission).toBe(20);
    expect(b.customerTotal).toBe(420);
    expect(b.tds).toBe(4);                       // 1% of 400
    expect(b.tcs).toBe(4);
    expect(b.vendorPayout).toBe(367.28);         // 400 − 20 − 4.72 − 4 − 4
  });

  test('configurable TDS rate override flows through (engine capability; prod uses flat 1%)', () => {
    const b = computeBreakdown({ servicePrice: 1000, commissionPercentage: 0, razorpayFee: PG, tdsRate: 0.05 });
    expect(b.tds).toBe(50);
    expect(b.vendorPayout).toBe(919.76);         // 1000 − 0 − 20.24 − 50 − 10
  });
});

// ─── subscriptions unchanged (GST ON TOP of plan price) ───────────────────────
describe('computeSubscriptionBreakdown (unchanged, PRD §5.2)', () => {
  test('₹999 → GST 179.82, total 1178.82', () => {
    const s = computeSubscriptionBreakdown({ planPrice: 999, gstRate: 0.18 });
    expect(s.gstAmount).toBe(179.82);
    expect(s.totalCharged).toBe(1178.82);
  });
});

// ── platformNetFromBooking ──────────────────────────────────────────────────
// platform_fee_amount is stored EX-GST; commission_applied is GST-INCLUSIVE.
// Adding them raw reported the commission's GST as revenue while the same
// rupees were ALSO reported under taxes, and added a third time when gross was
// computed as revenue + taxes. These pin the published /host-fees ₹1,000 case.
describe('platformNetFromBooking', () => {
  const { platformNetFromBooking } = require('../../lib/pricingEngine');

  // ₹1,000 free-plan booking: fee ₹10 + GST ₹1.80, commission ₹50 incl ₹7.63 GST.
  const FREE_PLAN_ROW = {
    platform_fee_amount: 10, platform_fee_gst: 1.8,
    commission_applied: 50, commission_gst: 7.63, gst_rate: 0.18,
  };

  test('uses the commission EX-GST, not the inclusive figure', () => {
    expect(platformNetFromBooking(FREE_PLAN_ROW)).toBe(52.37);   // 10 + 42.37
    // The old expression, kept here as the thing that must never come back.
    const naive = FREE_PLAN_ROW.platform_fee_amount + FREE_PLAN_ROW.commission_applied;
    expect(naive).toBe(60);
    expect(platformNetFromBooking(FREE_PLAN_ROW)).not.toBe(naive);
  });

  test('net + taxes reconciles to what the guest actually paid us', () => {
    const net = platformNetFromBooking(FREE_PLAN_ROW);
    const taxes = FREE_PLAN_ROW.platform_fee_gst + FREE_PLAN_ROW.commission_gst; // 9.43
    // Guest paid the ₹10 fee + ₹1.80 GST; the host bore the ₹50 commission.
    expect(Math.round((net + taxes) * 100) / 100).toBe(61.8);
  });

  test('paid plan (0% commission) is just the fee', () => {
    expect(platformNetFromBooking({
      platform_fee_amount: 10, platform_fee_gst: 1.8, commission_applied: 0, commission_gst: 0,
    })).toBe(10);
  });

  test('derives the commission GST when the column was not selected', () => {
    // Same row without commission_gst — falls back to the booking's own gst_rate.
    expect(platformNetFromBooking({
      platform_fee_amount: 10, commission_applied: 50, gst_rate: 0.18,
    })).toBe(52.37);
  });

  test('defaults to 18% when neither commission_gst nor gst_rate is present', () => {
    expect(platformNetFromBooking({ platform_fee_amount: 10, commission_applied: 50 })).toBe(52.37);
  });

  test('a free (₹0) booking yields nothing', () => {
    expect(platformNetFromBooking({ platform_fee_amount: 0, commission_applied: 0 })).toBe(0);
  });

  test('missing / malformed rows never produce negative revenue', () => {
    expect(platformNetFromBooking(null)).toBe(0);
    expect(platformNetFromBooking({})).toBe(0);
    expect(platformNetFromBooking({ commission_applied: 10, commission_gst: 999 })).toBe(0);
  });
});

// ─── Pricing v2: the platform fee is GST-INCLUSIVE (spec §2.1, tests 1–3) ────
// Fee amounts below are the admin setting, not statutory rates.
describe('splitInclusiveFee — GST is backed out, and is the remainder', () => {
  test.each([
    [10, 8.47, 1.53],
    [20, 16.95, 3.05],
    [1, 0.85, 0.15],
    [0, 0, 0],
  ])('₹%p → taxable ₹%p + GST ₹%p', (gross, taxable, gst) => {
    expect(splitInclusiveFee(gross, { gstRate: 0.18 })).toEqual({ gross, taxable, gst });
  });

  test('taxable + gst === gross to the paisa for every fee 0.01–100', () => {
    for (let paise = 1; paise <= 10000; paise++) {
      const gross = paise / 100;
      const { taxable, gst } = splitInclusiveFee(gross, { gstRate: 0.18 });
      expect(Math.round(taxable * 100) + Math.round(gst * 100)).toBe(paise);
    }
  });
});

describe('computeBreakdown — inclusive fee acceptance (spec §7 tests 1–3)', () => {
  test('free host, ₹500 at 9% → commission ₹45, guest pays exactly ₹510.00', () => {
    const b = computeBreakdown({ servicePrice: 500, commissionPercentage: 9, platformFee: 10, gstRate: 0.18 });
    expect(b.commission).toBe(45);
    expect(b.customerTotal).toBe(510);
    expect([b.platformFee, b.gst, b.platformFeeGross]).toEqual([8.47, 1.53, 10]);
  });
  test('Pro host, ₹500 at 0% → commission ₹0, guest pays ₹510.00', () => {
    const b = computeBreakdown({ servicePrice: 500, commissionPercentage: 0, platformFee: 10, gstRate: 0.18 });
    expect(b.commission).toBe(0);
    expect(b.customerTotal).toBe(510);
  });
  test('fee set to ₹1 → guest pays exactly ₹1.00 on top (₹0.85 + ₹0.15)', () => {
    const b = computeBreakdown({ servicePrice: 500, commissionPercentage: 9, platformFee: 1, gstRate: 0.18 });
    expect(b.customerTotal).toBe(501);
    expect([b.platformFee, b.gst]).toEqual([0.85, 0.15]);
  });
  test('fee set to ₹0 → no fee components at all', () => {
    const b = computeBreakdown({ servicePrice: 500, commissionPercentage: 9, platformFee: 0, gstRate: 0.18 });
    expect([b.platformFee, b.gst, b.platformFeeGross, b.customerTotal]).toEqual([0, 0, 0, 500]);
  });
});

describe('computeBreakdown — fee floor (spec §7 test 4)', () => {
  test('free host, ₹250 appointment → no platform fee, guest pays ₹250', () => {
    const b = computeBreakdown({ servicePrice: 250, commissionPercentage: 9, platformFee: 10, gstRate: 0.18 });
    expect([b.platformFee, b.gst, b.platformFeeGross, b.customerTotal]).toEqual([0, 0, 0, 250]);
  });
});

// ─── All-in commission (founder decision 2026-12-11) ─────────────────────────
// Products, courses and memberships: the host gets EXACTLY price × (1 − rate).
// Meeticulous bears the gateway fee and the host's TDS/TCS out of its commission;
// both are still computed and recorded. Withholding rates here are deliberately
// non-statutory (rates are asserted only in pricingEngineWithholding.test.js).
describe('computeBreakdown — allIn (products / courses / memberships)', () => {
  const sale = (commissionPercentage, extra = {}) => computeBreakdown({
    servicePrice: 1000, commissionPercentage, platformFee: 0, gstRate: 0.18,
    razorpayFee: 23.6, tdsRate: 0.03, tcsRate: 0.02, allIn: true, ...extra,
  });

  test('₹1,000 sale → host gets ₹880 at 12% and ₹940 at 6%, whatever the costs', () => {
    expect(sale(12).vendorPayout).toBe(880);
    expect(sale(6).vendorPayout).toBe(940);
    expect(sale(6, { razorpayFee: 0, tdsRate: 0, tcsRate: 0 }).vendorPayout).toBe(940);
  });

  test('withholding, gateway and commission GST are still computed and recorded', () => {
    const b = sale(12);
    expect([b.tds, b.tcs, b.razorpayFee]).toEqual([30, 20, 23.6]);
    expect([b.commission, b.commissionGst, b.commissionTaxable]).toEqual([120, 18.31, 101.69]);
  });

  test('without allIn the booking model is unchanged (host bears gateway + withholding)', () => {
    expect(sale(12, { allIn: false }).vendorPayout).toBe(round2(1000 - 120 - 23.6 - 30 - 20));
  });
});

// ─── Appointments on a plan with appointments_all_in ──────────────────────────
// The host gets price − commission. Only TDS ABOVE the standard rate (no PAN on file)
// stays theirs. Rates here are deliberately non-statutory; the real ones are asserted
// in pricingEngineWithholding.test.js.
describe('computeBreakdown — allIn with a standard TDS rate (appointments)', () => {
  const book = (extra = {}) => computeBreakdown({
    servicePrice: 1000, commissionPercentage: 9, platformFee: 10, gstRate: 0.18,
    tdsRate: 0.03, tcsRate: 0.02, standardTdsRate: 0.03, allIn: true, ...extra,
  });

  test('standard TDS, TCS and the payment charge never touch the payout', () => {
    expect(book().vendorPayout).toBe(910);
    expect(book({ tcsRate: 0 }).vendorPayout).toBe(910);
    expect(book({ razorpayFee: 23.6 }).vendorPayout).toBe(910);
  });

  test('TDS above the standard rate is taken from the host, and only the part above it', () => {
    expect(book({ tdsRate: 0.08 }).vendorPayout).toBe(860);
  });

  test('a coupon price pays 91% of what was charged; ₹0 pays ₹0', () => {
    expect(book({ servicePrice: 800 }).vendorPayout).toBe(728);
    expect(book({ servicePrice: 0 }).vendorPayout).toBe(0);
  });

  test('tax, commission and the guest total are the same as without allIn', () => {
    const { vendorPayout: _a, ...allIn } = book({ tdsRate: 0.08 });
    const { vendorPayout: _b, ...plain } = book({ tdsRate: 0.08, allIn: false });
    expect(allIn).toEqual(plain);
  });

  test('goods pass no standard rate, so no extra is ever taken from them', () => {
    expect(book({ standardTdsRate: undefined, tdsRate: 0.08 }).vendorPayout).toBe(910);
  });

  test('the payout is never negative', () => {
    expect(calculateAllInPayout(1000, 900, 300, 0)).toBe(0);
  });
});

describe('borneWithholding / isAllInBooking — read back from a stored booking', () => {
  const row = (over = {}) => ({
    service_price: 1000, commission_applied: 90, vendor_amount: 910, tds_amount: 30, tcs_amount: 20, all_in: true, ...over,
  });

  test('all TDS and TCS is ours when the host got price − commission', () => {
    expect(borneWithholding(row())).toBe(50);
  });

  test('the part the host paid is not ours', () => {
    expect(borneWithholding(row({ tds_amount: 80, vendor_amount: 860 }))).toBe(50);
  });

  test('a host-borne booking has none, before and after the payment charge comes off', () => {
    expect(borneWithholding(row({ all_in: false, vendor_amount: 860 }))).toBe(0);
    expect(borneWithholding(row({ all_in: undefined, vendor_amount: 836.4 }))).toBe(0);
    expect(borneWithholding(row({ all_in: undefined, vendor_amount: 860 }))).toBe(0);
  });

  test('without the all_in column the stored amounts still tell the two apart', () => {
    expect(isAllInBooking(row({ all_in: undefined }))).toBe(true);
    expect(isAllInBooking(row({ all_in: undefined, vendor_amount: 836.4 }))).toBe(false);
  });

  test('the column wins, and a row with no price snapshot is never guessed at', () => {
    expect(isAllInBooking(row({ all_in: false }))).toBe(false);
    expect(borneWithholding(row({ all_in: undefined, service_price: null, services: { price: 1000 } }))).toBe(0);
  });
});
