import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import Reveal from "./Reveal";
import "./homeSections.css";

/* Homepage "how it works" (founder, 2026-12-24): the heading stays put on the left while
   numbered steps scroll past, a line fills beside them, and each step shows itself in a
   small looping drawing. Every step is a shipped capability. */

const Box = (p) => <rect fill="var(--mt-white)" {...p} />;
const Label = ({ on, bold, ...p }) => (
  <text textAnchor="middle" fontSize="14" fontWeight={bold ? 600 : 500} fill={on ? "var(--mt-white)" : "var(--mt-ink)"} {...p} />
);
const LINE = { fill: "none", stroke: "var(--mt-rose)", strokeWidth: 2.5, strokeLinecap: "round" };

const SLOTS = ["09:30", "11:00", "12:30", "14:00", "15:30", "17:00"].map((t, i) => ({ t, x: 114 + (i % 3) * 114, y: i < 3 ? 76 : 136 }));

const BookArt = (
  <>
    <Box x="90" y="24" width="380" height="182" rx="24" />
    <Label x="146" y="58" bold>Tuesday</Label>
    {SLOTS.map(({ t, x, y }) => (
      <g key={t}>
        <rect x={x} y={y} width="104" height="48" rx="14" fill="var(--status-open)" stroke="var(--status-open-line)" strokeWidth="1.5" />
        <Label x={x + 52} y={y + 29}>{t}</Label>
      </g>
    ))}
    <g className="hs-pick">
      <rect x="228" y="76" width="104" height="48" rx="14" fill="var(--mt-maroon)" />
      <Label x="280" y="105" on>11:00</Label>
      <circle cx="320" cy="88" r="4" fill="var(--mt-pink)" />
    </g>
    <path className="hs-cursor" d="M300 108l6 24 6-9 10-3z" fill="var(--mt-ink)" stroke="var(--mt-white)" strokeWidth="2" strokeLinejoin="round" />
  </>
);

const PayArt = (
  <>
    <path {...LINE} d="M174 104H386" />
    <Box x="62" y="66" width="112" height="76" rx="20" /><Label x="118" y="109">Client</Label>
    <rect x="386" y="66" width="112" height="76" rx="20" fill="var(--mt-maroon)" /><Label x="442" y="109" on>You</Label>
    <g className="hs-coin"><circle cx="174" cy="104" r="17" fill="var(--mt-pink)" /><Label x="174" y="109" bold>₹</Label></g>
    <g className="hs-paid"><Box x="196" y="158" width="168" height="42" rx="21" /><Label x="280" y="184" bold>Paid ₹1,200</Label></g>
  </>
);

const ConfirmArt = (
  <>
    {["M190 115C260 115 250 48 330 48", "M190 115H330", "M190 115C260 115 250 182 330 182"].map((d) => (
      <path key={d} className="hs-draw" pathLength="1" {...LINE} d={d} />
    ))}
    <rect x="50" y="86" width="140" height="58" rx="20" fill="var(--mt-maroon)" />
    <Label x="112" y="120" on>Booked</Label><circle cx="170" cy="115" r="5" fill="var(--mt-pink)" />
    {["Client confirmed", "Google Calendar", "Meet link"].map((t, i) => (
      <g key={t} className="hs-leaf"><Box x="330" y={25 + i * 67} width="182" height="46" rx="16" /><Label x="421" y={53 + i * 67}>{t}</Label></g>
    ))}
  </>
);

const RemindArt = (
  <>
    <path {...LINE} d="M70 150H490" />
    {[180, 330].map((x) => <circle key={x} cx={x} cy="150" r="9" fill="var(--mt-white)" stroke="var(--mt-rose)" strokeWidth="2.5" />)}
    <circle cx="490" cy="150" r="14" fill="var(--mt-maroon)" />
    <Label x="70" y="188">Booked</Label><Label x="490" y="188">Session</Label>
    {[["hs-day", 180, "24 hours before"], ["hs-hour", 330, "1 hour before"]].map(([c, x, t]) => (
      <g key={c} className={c}><Box x={x - 68} y="60" width="136" height="58" rx="16" /><Label x={x} y="84" bold>Reminder</Label><Label x={x} y="105">{t}</Label></g>
    ))}
    <circle className="hs-run" cx="70" cy="150" r="8" fill="var(--mt-pink)" stroke="var(--mt-maroon)" strokeWidth="2" />
  </>
);

