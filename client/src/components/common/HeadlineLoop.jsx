import { motion, useReducedMotion } from "framer-motion";

/* A loose pink loop behind the foot of a headline's last words (founder design, 2026-12-24).
   It replaced the italic serif accent on public pages. At most two per page, each a different
   drawing, never on a screen that already shows the ee ribbon.

   Wrap the headline's last few words. The heading needs the `isolate` class, so the loop sits
   behind its letters and in front of its background. Size and weight are in em (see
   `.headline-loop` in index.css): the line is 80% as thick as the letters at every size. */
const DRAWINGS = {
  // wanders, then ends in one e
  e: "M10 44C60 14 110 20 150 42C176 56 214 62 214 36C214 12 176 14 180 40C186 70 270 60 330 36C380 16 430 30 470 48C510 62 560 34 556 14C552 -4 512 2 510 34C508 66 556 68 594 40",
  // the same hand, a shorter way round
  "e-short": "M12 34C54 66 118 62 166 40C222 14 284 14 334 38C392 66 470 56 508 28C526 12 512 -4 488 4C458 14 452 54 488 64C524 72 562 56 592 30",
  // starts in a knot and comes loose
  knot: "M126 2C62 -18 2 16 12 50C24 90 118 86 124 40C128 -2 50 -4 46 40C42 88 126 92 196 60C254 32 294 26 344 46C394 66 432 62 472 44C512 26 552 34 590 46",
};

/** `width` in em: a little wider than the words, so the ends show without leaving a phone's screen. */
export default function HeadlineLoop({ children, drawing = "e", width, className = "" }) {
  const reduce = useReducedMotion();
  return (
    <span className={`headline-loop headline-loop--${drawing} ${className}`} style={width ? { "--loop-w": width } : undefined}>
      {children}
      <svg viewBox="0 0 600 76" aria-hidden="true" focusable="false">
        <motion.path
          d={DRAWINGS[drawing]}
          initial={reduce ? false : { pathLength: 0, opacity: 0 }}
          whileInView={{ pathLength: 1, opacity: 1 }}
          viewport={{ once: true, amount: 0.6 }}
          transition={reduce ? { duration: 0 } : { pathLength: { duration: 1.2, ease: [0.45, 0.05, 0.25, 1], delay: 0.25 }, opacity: { duration: 0.01, delay: 0.25 } }}
        />
      </svg>
    </span>
  );
}
