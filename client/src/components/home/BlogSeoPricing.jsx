import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, animate, useReducedMotion } from "framer-motion";
import { Check } from "lucide-react";
import { PRICES, FOUNDING_PRICE_LINE,
  FREE_PLAN,
  PREMIUM_PLAN,
  PREMIUM_ANNUAL_SAVING,
  PREMIUM_YEARLY_MONTHLY_EQUIV,
  PREMIUM_PLAN_USD,
  PREMIUM_USD_YEARLY_PER_MONTH,
  STARTER_COMMISSION_PCT,
} from "../../data/plans";
import { ALL_IN_EXAMPLE_LINE, ALL_IN_LINE } from "../../data/allIn";
import { getPricingRegion } from "../../lib/pricingRegion";
import AllInNote from "../pricing/AllInNote";

/* Homepage pricing — BlogSEO-style wide cards. Each plan is one card: a features
   page on the LEFT (plan name, blurb, two-column checklist) and a price panel on
   the RIGHT (per-card billing toggle, big price, CTA). Same data + rules as
   components/pricing/PricingCards and the old NotebookPricing it replaced:
   - Pro on top, Starter below it. Starter always shows (founder 2026-11-28,
     overriding the interim fee-only hide); only Pro has a billing toggle
   - outside India → USD list price + "Get early access" (no USD checkout yet)
   - Pro shows the charge for the selected billing period */

const ROUTE_START = "/become-a-host"; // must match Home.jsx

