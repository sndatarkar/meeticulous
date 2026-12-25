import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { animate, useReducedMotion } from "framer-motion";
import { ArrowRight, Bell, CalendarRange, CalendarSync, Check, Headset, Repeat, Sparkles, TrendingUp, Users } from "lucide-react";
import {
  CARD_FEATURES,
  PREMIUM_PLAN,
  PREMIUM_PLAN_USD,
  PREMIUM_USD_YEARLY_PER_MONTH,
  PRICES,
  aboutRupees,
  breakEvenFor,
  perMonth,
  proPriceNow,
} from "../../data/plans";
import { getPricingRegion } from "../../lib/pricingRegion";
import AllInNote from "../pricing/AllInNote";
import useFoundingSpots from "../../hooks/useFoundingSpots";
import "./planCards.css";

/* The two plan cards, on the homepage, /pricing and every /for/* page (founder 2026-12-25: two vertical
   cards, side by side). Rules:
   - Starter first, and the plan name always comes before its price
   - Starter always shows (founder 2026-11-28); only Pro has a billing switch
   - the big Pro price is what checkout charges today: the founding price while places
     are open, the standard price once they are gone or the count is not known
   - outside India → USD list price + "Get early access" (no USD checkout yet) */

const ROUTE_START = "/become-a-host"; // must match Home.jsx

// One icon per CARD_FEATURES.premium line, in the same order.
const PRO_ICONS = [Bell, CalendarSync, Users, CalendarRange, Repeat, TrendingUp, Sparkles, Headset];

/** Monthly / Yearly, with a thumb that slides. `onBrand` = on the maroon card. */
export function BillingSwitch({ yearly, onChange, onBrand = false }) {
  return (
    <div role="group" aria-label="Pro billing" className={`plan-switch ${onBrand ? "plan-switch--brand" : ""}`} data-yearly={yearly}>
      <span aria-hidden="true" className="plan-switch__thumb" />
      <button type="button" aria-pressed={!yearly} onClick={() => onChange(false)}>Monthly</button>
      <button type="button" aria-pressed={yearly} onClick={() => onChange(true)}>Yearly</button>
    </div>
  );
}

/* Odometer price (founder 2026-11-28). On a change the number counts from the old
   value to the new one in 400ms on an expo ease-out, and every digit is a 0–9
   wheel positioned from that running value, carrying like a real odometer: the
   units wheel turns fastest and the last two wheels visibly slow into place at
   the end. Wheels that are leading zeros mid-roll (₹1,199 → ₹199) collapse.
   Reduced motion: jumps straight to the value. */
