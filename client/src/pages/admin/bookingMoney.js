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
export const earningsLines = (b) => [
  { label: 'Booking Amount', value: b.customer_total ?? b.services?.price ?? null, sign: '+' },
  { label: 'Platform Fee (incl. GST)', value: sumOrNull(b.platform_fee_amount, b.platform_fee_gst), sign: '−' },
  { label: 'Platform Commission (incl. GST)', value: b.commission_applied, sign: '−' },
  { label: 'Razorpay Fees (incl. tax)', value: sumOrNull(b.razorpay_fee_actual, b.razorpay_tax_actual), sign: '−' },
  { label: 'TDS', value: b.tds_amount, sign: '−' },
  { label: 'TCS', value: b.tcs_amount, sign: '−' },
];

/** The whole customer payment in four buckets; `us` is what is left, i.e. our ex-GST income. */
export const revenueSplit = (b) => {
  const total = n(b.customer_total ?? b.services?.price);
  const host = n(b.vendor_amount);
  // Razorpay keeps its fee and remits the tax on it itself.
  const razorpay = r2(n(b.razorpay_fee_actual) + n(b.razorpay_tax_actual));
  // What WE pass to the government: GST on our fee and commission, plus the host's TDS/TCS.
  const govt = r2(n(b.commission_gst) + n(b.platform_fee_gst) + n(b.tds_amount) + n(b.tcs_amount));
  return { host, razorpay, govt, us: r2(Math.max(0, total - host - razorpay - govt)) };
};
