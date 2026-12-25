/**
 * The words for "Starter's 9% is the whole bill" (founder, 25 December 2026), once.
 * Every number is built from plans.js. __tests__/allInCopy.test.js blocks the old wording.
 *
 * True only for STARTER APPOINTMENTS. Pro appointments are 0% commission, and the payment
 * charge and tax come off the payout, so never put ALL_IN_* or "everything included" beside them.
 * Tone (founder, 25 December 2026): say what is "covered by" or "included in" the 9% and what the
 * host receives. Never "we pay / absorb / bear your TDS": TDS stays the host's tax, in the host's PAN.
 * Lead pages use ALL_IN_LINE and WholeBill; support pages use ALL_IN_SHORT and the AllInNote badge.
 */
import { ALL_IN_EXAMPLE, GATEWAY_RATE, PRICES, STARTER_COMMISSION_PCT } from './plans.js';
import { TOPMATE_FEES } from './competitors.js';

const rupees = (n) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const { price } = ALL_IN_EXAMPLE;

export const ALL_IN_LINE = `${PRICES.starterCut}. That's the whole bill.`;
export const ALL_IN_EXAMPLE_LINE = `You charge ${rupees(price)}. You get ${PRICES.starterOn1000}.`;
export const ALL_IN_SHORT = `${PRICES.starterCut} covers the payment charge, GST, TDS and TCS.`;
export const ALL_IN_NOTE = `Your ${PRICES.starterCut} covers the payment charge, the GST on our fees, TDS and TCS at standard rates, and Meeticulous itself. Nothing else comes off your price. Assumes your PAN is on file.`;
/** What a Starter host gets for one paid appointment at `amount`, formatted: "₹454.09". PAN on file. */
export const starterKeeps = (amount) => rupees(Math.round(amount * (100 - STARTER_COMMISSION_PCT)) / 100);
/** What the note leaves out, for pages with room for it: a host with no PAN. */
export const ALL_IN_NO_PAN = `No PAN yet? The law then sets TDS at ${PRICES.tdsNoPan}, not ${PRICES.tds}, and the difference comes off your payout until you add your PAN.`;
export const PRO_LINE = `${PRICES.proCut} commission. You pay only the payment charge and tax.`; // Pro appointments only

/**
 * The same ₹1,000 through your own Topmate link: 10%, 18% GST on that, and a payment charge.
 * Topmate doesn't publish an exact payment charge, so ours (2.36%) is used and the total says "about".
 */
const commission = price * TOPMATE_FEES.ownLink;
const gst = commission * TOPMATE_FEES.gstOnFee;
const charge = price * GATEWAY_RATE;
export const TOPMATE_BILL = Object.freeze({
  pct: `${TOPMATE_FEES.ownLink * 100}%`,
  gstPct: `${TOPMATE_FEES.gstOnFee * 100}%`,
  commission: rupees(commission),
  gst: rupees(gst),
  charge: `about ${rupees(Math.round(charge))}`,
  total: rupees(Math.round(commission + gst + charge)), // 142: say "about"
  hostGets: rupees(Math.round(price - commission - gst - charge)), // 858: say "about"
});
export const ALL_IN_VS_TOPMATE = `Topmate says ${TOPMATE_BILL.pct}. Then adds GST and the payment charge. On ${rupees(price)}, you'd get about ${TOPMATE_BILL.hostGets} there and ${PRICES.starterOn1000} here.`;
