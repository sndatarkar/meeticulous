import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "framer-motion";
import { FOUNDING_PRICE_LINE, PREMIUM_PLAN, STARTER_COMMISSION_PCT } from "../../data/plans";
import "./homeSections.css";

/* Homepage panel before pricing (founder, 2026-12-24): one path that splits into Starter
   and Pro. It plays by itself, one route after another, until someone picks a line. */

const inr = (n) => `₹${n.toLocaleString("en-IN")}`;
const PRO_YEAR = inr(PREMIUM_PLAN.yearly);
// Same rounding as the pricing copy in Home.jsx: past this, yearly Pro beats Starter's commission.
const BREAK_EVEN = inr(Math.floor(PREMIUM_PLAN.yearly / 12 / (STARTER_COMMISSION_PCT / 100) / 10) * 10);
const STEP_MS = 3600;

const ROUTES = {
  start: "M84 230H300",
  pro: "M84 230H300C390 232 430 262 500 318",
  stay: "M84 230H300C390 228 430 198 500 142",
};

export const OPTIONS = [
  { key: "start", title: "No monthly fee", body: `Starter takes ${STARTER_COMMISSION_PCT}% of an appointment, only when you get paid.` },
  { key: "pro", title: "Go Pro when it's cheaper", body: `${PRO_YEAR} a year, 0% of your appointments. Past about ${BREAK_EVEN} a month in bookings, yearly Pro costs less.` },
  { key: "stay", title: "Leave whenever you want", body: "No contract. Stop Pro and you go back to Starter. Your page, clients and bookings stay." },
];

export default function FreeOrPro() {
  const ref = useRef(null);
  const inView = useInView(ref, { amount: 0.35 });
  const reduce = useReducedMotion();
  const [on, setOn] = useState("start");
  const [picked, setPicked] = useState(false); // someone chose a line: stop playing by itself

  useEffect(() => {
    if (!inView || picked || reduce) return undefined;
    const id = setInterval(() => {
      setOn((k) => OPTIONS[(OPTIONS.findIndex((o) => o.key === k) + 1) % OPTIONS.length].key);
    }, STEP_MS);
    return () => clearInterval(id);
  }, [inView, picked, reduce]);

  const dim = (...keys) => `fop-dim ${keys.includes(on) ? "is-on" : ""}`;

  return (
    <section ref={ref} id="free-or-pro" className="px-3 pt-10 sm:px-5 lg:px-8 lg:pt-14">
      <div className="mx-auto grid max-w-7xl overflow-hidden rounded-3xl bg-maroon text-white lg:grid-cols-[5fr_7fr]">
        <div className="p-7 sm:p-10 lg:p-14">
          <h2 className="text-4xl font-extrabold leading-tight text-white sm:text-5xl">Start free. Stay free, or go Pro.</h2>
          <ul className="mt-7">
            {OPTIONS.map((o) => (
              <li key={o.key} className="border-t border-[var(--border-on-brand)] first:border-t-0">
                <button type="button" aria-pressed={on === o.key} onClick={() => { setOn(o.key); setPicked(true); }} className="block w-full py-5 text-left">
                  <span className="flex items-center gap-3 text-[17px] font-semibold text-white">
                    <span aria-hidden="true" className={`h-2.5 w-2.5 flex-none rounded-full border-2 border-pink transition-colors duration-200 ${on === o.key ? "bg-pink" : ""}`} />
                    {o.title}
                  </span>
                  <span className="mt-1 block pl-[22px] text-[15px] leading-relaxed text-blush">{o.body}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm leading-relaxed text-blush">{FOUNDING_PRICE_LINE} Gateway charges and taxes are separate on both plans.</p>
        </div>

        <div className="fop-map grid min-h-[300px] place-items-center bg-maroon-dark">
          <svg viewBox="0 0 620 460" role="img" aria-label="Start free, then decide: stay on Starter or go Pro" className="h-full max-h-[600px] w-full">
            <path className={dim("pro")} d="M300 230C420 236 500 290 620 430V250C500 246 400 232 300 230Z" fill="var(--mt-rose)" />
            <path className={dim("stay")} d="M300 230C420 224 500 170 620 30V210C500 214 400 228 300 230Z" fill="var(--maroon-500)" />
            {Object.values(ROUTES).map((d) => <path key={d} d={d} fill="none" stroke="var(--mt-pink)" strokeWidth="3" strokeLinecap="round" opacity=".35" />)}
            <path className="fop-flow" d={ROUTES[on]} fill="none" stroke="var(--mt-pink)" strokeWidth="6" strokeLinecap="round" />

            <g className={dim("start", "pro", "stay")}>
              <circle cx="84" cy="230" r="15" fill="var(--mt-pink)" />
              <circle cx="300" cy="230" r="24" fill="var(--mt-maroon)" stroke="var(--mt-pink)" strokeWidth="4" />
            </g>
            {[["stay", 142], ["pro", 318]].map(([k, y]) => (
              <g key={k} className={dim(k)}>
                {on === k && <circle className="fop-ring" cx="500" cy={y} r="17" fill="none" stroke="var(--mt-white)" strokeWidth="3" style={{ animationDelay: "1.4s" }} />}
                <circle cx="500" cy={y} r="17" fill="var(--mt-white)" />
              </g>
            ))}
            {/* New element per route, so its trip starts from the beginning each time. */}
            <circle key={on} className="fop-token" r="10" fill="var(--mt-white)" stroke="var(--mt-maroon)" strokeWidth="4" style={{ offsetPath: `path("${ROUTES[on]}")` }} />

            <g fill="var(--mt-white)" fontSize="18" fontWeight="600">
              <text className={dim("start")} x="60" y="284">Start free</text>
              <text x="300" y="292" textAnchor="middle">You decide</text>
              <text className={dim("stay")} x="474" y="98" textAnchor="end">Stay on Starter</text>
              <text className={dim("pro")} x="474" y="362" textAnchor="end">Go Pro</text>
            </g>
            <g fill="var(--mt-blush)" fontSize="15">
              <text className={dim("start")} x="60" y="308">₹0 a month</text>
              <text className={dim("stay")} x="474" y="121" textAnchor="end">{STARTER_COMMISSION_PCT}% when you're paid</text>
              <text className={dim("pro")} x="474" y="386" textAnchor="end">{PRO_YEAR} a year, 0%</text>
            </g>
          </svg>
        </div>
      </div>
    </section>
  );
}