export const HOW_STEPS = [
  { title: "They book", body: "A client taps your link and picks a slot. Only the times you're free show up.", art: BookArt, alt: "A client picks the 11:00 slot" },
  { title: "They pay", body: "UPI, card or netbanking through Razorpay, before the slot is confirmed.", art: PayArt, alt: "₹1,200 moves from the client to you" },
  { title: "You both know", body: "Instant confirmation for both of you, on your Google Calendar with a Meet link.", art: ConfirmArt, alt: "One booking confirms the client, fills your calendar and adds a Meet link" },
  { title: "They turn up", body: "WhatsApp and email reminders go out on their own. You never have to chase.", art: RemindArt, alt: "Reminders go out 24 hours and 1 hour before the session" },
];

export default function HowSteps({ title, accent, sub, onStart, loading }) {
  const list = useRef(null);
  const fill = useRef(null);
  const [reached, setReached] = useState(0); // how many step numbers are filled in

  useEffect(() => {
    const el = list.current;
    const items = [...el.querySelectorAll("[data-step]")];
    // Loops play only while their drawing is on screen.
    const io = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(
      (es) => es.forEach((e) => e.target.classList.toggle("is-live", e.isIntersecting)),
      { threshold: 0.3 },
    );
    el.querySelectorAll(".hs-art").forEach((a) => io?.observe(a));
    const onScroll = () => {
      const r = el.getBoundingClientRect();
      const line = window.innerHeight * 0.6;
      const done = r.height ? Math.min(1, Math.max(0, (line - r.top) / r.height)) : 0;
      if (fill.current) fill.current.style.transform = `scaleY(${done})`;
      setReached(items.filter((s) => s.getBoundingClientRect().top < line).length);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      io?.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[5fr_7fr] lg:gap-20">
      <div className="lg:sticky lg:top-28 lg:self-start">
        <Reveal as="h2" delay={0.05} className="isolate text-balance text-4xl font-extrabold leading-tight text-maroon sm:text-5xl">
          {title} {accent}
        </Reveal>
        <Reveal as="p" delay={0.1} className="mt-5 max-w-md text-base leading-relaxed text-muted sm:text-lg">{sub}</Reveal>
        <Reveal delay={0.15} className="mt-8">
          <button type="button" onClick={onStart} disabled={loading} className="mt-btn">
            {loading ? "Opening Google…" : "Get Started - Free"} <ArrowRight size={16} />
          </button>
        </Reveal>
      </div>

      <div ref={list} className="relative pl-6 sm:pl-12">
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px] rounded-full bg-blush" />
        <span ref={fill} aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px] origin-top rounded-full bg-maroon" style={{ transform: "scaleY(0)" }} />
        <ol>
          {HOW_STEPS.map((s, i) => (
            <li key={s.title} data-step className="border-t border-ink/10 py-12 first:border-t-0 first:pt-0 last:pb-0">
              <div className="grid grid-cols-[56px_1fr] gap-x-4 sm:grid-cols-[76px_1fr]">
                <span
                  aria-hidden="true"
                  className={`font-display text-[2.6rem] font-extrabold leading-none tracking-tight transition-colors duration-300 sm:text-[3.3rem] ${i < reached ? "text-maroon" : "text-transparent [-webkit-text-stroke:1.5px_var(--neutral-400)]"}`}
                >
                  0{i + 1}
                </span>
                <div>
                  <h3 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-[1.7rem]">{s.title}</h3>
                  <p className="mt-2 leading-relaxed text-muted">{s.body}</p>
                </div>
              </div>
              <div className="hs-art mt-6 grid h-[200px] place-items-center overflow-hidden rounded-xl bg-canvas sm:h-[230px]">
                <svg viewBox="0 0 560 230" role="img" aria-label={s.alt} className="h-full w-full max-w-[560px]">{s.art}</svg>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
