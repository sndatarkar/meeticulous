// How one booking's money splits, for the admin booking screens. Pure; reads the row's snapshots.
// commission_applied is GST-INCLUSIVE and platform_fee_amount is EX-GST (server
// lib/pricingEngine.js), so the commission's GST is never a separate deduction.
const n = (v) => Number(v) || 0;
const r2 = (v) => Math.round((v + Number.EPSILON) * 100) / 100;
const sumOrNull = (...v) => (v.every((x) => x == null) ? null : r2(v.reduce((s, x) => s + n(x), 0)));

/** What Meeticulous keeps, ex-GST (server: platformNetFromBooking). null when the row has neither field. */
export const platformRevenue = (b) => (b.commission_applied == null && b.platform_fee_amount == null
  ? null : r2(n(b.platform_fee_amount) + n(b.commission_applied) - n(b.commission_gst)));

/** Guest total down to the host's net: these lines add up to vendor_amount. */
export const earningsLines = (b) => {
  const lines = deductions(b);
  if (b.all_in !== true || b.vendor_amount == null) return lines;
  // All-in booking: the charge and the tax above are real, but we paid them, not the host.
  const net = lines.reduce((s, l) => s + (l.sign === '+' ? 1 : -1) * n(l.value), 0);
  return [...lines, { label: 'Paid by us (payment charge and tax)', value: r2(n(b.vendor_amount) - net), sign: '+' }];
};
const deductions = (b) => [
  { label: 'Booking Amount', value: b.customer_total ?? b.services?.price ?? null, sign: '+' },
  { label: 'Platform Fee (incl. GST)', value: sumOrNull(b.platform_fee_amount, b.platform_fee_gst), sign: '−' },
  { label: 'Platform Commission (incl. GST)', value: b.commission_applied, sign: '−' },
  { label: 'Razorpay Fees (incl. tax)', value: sumOrNull(b.razorpay_fee_actual, b.razorpay_tax_actual), sign: '−' },
  { label: 'TDS', value: b.tds_amount, sign: '−' },
  { label: 'TCS', value: b.tcs_amount, sign: '−' },
];

/** The whole customer payment in four buckets; `us` is what is left, i.e. our ex-GST income
 *  (on an all-in booking, after the payment charge and tax we paid). */
export const revenueSplit = (b) => {
  const total = n(b.customer_total ?? b.services?.price);
  const host = n(b.vendor_amount);
  // Razorpay keeps its fee and remits the tax on it itself.
  const razorpay = r2(n(b.razorpay_fee_actual) + n(b.razorpay_tax_actual));
  // What WE pass to the government: GST on our fee and commission, plus the TDS/TCS credited to the host.
  const govt = r2(n(b.commission_gst) + n(b.platform_fee_gst) + n(b.tds_amount) + n(b.tcs_amount));
  return { host, razorpay, govt, us: r2(Math.max(0, total - host - razorpay - govt)) };
};
