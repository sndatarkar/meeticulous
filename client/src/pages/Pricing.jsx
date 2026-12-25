import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, ChevronDown, Info } from "lucide-react";
import Seo from "../components/common/Seo";
import Tooltip from "../components/common/Tooltip";
import HeadlineFlow from "../components/common/HeadlineFlow";
import FaqAccordion from "../components/FaqAccordion";
import { ogCard } from "../config/ogImages";
import { SITE_URL, DEFINITION, faqJsonLd, marketingEntityJsonLd } from "../utils/seo";
import PageByline from "../components/common/PageByline";
import {
  PRICES,
  PLAN_COLUMNS,
  PLAN_MATRIX,
  STARTER_AI_DRAFTS,
  STARTER_CRM_CLIENTS,
  STARTER_FREE_SERVICES,
  STARTER_WHATSAPP_DAYS,
  FOUNDING_PRICE_LINE,
  PREMIUM_PLAN,
  FREE_PLAN,
  PREMIUM_PLAN_USD,
  STARTER_COMMISSION_PCT,
  PLATFORM_FEE_INR,
  PLATFORM_FEE_FLOOR_INR,
  PLATFORM_FEE_LABEL,
  breakEvenFor,
  proPriceNow,
} from "../data/plans";
import { CALC_PLANS, computeMorBreakdown } from "../lib/morPricing";
import { monthlyPlanCosts } from "../lib/earningsCalc";
import BlogSeoPricing, { BillingSwitch } from "../components/home/BlogSeoPricing";
import "../components/pricing/Comparison.css";
import "../components/pricing/pricingPage.css";
import PricingIntegrations from "../components/pricing/PricingIntegrations";
import useFoundingSpots from "../hooks/useFoundingSpots";
import { getPricingRegion } from "../lib/pricingRegion";
import { analytics, EVENTS } from "../services/analytics";
import useUtm from "../hooks/useUtm";

// /pricing. The order is the argument (founder, 2026-12-25): it costs nothing → here is
// all of it → then why would I pay → what you keep of one booking → your own numbers →
// why it is priced this way → the full table → questions.
//
// Every price, rate and limit comes from data/plans.js, every payout from
// lib/morPricing.js, so this page, the homepage cards and the server limits never drift
// apart. Only features the server enforces are shown (honesty rule, see plans.js).
//
// This page does not read useFeeOnly. That hook says "interim" until the API answers, and
// again when the call fails, so visitors used to land on the old fee-only page.

const ROUTE_START = "/become-a-host";
const inr = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const paise = (n) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Outside India: swap the matrix's two ₹ price rows for USD (everything else in
// the matrix is currency-free).
const USD_PRICE_ROWS = {
  "Monthly price": { free: "$0", premium: `$${PREMIUM_PLAN_USD.monthly}` },
  "Yearly price": { free: "$0", premium: `$${PREMIUM_PLAN_USD.yearly}` },
};
const withRows = (swap) => PLAN_MATRIX.map((s) => ({
  ...s,
  rows: s.rows.map((r) => (swap[r.label] ? { ...r, ...swap[r.label] } : r)),
}));
const PLAN_MATRIX_USD = withRows(USD_PRICE_ROWS);
// While founding places are open, the yearly row says what checkout charges.
const PLAN_MATRIX_FOUNDING = withRows({ "Yearly price": { premium: `${PRICES.founding}, then ${PRICES.proYear} for new customers` } });


const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "Product",
  name: "Meeticulous",
  description:
    `${DEFINITION} Publish services, get booked and collect payments through Razorpay. Starter has ${STARTER_COMMISSION_PCT}% platform commission; Pro offers ${PRICES.proCut} Meeticulous platform commission on paid appointments.`,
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

// What ₹0 includes, limits in the open. The numbers are the ones the server enforces.
const FREE_OPEN = [
  ["Unlimited", "paid services and bookings"],
  ["Unlimited", "products, courses and coupons"],
  ["1 link", "to your page, with UPI and cards built in"],
  ["2 reminders", "before every booking, sent for you"],
];
const FREE_LIMITS = [
  [STARTER_FREE_SERVICES, "free services, such as a first call"],
  [STARTER_CRM_CLIENTS, "most recent clients in your list"],
  [`${STARTER_WHATSAPP_DAYS} days`, "of WhatsApp reminders, then email"],
  [STARTER_AI_DRAFTS, "service descriptions a month written by AI"],
];

