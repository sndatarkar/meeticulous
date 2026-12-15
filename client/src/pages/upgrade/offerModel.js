// The upgrade page's decisions, kept out of the JSX: what this host will really be
// charged, when Pro pays for itself, and which benefit to lead with.
//
// Display only. The server picks the plan row and the price at checkout
// (paymentController.createVendorSubscription → foundingSpots.routesToFounding).
import { CalendarClock, ChartNoAxesCombined, Layers, MessageCircle, Palette, Percent, Share2, SlidersHorizontal, Users } from 'lucide-react';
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
  commission: { Icon: Percent, title: '0% commission on appointments', body: `Starter pays ${STARTER_COMMISSION_PCT}% on each one. No monthly limit on Pro.` },
  whatsapp: { Icon: MessageCircle, title: 'WhatsApp reminders on every booking', body: 'Not just for your first 60 days.' },
  reschedule: { Icon: CalendarClock, title: 'Guests reschedule themselves', body: 'They pick a new time. You get an alert.' },
  clients: { Icon: Users, title: 'Your full client book', body: 'Every client, with notes, history and export.' },
  social: { Icon: Share2, title: 'All 15 social links', body: 'Starter has 4: Instagram, Facebook, LinkedIn and email.' },
  theme: { Icon: Palette, title: '18 page colours', body: 'Starter has 4.' },
  caps: { Icon: SlidersHorizontal, title: 'Booking limits', body: 'Set a limit per day, per week and per guest.' },
  categories: { Icon: Layers, title: 'Unlimited service categories', body: 'Starter has 1, your primary profession.' },
  insights: { Icon: ChartNoAxesCombined, title: 'Creator Intelligence', body: 'Forecasts, win-back lists and benchmarks from your own bookings.' },
};

const DEFAULT_ORDER = ['commission', 'whatsapp', 'reschedule', 'clients'];

const HEADLINES = {
  commission: '0% Meeticulous commission on your appointments',
  clients: 'See every client, with their full history',
  social: 'Add all 15 social links to your page',
  theme: 'Choose from 18 colours for your page',
  caps: 'Decide how many bookings you take',
  categories: 'List your services in every category you work in',
  insights: 'See what is coming, and who to win back',
};

// ?src= on the link that sent the host here → the benefit they clicked on.
// Anything not listed (commission, earnings, today_band, direct, …) leads with 0%.
const LEAD_BY_SRC = {
  social: 'social', theme: 'theme', category: 'categories', booking_caps: 'caps',
  crm: 'clients', crm_cap: 'clients', repeat_client: 'clients',
};

/** Headline + exactly four benefits, with the one the host clicked on first. */
export const offerFor = (src) => {
  const key = String(src || '');
  const lead = (Object.hasOwn(LEAD_BY_SRC, key) && LEAD_BY_SRC[key])
    || (/^(insights_|intel-)/.test(key) ? 'insights' : 'commission');
  const order = [lead, ...DEFAULT_ORDER.filter((k) => k !== lead)].slice(0, 4);
  return { lead, headline: HEADLINES[lead], benefits: order.map((k) => ({ key: k, ...BENEFITS[k] })) };
};

/** Rows where the two plans differ. Prices are left out: the price card owns them. */
export const PLAN_DIFFERENCES = PLAN_MATRIX.flatMap((g) => g.rows)
  .filter((r) => !/price$/i.test(r.label) && JSON.stringify(r.free) !== JSON.stringify(r.premium));
