// The upgrade page's decisions, kept out of the JSX: what this host will really be
// charged, when Pro pays for itself, and which benefit to lead with.
//
// Display only. The server picks the plan row and the price at checkout
// (paymentController.createVendorSubscription → foundingSpots.routesToFounding).
import { FOUNDING, PLAN_MATRIX, STARTER_COMMISSION_PCT } from '../../data/plans';

const GST_RATE = 0.18; // subscription_plans stores the ex-GST base

export const basePrice = (plan, cadence) => Number(cadence === 'monthly' ? plan?.monthly_price : plan?.annual_price) || 0;

/**
 * GST-inclusive amount checkout takes. While founding spots are open the server
 * moves a yearly Pro checkout to the founding row, so that is the price to show;
 * monthly costs the same either way.
 */
export const chargeFor = (plan, cadence, foundingOpen = false) => {
  if (foundingOpen && cadence === 'annual' && plan?.slug === 'premium') return FOUNDING.yearly;
  return Math.round(basePrice(plan, cadence) * (1 + GST_RATE));
};

/** Paid appointments a month at which Starter's commission equals this charge. */
export const breakEven = (charge, cadence) =>
  Math.ceil((cadence === 'annual' ? charge / 12 : charge) / (STARTER_COMMISSION_PCT / 100));

// Every line maps to a PLAN_MATRIX row where Starter and Pro differ. Never add a
// benefit Starter already has (the 1-hour reminder was listed here once; it is free).
export const BENEFITS = {
  commission: '0% commission on appointments', // listed under Pro only
  whatsapp: 'WhatsApp reminders on every booking',
  reschedule: 'Guests reschedule themselves',
  clients: 'Your full client book, with history',
  social: 'All 15 social links',
  theme: '18 page colours',
  caps: 'Booking limits per day, week and guest',
  categories: 'Unlimited service categories',
  insights: 'Forecasts, win-back lists and benchmarks',
};

const DEFAULT_ORDER = ['commission', 'whatsapp', 'reschedule', 'clients'];

const HEADLINES = {
  commission: 'Go Pro and pay 0% commission on appointments',
  clients: 'See every client, with their full history',
  social: 'Add all 15 social links to your page',
  theme: 'Choose from 18 colours for your page',
  caps: 'Decide how many bookings you take',
  categories: 'List your services in every category you work in',
  insights: 'See what’s coming, and who to win back',
};

// ?src= on the link that sent the host here → the benefit they clicked on.
// Anything not listed (commission, earnings, today_band, direct, …) leads with 0%.
const LEAD_BY_SRC = {
  social: 'social', theme: 'theme', category: 'categories', booking_caps: 'caps',
  crm: 'clients', crm_cap: 'clients', repeat_client: 'clients',
};

/**
 * Headline + three more benefits. The headline already says the lead one, so the list
 * never repeats it: above the fold each thing is said once.
 */
export const offerFor = (src) => {
  const key = String(src || '');
  const lead = (Object.hasOwn(LEAD_BY_SRC, key) && LEAD_BY_SRC[key])
    || (/^(insights_|intel-)/.test(key) ? 'insights' : 'commission');
  const benefits = DEFAULT_ORDER.filter((k) => k !== lead).slice(0, 3);
  return { lead, headline: HEADLINES[lead], benefits: benefits.map((k) => ({ key: k, title: BENEFITS[k] })) };
};

/** Rows where the two plans differ. Prices are left out: the price card owns them. */
export const PLAN_DIFFERENCES = PLAN_MATRIX.flatMap((g) => g.rows)
  .filter((r) => !/price$/i.test(r.label) && JSON.stringify(r.free) !== JSON.stringify(r.premium));