// `rupee`: only useful to someone paying in rupees. Answers follow docs/help and /refund.
const FAQS = [
  { q: "What do I actually keep?", a: `On a ₹1,000 appointment, about ₹885 on Starter and ₹975 on Pro. Our commission (${PRICES.starterCut} or ${PRICES.proCut}), the payment gateway charge of ${PRICES.gatewayFull} and TDS of ${PRICES.tds} come off your price. On products, courses and memberships everything is included in our ${PRICES.starterGoods} or ${PRICES.proGoods}.` },
  { q: `Who pays the ${PRICES.platformFee}?`, a: `Your client. It is our ${PLATFORM_FEE_LABEL}, GST included, on appointments of ${PRICES.feeFloor} or more. There is none on cheaper appointments, free services, products, courses or memberships.` },
  { q: "When do I get paid?", a: "Your share goes to your bank 24 hours after the session ends, on its own. Money from products, courses and memberships goes out 7 days after the sale. Finish KYC first; until then your earnings are kept for you." },
  { q: "What happens if I cancel Pro?", a: `Pro runs to the end of the period you paid for, then you are back on Starter. Nothing is deleted. Your page, bookings, clients and earnings history stay, and Starter's ${PRICES.starterCut} applies again.` },
  { q: "Is the founding price really for life?", a: `Yes, for as long as your subscription keeps running. The first ${PRICES.foundingPlaces} Pro customers pay ${PRICES.founding} a year. If you cancel and it runs out, you come back at whatever Pro costs that day.`, rupee: true },
  { q: "Can I get a refund on Pro?", a: "No. Once Pro is switched on we don't refund the fee, or the rest of a period you have paid for. Starter is free, so try everything there first. If you paid and Pro never switched on, write to us and we will sort it out." },
  { q: "Do I need a GST number?", a: "Not to use Meeticulous. You need a PAN for KYC, and you add your GSTIN only if you are registered. Whether you have to register is a question for your accountant." },
  { q: "Can I pay monthly?", a: `Yes. Pro is ${PRICES.proMonth} a month or ${PRICES.proYear} a year, GST included. The founding price is for yearly only. You can switch later, and the time you have not used carries over as free days.`, rupee: true },
];

