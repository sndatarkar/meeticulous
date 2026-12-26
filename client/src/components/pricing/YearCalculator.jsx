import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { animate, useInView, useReducedMotion } from "framer-motion";
import { ArrowRight, Minus, Plus } from "lucide-react";
import { BillingSwitch, OdometerPrice } from "../home/BlogSeoPricing";
import { PRICES, aboutRupees, breakEvenFor, proPriceNow } from "../../data/plans";
import { CALC_PLANS, computeMorBreakdown } from "../../lib/morPricing";
import { yearRace } from "../../lib/earningsCalc";
import "./yearCalculator.css";

// "Which plan costs you less?" as a race over one year: what each plan has cost you by
// each month. Starter climbs with every booking, yearly Pro is paid once and stays flat,
// so the chart shows when Pro pays for itself, or that it doesn't.
const ROUTE_START = "/become-a-host";
const inr = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const pct = (rate) => `${Math.round(rate * 100)}%`;
const [STARTER, PRO] = CALC_PLANS;

const priceStep = (v) => (v < 1000 ? 100 : v < 5000 ? 500 : 1000);
const countStep = (v) => (v < 10 ? 1 : v < 50 ? 5 : 10);

// Three to five round gridlines, the last one just above `max`.
export function ticksFor(max) {
  const raw = Math.max(max, 1) / 4;
  const unit = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].find((n) => n * unit >= raw) * unit;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, n) => n * step);
}
const short = (n) => (n >= 100000 ? `₹${n / 100000}L` : inr(n));

// Runs a list of numbers from where they are to where they should be.
function useGlide(target) {
  const reduce = useReducedMotion();
  const [now, setNow] = useState(target);
  const last = useRef(target);
  const key = target.join();
  useEffect(() => {
    const from = last.current;
    const to = key.split(",").map(Number);
    if (reduce) { last.current = to; setNow(to); return undefined; }
    const run = animate(0, 1, {
      duration: 0.28,
      ease: [0.2, 0.8, 0.2, 1],
      onUpdate: (t) => { last.current = to.map((v, i) => from[i] + (v - from[i]) * t); setNow(last.current); },
    });
    return () => run.stop();
  }, [key, reduce]);
  return now;
}

// The money as sessions: one calendar slot for each one you'd have to run to earn it.
const SLOTS = 24;
function Sessions({ count }) {
  return (
    <div className="calc-slots">
      <p>That&apos;s what you charge for {count.toLocaleString("en-IN")}{"\u00a0"}{count === 1 ? "session" : "sessions"}.</p>
      <div aria-hidden="true">
        {Array.from({ length: Math.min(count, SLOTS) }, (_, i) => <i key={i} />)}
        {count > SLOTS && <span>+{(count - SLOTS).toLocaleString("en-IN")}</span>}
      </div>
    </div>
  );
}

/* A number you can type or step, set inside a sentence. */
function Dial({ label, value, onChange, step, max, prefix = "" }) {
  const set = (n) => onChange(Math.min(max, Math.max(0, n)));
  const down = step(Math.max(0, value - 1));
  return (
    <span className="dial">
      <button type="button" aria-label={`Less: ${label}`} disabled={value === 0} onClick={() => set(Math.ceil(value / down) * down - down)}>
        <Minus size={20} aria-hidden="true" />
      </button>
      <input
        aria-label={label}
        inputMode="numeric"
        value={`${prefix}${value.toLocaleString("en-IN")}`}
        style={{ width: `${`${prefix}${value.toLocaleString("en-IN")}`.length * 0.64 + 0.3}em` }}
        onChange={(e) => set(Number(e.target.value.replace(/\D/g, "")) || 0)}
      />
      <button type="button" aria-label={`More: ${label}`} disabled={value >= max} onClick={() => set(Math.floor(value / step(value)) * step(value) + step(value))}>
        <Plus size={20} aria-hidden="true" />
      </button>
    </span>
  );
}

