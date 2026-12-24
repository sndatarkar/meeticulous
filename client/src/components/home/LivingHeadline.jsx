import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import CycleWord from "./CycleWord";

/* The build's prerender browser (Puppeteer) sets navigator.webdriver. It must save the
   first item of every word, so nothing changes by itself there. */
const isAutomated = () => typeof navigator !== "undefined" && navigator.webdriver === true;

/* The homepage headline: "For [who] who hate asking for [ask] and sending [send]."
   The bracketed words change; each has a small round picture. Who and send are one pair and always change together;
   ask has its own timer. Copy and timings come from HOME_CONTENT in Home.jsx. The first
   item of each list reads as the full headline: it is what gets prerendered and what the
   heading is called for screen readers.

   It changes by itself until someone taps a word or starts on the link box (`stopped`).
   It waits while hovered, focused, off-screen or in a hidden tab. Under reduced motion
   it only changes on tap. */
export default function LivingHeadline({ pairs, asks, pairMs, askMs, stopped = false }) {
  const reduce = useReducedMotion();
  const root = useRef(null);
  const [pair, setPair] = useState(0);
  const [ask, setAsk] = useState(0);
  const [tapped, setTapped] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const [tabHidden, setTabHidden] = useState(false);

  useEffect(() => {
    const onVisibility = () => setTabHidden(document.hidden);
    onVisibility();
    // Fetch the next pictures now, so a word never changes to an empty circle.
    [...pairs.flatMap((p) => [p.who, p.send]), ...asks].forEach((item) => { new Image().src = item.face || item.logo; });
    document.addEventListener("visibilitychange", onVisibility);
    const hero = root.current.closest("section") || root.current;
    const io = typeof IntersectionObserver === "undefined"
      ? null
      : new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting));
    io?.observe(hero);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      io?.disconnect();
    };
  }, [pairs, asks]);

  const nextPair = () => setPair((i) => (i + 1) % pairs.length);
  const nextAsk = () => setAsk((i) => (i + 1) % asks.length);
  const tap = (next) => () => { setTapped(true); next(); };

  const running = !(stopped || tapped || reduce || hovered || focused || !onScreen || tabHidden || isAutomated());
  useEffect(() => {
    if (!running) return undefined;
    const a = setInterval(() => setPair((i) => (i + 1) % pairs.length), pairMs);
    const b = setInterval(() => setAsk((i) => (i + 1) % asks.length), askMs);
    return () => { clearInterval(a); clearInterval(b); };
  }, [running, pairs.length, asks.length, pairMs, askMs]);

  const { who, send } = pairs[pair];
  const nextWho = tap(nextPair);
  return (
    <span
      ref={root}
      className="living-headline"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      {/* Rows break at different places on phones and on wider screens. Never mid-row. */}
      For <CycleWord item={who} hint="Show the next profession" onNext={nextWho} />{" "}
      <br className="sm:hidden" />
      who hate <br className="hidden sm:inline" />
      asking for <br className="sm:hidden" />
      <CycleWord item={asks[ask]} hint="Show another thing you never have to ask for" onNext={tap(nextAsk)} />{" "}
      <br className="hidden sm:inline" />
      and sending <br className="sm:hidden" />
      <CycleWord item={send} hint="Show the next profession and what it never has to send" onNext={nextWho} />.
    </span>
  );
}

/** The headline at rest, for the h1's aria-label. */
export const headlineText = ({ pairs, asks }) =>
  `For ${pairs[0].who.label} who hate asking for ${asks[0].label} and sending ${pairs[0].send.label}.`;