export default function Pricing() {
  // USD visitors: USD prices, and none of the ₹ sums.
  const [intl] = useState(() => getPricingRegion() === "INTL");
  const founding = Boolean(useFoundingSpots()?.open) && !intl;
  const faqs = intl ? FAQS.filter((f) => !f.rupee) : FAQS;

  // plan_viewed — the pricing-visitor retargeting audience (Meta/GA4). Fire once
  // on mount, carrying first-touch ad attribution so the audience ties back to the
  // Reel/campaign that sent them here.
  const utm = useUtm();
  useEffect(() => { analytics.track(EVENTS.PLAN_VIEWED, { ...utm }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="pricing-page bg-canvas">
      <Seo
        title="Pricing — Meeticulous | Start free. Go Pro as you grow."
        description={`Starter is free. ${FOUNDING_PRICE_LINE}`}
        image={ogCard('pricing')}
        canonical={`${SITE_URL}/pricing`}
        jsonLd={[JSON_LD, faqJsonLd({ faqs }), marketingEntityJsonLd("/pricing")]}
      />

      <section className="px-5 pb-12 pt-14 text-center sm:px-8 lg:pb-16 lg:pt-20">
        <h1 className="isolate mx-auto max-w-[14ch] text-balance font-display text-[clamp(2.75rem,7vw,4.5rem)] font-extrabold leading-none tracking-[-0.04em] text-maroon">
          Pay nothing until you get <HeadlineFlow drawing="drift">paid.</HeadlineFlow>
        </h1>
        <p className="mx-auto mt-6 max-w-[34rem] text-lg leading-relaxed text-ink/75">
          Starter has no monthly fee. We take {PRICES.starterCut} of an appointment when your client pays, and nothing when nobody books.
        </p>
        <Link to={ROUTE_START} className="mt-btn mt-btn--l mt-8 hover:no-underline">
          Get your booking link <ArrowRight size={20} aria-hidden="true" />
        </Link>
        <p className="mt-4 text-sm text-muted">No card needed.</p>
      </section>

      <section aria-labelledby="free-title" className="px-5 sm:px-8">
        <div className="free-sheet">
          <h2 id="free-title">Here&apos;s everything {intl ? "$0" : "₹0"} gets you.</h2>
          <FreeRow title="No limit on these" items={FREE_OPEN} />
          <FreeRow title="A limit on these" items={FREE_LIMITS} limited />
        </div>
      </section>

      <section id="plans" aria-labelledby="plans-title" className="scroll-mt-20 px-5 pt-20 sm:px-8 lg:pt-28">
        <h2 id="plans-title" className="pricing-h2 isolate text-center">
          Then why would I <HeadlineFlow drawing="swell">pay?</HeadlineFlow>
        </h2>
        <p className="mx-auto mb-10 mt-5 max-w-[34rem] text-center text-lg leading-relaxed text-ink/75">
          Because {PRICES.starterCut} adds up. On Starter you share each booking with us. On Pro you pay once and stop sharing.
        </p>
        <BlogSeoPricing />
        <p className="mx-auto mt-8 max-w-[52rem] text-center text-sm leading-relaxed text-muted">
          {intl
            ? "Prices in US dollars. Payment gateway charges and any statutory taxes are separate."
            : `On appointments, payment gateway charges and TDS/TCS are separate on both plans, and your client pays a ${PRICES.platformFee} ${PLATFORM_FEE_LABEL} from ${PRICES.feeFloor} up. On products, courses and memberships, our rate includes all of it.`}
        </p>
      </section>

      {!intl && <WhatYouKeep />}
      {!intl && <Calculator founding={founding} />}
      <FounderNote />
      <PricingIntegrations />
      <Compare intl={intl} founding={founding} />

      <section id="faq" aria-labelledby="faq-title" className="scroll-mt-20 px-5 pt-4 sm:px-8">
        <div className="mx-auto grid max-w-[1040px] gap-8 lg:grid-cols-[4fr_7fr] lg:gap-16">
          <h2 id="faq-title" className="pricing-h2">Before you ask.</h2>
          <FaqAccordion
            faqs={faqs}
            colors={{ text: "var(--fg-1)", secondary: "var(--fg-2)", card: "var(--bg-surface)", border: "var(--border-1)" }}
          />
        </div>
      </section>

      <PageByline className="" />

      <section className="px-5 pb-24 pt-20 sm:px-8 lg:pt-28">
        <div className="mx-auto max-w-[1040px] rounded-3xl bg-maroon px-7 py-14 text-center sm:px-12 lg:py-20">
          <h2 className="pricing-h2 !text-white">Start with ₹0 and one link.</h2>
          <p className="mx-auto mt-5 max-w-[32rem] text-lg leading-relaxed text-blush">
            Get booked. Get paid. Skip asking for anything and everything.
          </p>
          <Link to={ROUTE_START} className="mt-btn mt-btn--l mt-btn--onbrand mt-8 hover:no-underline">
            Get your booking link <ArrowRight size={20} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}

function FreeRow({ title, items, limited = false }) {
  return (
    <div className={`free-row ${limited ? "free-row--limited" : ""}`}>
      <h3>{title}</h3>
      <ul>
        {items.map(([big, small]) => <li key={small}><b>{big}</b> {small}</li>)}
      </ul>
    </div>
  );
}

// One ₹1,000 appointment on both plans, every deduction in the open.
function WhatYouKeep() {
  const bills = CALC_PLANS.map((p) => computeMorBreakdown({ targetEarning: 1000, ...p.charge }));
  const less = (n) => (n > 0 ? `− ${paise(n)}` : inr(0));
  const rows = [
    ["Your price", "", (b) => paise(b.targetEarning)],
    ["Our commission", `${PRICES.starterCut} on Starter, ${PRICES.proCut} on Pro`, (b) => less(b.commission)],
    ["Payment gateway", `${PRICES.gatewayFull}. It goes to them, not us`, (b) => less(b.pgCharge)],
    ["TDS", `${PRICES.tds}, held back for your income tax`, (b) => less(b.tds)],
  ];
  return (
    <section id="what-you-keep" aria-labelledby="keep-title" className="mt-20 scroll-mt-20 bg-blush px-5 py-16 sm:px-8 lg:mt-28 lg:py-24">
      <div className="mx-auto grid max-w-[1140px] items-center gap-10 lg:grid-cols-[5fr_7fr] lg:gap-16">
        <div>
          <h2 id="keep-title" className="pricing-h2">What you keep of ₹1,000.</h2>
          <p className="mt-5 max-w-[30rem] text-lg leading-relaxed text-ink/75">
            One appointment, every deduction, including the ones that aren&apos;t ours. Your client pays {inr(bills[0].guestTotal)}, because our {PRICES.platformFee} {PLATFORM_FEE_LABEL} goes on top.
          </p>
          <p className="mt-5 max-w-[30rem] text-base leading-relaxed text-ink/75">
            Selling a ₹1,000 product, course or membership? You keep exactly {PRICES.starterGoodsOn1000} on Starter and {PRICES.proGoodsOn1000} on Pro. Gateway and taxes are on us.
          </p>
          <Link to="/earnings-calculator" className="mt-6 inline-flex min-h-[44px] items-center gap-2 font-semibold text-maroon">
            Work out a whole year <ArrowRight size={20} aria-hidden="true" />
          </Link>
        </div>
        <div>
          <table className="keep-table">
            <thead>
              <tr><th scope="col"><span className="sr-only">Line</span></th>{CALC_PLANS.map((p) => <th scope="col" key={p.key}>{p.name}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map(([label, note, value]) => (
                <tr key={label}>
                  <th scope="row">{label}{note && <small>{note}</small>}</th>
                  {bills.map((b, i) => <td key={CALC_PLANS[i].key}>{value(b)}</td>)}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr><th scope="row">You receive</th>{bills.map((b, i) => <td key={CALC_PLANS[i].key}>{paise(b.hostConsideration)}</td>)}</tr>
            </tfoot>
          </table>
          <p className="mt-4 text-sm leading-relaxed text-ink/75">
            Assumes your PAN is on file and you aren&apos;t GST-registered. The gateway&apos;s charge depends on how your client pays.
          </p>
        </div>
      </div>
    </section>
  );
}

const SALES = { min: 0, max: 50000, step: 500 };

function SalesSlider({ id, label, value, onChange }) {
  return (
    <div>
      <label htmlFor={id} className="flex items-end justify-between gap-4 text-base font-semibold text-ink">
        {label}
        <span className="font-display text-3xl font-extrabold leading-none tabular-nums text-maroon">{inr(value)}</span>
      </label>
      <input
        id={id}
        type="range"
        {...SALES}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-valuetext={`${inr(value)} a month`}
        className="mt-2 h-11 w-full cursor-pointer"
        style={{ accentColor: "var(--mt-maroon)" }}
      />
    </div>
  );
}

// "Which plan costs you less?" Our fees only: gateway and TDS on appointments are the
// same on both plans.
function Calculator({ founding }) {
  const [appointments, setAppointments] = useState(8000);
  const [goods, setGoods] = useState(0);
  const [yearly, setYearly] = useState(true);
  const price = proPriceNow(yearly, founding);
  const { starter, pro, saves } = monthlyPlanCosts({ appointments, goods, proPerMonth: yearly ? price / 12 : price });
  const top = Math.max(starter, pro, 1);
  const proWins = saves > 0;
  const gap = inr(Math.abs(saves));

  return (
    <section id="calculator" aria-labelledby="calc-title" className="scroll-mt-20 px-5 py-20 sm:px-8 lg:py-28">
      <div className="mx-auto max-w-[1140px]">
        <h2 id="calc-title" className="pricing-h2 text-center">Which plan costs you less?</h2>
        <div className="calc-sheet">
          <div className="grid content-start gap-7">
            <SalesSlider id="calc-appointments" label="Appointments a month" value={appointments} onChange={setAppointments} />
            <SalesSlider id="calc-goods" label="Products, courses and memberships a month" value={goods} onChange={setGoods} />
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-base font-semibold text-ink">Pro at {inr(price)} {yearly ? "a year" : "a month"}</p>
              <BillingSwitch yearly={yearly} onChange={setYearly} />
            </div>
          </div>
          <div className="calc-result">
            <p className="calc-verdict" aria-live="polite">
              {proWins ? <>Pro costs you <b>{gap}</b> less every month.</>
                : saves < 0 ? <>Stay on Starter. It costs you <b>{gap}</b> less.</>
                : <>Both cost you the same.</>}
            </p>
            <dl>
              {[["Starter", starter], ["Pro", pro]].map(([name, cost]) => (
                <div key={name} className={`calc-bar calc-bar--${name.toLowerCase()}`}>
                  <dt>{name}</dt>
                  <dd>{inr(cost)} <small>a month</small></dd>
                  <span aria-hidden="true"><i style={{ transform: `scaleX(${cost / top})` }} /></span>
                </div>
              ))}
            </dl>
            <p className="mt-6 text-sm leading-relaxed text-ink/75">
              Selling only appointments, the two cost the same at about {inr(breakEvenFor(price, yearly))} a month. This counts our commission and the Pro price. Gateway charges and TDS on appointments are the same on both plans.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

// DRAFT for the founder to edit (2026-12-25). It uses only what he has already said in
// components/about/aboutContent.js. Never add an event, client or number he didn't give us.
function FounderNote() {
  return (
    <section aria-labelledby="note-title" className="px-5 pb-20 sm:px-8 lg:pb-28">
      <div className="mx-auto grid max-w-[1040px] gap-8 lg:grid-cols-[4fr_7fr] lg:gap-16">
        <h2 id="note-title" className="pricing-h2">Why it&apos;s priced this way.</h2>
        <div className="founder-note">
          <p>I&apos;m shy about chasing payments, so writing a page that asks you for money feels odd. I&apos;d rather explain it once and leave it here.</p>
          <p><b>Why {PRICES.starterCut}.</b> When you&apos;re starting out, a monthly fee is a bill for work you haven&apos;t got yet. So Starter has none. If nobody books you this month, you owe us nothing.</p>
          <p><b>Why {PRICES.proCut}.</b> Once people book you every week, a percentage starts to feel like a fine for doing well. So Pro is one flat price, and your appointments are no longer our business.</p>
          <p><b>What we won&apos;t do.</b> We won&apos;t sell your clients&apos; details, or yours. We won&apos;t delete your work if you leave Pro. And we won&apos;t take a rupee that isn&apos;t written on this page.</p>
          <img src="/about/founder-signature.webp" alt="" loading="lazy" className="mt-7 h-16 w-auto" />
          <p className="!mt-3 text-base"><b>Shubham Datarkar</b><br />Founder</p>
        </div>
      </div>
    </section>
  );
}

function Compare({ intl, founding }) {
  const matrix = intl ? PLAN_MATRIX_USD : founding ? PLAN_MATRIX_FOUNDING : PLAN_MATRIX;
  const columns = PLAN_COLUMNS;
  const monthly = matrix[0].rows.find(row => row.label === "Monthly price");
  return (
    <section id="features" aria-labelledby="features-title" className="scroll-mt-20 px-5 pb-20 pt-16 sm:px-8 lg:pt-24">
      <div className="mx-auto max-w-[1040px]">
        <div className="plan-compare" style={{ "--plans": columns.length }}>
          <div className="compare-grid compare-head">
            <div>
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
  "Gateway fee & TDS/TCS on products, courses & memberships": "Gateway fees & TDS/TCS",
  "Confirmations & cancellation notices (email + WhatsApp)": "Booking & cancellation alerts",
  "Creator Intelligence — forecast, win-back, audience, demand, cohorts, moves": "Creator Intelligence",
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
    <details className="compare-group">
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
