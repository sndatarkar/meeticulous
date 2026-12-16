import { useEffect, useRef, useState } from "react";
import { DOODLES } from "./doodleArt";
import { playMascotSound, preloadMascotSounds } from "./mascotSound";
import "./doodleWordmark.css";

/* Footer signature: "Meeticulous" in chalky dry-brush letters on the dark
   footer, with four mascot images (client/public/home/footer1–4.webp) living on
   the letters and pastel doodles drifting down behind them.

   Behaviour
   - Letters stamp in one by one the first time the footer scrolls into view.
     Without JS / IntersectionObserver they simply show — the "armed" class
     that hides them is only added on mount.
   - Idle: creatures blink, bob, peck and peek.
   - Click (or Enter / Space on) a creature → its own short reaction + sound, and
     it says a line. Sound only ever plays on a click, never on hover or load.
   - Click a doodle → it pops and falls again from the top. Hover a letter → it
     jiggles.
   - prefers-reduced-motion: everything renders static (see the CSS); sound and
     the line still answer the click.
   The four creatures are real buttons. Everything else is decorative and
   aria-hidden; the real brand name and links live in Footer.jsx. */

const WORD = "Meeticulous";

// Which mascot image sits on which letter, where it sits (em, relative to the
// letter box) and what it says when clicked.
const CREW = {
  // M — wide cap; the mascot is as wide as the letter, centred on its box
  0: {
    key: "m1",
    name: "Blue axolotl",
    src: "/home/footer1.webp",
    dims: [180, 147],
    line: "Booked solid. Literally.",
    style: { left: "-0.02em", bottom: "0.72em", width: "0.95em" },
  },
  // second "e"
  2: {
    key: "m2",
    name: "Sleepy orange cat",
    src: "/home/footer2.webp",
    dims: [180, 133],
    line: "Wake me for the next booking.",
    style: { left: "-0.1em", bottom: "0.6em", width: "0.74em" },
  },
  // first "u"
  6: {
    key: "m3",
    name: "Green sprout",
    src: "/home/footer3.webp",
    dims: [180, 182],
    line: "Reminder sent. Beep boop.",
    style: { left: "-0.1em", bottom: "0.58em", width: "0.74em" },
  },
  // second "u"
  9: {
    key: "m4",
    name: "Purple star with a laptop",
    src: "/home/footer4.webp",
    dims: [180, 168],
    line: "Paid before class? Love it.",
    style: { left: "-0.1em", bottom: "0.58em", width: "0.74em" },
  },
};
// Drifting doodles: horizontal position (%), size (em), fall duration + delay (s).
const DRIFT = [
  { id: 1, kind: "star", x: 4, size: 0.16, dur: 15, delay: -2 },
  { id: 2, kind: "calendar", x: 14, size: 0.15, dur: 18, delay: -9 },
  { id: 3, kind: "heart", x: 23, size: 0.13, dur: 14, delay: -5 },
  { id: 4, kind: "coin", x: 33, size: 0.15, dur: 17, delay: -13 },
  { id: 5, kind: "spark", x: 42, size: 0.12, dur: 13, delay: -1 },
  { id: 6, kind: "clock", x: 51, size: 0.15, dur: 19, delay: -7 },
  { id: 7, kind: "chat", x: 60, size: 0.15, dur: 16, delay: -11 },
  { id: 8, kind: "star", x: 69, size: 0.12, dur: 14, delay: -4 },
  { id: 9, kind: "heart", x: 77, size: 0.14, dur: 18, delay: -15 },
  { id: 10, kind: "calendar", x: 85, size: 0.13, dur: 15, delay: -8 },
  { id: 11, kind: "spark", x: 93, size: 0.14, dur: 17, delay: -3 },
  { id: 12, kind: "coin", x: 97, size: 0.12, dur: 20, delay: -12 },
];

function Critter({ crew, talking, onTalk, children }) {
  const img = crew.src && {
    src: crew.src, alt: "", loading: "lazy", decoding: "async", sizes: "(min-width: 1024px) 110px, 52px",
    width: crew.dims?.[0], height: crew.dims?.[1],
    srcSet: `${crew.src.replace(/\.webp$/, "-60.webp")} 60w, ${crew.src.replace(/\.webp$/, "-110.webp")} 110w, ${crew.src} 180w`,
  };
  return (
    <button
      type="button"
      aria-label={crew.name}
      className={`dw-critter dw-critter--${crew.key}${crew.src ? " dw-critter--img" : ""}${talking ? " is-talking" : ""}`}
      style={crew.style}
      onClick={(e) => {
        e.stopPropagation();
        const el = e.currentTarget;
        playMascotSound(crew.key);
        // Restart the CSS reaction on every click, in the same frame as the sound.
        // Set on the DOM (not React state) because a re-render can't replay an
        // animation whose class is already there.
        el.removeAttribute("data-react");
        void el.offsetWidth;
        el.setAttribute("data-react", "");
        onTalk(crew.key);
      }}
    >
      <span className="dw-critter-body">
        {/* Ear / leaf cut-outs of the same image. Hidden at rest, so the artwork is
            untouched; shown only while the reaction moves them. */}
        {crew.key === "m2" && <img {...img} className="dw-part dw-part--ear" />}
        {crew.key === "m3" && <img {...img} className="dw-part dw-part--leaf-l" />}
        {crew.key === "m3" && <img {...img} className="dw-part dw-part--leaf-r" />}
        {img ? <img {...img} className="dw-art" /> : children}
        {crew.key === "m2" && (
          // Open eyes laid over the sleeping ones for the half-second it wakes up
          <svg className="dw-eyes" viewBox="0 0 180 133" focusable="false">
            {[[44.5, 91], [78.5, 82]].map(([x, y]) => (
              <g key={x}>
                <ellipse className="dw-eye-lid" cx={x} cy={y} rx="7.4" ry="5.4" />
                <g className="dw-eye">
                  <ellipse className="dw-eye-ball" cx={x} cy={y} rx="3.3" ry="4.2" />
                  <circle className="dw-eye-shine" cx={x + 1.1} cy={y - 1.5} r="1.1" />
                </g>
              </g>
            ))}
          </svg>
        )}
      </span>
      {crew.key === "m4" && [1, 2, 3].map((n) => (
        <span key={n} className={`dw-sparkle dw-sparkle--${n}`}>{DOODLES.spark}</span>
      ))}
      {talking && <span className="dw-bubble" aria-hidden="true">{crew.line}</span>}
    </button>
  );
}