function RaceChart({ race }) {
  const { starterAt, proAt, crossesAt } = race;
  const [month, setMonth] = useState(null);
  const box = useRef(null);
  const seen = useInView(box, { once: true, amount: 0.35 });
  const ticks = ticksFor(Math.max(starterAt(12), proAt(12)));
  const [starterEnd, proStart, proEnd, top] = useGlide([starterAt(12), proAt(0), proAt(12), ticks[ticks.length - 1]]);

  const y = (v) => 100 - (v / top) * 100;
  const starterY = (m) => y((starterEnd * m) / 12);
  const proY = (m) => y(proStart + ((proEnd - proStart) * m) / 12);
  const x = (m) => (m / 12) * 100;
  const slope = starterEnd - proEnd + proStart;
  const meet = slope > 0 ? (proStart / slope) * 12 : 12;
  const wedge = meet < 12 && `${x(meet)},${starterY(meet)} 100,${starterY(12)} 100,${proY(12)}`;
  const m = month ?? 12;
  const at = (posX, posY) => ({ left: `${posX}%`, top: `${posY}%` });
  // The flag on the crossing point stands clear of Starter's line: high enough to pass over
  // it when the words run right, just above the point when they run left.
  const late = crossesAt > 6;
  const flagY = crossesAt > 0 ? (late ? starterY(crossesAt) - 14 : Math.max(8, starterY(Math.min(12, crossesAt + 4)))) : 0;
  // End labels sit on their own line unless the two lines finish close together.
  const apart = Math.abs(starterY(12) - proY(12)) > 16;

  const follow = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setMonth(Math.min(12, Math.max(1, Math.round(((e.clientX - r.left) / r.width) * 12))));
  };

  return (
    <div className="race" ref={box} data-seen={seen}>
      <div className="race-plot">
        {ticks.map((t) => (
          <span key={t} className="race-grid" style={{ top: `${y(t)}%` }}><i>{short(t)}</i></span>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {wedge && <polygon points={wedge} />}
          <line className="race-pro" x1="0" x2="100" y1={proY(0)} y2={proY(12)} />
          <line className="race-starter" x1="0" x2="100" y1={starterY(0)} y2={starterY(12)} />
        </svg>
        {wedge && starterY(9) < proY(9) - 18 && (
          <span className="race-note" style={at(x(9.2), (starterY(9.2) + proY(9.2)) / 2)}>You skip this<br />on Pro</span>
        )}
        {crossesAt > 0 && month === null && (
          <span className="race-meet" data-late={late} style={{ ...at(x(crossesAt), flagY), height: `${starterY(crossesAt) - flagY}%` }}>
            <i /><b>Pro has paid for itself</b>
          </span>
        )}
        {month !== null && <span className="race-hair" style={{ left: `${x(month)}%` }} />}
        <i className="race-dot race-dot--pro" style={at(x(m), proY(m))} />
        <i className="race-dot race-dot--starter" style={at(x(m), starterY(m))} />
        {month === null && apart && (
          <>
            <span className="race-end" style={at(100, starterY(12))}><b>{inr(starterAt(12))}</b> Starter</span>
            <span className="race-end" style={at(100, proY(12))}><b>{inr(proAt(12))}</b> Pro</span>
          </>
        )}
        {month !== null && (
          <span className={`race-tip ${month > 6 ? "race-tip--left" : ""}`} style={{ left: `${x(month)}%` }}>
            <small>After {month} {month === 1 ? "month" : "months"}</small>
            <span><i className="key key--starter" /><b>{inr(starterAt(month))}</b> Starter</span>
            <span><i className="key key--pro" /><b>{inr(proAt(month))}</b> Pro</span>
          </span>
        )}
        {/* A real range input over the plot: arrow keys, touch and screen readers for free. */}
        <input
          type="range" min="1" max="12" step="1" value={m}
          aria-label="Month of the year"
          aria-valuetext={`After ${m} months: Starter ${inr(starterAt(m))}, Pro ${inr(proAt(m))}`}
          onChange={(e) => setMonth(Number(e.target.value))}
          onPointerMove={follow}
          onPointerLeave={() => setMonth(null)}
          onBlur={() => setMonth(null)}
        />
      </div>
      <div className="race-months" aria-hidden="true">
        {["Today", "3 months", "6 months", "9 months", "1 year"].map((t) => <span key={t}>{t}</span>)}
      </div>
    </div>
  );
}

export default function YearCalculator({ founding }) {
  const [price, setPrice] = useState(1000);
  const [count, setCount] = useState(8);
  const [goods, setGoods] = useState(null); // null = "I don't sell goods"
  const [yearly, setYearly] = useState(true);
  const proPrice = proPriceNow(yearly, founding);
  const appointments = price * count;
  // Starter's commission already covers these; a Pro host pays them, so the race counts them.
  const proCharges = (price - computeMorBreakdown({ targetEarning: price, ...PRO.charge }).hostExact) * count;
  const race = yearRace({ appointments, goods: goods || 0, proPrice, yearly, proCharges });
  const { saves, crossesAt } = race;
  const proWins = saves > 0;
  const gap = Math.round(Math.abs(saves));
  const [soldAppointments, soldGoods] = [inr(appointments * 12), goods ? inr(goods * 12) : null];
  const sum = (plan) => [
    `${pct(plan.charge.commissionRate)} of ${soldAppointments} in appointments`,
    soldGoods && `${pct(plan.goodsRate)} of ${soldGoods} in products`,
  ].filter(Boolean).join(" + ");

  return (
    <section id="calculator" aria-labelledby="calc-title" className="scroll-mt-20 px-5 py-20 sm:px-8 lg:py-28">
      <div className="mx-auto max-w-[1140px]">
        <h2 id="calc-title" className="pricing-h2">Which plan costs you less?</h2>

        <p className="calc-say">
          I charge <Dial label="Price of one session" prefix="₹" value={price} onChange={setPrice} step={priceStep} max={50000} />{" "}
          and get <Dial label="Bookings a month" value={count} onChange={setCount} step={countStep} max={200} /> bookings a month
          {goods === null ? "." : (
            <>, and sell <Dial label="Products, courses and memberships a month" prefix="₹" value={goods} onChange={setGoods} step={priceStep} max={500000} /> of products, courses or memberships.</>
          )}
        </p>
        <button type="button" className="calc-goods" onClick={() => setGoods(goods === null ? 5000 : null)}>
          {goods === null ? <Plus size={20} aria-hidden="true" /> : <Minus size={20} aria-hidden="true" />}
          {goods === null ? "I also sell products, courses or memberships" : "I only take appointments"}
        </button>

        <div className="calc-board">
          <div className="calc-chart">
            <h3>What each plan has cost you, month by month</h3>
            <RaceChart race={race} />
            <dl>
              <div>
                <dt><i className="key key--starter" />Starter</dt>
                <dd><b>{inr(race.starterAt(12))}</b> a year</dd>
                <dd>{sum(STARTER)}</dd>
              </div>
              <div>
                <dt><i className="key key--pro" />Pro</dt>
                <dd><b>{inr(race.proAt(12))}</b> a year</dd>
                <dd>{yearly ? `${inr(proPrice)} plan` : `12 × ${inr(proPrice)} plan`} + {inr(proCharges * 12)} payment charge and TDS + {sum(PRO)}</dd>
              </div>
            </dl>
          </div>

          <div className="calc-win" data-winner={proWins ? "pro" : "starter"}>
            <img src="/pricing/rupy.webp" alt="" width="335" height="368" loading="lazy" />
            <div className="calc-win__top">
              <p>{proWins ? "Go Pro and pay" : saves < 0 ? "Stay on Starter and pay" : "Both plans cost you"}</p>
              <p className="calc-win__sum" data-long={gap > 99999}>
                <OdometerPrice value={saves === 0 ? Math.round(race.proAt(12)) : gap} currency="₹" locale="en-IN" />
              </p>
              <p>{saves === 0 ? "in a year." : "less in a year."}</p>
            </div>
            <p className="calc-win__why" aria-live="polite">
              {!proWins ? `On appointments alone, Pro starts to pay off at about ${aboutRupees(breakEvenFor(proPrice, yearly))} a month.`
                : crossesAt > 0 ? `Pro has paid for itself in month ${Math.ceil(crossesAt)}.`
                  : "Pro costs you less from the first month."}
            </p>
            {price > 0 && gap >= price && <Sessions count={Math.floor(gap / price)} />}
            <div className="calc-win__bill">
              <span>Pro at {inr(proPrice)} {yearly ? "a year" : "a month"}</span>
              <BillingSwitch yearly={yearly} onChange={setYearly} onBrand={proWins} />
            </div>
            <Link to={proWins ? `${ROUTE_START}?plan=premium` : ROUTE_START} className={`mt-btn mt-btn--l hover:no-underline ${proWins ? "mt-btn--onbrand" : ""}`}>
              {proWins ? "Start on Pro" : "Get your booking link"} <ArrowRight size={20} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <p className="calc-foot">
          Starter&apos;s {PRICES.starterCut} on appointments already covers the payment charge, GST, TDS and TCS. On Pro appointments you pay the payment charge ({PRICES.gateway}) and TDS ({PRICES.tds}), and both are counted here. Assumes your PAN is on file and you aren&apos;t GST-registered.
        </p>
      </div>
    </section>
  );
}
