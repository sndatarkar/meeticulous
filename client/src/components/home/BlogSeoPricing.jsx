import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, animate, useReducedMotion } from "framer-motion";
import { Check } from "lucide-react";
import {
  FREE_PLAN,
  PREMIUM_PLAN,
  PREMIUM_ANNUAL_SAVING,
  PREMIUM_YEARLY_MONTHLY_EQUIV,
  PREMIUM_PLAN_USD,
  PREMIUM_USD_YEARLY_PER_MONTH,
  STARTER_COMMISSION_PCT,
} from "../../data/plans";
import { getPricingRegion } from "../../lib/pricingRegion";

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

/* Ticket stub (founder 2026-12-20, from a lifetime-licence card reference): price
   stub on the LEFT, what's included on the RIGHT, split by a dashed perforation
   with a half-circle notch cut top and bottom. The notches are a mask, so they
   show whatever sits behind the card. Flat fill, no shadow (BRAND_RULES). On
   mobile the halves stack and the perforation turns horizontal, no notches. */
const STUB_MASK =
  "lg:[mask-image:radial-gradient(circle_12px_at_40%_0,transparent_11px,#000_12px),radial-gradient(circle_12px_at_40%_100%,transparent_11px,#000_12px)] " +
  "lg:[mask-size:100%_51%] lg:[mask-position:top,bottom] lg:[mask-repeat:no-repeat]";

function PlanCard({
  plan,
  intro,
  amount,
  currency,
  locale,
  suffix,
  note,
  perks,
  cta,
  ctaTo,
  yearly,
  onToggle,
  chip,
  Heading,
}) {
  return (
    <div className={`rounded-3xl border-2 border-black/10 bg-white ${STUB_MASK}`}>
      <div className="grid lg:grid-cols-[2fr_3fr]">
        {/* LEFT — the stub: plan, price, CTA */}
        <div className="flex flex-col p-7 sm:p-10">
          <div className="flex flex-wrap items-center gap-3 leading-none">
            <Heading className="mb-0 font-display text-2xl font-extrabold leading-none tracking-tight text-ink sm:text-3xl">
              {plan.name} Plan
            </Heading>
            {chip && (
              <span className="rounded-full bg-maroon/10 px-2.5 py-1 text-xs font-bold text-maroon">
                {chip}
              </span>
            )}
          </div>

          <p className="mt-6 flex items-end gap-2">
            <span className="font-display text-6xl font-extrabold leading-none text-ink sm:text-7xl">
              <OdometerPrice value={amount} currency={currency} locale={locale} />
            </span>
            <span className="pb-1 text-sm font-semibold leading-tight text-muted">{suffix}</span>
          </p>
          <p className="mt-3 text-sm text-muted" aria-live={onToggle ? "polite" : undefined}>{note}</p>
          {onToggle && (
            <div className="mt-4">
              <BillToggle yearly={yearly} onChange={onToggle} />
            </div>
          )}

          <div className="mt-6 h-px w-full bg-black/10" />
          <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3">
            {perks.map((p) => (
              <li key={p} className="flex items-start gap-2 text-[13px] text-neutral-700">
                <Check size={15} className="mt-0.5 flex-shrink-0 text-maroon" aria-hidden />
                <span>{p}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 h-px w-full bg-black/10" />

          <div className="mt-6 flex flex-wrap items-center gap-4">
            <Link
              to={ctaTo}
              className="inline-flex items-center justify-center rounded-full bg-maroon px-7 py-3.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 hover:no-underline"
            >
              {cta}
            </Link>
            <span className="text-xs leading-snug text-muted">{plan.persona.blurb}</span>
          </div>
        </div>

        {/* RIGHT — what's included, past the perforation */}
        <div className="border-t-2 border-dashed border-black/15 p-7 sm:p-10 lg:border-l-2 lg:border-t-0">
          <p className="text-sm font-semibold text-ink">
            {intro.lead}{" "}
            <span className="text-maroon underline decoration-maroon/40 decoration-2 underline-offset-4">
              {intro.accent}
            </span>
          </p>
          <div className="mt-3 h-px w-full bg-black/10" />
          <ul className="mt-5 grid gap-x-8 gap-y-3 sm:grid-cols-2">
            {plan.features.map((f) => (
              <li key={f} className="flex items-start gap-2.5 text-[14px] text-neutral-700">
                <Check size={16} className="mt-0.5 flex-shrink-0 text-maroon" aria-hidden />
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

// headingAs: the plan-name level. h3 under a section h2 (Home); /pricing passes
// "h2" because the cards sit straight under its h1 (no h1 → h3 skip).
export default function BlogSeoPricing({ startLabel = "Get Started - Free", headingAs = "h3" }) {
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
        intro={{ lead: "Everything in Starter,", accent: "plus" }}
        amount={amount}
        currency={currency}
        locale={locale}
        suffix={`/ ${period}`}
        note={proNote}
        cta={intl ? "Get early access" : "Start on Pro"}
        ctaTo={intl ? "/contact" : `${ROUTE_START}?plan=premium`}
        yearly={yearly}
        onToggle={setYearly}
        chip={yearly ? `Save ${proSave}` : undefined}
        perks={["0% platform commission on Pro", "Cancel anytime", "No contracts", "Every new feature"]}
        Heading={headingAs}
      />
      <PlanCard
        plan={FREE_PLAN}
        intro={{ lead: "What you get", accent: "for free" }}
        amount={0}
        currency={currency}
        locale={locale}
        suffix="/ forever"
        note={`We take ${STARTER_COMMISSION_PCT}% Meeticulous platform commission only when you get paid. Nothing when you don't.`}
        cta={startLabel}
        ctaTo={ROUTE_START}
        chip="Always free"
        perks={["No card needed", "Unlimited bookings", "Paid only when you are", "Upgrade anytime"]}
        Heading={headingAs}
      />
    </div>
  );
}
