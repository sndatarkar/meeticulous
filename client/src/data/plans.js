/**
 * Single source of truth for Meeticulous plan pricing + features (display side).
 *
 * Imported by the homepage (Home.jsx), the dedicated pricing page (Pricing.jsx),
 * the competitor landing pages (lp/*Alternative) and the profession landings, so
 * prices never drift between surfaces. Display names follow themeUtils
 * PLAN_DISPLAY (DB slugs free / premium → Starter / Pro).
 *
 * KEEP IN SYNC with server migration v3.230 (pricing v2, docs/pricing-v2-spec.md)
 * — the DB is the enforcement authority; this file is the copy that mirrors it.
 *
 * ── PRICES ARE GST-INCLUSIVE ────────────────────────────────────────────────
 * What the host is actually charged. The DB stores the ex-GST base and the
 * engine adds 18%, so the DB holds back-solved values (never rounded up):
 *
 *   monthly   DB 168.64  →  ₹199   (168.64 + 30.36)
 *   yearly    DB 1016.10 →  ₹1,199 (1016.10 + 182.90)
 *   founding  DB 761.86  →  ₹899   (charges ₹898.99 — a paisa under, by design)
 *
 * Yearly saves ₹1,189 = 50% ("pay for six months, get twelve"). ₹1,199 / 365 =
 * ₹3.28, the "₹3 a day" headline. Every price shown to a customer stays on this
 * one GST-inclusive basis.
 */

import { DEFAULT_THEME_COLOR } from '../utils/themeUtils.js';

/**
 * Commission rates, the ONE client copy. The authority is
 * subscription_plans.commission_rates, read by server planService.getRate;
 * __tests__/commissionRates.test.js fails if these differ from it, or if public
 * copy states any other rate. Goods = products, courses and memberships, all-in:
 * the gateway fee and TDS/TCS are included in the commission (founder 2026-12-11).
 * Starter appointments are all-in too since the founder's decision of 2026-12-25: the 9%
 * covers the payment charge, its GST, TDS at the PAN rate and TCS. Pro appointments are NOT:
 * 0% commission, and the payment charge and tax come off the payout. Words: data/allIn.js.
 */
export const STARTER_COMMISSION_PCT = 9;
export const PRO_COMMISSION_PCT = 0;
export const STARTER_GOODS_COMMISSION_PCT = 12;
export const PRO_GOODS_COMMISSION_PCT = 6;
// Clients listed in the Starter CRM. Mirrors limits.crm in server/services/planService.js.
export const STARTER_CRM_CLIENTS = 50;
// Mirrors limits.free_services and limits.ai_generations (a month) in the same file.
export const STARTER_FREE_SERVICES = 2;
export const STARTER_AI_DRAFTS = 10;
export const STARTER_COMMISSION_RATE = STARTER_COMMISSION_PCT / 100;
export const PRO_COMMISSION_RATE = PRO_COMMISSION_PCT / 100;

/** Days of WhatsApp reminders on Starter, from the first confirmed booking (server services/proTaste.js). */
export const STARTER_WHATSAPP_DAYS = 14;

/* ── The numbers. Everything below, and every page, derives from these ─────── */

/** Pro, GST included, as charged. */
export const PRO_MONTHLY_INR = 199;
export const PRO_YEARLY_INR = 1199;

/**
 * Founding campaign (spec §5): Pro yearly at ₹899 incl. GST, locked for life, for
 * the first `limit` paying Pro hosts; after that yearly is the standard ₹1,199.
 * Display only — the live count comes from GET /api/plans/founding and the price
 * from the premium_founding row (v3.230). Monthly is ₹199 either way.
 */
export const FOUNDING = { limit: 100, yearly: 899, nextYearly: PRO_YEARLY_INR };

/** Guest Platform Fee (GST already included; charged only on appointments ≥ ₹300). */
export const PLATFORM_FEE_INR = 10;
export const PLATFORM_FEE_FLOOR_INR = 300;
export const PLATFORM_FEE_LABEL = "Platform Fee";

/** Razorpay's fee plus 18% GST on that fee, on what the client pays. No markup. */
export const GATEWAY_FEE_PCT = 2;
export const GATEWAY_RATE = Number(((GATEWAY_FEE_PCT / 100) * 1.18).toFixed(4)); // 0.0236

