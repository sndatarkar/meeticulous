// Shared sentences for the /for and /services pages, so every page states the
// same plan limits. Numbers come from data/plans.js.
import { PRICES, PLATFORM_FEE_INR, PLATFORM_FEE_FLOOR_INR, STARTER_GOODS_COMMISSION_PCT, PRO_GOODS_COMMISSION_PCT } from '../../data/plans.js';

export const FEES_LINE = `On Starter, our ${PRICES.starterCut} covers the payment charge, GST, TDS and TCS. On Pro appointments, you pay only the payment charge and tax. Guests pay a ₹${PLATFORM_FEE_INR} Platform Fee on appointments of ₹${PLATFORM_FEE_FLOOR_INR} or more.`;

export const WHATSAPP_LINE = 'WhatsApp runs on every booking with Pro, and for your first 14 days of bookings on Starter.';

// One policy for every host (server/lib/cancellationPolicy.js).
export const REFUND_LINE = 'Refund rules are the same for every host: full refund 24 hours or more before, half from 6 to 24 hours, none under 6 hours.';

export const GOODS_FAQ = {
  q: 'Can I sell more than sessions?',
  a: `Yes. Add digital products, video courses and paid memberships to the same page as your appointments. Commission on them is ${STARTER_GOODS_COMMISSION_PCT}% on Starter and ${PRO_GOODS_COMMISSION_PCT}% on Pro, with the payment charge and TDS/TCS included. You need approved KYC to sell them.`,
};
