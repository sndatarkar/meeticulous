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
  it('shows nothing, not ₹0, when the row has no snapshot', () => {
    expect(platformRevenue({})).toBeNull();
    expect(earningsLines({}).every((l) => l.value == null)).toBe(true);
  });
});