/** tds_tcs_v2 withholding (live platform_settings). Display only: the server snapshots the real amounts. */
export const TDS_RATE = 0.001;         // 194-O with a PAN
export const TDS_RATE_NO_PAN = 0.05;   // §206AA, no PAN on file
export const TCS_RATE = 0.005;         // §52, GST-registered hosts only

/**
 * What Pro really saves on an appointment. Starter's 9% covers the payment charge and TDS;
 * a Pro host pays those, so the saving is 9% less both. Twin of server/lib/proSaving.js
 * (__tests__/commissionRates.test.js holds the two together).
 */
export const PRO_SAVING_RATE = Number((STARTER_COMMISSION_RATE - GATEWAY_RATE - TDS_RATE).toFixed(4)); // 0.0654
/** Commission a Starter host paid on appointments → rupees Pro would have saved on the same bookings. */
export const proSavingFromCommission = (paid) => ((Number(paid) || 0) / STARTER_COMMISSION_RATE) * PRO_SAVING_RATE;
/** Monthly bookings (₹, rounded up) at which a Pro price per month pays for itself. */
export const proBreakEven = (pricePerMonth) => Math.ceil(Number(pricePerMonth) / PRO_SAVING_RATE);
export const PRO_ANNUAL_BREAKEVEN = proBreakEven(PRO_YEARLY_INR / 12); // 1528
export const PRO_MONTHLY_BREAKEVEN = proBreakEven(PRO_MONTHLY_INR); // 3043
/** Break-evens are shown to the next ₹10, always with "about": ₹1,530 and ₹3,050. */
export const aboutRupees = (n) => rupees(Math.ceil(n / 10) * 10);

/** The example every page quotes: a ₹1,000 appointment on Starter, PAN on file. */
export const ALL_IN_EXAMPLE = Object.freeze({ price: 1000, hostGets: 1000 - 10 * STARTER_COMMISSION_PCT }); // 910

/**
 * What Pro checkout charges today. Pass the live `open` from useFoundingSpots: the
 * server routes yearly checkouts to the founding row while places are left.
 */
export const proPriceNow = (yearly, foundingOpen) => (
  !yearly ? PRO_MONTHLY_INR : foundingOpen ? FOUNDING.yearly : PRO_YEARLY_INR
);

/** A yearly price as a monthly figure, in whole rupees. Always show the yearly charge with it. */
export const perMonth = (yearlyPrice) => Math.round(yearlyPrice / 12);

/** Monthly appointment bookings above which Pro at `price` leaves the host with more. Show with aboutRupees(). */
export const breakEvenFor = (price, yearly) => proBreakEven(price / (yearly ? 12 : 1));

const rupees = (n) => `₹${n.toLocaleString("en-IN")}`;
const pct = (rate) => `${Number((rate * 100).toFixed(2))}%`;

/**
 * Every price and rate as display text. Copy reads these: `${PRICES.proYear} a year`
 * in code, {{proYear}} in docs/help/*.md and public/llms.txt (see fillPrices).
 * __tests__/priceCopyGuard.test.js fails when one is typed by hand.
 */