/* Small "Billed yearly" switch (off = monthly, on = yearly). */
function BillToggle({ yearly, onChange }) {
  const reduce = useReducedMotion();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={yearly}
      aria-label="Billed yearly"
      onClick={() => onChange(!yearly)}
      className="inline-flex items-center gap-2.5 text-sm font-semibold text-ink"
    >
      <span
        className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors ${
          yearly ? "bg-maroon" : "bg-neutral-300"
        }`}
      >
        <motion.span
          layout
          transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 32 }}
          className={`absolute h-4 w-4 rounded-full bg-white shadow-sm ${yearly ? "right-1" : "left-1"}`}
        />
      </span>
      {/* Stable label: a switch names its ON state; the price suffix shows the period. */}
      Billed yearly
    </button>
  );
}

/* Odometer price (founder 2026-11-28). On a change the number counts from the old
   value to the new one in 400ms on an expo ease-out, and every digit is a 0–9
   wheel positioned from that running value, carrying like a real odometer: the
   units wheel turns fastest and the last two wheels visibly slow into place at
   the end. Wheels that are leading zeros mid-roll (₹1,199 → ₹199) collapse.
   Reduced motion: jumps straight to the value. */
function OdometerPrice({ value, currency, locale }) {
  const reduce = useReducedMotion();
  const [v, setV] = useState(value);
  const shown = useRef(value);
  const [span, setSpan] = useState(String(value).length);

  useEffect(() => {
    if (reduce || shown.current === value) {
      shown.current = value;
      setV(value);
      setSpan(String(value).length);
      return undefined;
    }
    setSpan((n) => Math.max(n, String(value).length));
    const ctrl = animate(shown.current, value, {
      duration: 0.4,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (x) => { shown.current = x; setV(x); },
      onComplete: () => { shown.current = value; setV(value); setSpan(String(value).length); },
    });
    return () => ctrl.stop();
  }, [value, reduce]);

  const wheels = [];
  for (let k = span - 1; k >= 0; k -= 1) {
    const unit = 10 ** k;
    const base = Math.floor(v / unit) % 10;
    // A wheel turns only while every wheel to its right is between 9 and 10.
    const carry = k === 0 ? v % 1 : Math.max(0, (v % unit) - (unit - 1));
    const hidden = k > 0 && v < unit - 1; // leading zero (shows once its carry starts)
    // Grouping: en-IN 1,19,999 (comma after thousands, then every 2); en-US every 3.
    const comma = locale === "en-IN" ? k >= 3 && (k - 3) % 2 === 0 : k >= 3 && k % 3 === 0;
    wheels.push(
      <span
        key={k}
        className="inline-flex overflow-hidden transition-[max-width,opacity] duration-150"
        style={{ maxWidth: hidden ? 0 : "1.2em", opacity: hidden ? 0 : 1 }}
      >
        <span className="relative inline-block h-[1em] w-[0.62em] overflow-hidden">
          <span
            className="absolute inset-x-0 top-0 flex flex-col"
            style={{ transform: `translateY(-${base + carry}em)` }}
          >
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n, i) => (
              <span key={i} className="flex h-[1em] items-center justify-center leading-none">{n}</span>
            ))}
          </span>
        </span>
        {comma && <span className="leading-none">,</span>}
      </span>,
    );
  }

  return (
    <span role="img" aria-label={`${currency}${value.toLocaleString(locale)}`} className="inline-flex">
      <span aria-hidden="true" className="inline-flex h-[1em] items-center leading-none tabular-nums">
        <span>{currency}</span>
        {wheels}
      </span>
    </span>
  );
}

const compactLists = {
  free: [
    `${PRICES.starterCut} covers the payment charge & tax`,
    "Unlimited paid services & bookings",
    "Booking page & UPI payments",
    "24h and 1h reminders",
    "WhatsApp reminders (14 days)",
    "Online & in-person sessions",
    "Unlimited digital products",
    "Unlimited video courses",
    "Unlimited coupons",
    "Day 3 rebooking reminders",
    "Bank payouts",
  ],
  premium: [
    `${PRICES.proCut} appointment commission on Pro`,
    "No monthly appointment cap",
    `${PRICES.proGoods} on products & courses`,
    `${PRICES.proGoods} on memberships`,
    "WhatsApp booking reminders",
    "Guest rescheduling & alerts",
    "Client history & exports",
    "Day 21 rebooking reminders",
    "Forecasts & benchmarks",
    "Client win-back tools",
    "Daily & weekly booking limits",
    "Booking limits per guest",
    "Unlimited AI service writing",
    "Priority support",
  ],
};

function PlanCard({
  plan,
  compactFeatures,
  intro,
  amount,
  currency,
  locale,
  suffix,
  note,
  offer,
  cta,
  ctaTo,
  yearly,
  onToggle,
  chip,
  Heading,
}) {
  return (
    <div className="overflow-hidden rounded-3xl border border-black/5 bg-white shadow-[0_24px_60px_-34px_rgba(61,5,22,0.4)]">
      <div className="grid lg:grid-cols-[1.4fr_1fr]">
        {/* LEFT — who it's for + what's included */}
        <div className={compactFeatures ? "p-7 sm:p-10 lg:max-xl:px-6" : "p-7 sm:p-10"}>
          <Heading className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            {plan.name} Plan
          </Heading>
          <p className="mt-4 max-w-[480px] text-[15px] leading-relaxed text-muted">
            {plan.persona.blurb}
          </p>

          <p className="mt-8 font-semibold text-maroon">
            {intro.lead}{" "}
            <span className="underline decoration-maroon/40 decoration-2 underline-offset-4">
              {intro.accent}
            </span>
          </p>
          <div className="mt-3 h-px w-full bg-black/5" />

          <ul className={`mt-5 grid gap-y-3 sm:grid-cols-2 ${compactFeatures ? "gap-x-4" : "gap-x-8"}`}>
            {(compactFeatures ? compactLists[plan.slug] : plan.features).map((f) => (
              <li key={f} className={`flex items-start text-neutral-700 ${compactFeatures ? "gap-2 text-sm xl:text-[15px]" : "gap-2.5 text-[15px]"}`}>
                <Check size={18} className="mt-0.5 flex-shrink-0 text-maroon" aria-hidden />
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* RIGHT — price + CTA */}
        <div className={`flex flex-col justify-center border-black/5 bg-cream p-7 text-center sm:p-10 lg:border-l ${compactFeatures ? "max-lg:order-first max-lg:border-b" : "max-lg:border-t"}`}>
          <div className="flex items-center justify-between gap-3">
            {onToggle && <BillToggle yearly={yearly} onChange={onToggle} />}
            {chip && (
              <span className="ml-auto rounded-full bg-maroon/10 px-2.5 py-1 text-xs font-bold text-maroon">
                {chip}
              </span>
            )}
          </div>

          <p className="mt-6 flex items-baseline justify-center gap-1.5">
            <span className="font-display text-5xl font-extrabold text-ink sm:text-6xl">
              <OdometerPrice value={amount} currency={currency} locale={locale} />
            </span>
            <span className="text-left text-sm font-semibold leading-tight text-muted">{suffix}</span>
          </p>
          <p className="mt-2 text-sm text-muted" aria-live={onToggle ? "polite" : undefined}>{note}</p>
          {offer && <p className="mt-3 text-sm font-semibold text-maroon">{offer}</p>}

          <Link
            to={ctaTo}
            className="mt-7 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-maroon px-6 py-3.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 hover:no-underline"
          >
            {cta}
          </Link>
          <p className="mt-4 text-xs text-muted">Cancel anytime. No contracts.</p>
        </div>
      </div>
    </div>
  );
}

// headingAs: the plan-name level. h3 under a section h2 (Home); /pricing passes
// "h2" because the cards sit straight under its h1 (no h1 → h3 skip).
export default function BlogSeoPricing({ startLabel = "Get Started - Free", headingAs = "h3", compactFeatures = false }) {
  const [yearly, setYearly] = useState(true);
  const [intl] = useState(() => getPricingRegion() === "INTL");

  const prices = intl ? PREMIUM_PLAN_USD : PREMIUM_PLAN;
  const currency = intl ? "$" : "₹";
  const period = yearly ? "year" : "month";
  const amount = yearly ? prices.yearly : prices.monthly;
  const locale = intl ? "en-US" : "en-IN";
  const monthlyEquivalent = intl ? PREMIUM_USD_YEARLY_PER_MONTH.toFixed(2) : PREMIUM_YEARLY_MONTHLY_EQUIV;
  const taxNote = intl ? "USD" : "incl. GST";
  const proNote = yearly
    ? `Equivalent to ${currency}${monthlyEquivalent}/month · ${taxNote}`
    : `Billed monthly · ${taxNote}`;
  const proSave = intl
    ? `$${PREMIUM_PLAN_USD.monthly * 12 - PREMIUM_PLAN_USD.yearly} / year`
    : `₹${PREMIUM_ANNUAL_SAVING.toLocaleString("en-IN")} / year`;

  return (
    <div className="space-y-6 lg:space-y-8">
      <PlanCard
        plan={PREMIUM_PLAN}
        compactFeatures={compactFeatures}
        intro={{ lead: "Everything in Starter,", accent: "plus" }}
        amount={amount}
        currency={currency}
        locale={locale}
        suffix={`/ ${period}`}
        note={proNote}
        offer={yearly && !intl ? FOUNDING_PRICE_LINE : undefined}
        cta={intl ? "Get early access" : "Start on Pro"}
        ctaTo={intl ? "/contact" : `${ROUTE_START}?plan=premium`}
        yearly={yearly}
        onToggle={setYearly}
        chip={yearly ? `Save ${proSave}` : undefined}
        Heading={headingAs}
      />
      <PlanCard
        plan={FREE_PLAN}
        compactFeatures={compactFeatures}
        intro={{ lead: "What you get", accent: "for free" }}
        amount={0}
        currency={currency}
        locale={locale}
        suffix="/ forever"
        note={intl
          ? `We take ${STARTER_COMMISSION_PCT}% only when you get paid. Nothing when you don't.`
          : `Per paid appointment. ${ALL_IN_EXAMPLE_LINE} Nothing when you don't get paid.`}
        offer={intl ? undefined : <>{ALL_IN_LINE}<AllInNote /></>}
        cta={startLabel}
        ctaTo={ROUTE_START}
        chip="Always free"
        Heading={headingAs}
      />
    </div>
  );
}
