import { motion, useReducedMotion } from "framer-motion";

/* A short marigold curve that flows behind the last three or four letters of a headline and
   runs off its end (founder design, 2026-12-24). It replaced the italic serif accent on
   public pages. No loops, no knot, and never as long as the word: that read as an underline.
   At most two per page, each a different drawing.

   Wrap the headline's LAST WORD only; the curve hangs from its right-hand end. The heading
   needs the `isolate` class, so the curve sits behind its letters and in front of its
   background. All sizes are in em (`.headline-flow` in index.css), so it scales with the type. */
const DRAWINGS = {
  wave: "M6 88C44 98 62 32 102 34C140 36 128 96 166 92C198 88 204 50 234 36",
  drift: "M4 92C40 92 58 60 84 50C120 36 136 70 160 78C188 88 212 66 234 34",
  swell: "M4 82C34 104 62 74 80 54C104 30 128 46 142 68C158 96 200 88 236 42",
};

export default function HeadlineFlow({ children, drawing = "wave" }) {
  const reduce = useReducedMotion();
  return (
    <span className="headline-flow">
      {children}
      <svg viewBox="0 0 240 110" aria-hidden="true" focusable="false">
        <motion.path
          d={DRAWINGS[drawing]}
          initial={reduce ? false : { pathLength: 0, opacity: 0 }}
          whileInView={{ pathLength: 1, opacity: 1 }}
          viewport={{ once: true, amount: 0.6 }}
          transition={reduce ? { duration: 0 } : { pathLength: { duration: 0.8, ease: [0.45, 0.05, 0.25, 1], delay: 0.25 }, opacity: { duration: 0.01, delay: 0.25 } }}
        />
      </svg>
    </span>
  );
}

/* For a headline that arrives as one string: the curve goes behind its last word. */
export function FlowLast({ text, drawing }) {
  const cut = text.lastIndexOf(" ") + 1;
  return <>{text.slice(0, cut)}<HeadlineFlow drawing={drawing}>{text.slice(cut)}</HeadlineFlow></>;
}