export const PRICES = Object.freeze({
  starterCut: `${STARTER_COMMISSION_PCT}%`,
  proCut: `${PRO_COMMISSION_PCT}%`,
  starterGoods: `${STARTER_GOODS_COMMISSION_PCT}%`,
  proGoods: `${PRO_GOODS_COMMISSION_PCT}%`,
  starterGoodsKept: `${100 - STARTER_GOODS_COMMISSION_PCT}%`,
  proGoodsKept: `${100 - PRO_GOODS_COMMISSION_PCT}%`,
  starterGoodsOn1000: rupees(1000 - 10 * STARTER_GOODS_COMMISSION_PCT), // kept from a ₹1,000 sale
  proGoodsOn1000: rupees(1000 - 10 * PRO_GOODS_COMMISSION_PCT),
  starterKept: `${100 - STARTER_COMMISSION_PCT}%`,
  starterOn1000: rupees(ALL_IN_EXAMPLE.hostGets), // paid out from a ₹1,000 appointment on Starter, PAN on file
  // The same appointment on Pro: less the payment charge on ₹1,010 and TDS. Equals EXAMPLE_PAYOUTS.pro (lib/morPricing.js).
  proOn1000: rupees(1000 - Number(((1000 + PLATFORM_FEE_INR) * GATEWAY_RATE).toFixed(2)) - 1000 * TDS_RATE),
  starterNoPanOn1000: rupees(ALL_IN_EXAMPLE.hostGets - 1000 * (TDS_RATE_NO_PAN - TDS_RATE)),
  proMonth: rupees(PRO_MONTHLY_INR),
  proYear: rupees(PRO_YEARLY_INR),
  proYearPerMonth: rupees(Math.round(PRO_YEARLY_INR / 12)), // ₹100: say "about"
  proDay: `₹${(PRO_YEARLY_INR / 365).toFixed(2)}`, // ₹3.28: say "about"
  founding: rupees(FOUNDING.yearly),
  foundingPlaces: String(FOUNDING.limit),
  breakEvenYearly: aboutRupees(PRO_ANNUAL_BREAKEVEN), // say "about"
  breakEvenMonthly: aboutRupees(PRO_MONTHLY_BREAKEVEN), // say "about"
  proSaving: pct(PRO_SAVING_RATE), // say "about"
  platformFee: rupees(PLATFORM_FEE_INR),
  feeFloor: rupees(PLATFORM_FEE_FLOOR_INR),
  gateway: pct(GATEWAY_RATE),
  gatewayFull: `about ${pct(GATEWAY_RATE)} (Razorpay's ${GATEWAY_FEE_PCT}% plus 18% GST)`,
  tds: pct(TDS_RATE),
  tdsNoPan: pct(TDS_RATE_NO_PAN),
  tcs: pct(TCS_RATE),
  // Whole sentences that several pages and help articles must say word for word.
  foundingLine: `Founding price: ${rupees(FOUNDING.yearly)} a year for the first ${FOUNDING.limit} Pro customers, locked for life. After those ${FOUNDING.limit} places, Pro is ${rupees(PRO_YEARLY_INR)} a year. GST included.`,
  proCost: `Pro is about ${rupees(perMonth(FOUNDING.yearly))} a month for the first ${FOUNDING.limit} customers, billed yearly at ${rupees(FOUNDING.yearly)} and locked for life. After that it is about ${rupees(perMonth(PRO_YEARLY_INR))} a month, billed yearly at ${rupees(PRO_YEARLY_INR)}. Paying month by month, it is ${rupees(PRO_MONTHLY_INR)}. GST is included.`,
  starterWhatsApp: `On Starter, WhatsApp reminders run for ${STARTER_WHATSAPP_DAYS} days from your first confirmed booking. After that, reminders go by email.`,
});

/** Fills {{name}} from PRICES in help articles and llms.txt. A wrong name throws, so it cannot ship. */
export const fillPrices = (text) => text.replace(/\{\{(\w+)\}\}/g, (_, key) => {
  if (!(key in PRICES)) throw new Error(`Unknown price placeholder {{${key}}}`);
  return PRICES[key];
});

/**
 * Commission lines for a plan row from GET /api/plans, at the rates checkout
 * charges. A row without a map falls back to the scalar, like getRate does.
 */
export const commissionLines = (plan) => {
  const rates = plan?.commission_rates || {};
  const appointments = Number(rates.appointments ?? plan?.commission_percentage) || 0;
  const goods = ['products', 'courses', 'memberships'].filter((k) => rates[k] != null);
  const same = goods.length === 3 && goods.every((k) => Number(rates[k]) === Number(rates.products));
  return [
    `${appointments}% commission on appointments`,
    ...(same ? [`${Number(rates.products)}% on products, courses & memberships`] : goods.map((k) => `${Number(rates[k])}% on ${k}`)),
  ];
};

export const FREE_PLAN = {
  name: "Starter",
  slug: "free",
  tagline: "Everything you need to get booked.",
  badge: `${STARTER_COMMISSION_PCT}% per booking`,
  accent: "#7A0A28", // --mt-maroon-dark (design system: no green brand accent)
  icon: "Sprout",
  persona: { title: "Just starting out", blurb: "Your booking page, your first customers, at zero cost." },
  monthly: 0,
  yearly: 0,
  features: [
    "Unlimited paid services & bookings",
    `${STARTER_COMMISSION_PCT}% on appointments, ${STARTER_GOODS_COMMISSION_PCT}% on products, courses & memberships`,
    "Payment charge, GST, TDS & TCS included in that",
    "Booking page + UPI payments",
    "24-hour and 1-hour reminders",
    "WhatsApp reminders for your first 14 days of bookings",
    "Online & in-person appointments",
    "Unlimited digital products, video courses & coupons",
    "Day-3 rebook automation",
    "Payouts to your bank",
  ],
};