export default function DoodleWordmark() {
  const ref = useRef(null);
  const [armed, setArmed] = useState(false);
  const [inView, setInView] = useState(false);
  const [talking, setTalking] = useState(null);
  const [popped, setPopped] = useState(null);
  const [gen, setGen] = useState({});
  const talkTimer = useRef();
  const popTimer = useRef();

  // Stamp the letters in the first time the footer is on screen.
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return undefined;
    }
    setArmed(true);
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (inView) preloadMascotSounds();
  }, [inView]);

  useEffect(() => () => {
    clearTimeout(talkTimer.current);
    clearTimeout(popTimer.current);
  }, []);

  const talk = (key) => {
    clearTimeout(talkTimer.current);
    setTalking(key);
    talkTimer.current = setTimeout(() => setTalking(null), 2400);
  };

  const pop = (id) => {
    if (popped === id) return;
    setPopped(id);
    clearTimeout(popTimer.current);
    // After the pop, remount the doodle (new key) so it falls again from the top.
    popTimer.current = setTimeout(() => {
      setGen((g) => ({ ...g, [id]: (g[id] || 0) + 1 }));
      setPopped(null);
    }, 420);
  };

  return (
    <div
      ref={ref}
      role="group"
      aria-label="Meeticulous mascots"
      className={`dw${armed ? " is-armed" : ""}${inView ? " is-in" : ""}`}
    >
      {/* Chalk texture: speckled holes + a slightly rough edge */}
      <svg className="dw-defs" aria-hidden="true" width="0" height="0" focusable="false">
        <filter id="dw-chalk" x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="7" result="noise" />
          {/* alpha = 19 − 25·noise: a sharp cut-off, so only the brightest noise
              peaks punch small chalk flecks out of otherwise solid letters */}
          <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -25 19" result="holes" />
          <feComposite in="SourceGraphic" in2="holes" operator="in" result="speckled" />
          <feDisplacementMap in="speckled" in2="noise" scale="2.5" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        {/* Phones: the same chalk, scaled down for small letters (fewer flecks,
            barely-rough edges) — swapped in by the CSS media query */}
        <filter id="dw-chalk-sm" x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="noise" />
          <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -25 20.5" result="holes" />
          <feComposite in="SourceGraphic" in2="holes" operator="in" result="speckled" />
          <feDisplacementMap in="speckled" in2="noise" scale="1.2" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>

      <div className="dw-stage">
        <div className="dw-doodles" aria-hidden="true">
          {DRIFT.map((dd) => (
            <span
              key={`${dd.id}-${gen[dd.id] || 0}`}
              className={`dw-doodle${popped === dd.id ? " is-popped" : ""}`}
              style={{
                left: `${dd.x}%`,
                width: `${dd.size}em`,
                height: `${dd.size}em`,
                animationDuration: `${dd.dur}s`,
                animationDelay: gen[dd.id] ? "0s" : `${dd.delay}s`,
              }}
              onClick={() => pop(dd.id)}
            >
              <span className="dw-doodle-in">{DOODLES[dd.kind]}</span>
            </span>
          ))}
        </div>

        <p className="dw-word">
          {WORD.split("").map((ch, i) => {
            const crew = CREW[i];
            return (
              <span key={i} className="dw-letter" style={{ "--i": i }}>
                <span className="dw-glyph" aria-hidden="true">{ch}</span>
                {crew && (
                  <Critter crew={crew} talking={talking === crew.key} onTalk={talk}>
                    {!crew.src && crew.Art && <crew.Art />}
                  </Critter>
                )}
                {crew?.behind && (
                  // The letter's box covers a creature drawn behind it, so this
                  // transparent hit area sits on top and forwards the click.
                  <span className="dw-hit" style={crew.style} onClick={() => talk(crew.key)} />
                )}
              </span>
            );
          })}
        </p>

        {/* Speaks the clicked mascot's line; the visual bubble is aria-hidden */}
        <span className="sr-only" role="status">
          {Object.values(CREW).find((c) => c.key === talking)?.line}
        </span>
      </div>
    </div>
  );
}
