import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Check,
  ChevronDown,
  Info,
  Sprout,
  Rocket,
  ArrowRight,
  Zap,
  Users,
  BarChart3,
  TrendingUp,
} from "lucide-react";
import Seo from "../components/common/Seo";
import Tooltip from "../components/common/Tooltip";
import { ogCard } from "../config/ogImages";
import { SITE_URL, DEFINITION, marketingEntityJsonLd } from "../utils/seo";
import PageByline from "../components/common/PageByline";
import { PRICES, PLAN_COLUMNS,
  PLAN_MATRIX,
  PREMIUM_PER_DAY,
  STARTER_CRM_CLIENTS,
  PREMIUM_ANNUAL_SAVE_PCT,
  PREMIUM_YEARLY_MONTHLY_EQUIV,
  FOUNDING_PRICE_LINE,
  PREMIUM_PLAN,
  FREE_PLAN,
  PREMIUM_PLAN_USD,
  PREMIUM_USD_ANNUAL_SAVE_PCT,
  STARTER_COMMISSION_PCT,
  STARTER_COMMISSION_RATE,
  GATEWAY_RATE,
  TDS_RATE,
  PRO_MONTHLY_BREAKEVEN,
  PRO_ANNUAL_BREAKEVEN,
  PLATFORM_FEE_INR,
  PLATFORM_FEE_FLOOR_INR,
  PLATFORM_FEE_LABEL,
} from "../data/plans";
import { ALL_IN_LINE, PRO_LINE } from "../data/allIn";
import { WholeBillSection } from "../components/pricing/WholeBill";
import BlogSeoPricing from "../components/home/BlogSeoPricing";
import "../components/pricing/Comparison.css";
import PricingIntegrations from "../components/pricing/PricingIntegrations";
import useFeeOnly from "../hooks/useFeeOnly";
import { getPricingRegion } from "../lib/pricingRegion";

// Outside India: swap the matrix's two ₹ price rows for USD (everything else in
// the matrix is currency-free).
const USD_PRICE_ROWS = {
  "Monthly price": { free: "$0", premium: `$${PREMIUM_PLAN_USD.monthly}` },
  "Yearly price": { free: "$0", premium: `$${PREMIUM_PLAN_USD.yearly}` },
};
const PLAN_MATRIX_USD = PLAN_MATRIX.map((s) => ({
  ...s,
  rows: s.rows.map((r) => (USD_PRICE_ROWS[r.label] ? { ...r, ...USD_PRICE_ROWS[r.label] } : r)),
}));
import { analytics, EVENTS } from "../services/analytics";
import useUtm from "../hooks/useUtm";
import { DEFAULT_THEME_COLOR } from '../utils/themeUtils';

// /pricing — dedicated public pricing page. A product journey, not a spec sheet:
//   Starter = Operate (free) → Pro = Grow (premium).
// The plan cards, prices and the full feature comparison are single-sourced from
// client/src/data/plans.js (mirrors DB migration v3.165), so the table here, the
// homepage cards and the enforced server limits never drift apart. Only features
// the server actually enforces are shown (honesty rule — see plans.js).
//
// 2026-11 structural redesign: soft-modern aesthetic to match About/Careers.
// Hero on a tinted band → framed plan cards → a single 4-step growth timeline
// (was 3 separate bands) → "What Pro does" + the pay-for-itself calculator side
// by side → feature comparison → crimson closing CTA.

const ROUTE_START = "/become-a-host";

// Green (Starter / operate) vs crimson (Pro / grow) — the two plan accents from
// plans.js, kept as locals so the storytelling reads the same hues as the cards.
const OPERATE = FREE_PLAN.accent; // #4AB765
const GROW = PREMIUM_PLAN.accent; // #960D32