export const PREMIUM_PLAN = {
  name: "Pro",
  slug: "premium",
  tagline: `${PRICES.proCut} Meeticulous platform commission. Automate the rest.`, // Pro card only
  // GST-inclusive display — DB base 168.64 / 1016.10 + 18% (see the header note).
  monthly: PRO_MONTHLY_INR,
  yearly: PRO_YEARLY_INR,
  recommended: true,
  accent: DEFAULT_THEME_COLOR,
  icon: "Rocket",
  // Past PRO_ANNUAL_BREAKEVEN a month of bookings, yearly Pro costs less than Starter, with the
  // payment charge and TDS a Pro host pays already counted.
  persona: { title: "Booked and growing", blurb: `Taking over about ${PRICES.breakEvenYearly} a month in bookings? Yearly Pro already leaves you with more.` },
  intro: "Everything in Starter, plus:",
  features: [
    `${PRO_COMMISSION_PCT}% commission on appointments — no monthly limit`, // Pro card only
    `${PRO_GOODS_COMMISSION_PCT}% on products, courses & memberships, everything included`,
    "WhatsApp reminders on every booking",
    "Guests reschedule themselves + reschedule alerts",
    "Client CRM: every client, full history & export",
    "Day-21 rebook automation",
    "Creator Intelligence: forecast, win-back, audience & demand",
    "Booking caps per day, week and guest",
    "Unlimited AI service writing",
    "Priority support",
  ],
};

/** The offers every /for/* page lists in its structured data, as on /pricing. See offersJsonLd in utils/seo.js. */
export const PLAN_OFFERS = [
  { price: FREE_PLAN.monthly, name: `${FREE_PLAN.name} plan` },
  { price: PREMIUM_PLAN.monthly, name: `${PREMIUM_PLAN.name} plan (monthly)` },
  { price: PREMIUM_PLAN.yearly, name: `${PREMIUM_PLAN.name} plan (yearly)`, description: PRICES.foundingLine },
];

/**
 * The short lists on the two plan cards (home and /pricing). Same honesty rule as
 * PLAN_MATRIX below: only what the server does. tests/planMatrixHonesty.test.js reads both.
 */
export const CARD_FEATURES = {
  free: [
    "Your own booking page and link",
    "Unlimited paid services and bookings",
    "UPI, card and netbanking payments",
    "Unlimited products, courses and coupons",
    "Reminders 24 hours and 1 hour before",
    `WhatsApp reminders for ${STARTER_WHATSAPP_DAYS} days`,
    `Your ${STARTER_CRM_CLIENTS} most recent clients in one list`,
    "Payouts to your bank",
  ],
  premium: [
    "WhatsApp reminders on every booking",
    "Guests reschedule themselves",
    "Every client, with full history and export",
    "Booking limits per day, week and guest",
    "Rebooking reminders on day 21",
    "Forecast, win-back and demand insights",
    "Unlimited AI service writing",
    "Priority support",
  ],
};

/* ── Shared site facts: read these, do not retype them ─────────────────────── */

/** The founding offer, word for word, wherever it is shown. */
export const FOUNDING_PRICE_LINE = PRICES.foundingLine;

/** Who sees your data, on the home page and /security. Ad tags and server ad events wait for Marketing consent (services/analytics/consent.js, server lib/consent.js). */
export const DATA_SHARING_LINE = "We never sell your data. We share it with the services that run Meeticulous, such as Razorpay and Google Calendar. If you allow marketing cookies, we also use Meta and Google to measure our ads.";

/** Both plans, every booking (server planService REMINDER_WINDOWS; reminder_flows 2 / -1). */
export const REMINDER_TIMES = "24 hours and 1 hour before";

/** Meeticulous invoices only its own fees. It never invoices the host's service. */
export const GST_INVOICE_LINE = "Meeticulous issues GST invoices only for its own fees: your subscription, the guest Platform Fee and commission. You invoice your own service.";

export const BUILT_IN_CITY = "Nagpur";