export function OdometerPrice({ value, currency, locale }) {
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

  // The wheels roll whole numbers only (the USD monthly figure has cents).
  if (!Number.isInteger(value)) return <span role="img" aria-label={`${currency}${value}`}>{currency}{value}</span>;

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

function Rates({ rows }) {
  return (
    <div className="plan-rates">
      <p>We take</p>
      <dl>
        {rows.map(([rate, of, note]) => (
          <div key={of}>
            <dd>{rate}</dd>
            <dt>{of}{note}</dt>
          </div>
        ))}
      </dl>
    </div>
  );
}

/* headingAs: the plan-name level (h3, because every page has a section h2 above).
   theme: a /for/* page's own colour, such as "var(--ca-primary)". It replaces maroon on
   both cards and leaves the mascots out: those pages have their own artwork, and a
   screen gets one mascot. White on the colour must be at least 4.5:1.
   Themed cards also show Pro as a monthly figure with the yearly charge right under it
   (founder 2026-12-25), and put Pro's features on a white panel.
   Decor, cardClass: a skin's card drawing and border classes (pages/for/*Skin.jsx). */
export default function BlogSeoPricing({
  startLabel = "Get your booking link", headingAs: Heading = "h3", theme = null, Decor = null, cardClass = "",
}) {
  const [yearly, setYearly] = useState(true);
  const [intl] = useState(() => getPricingRegion() === "INTL");
  const open = Boolean(useFoundingSpots()?.open) && !intl;

  const currency = intl ? "$" : "₹";
  const locale = intl ? "en-US" : "en-IN";
  const usd = yearly ? PREMIUM_PLAN_USD.yearly : PREMIUM_PLAN_USD.monthly;
  const amount = intl ? usd : proPriceNow(yearly, open);
  const period = yearly ? "a year" : "a month";
  const founding = open && yearly;

  const why = intl
    ? "When bookings pile up and you want help running them."
    : `When you take over about ${aboutRupees(breakEvenFor(amount, yearly))} a month in bookings. From there, Pro leaves you with more.`;
  const less = (intl ? PREMIUM_PLAN_USD.monthly : PREMIUM_PLAN.monthly) * 12 - amount;
  const lead = founding
    ? `Founding price, then ${PRICES.proYear} a year.`
    : yearly
    ? `${currency}${less.toLocaleString(locale)} less than paying monthly for a year.`
    : "Pay as you go. Switch to yearly any time.";
  const small = founding
    ? `For the first ${PRICES.foundingPlaces} customers, for as long as they stay. GST included.`
    : intl ? "Billed in US dollars." : "GST included. Cancel any time.";

  // The /for/* wording: a monthly figure, with what is charged on the next line.
  const billed = `${currency}${amount.toLocaleString(locale)}`;
  const copy = !theme ? { value: amount, period, why, lead, small } : {
    value: !yearly ? amount : intl ? PREMIUM_USD_YEARLY_PER_MONTH : perMonth(amount),
    period: "a month",
    why: intl ? why : `For when bookings are steady. Pays for itself from about ${aboutRupees(breakEvenFor(amount, yearly))} a month in bookings.`,
    lead: founding ? `${billed} billed yearly, locked for life.` : yearly ? `${billed} billed yearly.` : "Billed monthly.",
    small: founding ? `Founding price for the first ${PRICES.foundingPlaces} customers, then ${PRICES.proYear} a year. GST included.` : yearly && !intl ? `${lead} GST included.` : small,
  };

  const skin = cardClass ? `plan-card--skinned group ${cardClass}` : "";
  const decor = Decor && <span className="plan-decor" aria-hidden="true"><Decor /></span>;

  return (
    <div className={`plan-cards ${theme ? "plan-cards--themed" : ""}`} style={theme ? { "--plan-theme": theme } : undefined}>
      <article className={`plan-card ${skin}`}>
        {!theme && <img className="plan-mascot" src="/pricing/ankur.webp" width="238" height="368" alt="" loading="lazy" />}
        {decor}
        <header>
          <Heading>Starter</Heading>
          <p>When you&apos;re starting out, and for as long as it suits you.</p>
        </header>
        <div className="plan-price">
          <p><OdometerPrice value={0} currency={currency} locale={locale} /> <span>for good</span></p>
          <p>We earn only when you get paid.</p>
          <p>No card, no trial, no time limit.</p>
        </div>
        <Link to={ROUTE_START} className="mt-btn mt-btn--secondary mt-btn--l mt-btn--block">{startLabel}</Link>
        <Rates rows={[intl ? [PRICES.starterCut, "of each appointment"] : [PRICES.starterCut, "of each appointment, payment charge and tax included", <AllInNote key="note" className="-my-2" />], [PRICES.starterGoods, "of products, courses and memberships"]]} />
        <div className="plan-list">
          <p>What you get</p>
          <ul>
            {CARD_FEATURES.free.map((f) => <li key={f}><Check size={20} aria-hidden="true" />{f}</li>)}
          </ul>
        </div>
      </article>

      <article className={`plan-card plan-card--pro ${skin}`}>
        {!theme && <img className="plan-mascot" src="/pricing/tara.webp" width="344" height="368" alt="" loading="lazy" />}
        <header>
          <div>
            <Heading>Pro</Heading>
            <BillingSwitch yearly={yearly} onChange={setYearly} onBrand />
          </div>
          <p>{copy.why}</p>
        </header>
        <div className="plan-price" aria-live="polite">
          <p><OdometerPrice value={copy.value} currency={currency} locale={locale} /> <span>{copy.period}</span></p>
          <p>{copy.lead}</p>
          <p>{copy.small}</p>
        </div>
        <Link to={intl ? "/contact" : `${ROUTE_START}?plan=premium`} className="mt-btn mt-btn--onbrand mt-btn--l mt-btn--block">
          {intl ? "Get early access" : "Start on Pro"} <ArrowRight size={20} aria-hidden="true" />
        </Link>
        <Rates rows={[[PRICES.proCut, intl ? "of each appointment" : "of each appointment. You pay the payment charge and tax"], [PRICES.proGoods, "of products, courses and memberships"]]} />
        <div className="plan-list">
          {decor}
          <p>Everything in Starter, plus</p>
          <ul>
            {CARD_FEATURES.premium.map((f, i) => {
              const Icon = PRO_ICONS[i];
              return <li key={f}><Icon size={20} aria-hidden="true" />{f}</li>;
            })}
          </ul>
        </div>
      </article>
    </div>
  );
}
