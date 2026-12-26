import { describe, expect, it } from 'vitest';
import { earningsLines, platformRevenue, revenueSplit } from '../bookingMoney';

// ₹1,000 at 9%. Withholding amounts are deliberately non-statutory (CLAUDE.md).
const b = {
  customer_total: 1010, platform_fee_amount: 8.47, platform_fee_gst: 1.53,
  commission_applied: 90, commission_gst: 13.73,
  razorpay_fee_actual: 20.2, razorpay_tax_actual: 3.64, tds_amount: 7, tcs_amount: 13, vendor_amount: 866.16,
};

describe('admin booking money', () => {
  it('the listed deductions add up to the host net, commission GST counted once', () => {
    const net = earningsLines(b).reduce((s, l) => s + (l.sign === '+' ? 1 : -1) * Number(l.value), 0);
    expect(net).toBeCloseTo(b.vendor_amount, 2);
  });
  it('platform revenue is ex-GST and equals the "us" slice', () => {
    expect(platformRevenue(b)).toBe(84.74); // 8.47 + (90 − 13.73)
    expect(revenueSplit(b).us).toBe(84.74);
  });
  describe('all-in booking: the payment charge and the standard tax are ours', () => {
    const allIn = { ...b, all_in: true, service_price: 1000, vendor_amount: 910 };
    const net = (row) => earningsLines(row).reduce((s, l) => s + (l.sign === '+' ? 1 : -1) * Number(l.value), 0);
    it('adds back what we paid, so the lines still end at the host net', () => {
      expect(net(allIn)).toBeCloseTo(910, 2);
      expect(earningsLines(allIn).at(-1)).toEqual({ label: 'Paid by us (payment charge and tax)', value: 43.84, sign: '+' });
    });
    it('adds back only our part when the host bears extra TDS (no PAN)', () => {
      const noPan = { ...allIn, vendor_amount: 905 };
      expect(net(noPan)).toBeCloseTo(905, 2);
      expect(earningsLines(noPan).at(-1).value).toBe(38.84);
    });
    it('the four buckets still add up to what the guest paid', () => {
      const s = revenueSplit(allIn);
      expect(s.host + s.razorpay + s.govt + s.us).toBeCloseTo(allIn.customer_total, 2);
    });
    it('says nothing extra on a host-borne booking', () => {
      expect(earningsLines({ ...b, all_in: false })).toHaveLength(6);
    });
  });
  it('shows nothing, not ₹0, when the row has no snapshot', () => {
    expect(platformRevenue({})).toBeNull();
    expect(earningsLines({}).every((l) => l.value == null)).toBe(true);
  });
});