/** Array form — several surfaces index into this ([0] / [length-1]). */
export const PAID_PLANS = [PREMIUM_PLAN];

/** Both plans in display order. */
export const ALL_PLANS = [FREE_PLAN, PREMIUM_PLAN];

/** Headline daily figure for Pro: ₹1,199 / 365 = ₹3.28. */
export const PREMIUM_PER_DAY = PRICES.proDay;

/** Yearly as a monthly figure: ₹1,199 / 12 = ₹99.92, shown as "about ₹100 a month" (founder 2026-12-24). */
export const PREMIUM_YEARLY_PER_MONTH = Math.round(PREMIUM_PLAN.yearly / 12); // 100

/** Annual saving vs 12 × monthly — kept here so no surface recomputes it wrong. */
export const PREMIUM_ANNUAL_SAVING = PREMIUM_PLAN.monthly * 12 - PREMIUM_PLAN.yearly; // ₹1,189
export const PREMIUM_ANNUAL_SAVE_PCT = Math.round((PREMIUM_ANNUAL_SAVING / (PREMIUM_PLAN.monthly * 12)) * 100); // 50

/** Exact un-floored monthly equivalent for Pro Annual (₹1,199 / 12 = ₹99.92/mo). */
export const PREMIUM_YEARLY_MONTHLY_EQUIV = Number((PREMIUM_PLAN.yearly / 12).toFixed(2)); // 99.92

/**
 * Pro outside India (USD). Shown to visitors whose country isn't IN (see
 * lib/pricingRegion.js). No GST — exports of services are zero-rated, so the
 * sticker is the charge.
 *
 * DISPLAY ONLY for now: Razorpay International Payments is not enabled, there
 * are no USD Razorpay plans, and subscription_plans has no USD column. So the
 * USD card shows "Get early access" (→ /contact) instead of checkout. To go
 * live: enable International on Razorpay, add USD plans + server pricing, then
 * swap the CTA in PricingCards.
 */
export const PREMIUM_PLAN_USD = { monthly: 19, yearly: 99 };
export const PREMIUM_USD_YEARLY_PER_MONTH = Math.round((PREMIUM_PLAN_USD.yearly / 12) * 100) / 100; // 8.25
export const PREMIUM_USD_ANNUAL_SAVE_PCT = Math.round((1 - PREMIUM_PLAN_USD.yearly / (PREMIUM_PLAN_USD.monthly * 12)) * 100); // 57

/* ────────────────────────────────────────────────────────────────────────────
 * Full feature comparison — drives the detailed table on /pricing (Pricing.jsx).
 * Mirrors docs/pricing-v2-spec.md §6.
 *
 * Honesty rule — never list what the server doesn't enforce. Each row maps to a
 * real gate: commission_rates · the ₹300 fee floor (pricingEngine) ·
 * limits.free_services · limits.categories · limits.reminder_flows ·
 * WhatsApp reminders (14-day taste, services/proTaste.js) · guest self-reschedule
 * + reschedule alerts (bookingController) · limits.crm (free = 50 most recent,
 * phones masked to the last 4 digits) · limits.followup_flows (day-3 / day-21) ·
 * contactVisibility (15-min window) · theme palettes (hostController) · booking
 * caps (lib/bookingCaps) · limits.ai_generations · limits.insights · support_type.
 *
 * Equal on both plans, so no row (founder 2026-12-18): social links (all 15 on
 * every plan). Peer benchmarks are not built and stay off this page until there
 * are enough hosts per profession; tests/planMatrixHonesty.test.js guards both.
 *
 * Deliberately ABSENT (spec §6): calendar integrations (limits.calendar_integrations
 * is read by no server code), support response times, custom cancellation presets
 * (behind the OFF pro_cancellation_policy flag), and Explore priority (not built
 * yet — add the row when §4 item 10 ships).
 *
 * Cell values: true (✓) · false (—) · a plain string (verbatim) · limited(tip)
 * → a "Limited" chip whose exact figure lives in a tap/hover tooltip, so a small
 * free-plan number is never printed bare on the page.
 * ──────────────────────────────────────────────────────────────────────────── */

// A capped free-plan cell: renders "Limited", with the real figure in the tooltip.
const limited = (tip) => ({ v: "Limited", tip });

