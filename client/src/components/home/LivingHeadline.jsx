import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import CycleWord from "./CycleWord";

/* The build's prerender browser (Puppeteer) sets navigator.webdriver. It must save the
   first item of every word, so nothing changes by itself there. */
const isAutomated = () => typeof navigator !== "undefined" && navigator.webdriver === true;

/* The homepage headline: "For [who] who hate asking for [ask] and sending [send]."
   The bracketed words change, each on its own timer and each with a small round picture. Copy
   and timings come from HOME_CONTENT in Home.jsx. The first item of each list reads as the
   full headline: it is what gets prerendered and what the heading is called for screen readers.

   It changes by itself until someone taps a word or starts on the link box (`stopped`). A tap
   changes that word only and holds the other two. It waits while hovered, focused, off-screen
   or in a hidden tab. Under reduced motion it only changes on tap. */

/* Index of the item on show, moved on every `ms` while `running`, and a function to move it. */
function useWord(items, ms, running) {
  const [i, setI] = useState(0);
  const next = () => setI((n) => (n + 1) % items.length);
  useEffect(() => {
    if (!running) return undefined;
    const t = setInterval(() => setI((n) => (n + 1) % items.length), ms);
    return () => clearInterval(t);
  }, [running, ms, items.length]);
  // Fetch the next three pictures now and hold on to them, so a word never changes to an
  // empty disc: a held picture is reused as is, without asking the server again.
  const held = useRef(new Map());
  useEffect(() => {
    for (let n = 1; n <= 3; n += 1) {
      const { face, icon } = items[(i + n) % items.length];
      const src = face || icon;
      if (!held.current.has(src)) {
        const img = new Image();
        img.src = src;
        held.current.set(src, img);
      }
    }
  }, [i, items]);
  return [items[i], next];
}

export default function LivingHeadline({ whos, asks, sends, whoMs, askMs, sendMs, stopped = false }) {
  const reduce = useReducedMotion();
  const root = useRef(null);
  const [tapped, setTapped] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const [tabHidden, setTabHidden] = useState(false);

  useEffect(() => {
    const onVisibility = () => setTabHidden(document.hidden);
    onVisibility();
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
  }, []);

  const running = !(stopped || tapped || reduce || hovered || focused || !onScreen || tabHidden || isAutomated());
  const [who, nextWho] = useWord(whos, whoMs, running);
  const [ask, nextAsk] = useWord(asks, askMs, running);
  const [send, nextSend] = useWord(sends, sendMs, running);
  const tap = (next) => () => { setTapped(true); next(); };

  return (
    <span
      ref={root}
      className="living-headline"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      {/* Five rows on phones and beside the mascot, four where there is room (index.css). Never mid-row. */}
      For <CycleWord item={who} hint="Show the next profession" onNext={tap(nextWho)} />{" "}
      <br />
      who hate asking for <br />
      <CycleWord item={ask} hint="Show another thing you never have to ask for" onNext={tap(nextAsk)} />{" "}
      <br className="in-five" />
      and <br className="in-four" />
      sending <br className="in-five" />
      <CycleWord item={send} hint="Show another thing you never have to send" onNext={tap(nextSend)} />.
    </span>
  );
}

/** The headline at rest, for the h1's aria-label. */
export const headlineText = ({ whos, asks, sends }) =>
  `For ${whos[0].label} who hate asking for ${asks[0].label} and sending ${sends[0].label}.`;
