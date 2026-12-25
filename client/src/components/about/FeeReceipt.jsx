import { useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { CALC_PLANS, computeMorBreakdown, TDS_RATE } from "../../lib/morPricing";
import { PLATFORM_FEE_LABEL, PRICES } from "../../data/plans";
import AllInNote from "../pricing/AllInNote";
import { receipt } from "./aboutContent";
import useGsapReveal from "./useGsapReveal";

// One booking, itemised: slide the price, switch the plan, and the taped receipt shows what
// each party takes. Every figure comes from lib/morPricing.js (the mirror of the server's
// pricing that /earnings-calculator uses). Display only: never type a rate in here.

const money = (n) => `₹${Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const less = (n) => (n > 0 ? `− ${money(n)}` : money(0));
const pct = (rate) => `${Number((rate * 100).toFixed(2))}%`;

const PRICE = { min: 300, max: 10000, step: 100, start: 2000 };

function Line({ label, value }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="text-sm text-ink/75">{label}</dt>
      <dd className="whitespace-nowrap text-sm font-medium tabular-nums text-ink">{value}</dd>
    </div>
  );
}

export default function FeeReceipt() {
  const root = useRef(null);
  const id = useId();
  const [price, setPrice] = useState(PRICE.start);
  const [planKey, setPlanKey] = useState(CALC_PLANS[0].key);
  const plan = CALC_PLANS.find((p) => p.key === planKey);
  const bill = computeMorBreakdown({ targetEarning: price, ...plan.charge });
  useGsapReveal(root);

  return (
    <section ref={root} className="px-5 py-16 sm:px-8 lg:py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-20">
        <div>
          <h2 className="js-head text-balance font-display text-4xl font-extrabold sm:text-5xl">{receipt.heading}</h2>
          <p className="mt-5 text-lg leading-relaxed text-ink/70">{receipt.sub}</p>

          <fieldset className="mt-9">
            <legend className="text-sm font-semibold text-ink">Your plan</legend>
            <div className="mt-3 flex gap-6">
              {CALC_PLANS.map((p) => (
                <label key={p.key} className="mt-check mt-check--radio min-h-[44px] !items-center">
                  <input type="radio" name={`${id}-plan`} value={p.key} checked={p.key === planKey} onChange={() => setPlanKey(p.key)} />
                  <span className="mt-check__box" aria-hidden="true" />
                  <span>{p.name}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <label htmlFor={`${id}-price`} className="mt-6 flex items-baseline justify-between gap-4 text-sm font-semibold text-ink">
            Price of one session
            <span className="font-display text-2xl font-extrabold tabular-nums">₹{price.toLocaleString("en-IN")}</span>
          </label>
          <input
            id={`${id}-price`}
            type="range"
            min={PRICE.min}
            max={PRICE.max}
            step={PRICE.step}
            value={price}
            onChange={(e) => setPrice(Number(e.target.value))}
            aria-valuetext={`₹${price.toLocaleString("en-IN")}`}
            className="mt-3 h-11 w-full cursor-pointer"
            style={{ accentColor: "var(--mt-maroon)" }}
          />

          <div className="mt-6 flex flex-wrap gap-x-8 gap-y-3">
            {receipt.links.map((l) => (
              <Link key={l.to} to={l.to} className="group inline-flex items-center gap-1.5 text-base font-semibold text-primary-cta hover:no-underline">
                {l.label}
                <ArrowRight size={18} className="transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </div>

        <div className="js-item">
          <div className="relative mx-auto max-w-md rounded-xl border border-neutral-200 bg-white px-6 pb-6 pt-10 sm:px-8 lg:rotate-[1.5deg]">
            <span aria-hidden="true" className="absolute -top-3 left-1/2 h-7 w-24 -translate-x-1/2 -rotate-2 bg-blush" />
            <h3 className="font-heading text-lg font-bold text-ink">One paid session on {plan.name}</h3>
            <dl className="mt-4 divide-y divide-dashed divide-ink/15">
              <Line label="Your price" value={money(bill.targetEarning)} />
              <Line label={<>Our commission ({pct(plan.charge.commissionRate)}){plan.charge.allIn && <AllInNote />}</>} value={less(bill.commission)} />
              <Line label={plan.charge.allIn ? "Payment charge and GST" : `Payment charge, ${PRICES.gatewayFull}`} value={plan.charge.allIn ? "Included" : less(bill.pgCharge)} />
              <Line label={`TDS, deposited in your PAN (${pct(TDS_RATE)})`} value={plan.charge.allIn ? "Included" : less(bill.tds)} />
              <div className="flex items-baseline justify-between gap-4 pt-4">
                <dt className="text-base font-semibold text-ink">You receive</dt>
                <dd className="font-display text-3xl font-extrabold tabular-nums text-maroon" aria-live="polite">{money(bill.hostConsideration)}</dd>
              </div>
            </dl>
            <p className="mt-5 text-sm leading-relaxed text-ink/75">
              Your client pays {money(bill.guestTotal)}{bill.bookingCharge > 0 ? `, which includes our ₹${bill.bookingCharge} ${PLATFORM_FEE_LABEL}` : ""}.
              {plan.monthly > 0 ? ` ${plan.name} itself is ₹${plan.monthly} a month.` : ""}
            </p>
            <p className="mt-3 text-xs leading-relaxed text-ink/70">{receipt.note}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