const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "Product",
  name: "Meeticulous",
  description:
    `${DEFINITION} Publish services, get booked and collect payments through Razorpay. Starter takes ${STARTER_COMMISSION_PCT}% of each paid appointment, with the payment charge, GST, TDS and TCS included; Pro takes ${PRICES.proCut} Meeticulous platform commission on paid appointments.`,
  brand: { "@type": "Brand", name: "Meeticulous" },
  // Prices are GST-INCLUSIVE, matching what the cards show and what Razorpay
  // actually charges. These are indexed into rich results, so a stale number
  // here survives in Google for weeks after the page itself is corrected.
  offers: [
    { "@type": "Offer", name: FREE_PLAN.name, price: String(FREE_PLAN.monthly), priceCurrency: "INR", availability: "https://schema.org/InStock" },
    { "@type": "Offer", name: `${PREMIUM_PLAN.name} (monthly)`, price: String(PREMIUM_PLAN.monthly), priceCurrency: "INR", availability: "https://schema.org/InStock" },
    { "@type": "Offer", name: `${PREMIUM_PLAN.name} (yearly)`, description: FOUNDING_PRICE_LINE, price: String(PREMIUM_PLAN.yearly), priceCurrency: "INR", availability: "https://schema.org/InStock" },
  ],
  // No aggregateRating: Google penalises self-serving ratings that aren't
  // backed by real, verifiable reviews. Re-add (with an on-page badge) only
  // when sourced from actual review data — see enterpriseSeo.js for the pattern.
};

// One comparison cell: ✓ for true, — for false, verbatim text for a string, and a
// "Limited" chip + tooltip for a limited(tip) object (so a small free number is
// never printed bare — the exact figure lives in the tooltip).
const Cell = ({ value }) => {
  if (value === true || value === "Unlimited") return (
    <span className="inline-flex items-center gap-2">
      <Check size={16} className="shrink-0 text-maroon" aria-hidden="true" />
      {value === true ? "Included" : value}
    </span>
  );
  if (value === false) return <span className="text-neutral-300" aria-label="Not included">—</span>;
  if (value && typeof value === "object" && value.tip) {
    return (
      <Tooltip content={value.tip}>
        <span className="inline-flex items-center gap-1 rounded-full border-2 border-primary/30 bg-primary/5 px-2.5 py-0.5 text-xs font-semibold text-primary">
          {value.v || "Limited"}
          <Info size={16} aria-hidden="true" />
        </span>
      </Tooltip>
    );
  }
  if (value === "From 15 min before the session") return "15 min before";
  if (value === "From 15 min before + in your client book") return "15 min before + CRM";
  return <span className="text-sm text-neutral-700">{value}</span>;
};

