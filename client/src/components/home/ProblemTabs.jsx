import { useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import ProblemGlyph from "./ProblemGlyph";
import { PRICES } from '../../data/plans.js';

/* The problem/feature cards as tabs: words on the left, a small product picture on the
   right (founder, 2026-12-24; used on /appointment-booking-software). Every panel stays in
   the HTML, so search engines still read all of them. Colours come from each card
   (`band` = dark ground, `pastel` = its light tint); `scene` names a picture below. */

const Slot = ({ children, state }) => (
  <span className={`relative grid min-h-[44px] place-items-center rounded-md border-[1.5px] text-sm font-medium ${
    state === "booked" ? "border-maroon bg-maroon text-white"
      : state === "busy" ? "border-[var(--slot-line)] bg-neutral-100 text-faint"
        : "border-[var(--status-open-line)] bg-[var(--status-open)] text-maroon"}`}
  >
    {children}
    {state === "booked" && <span aria-hidden="true" className="absolute right-2 top-2 h-[7px] w-[7px] rounded-full bg-pink" />}
  </span>
);
const Slots = ({ items }) => <div className="mt-3 grid grid-cols-3 gap-2">{items.map(([t, s]) => <Slot key={t} state={s}>{t}</Slot>)}</div>;
const Card = ({ children, row, className = "" }) => (
  <div className={`rounded-lg bg-white px-5 py-4 text-[15px] text-ink ${row ? "flex items-center justify-between gap-3" : ""} ${className}`}>{children}</div>
);
// `bg-current` picks up the panel's pastel text colour.
const Tint = ({ children }) => <div className="rounded-lg bg-current px-5 py-4 text-[15px]"><div className="flex items-center justify-between gap-3 text-ink">{children}</div></div>;
const Done = () => <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-success-bg text-success-fg"><Check size={18} /></span>;
const Meta = ({ children }) => <span className="block text-sm text-muted">{children}</span>;

const SCENES = {
  page: <><Card><b className="font-semibold">Strategy call</b><Meta>45 minutes, online</Meta><Slots items={[["10:00"], ["11:30", "booked"], ["13:00"], ["14:30"], ["16:00"], ["17:30"]]} /></Card><Tint><b className="font-semibold">₹1,200</b><span>Book and pay</span></Tint></>,
  pay: <><Card row><div><Meta>Payment received</Meta><b className="font-display text-3xl font-extrabold">₹1,200</b></div><Done /></Card><Tint><b className="font-semibold">Tuesday, 11:00</b><span>Slot confirmed</span></Tint></>,
  remind: <><Card row><div><b className="font-semibold">Your session is tomorrow</b><Meta>24 hours before</Meta></div><Done /></Card><Card row><div><b className="font-semibold">Starting in 1 hour</b><Meta>1 hour before</Meta></div><Done /></Card><Tint><b className="font-semibold">11:00, session</b><span>Already paid</span></Tint></>,
  ai: <><Tint><b className="font-semibold">Diet plan consultation</b><span>You type this</span></Tint><Card><b className="font-semibold">AI writes the rest</b><ul className="mt-2 space-y-1.5 text-muted">{["Description", "What's included", "Common questions"].map((t) => <li key={t} className="flex items-center gap-2"><Check size={16} className="text-success-fg" />{t}</li>)}</ul></Card></>,
  calendar: <><Card><b className="font-semibold">Your Google Calendar</b><Slots items={[["Dentist", "busy"], ["11:00"], ["Lunch", "busy"]]} /></Card><Tint><b className="font-semibold">Clients see</b><span>Only 11:00</span></Tint></>,
  clients: <><Card row><div><b className="font-semibold">Repeat client</b><Meta>4 sessions so far</Meta></div><Done /></Card><Tint><b className="font-semibold">Day 3</b><span>“Book your next session?”</span></Tint></>,
  hours: <Card><b className="font-semibold">Your week</b><ul className="mt-2 divide-y divide-ink/10">{[["Monday", "10:00 to 17:00"], ["Tuesday", "10:00 to 17:00"], ["Wednesday", "Day off"], ["Between sessions", "15 minutes"]].map(([d, h]) => <li key={d} className="flex justify-between gap-3 py-2"><span>{d}</span><span className="text-muted">{h}</span></li>)}</ul></Card>,
};

export default function ProblemTabs({ title, accent, sub, cards, prices }) {
  const id = useId();
  const [on, setOn] = useState(0);
  const refs = useRef([]);
  const onKeyDown = (e) => {
    const to = { ArrowRight: on + 1, ArrowLeft: on - 1, Home: 0, End: cards.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = (to + cards.length) % cards.length;
    setOn(next);
    refs.current[next]?.focus();
  };

  return (
    <section className="border-y border-black/5 bg-canvas px-5 py-20 sm:px-8 lg:py-28">
      <div className="mx-auto max-w-7xl">
        <div className="grid items-end gap-5 lg:grid-cols-2 lg:gap-16">
          <h2 className="isolate text-4xl font-extrabold leading-tight text-maroon sm:text-5xl">{title} {accent}</h2>
          <p className="text-base leading-relaxed text-muted sm:text-lg">{sub}</p>
        </div>

        {/* Phones: one row that slides. Wide screens: two rows of four. */}
        <div role="tablist" aria-label="What it does" onKeyDown={onKeyDown} className="-mx-5 mt-10 flex gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none] sm:-mx-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-4 lg:px-0 [&::-webkit-scrollbar]:hidden">
          {cards.map((c, i) => (
            <button
              key={c.title}
              ref={(el) => { refs.current[i] = el; }}
              type="button" role="tab" id={`${id}-t${i}`} aria-controls={`${id}-p${i}`}
              aria-selected={i === on} tabIndex={i === on ? 0 : -1}
              onClick={(e) => { setOn(i); e.currentTarget.scrollIntoView?.({ behavior: "smooth", block: "nearest", inline: "center" }); }}
              className={`flex min-h-[50px] flex-none items-center justify-center gap-2.5 whitespace-nowrap rounded-full border px-5 text-[15px] font-medium transition-colors duration-200 ${i === on ? `border-transparent text-white ${c.band}` : "border-ink/10 bg-white text-muted hover:bg-blush"}`}
            >
              <ProblemGlyph name={c.glyph} size={22} className={i === on ? c.pastel : "text-maroon"} />
              {c.tab || c.title}
            </button>
          ))}
        </div>

        {cards.map((c, i) => (
          <div key={c.title} role="tabpanel" id={`${id}-p${i}`} aria-labelledby={`${id}-t${i}`} hidden={i !== on} className="mt-4 overflow-hidden rounded-3xl border border-ink/10 bg-white">
            <div className="grid lg:min-h-[440px] lg:grid-cols-[5fr_7fr]">
              <div className="flex flex-col p-7 sm:p-10 lg:p-12">
                <h3 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-ink sm:text-[2.2rem]">{c.title}</h3>
                <ul className="my-7 space-y-3.5">
                  {c.fixes.map((f) => <li key={f} className="flex gap-3 leading-relaxed text-muted"><Check size={18} className="mt-1 flex-none text-maroon" />{f}</li>)}
                </ul>
                <Link to={c.link.to} className="group mt-auto inline-flex items-center gap-1.5 font-semibold text-maroon">
                  {c.link.label} <ArrowRight size={16} className="transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
              </div>
              {/* Illustration of the words beside it. */}
              <div aria-hidden="true" className={`grid min-h-[320px] place-items-center px-6 py-9 max-lg:order-first ${c.band} ${c.pastel}`}>
                <div className="w-full max-w-[400px] space-y-3">{c.scene === "prices" ? prices : SCENES[c.scene]}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export const PriceScene = ({ starterPct, proYear }) => (
  <>
    <Card row><div><b className="font-semibold">Starter</b><Meta>₹0 a month</Meta></div><b className="font-display text-3xl font-extrabold">{starterPct}%</b></Card>
    <Card row><div><b className="font-semibold">Pro</b><Meta>{proYear} a year</Meta></div><b className="font-display text-3xl font-extrabold">{PRICES.proCut}</b></Card>
    <Tint><span>Platform commission on appointments</span></Tint>
  </>
);