export const PLAN_COLUMNS = [
  { key: "free", name: "Starter", slug: "free" },
  { key: "premium", name: "Pro", slug: "premium", recommended: true },
];

const BOOKING_FEE = `${PRICES.platformFee} flat Platform Fee on appointments, GST included · none under ${PRICES.feeFloor} · none on products, courses or memberships`;

export const PLAN_MATRIX = [
  {
    group: "Price & commission",
    rows: [
      { label: "Monthly price", free: "₹0", premium: PRICES.proMonth },
      { label: "Yearly price", free: "₹0", premium: PRICES.proYear },
      { label: "Commission on appointments", free: `${STARTER_COMMISSION_PCT}%`, premium: `${PRO_COMMISSION_PCT}%, no monthly limit` },
      { label: "Commission on products, courses & memberships", free: `${STARTER_GOODS_COMMISSION_PCT}%`, premium: `${PRO_GOODS_COMMISSION_PCT}%` },
      // All-in on Starter only (founder 2026-12-25).
      { label: "Payment charge, GST, TDS & TCS on appointments", free: "Included", premium: "At cost" },
      // All-in on both plans (founder 2026-12-11).
      { label: "Payment charge, GST, TDS & TCS on products, courses & memberships", free: "Included", premium: "Included" },
      { label: "Platform Fee your guest pays", free: BOOKING_FEE, premium: BOOKING_FEE },
    ],
  },
  {
    group: "Selling",
    rows: [
      { label: "Booking page + custom URL", free: true, premium: true },
      { label: "Online & in-person appointments", free: true, premium: true },
      { label: "UPI & card payments", free: true, premium: true },
      { label: "Paid services, bookings & digital products", free: "Unlimited", premium: "Unlimited" },
      { label: "Free (₹0) services", free: limited(`${STARTER_FREE_SERVICES} free services — a discovery call, not a whole business at ₹0`), premium: "Unlimited" },
      { label: "Service categories", free: limited("1 category — your primary profession"), premium: "Unlimited" },
      { label: "Video courses, memberships & coupons", free: true, premium: true },
    ],
  },
  {
    group: "Getting paid",
    rows: [
      { label: "GST invoices for your plan and commission", free: true, premium: true },
      { label: "Payouts to your bank (KYC)", free: true, premium: true },
      { label: "Earnings & transaction history", free: true, premium: true },
      { label: "Commission tracker — see what you've paid", free: true, premium: true },
      { label: "TDS / TCS statements", free: true, premium: true },
    ],
  },
  {
    group: "Reminders & rescheduling",
    rows: [
      { label: "Confirmations & cancellation notices (email + WhatsApp)", free: true, premium: true },
      { label: "24-hour and 1-hour reminders", free: true, premium: true },
      { label: "WhatsApp reminders", free: limited("Free for 14 days from your first booking, then email reminders"), premium: "Always" },
      { label: "You can reschedule a booking", free: true, premium: true },
      { label: "Guests reschedule themselves", free: false, premium: true },
      { label: "Guest gets the new time by email", free: true, premium: true },
      { label: "WhatsApp alert when a guest reschedules", free: false, premium: true },
    ],
  },
  {
    group: "Clients & growth",
    rows: [
      { label: "Client CRM — records, notes, history, export", free: limited("Your 50 most recent clients (we show your true total); phone numbers show the last 4 digits"), premium: "Everyone, forever" },
      { label: "Guest phone number", free: "From 15 min before the session", premium: "From 15 min before + in your client book" },
      { label: "Day-3 rebook automation", free: true, premium: true },
      { label: "Day-21 rebook automation", free: false, premium: true },
      { label: "Booking caps per day, week & guest", free: false, premium: true },
      { label: "AI service writing", free: limited(`${STARTER_AI_DRAFTS} generations a month`), premium: "Unlimited" },
      { label: "Creator Intelligence — forecast, win-back, audience, demand, cohorts, moves", free: false, premium: true },
    ],
  },
  {
    group: "Profile & support",
    rows: [
      { label: "Testimonials & guest reviews", free: "Unlimited", premium: "Unlimited" },
      { label: "Page colours", free: limited("4 brand colours"), premium: "18 colours" },
      { label: "Community forum + Tithi", free: true, premium: true },
      { label: "Support", free: "Email", premium: "Priority queue" },
    ],
  },
];