export default function Pricing() {
  // Interim (fee-only) mode: soften commission/earn
  // copy, and drop the free-vs-paid storytelling (it only makes sense once the
  // free plan is advertised). Reverts automatically when the DB flag flips on
  // Route go-live.
  const feeOnly = useFeeOnly();
  const columns = PLAN_COLUMNS;
  // USD visitors: USD prices, and no ₹ growth/calculator band (its maths is ₹
  // bookings revenue vs the GST-inclusive INR price).
  const [intl] = useState(() => getPricingRegion() === "INTL");

  const matrix = intl ? PLAN_MATRIX_USD : PLAN_MATRIX;
  const monthly = matrix[0].rows.find(row => row.label === "Monthly price");

  // plan_viewed — the pricing-visitor retargeting audience (Meta/GA4). Fire once
  // on mount, carrying first-touch ad attribution so the audience ties back to the
  // Reel/campaign that sent them here.
  const utm = useUtm();
  useEffect(() => { analytics.track(EVENTS.PLAN_VIEWED, { ...utm }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="bg-canvas">
      <Seo
        title={feeOnly
          ? "Pricing — Meeticulous | Pro for creators & professionals"
          : `Pricing: Start Free, ${PRICES.starterCut} Is the Whole Bill | Meeticulous`}
        description={feeOnly ? `Simple, honest pricing for your booking page. ${FOUNDING_PRICE_LINE}` : `Starter is free. You charge ₹1,000, you get ${PRICES.starterOn1000}: the ${PRICES.starterCut} covers the payment charge, GST, TDS and TCS. Pro is ${PRICES.proYear} a year.`}
        image={ogCard('pricing')}
        canonical={`${SITE_URL}/pricing`}
        jsonLd={[JSON_LD, marketingEntityJsonLd("/pricing")]}
      />

      {/* ── Hero (cream ground) + plan cards overlapping it ───────────── */}
      <section className="relative overflow-hidden px-5 pb-10 pt-16 sm:px-8 lg:pt-24">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">Pricing</p>
          <h1 className="mt-3 font-display font-extrabold leading-[1.08] text-maroon text-[clamp(2.4rem,5vw,3.75rem)]">
            Simple pricing that grows{" "}
            <span className="text-rose">with your {feeOnly ? "practice" : "business"}.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-[640px] text-lg leading-relaxed text-ink/70">
            {feeOnly
              ? "Pick the plan that fits your booking page. Upgrade anytime."
              : `Start for free. Stay free for as long as you need. When bookings pile up, Pro gives you the tools to run what happens next — for ${intl ? "under $5 a month" : `about ${PREMIUM_PER_DAY} a day`}.`}
          </p>
          {!feeOnly && <OperateGrowPills />}
        </div>

        {/* Plan cards — framed on a soft panel so they lift off the hero band */}
        <div className="mx-auto mt-12 max-w-[1050px] lg:max-w-[1240px]">
          <BlogSeoPricing headingAs="h2" compactFeatures />
          <p className="mt-6 text-center text-xs text-muted">
            {intl
              ? `Prices in USD · Yearly saves ${PREMIUM_USD_ANNUAL_SAVE_PCT}% · Cancel anytime`
              : feeOnly
              ? "All prices include GST · Cancel anytime"
              : `All prices include GST · Yearly saves ${PREMIUM_ANNUAL_SAVE_PCT}% · Your client pays a ₹${PLATFORM_FEE_INR} ${PLATFORM_FEE_LABEL} (GST included) on appointments of ₹${PLATFORM_FEE_FLOOR_INR} or more · On Pro appointments, you pay the payment charge and tax · Cancel anytime`}
          </p>
        </div>
      </section>

      {!feeOnly && <WholeBillSection className="bg-sand/60" />}

      <PricingIntegrations />

      {/* ── Growth journey (two-plan world only) ─────────────────────── */}
      {!feeOnly && !intl && (
        <>
          <GrowthTimeline />
          <ProValueAndCalculator />
        </>
      )}

      {/* ── Full feature comparison ──────────────────────────────────── */}
      <section id="features" aria-labelledby="features-title" className="scroll-mt-20 bg-canvas px-5 pb-20 pt-16 sm:px-8 lg:pt-24">
        <div className="mx-auto max-w-[1140px]">
          <div className="plan-compare" style={{ "--plans": columns.length }}>
            <div className="compare-grid compare-head">
              <div>
                <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-maroon">Features</p>
                <h2 id="features-title" className="font-display text-3xl font-extrabold tracking-[-0.04em] text-ink">
                  Compare Starter and Pro
                </h2>
              </div>
              {columns.map(({ key, name, recommended }) => (
                <div key={key}>
                  <h3 className="font-display text-2xl font-extrabold text-ink">{name}</h3>
                  <p className="mb-4 mt-1 text-sm text-[var(--fg-2)]">{monthly[key]}/month</p>
                  <Link
                    className={`compare-action ${recommended ? "bg-maroon text-white" : "text-maroon"}`}
                    to={recommended ? (intl ? "/contact" : `${ROUTE_START}?plan=premium`) : ROUTE_START}
                  >
                    {recommended ? (intl ? "Get early access" : "Start on Pro") : "Start for free"}
                  </Link>
                </div>
              ))}
            </div>
            {[...matrix.slice(1), matrix[0]].map(section => (
              <ComparisonGroup key={section.group} section={section} columns={columns} />
            ))}
          </div>
          {/* Teams / agencies — no self-serve tier, one line to sales */}
          <p className="mt-10 text-center text-sm text-neutral-500">
            Teams, agencies or multi-location practices?{" "}
            <Link to="/enterprise" className="font-semibold text-primary">Talk to sales →</Link>
            {" "}Want to know how we handle money and data?{" "}
            <Link to="/security" className="font-semibold text-primary">See our security page →</Link>
          </p>
        </div>
      </section>

      <PageByline className="" />

      {/* ── Closing CTA (design-system maroon band) ───────────────────────────────── */}
      <section className="px-5 pb-24 pt-16 sm:px-8 lg:pt-20">
        <div className="mx-auto max-w-5xl overflow-hidden rounded-[var(--radius-card)] bg-maroon px-8 py-14 text-center text-white sm:px-12">
          <h2 className="font-display text-3xl font-extrabold text-white sm:text-4xl">
            {feeOnly ? "Ready when you are." : "Start slow. Grow when it counts."}
          </h2>
          <p className="mx-auto mt-4 max-w-[520px] text-lg text-blush">
            Put your business online for free in minutes. Become Pro in one click the day your bookings need it.
          </p>
          <Link
            to={ROUTE_START}
            className="mt-btn mt-btn--onbrand mt-8"
          >
            Get your booking link <ArrowRight size={16} />
          </Link>
        </div>
      </section>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
 * Storytelling (two-plan world only). All copy maps to real, enforced gates
 * from plans.js — no invented features, no fake booking thresholds.
 * ──────────────────────────────────────────────────────────────────────────── */

// Two pills under the hero that name the whole idea in three words each.
function OperateGrowPills() {
  return (
    <div className="mt-8 flex flex-wrap items-center justify-center gap-3 text-sm font-semibold">
      <span
        className="inline-flex items-center gap-2 rounded-full border-2 px-4 py-1.5"
        style={{ color: OPERATE, borderColor: `${OPERATE}55`, background: `${OPERATE}12` }}
      >
        <Sprout size={16} strokeWidth={2} /> Starter · Operate
      </span>
      <ArrowRight size={20} className="text-ink/30" aria-hidden="true" />
      <span
        className="inline-flex items-center gap-2 rounded-full border-2 px-4 py-1.5"
        style={{ color: GROW, borderColor: `${GROW}55`, background: `${GROW}12` }}
      >
        <Rocket size={16} strokeWidth={2} /> Pro · Grow
      </span>
    </div>
  );
}

// The four growth stages as one horizontal, connected timeline — replaces the
// old Operate-vs-Grow panels, the "Your business is growing" band and the stage
// grid. No fake numbers: the only figures named are the real break-evens from plans.js, which
// count the payment charge and TDS a Pro host pays.
const STAGES = [
  {
    tag: "Starting out",
    lead: "0 → your first bookings",
    body: "Starter is enough. Get your booking page online and start accepting appointments — nothing to pay until you do.",
    accent: OPERATE,
    plan: "Starter",
    icon: Sprout,
  },
  {
    tag: "Getting busy",
    lead: "Bookings coming in regularly",
    body: "Automation starts saving you time. WhatsApp reminders on every booking, reschedule alerts and follow-ups keep customers showing up.",
    accent: "#C43A59",
    plan: "Pro",
    icon: Zap,
  },
  {
    tag: "Growing",
    lead: "More customers. More to manage.",
    body: "You need visibility. A full client CRM with notes and history, plus rebook automation to bring people back.",
    accent: "#E0506F",
    plan: "Pro",
    icon: Users,
  },
  {
    tag: "Running the business",
    lead: "Bookings are your engine",
    body: `Taking over about ${PRICES.breakEvenYearly} a month (yearly Pro) or about ${PRICES.breakEvenMonthly} a month (monthly Pro)? Pro already leaves you with more than Starter. On Pro appointments: ${PRO_LINE}`,
    accent: GROW,
    plan: "Pro",
    icon: Rocket,
  },
];


function GrowthTimeline() {
  return (
    <section className="px-5 py-20 sm:px-8 lg:py-28">
      <div className="mx-auto max-w-6xl">
        <h2 className="text-center font-display text-4xl font-extrabold text-maroon sm:text-5xl">
          How Meeticulous <span className="text-rose">grows with you</span>
        </h2>
        <p className="mx-auto mt-4 max-w-[620px] text-center text-lg leading-relaxed text-ink/70">
          Start free on Starter. Move up to Pro only when the last stage starts to feel busy — there's no rush.
        </p>

        <ol className="relative mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {/* connecting line across the top row (lg only) */}
          <span aria-hidden className="pointer-events-none absolute left-0 right-0 top-6 hidden border-t-2 border-dashed border-ink/15 lg:block" />
          {STAGES.map((s, i) => {
            const Icon = s.icon;
            return (
              <li key={s.tag} className="relative flex flex-col">
                <span
                  className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full text-white"
                  style={{ background: s.accent }}
                >
                  <Icon size={20} strokeWidth={2} aria-hidden="true" />
                </span>
                <span className="mt-5 text-xs font-semibold tracking-wide" style={{ color: s.accent }}>
                  Step {i + 1} · {s.plan}
                </span>
                <h3 className="mt-1 font-heading text-lg font-extrabold text-ink">{s.tag}</h3>
                <p className="mt-0.5 text-xs font-semibold text-ink/50">{s.lead}</p>
                <p className="mt-3 text-sm leading-relaxed text-neutral-600">{s.body}</p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

// Value as outcomes, not a feature count. Each maps to a real premium gate:
// automation (reminder_flows/followup_flows), CRM (crm limit), earnings/commission
// history, growth (rebook automation + AI writing).
const VALUES = [
  {
    icon: Zap,
    title: "Less manual work",
    body: "Automate repetitive reminders, reschedule alerts and follow-ups so you're not chasing every appointment by hand.",
    accent: GROW,
  },
  {
    icon: Users,
    title: "Know your customers",
    body: `A full client CRM — records, notes and history for everyone you've served, not just your ${STARTER_CRM_CLIENTS} most recent.`,
    accent: "#E0506F",
  },
  {
    icon: BarChart3,
    title: "Understand your business",
    body: "See your earnings, transaction history and exactly what commission you've paid — the numbers behind your bookings.",
    accent: DEFAULT_THEME_COLOR,
  },
  {
    icon: TrendingUp,
    title: "Grow intentionally",
    body: "Rebook automation and unlimited AI service writing to bring customers back and keep your page selling.",
    accent: OPERATE,
  },
];

// "What Pro does" (left, value list) + the pay-for-itself calculator (right),
// side by side on large screens — was two stacked full-width sections.
function ProValueAndCalculator() {
  return (
    <section className="bg-sand/60 px-5 py-20 sm:px-8 lg:py-28">
      <div className="mx-auto grid max-w-6xl items-start gap-12 lg:grid-cols-2 lg:gap-16">
        {/* Left — what Pro does */}
        <div>
          <h2 className="font-display text-4xl font-extrabold leading-tight text-maroon sm:text-5xl">
            What <span className="text-rose">Pro</span> actually does
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-ink/70">
            It's not "25 more features." It's four things that matter as you grow.
          </p>
          <ul className="mt-8 space-y-5">
            {VALUES.map((v) => {
              const Icon = v.icon;
              return (
                <li key={v.title} className="flex items-start gap-4">
                  <span
                    className="inline-flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-[var(--radius-md)]"
                    style={{ color: v.accent, background: `${v.accent}14` }}
                  >
                    <Icon size={20} strokeWidth={2} />
                  </span>
                  <div>
                    <h3 className="font-heading text-lg font-extrabold text-ink">{v.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-neutral-600">{v.body}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Right — the calculator */}
        <div className="lg:sticky lg:top-24">
          <PayForItself />
        </div>
      </div>
    </section>
  );
}

// "Does Pro pay for itself?" — cadence-aware break-even calculator: Starter's 9%, which covers the
// payment charge and tax, against Pro's price plus the payment charge and TDS a Pro host pays.
const inr = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;

function PayForItself() {
  const [earn, setEarn] = useState(8000);
  const [billing, setBilling] = useState("yearly");
  const isAnnual = billing === "yearly";
  const commission = earn * STARTER_COMMISSION_RATE;
  const activeCost = isAnnual ? PREMIUM_YEARLY_MONTHLY_EQUIV : PREMIUM_PLAN.monthly;
  const breakeven = isAnnual ? PRO_ANNUAL_BREAKEVEN : PRO_MONTHLY_BREAKEVEN;
  const proTotal = activeCost + earn * (GATEWAY_RATE + TDS_RATE);
  const activeWins = commission >= proTotal;
  const saved = Math.max(0, commission - proTotal);
  const breakevenLine = isAnnual ? PRICES.breakEvenYearly : PRICES.breakEvenMonthly;

  let verdict;
  if (earn < breakeven) {
    verdict = `You're just starting out. Starter is free and ${STARTER_COMMISSION_PCT}% applies only when you actually get paid. Below about ${breakevenLine} a month on ${isAnnual ? "annual" : "monthly"} billing, Starter costs less.`;
  } else if (earn < 15000) {
    verdict = `Above about ${breakevenLine} a month, Pro costs less than Starter's ${STARTER_COMMISSION_PCT}%, even after the payment charge and tax you pay on Pro. You also get automation and CRM.`;
  } else {
    verdict = "You're running a real business. Pro pays for itself several times over, and the automation and CRM keep the volume manageable.";
  }

  return (
    <div className="rounded-[var(--radius-card)] border-2 border-neutral-200 bg-white p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-heading text-2xl font-extrabold text-ink">Does <span className="text-primary-cta">Pro</span> pay for itself?</h3>
        <div role="group" aria-label="Pro billing cadence" className="inline-flex rounded-full border-2 border-neutral-200 bg-sand p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setBilling("monthly")}
            className={`rounded-full px-3 py-1 transition-colors ${!isAnnual ? "bg-white text-ink shadow-sm" : "text-neutral-600"}`}
          >
            Monthly ({inr(PREMIUM_PLAN.monthly)})
          </button>
          <button
            type="button"
            onClick={() => setBilling("yearly")}
            className={`rounded-full px-3 py-1 transition-colors ${isAnnual ? "bg-white text-ink shadow-sm" : "text-neutral-600"}`}
          >
            Annual ({inr(PREMIUM_PLAN.yearly)}/yr)
          </button>
        </div>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-neutral-500">
        Starter&apos;s {STARTER_COMMISSION_PCT}%, with everything in it, against Pro&apos;s {isAnnual ? `₹${PREMIUM_YEARLY_MONTHLY_EQUIV}/mo effective annual` : `${inr(PREMIUM_PLAN.monthly)}/mo`} price plus the payment charge and tax.
      </p>

      <label htmlFor="earn" className="mt-7 flex items-baseline justify-between gap-4">
        <span className="text-sm font-semibold text-ink">Monthly value of paid bookings (your listed service prices)</span>
        <span className="font-heading text-2xl font-extrabold text-ink shrink-0">{inr(earn)}</span>
      </label>
      <input
        id="earn"
        type="range"
        min={0}
        max={50000}
        step={500}
        value={earn}
        onChange={(e) => setEarn(Number(e.target.value))}
        className="mt-4 h-2 w-full cursor-pointer appearance-none rounded-full bg-sand accent-primary"
        style={{ accentColor: GROW }}
      />
      <div className="mt-1 flex justify-between text-[11px] text-muted">
        <span>₹0</span>
        <span>Break-even: about {breakevenLine}/mo</span>
        <span>₹50,000+</span>
      </div>

      <div className="mt-7 grid gap-3 sm:grid-cols-2">
        <div className="rounded-[var(--radius-card)] border-2 p-4" style={{ borderColor: `${OPERATE}44`, background: `${OPERATE}0d` }}>
          <p className="text-xs font-semibold tracking-wide" style={{ color: OPERATE }}>Starter · {STARTER_COMMISSION_PCT}%</p>
          <p className="mt-1 font-heading text-2xl font-extrabold text-ink">{inr(commission)}<span className="text-sm font-semibold text-muted"> /mo</span></p>
          <p className="mt-1 text-xs text-muted">the whole bill, payment charge and tax included</p>
        </div>
        <div className="rounded-[var(--radius-card)] border-2 p-4" style={{ borderColor: `${GROW}55`, background: `${GROW}0d` }}>
          <p className="text-xs font-semibold tracking-wide" style={{ color: GROW }}>Pro · {isAnnual ? "Annual" : "Monthly"}</p>
          <p className="mt-1 font-heading text-2xl font-extrabold text-ink">
            {inr(proTotal)}
            <span className="text-sm font-semibold text-muted"> /mo</span>
          </p>
          <p className="mt-1 text-xs text-muted">
            Pro {isAnnual ? `${inr(PREMIUM_PLAN.yearly)}/yr (about ${PREMIUM_PER_DAY} a day)` : `${inr(PREMIUM_PLAN.monthly)}/mo`} plus about {inr(proTotal - activeCost)} payment charge and tax
          </p>
        </div>
      </div>

      <div className="mt-5 rounded-[var(--radius-card)] border-2 border-neutral-200 bg-sand p-4 text-sm text-neutral-700">
        {activeWins && saved > 0 && (
          <p className="mb-1 font-heading font-bold" style={{ color: GROW }}>
            Pro saves you about {inr(saved)} a month, before you count automation and CRM.
          </p>
        )}
        <p>{verdict}</p>
      </div>

      <p className="mt-4 text-center text-[11px] text-muted">
        Appointments only, with your PAN on file. Uses a {PRICES.gateway} payment charge and {PRICES.tds} TDS on Pro. Your client pays the ₹{PLATFORM_FEE_INR} {PLATFORM_FEE_LABEL} (appointments of ₹{PLATFORM_FEE_FLOOR_INR} or more) on both plans.
      </p>
    </div>
  );
}

const shortFeatures = {
  "Online & in-person appointments": "Online & in-person visits",
  "Booking caps per day, week & guest": "Booking limits",
  "Guest gets the new time by email": "New time by email",
  "Platform Fee your guest pays": "Guest platform fee",
  "24-hour and 1-hour reminders": "24h & 1h reminders",
  "Commission on appointments": "Appointment commission",
  "Commission on products, courses & memberships": "Sales commission",
  "Payment charge, GST, TDS & TCS on appointments": "Payment charge & tax on appointments",
  "Payment charge, GST, TDS & TCS on products, courses & memberships": "Payment charge & tax on sales",
  "Confirmations & cancellation notices (email + WhatsApp)": "Booking & cancellation alerts",
  "Creator Intelligence — forecast, win-back, benchmarks, audience, cohorts, moves": "Creator Intelligence",
  "Commission tracker — see what you've paid": "Commission tracker",
  "Client CRM — records, notes, history, export": "Client CRM",
  "GST invoices for your plan and commission": "GST invoices",
  "WhatsApp alert when a guest reschedules": "WhatsApp reschedule alerts",
  "Paid services, bookings & digital products": "Paid bookings & products",
  "Video courses, memberships & coupons": "Courses & memberships",
};

const featureDescriptions = {
  "Monthly price": "Subscription cost when you pay each month.",
  "Yearly price": "One payment for 12 months of access.",
  "Commission on appointments": "Meeticulous’s share of each paid booking.",
  "Commission on products, courses & memberships": "The percentage deducted from each sale.",
  "Payment charge, GST, TDS & TCS on appointments": `On Starter, the ${PRICES.starterCut} covers all of it. On Pro you pay it at cost: ${PRICES.gatewayFull}, plus TDS and any TCS.`,
  "Booking page + custom URL": "Share one link so guests can book a time with you.",
  "Online & in-person appointments": "Meet clients on a video call or at your location.",
  "UPI & card payments": "Collect payment when a guest books.",
};

function FeatureName({ row }) {
  const label = shortFeatures[row.label] || row.label;
  const note = row.label === "Platform Fee your guest pays"
    ? row.free
    : featureDescriptions[row.label] || (shortFeatures[row.label] && row.label);
  if (!note) return label;
  return (
    <details className="feature-note">
      <summary>{label}<Info size={16} aria-hidden="true" /></summary>
      <small>{note}</small>
    </details>
  );
}

function ComparisonGroup({ section, columns }) {
  return (
    <details className="compare-group" open={section.group === "Selling"}>
      <summary>
        {section.group}
        <ChevronDown size={20} aria-hidden="true" />
      </summary>
      <dl>
        {section.rows.map(row => (
          <div className="compare-grid compare-row" key={row.label}>
            <dt><FeatureName row={row} /></dt>
            {columns.map(c => (
              <dd key={c.key}>
                <span className="compare-label">{c.name}</span>
                <Cell value={row.label === "Platform Fee your guest pays" ? `₹${PLATFORM_FEE_INR} on ₹${PLATFORM_FEE_FLOOR_INR}+ visits` : row[c.key]} />
              </dd>
            ))}
          </div>
        ))}
      </dl>
    </details>
  );
}
