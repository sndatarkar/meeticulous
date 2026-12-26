import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, Plus } from "lucide-react";
import { getOpenJobs } from "../careers/careersContent";
import useGsapReveal from "./useGsapReveal";
import ImgWithSkeleton from "./ImgWithSkeleton";
import TeamModal from "./TeamModal";
import { team } from "./aboutContent";

/* Team (founder, 2026-12-24): a row of tall cards. Moving right, the card that leaves
   shrinks into a small square on the left. The squares sit side by side in rows and
   columns, never on top of each other; press one to bring that person back.
   After the last card the row starts again from the first. The last card is the open seat (→ /careers). Pressing a person opens their bio.
   Replaced the hover-tile grid (TeamMasonry). */

const GAP = 16;
const GROUNDS = ["bg-blush", "bg-pink", "bg-neutral-100"];

// Every size comes from the row's width, so one set of sums serves phone and desktop.
export function layout(width) {
  const phone = width < 768;
  const cols = phone ? 5 : 2; // squares per line: one line on a phone, a small grid beside the row
  const square = phone ? Math.min(60, (width - 40) / 5) : 88;
  const gap = phone ? 10 : 12; // between squares
  const left = phone ? 0 : cols * square + gap + 36; // where the row of cards begins
  const top = phone ? square + 18 : 0;
  const card = phone ? Math.min(300, width * 0.8) : Math.min(340, (width - left - GAP * 2) / 2.6);
  const height = phone ? 400 : 460;
  const total = top + height + (phone ? 68 : 0); // phones keep the arrows under the cards
  return { cols, square, gap, left, top, card, height, total };
}

// `at` = the first card still in the row; everyone before it is a square.
export function place(i, at, g) {
  if (i < at) {
    const step = g.square + g.gap;
    return { left: (i % g.cols) * step, top: Math.floor(i / g.cols) * step, width: g.square, height: g.square, zIndex: 30 };
  }
  return { left: g.left + (i - at) * (g.card + GAP), top: g.top, width: g.card, height: g.height, zIndex: 20 };
}

export default function TeamRow() {
  const root = useRef(null);
  const stage = useRef(null);
  useGsapReveal(root);
  const [g, setG] = useState(() => layout(1200));
  const [at, setAt] = useState(0); // first card in the row; everyone before it is a square on the left
  const [open, setOpen] = useState(null);

  const count = team.members.length + 1; // + open seat
  const first = at;
  // When only the last card is left, moving on starts again from the first (founder, 2026-12-24).
  const go = (dir) => setAt((n) => (n + dir >= count ? 0 : Math.max(0, n + dir)));
  const goRef = useRef(go);
  goRef.current = go;

  useEffect(() => {
    const el = stage.current;
    const measure = () => el.clientWidth && setG(layout(el.clientWidth));
    measure();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    ro?.observe(el);
    // Trackpad or shift+wheel sideways: one card per push, and no browser "back" swipe.
    let quietUntil = 0;
    const onWheel = (e) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      if (Math.abs(e.deltaX) < 12 || e.timeStamp < quietUntil) return;
      quietUntil = e.timeStamp + 550;
      goRef.current(e.deltaX > 0 ? 1 : -1);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => { ro?.disconnect(); el.removeEventListener("wheel", onWheel); };
  }, []);

  // Finger or mouse drag. A drag must not also count as a press on the card under it.
  const drag = useRef({ x: null, moved: false });
  const onPointerDown = (e) => { drag.current = { x: e.clientX, moved: false }; };
  const onPointerUp = (e) => {
    const { x } = drag.current;
    if (x === null) return;
    const dx = e.clientX - x;
    drag.current = { x: null, moved: Math.abs(dx) > 40 };
    if (drag.current.moved) go(dx < 0 ? 1 : -1);
  };
  const onClickCapture = (e) => {
    if (!drag.current.moved) return;
    drag.current.moved = false;
    e.preventDefault();
    e.stopPropagation();
  };

  const jobs = getOpenJobs().length;
  const arrow = "grid h-12 w-12 place-items-center rounded-full transition-colors duration-150 disabled:opacity-40";
  const tile = (i) => ({
    style: place(i, first, g),
    className: `absolute overflow-hidden transition-[left,top,width,height,border-radius] duration-[550ms] ease-[cubic-bezier(.65,0,.35,1)] motion-reduce:transition-none ${i < first ? "rounded-md" : "rounded-xl"}`,
  });
  const label = (small) => `absolute inset-x-3 bottom-3 rounded-lg bg-white px-[18px] py-4 text-left transition-opacity duration-200 ${small ? "opacity-0" : "opacity-100 delay-200"}`;
  const cover = "absolute inset-0 z-20 rounded-xl transition-none focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-rose";

  return (
    <section id="team" ref={root} className="scroll-mt-24 overflow-hidden bg-white px-5 py-20 sm:px-8 lg:py-28">
      <div className="mx-auto max-w-7xl">
        <div className="js-head flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <h2 className="font-display text-4xl font-extrabold text-maroon sm:text-5xl lg:w-1/2 lg:text-6xl">{team.heading}</h2>
          <p className="leading-relaxed text-ink/70 lg:w-[30%]">{team.sub}</p>
        </div>

        <div
          ref={stage}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => { drag.current = { x: null, moved: false }; }}
          onClickCapture={onClickCapture}
          onDragStart={(e) => e.preventDefault()}
          className="js-item relative mt-12 touch-pan-y select-none"
          style={{ height: g.total }}
        >
          <ul aria-label="Meeticulous team">
            {team.members.map((m, i) => {
              const small = i < first;
              const mascot = m.photo?.includes("mascot-");
              return (
                <li key={m.name} data-parked={small || undefined} {...tile(i)}>
                  <div className={`absolute inset-0 ${GROUNDS[i % GROUNDS.length]}`}>
                    <div className={`absolute inset-x-0 top-0 transition-[height] duration-[550ms] motion-reduce:transition-none ${small || !mascot ? "h-full" : "h-[74%]"} ${mascot ? "p-[7%]" : ""}`}>
                      <ImgWithSkeleton src={m.photo} alt="" fallbackLabel={m.name} objectFit={mascot ? "contain" : "cover"} />
                    </div>
                  </div>
                  <div className={label(small)}>
                    <p className="font-display text-[1.4rem] font-extrabold leading-tight tracking-tight text-ink">{m.name}</p>
                    <p className="mt-1 text-sm text-ink/70">{m.position}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => (small ? setAt(i) : setOpen(m))}
                    aria-label={small ? `Back to ${m.name}` : `${m.name}, ${m.role}. View bio`}
                    className={cover}
                  />
                </li>
              );
            })}
            <li {...tile(count - 1)}>
              <div className="absolute inset-0 flex flex-col items-center bg-maroon pt-[30%] text-white">
                <span className="grid h-16 w-16 place-items-center rounded-full bg-white/15"><Plus size={30} strokeWidth={2.5} aria-hidden="true" /></span>
                <p className="mt-3 text-lg font-semibold">This could be you</p>
              </div>
              <div className={label(false)}>
                <p className="flex items-center gap-1.5 font-display text-[1.4rem] font-extrabold leading-tight tracking-tight text-maroon">Join the team <ArrowRight size={18} aria-hidden="true" /></p>
                <p className="mt-1 text-sm text-ink/70">{jobs ? `${jobs} open role${jobs === 1 ? "" : "s"}` : "See careers"}</p>
              </div>
              <Link to="/careers" aria-label={`Join the team${jobs ? `, ${jobs} open role${jobs === 1 ? "" : "s"}` : ""}`} className={cover} />
            </li>
          </ul>

          <div className="absolute bottom-0 left-0 flex gap-2.5">
            <button type="button" aria-label="Previous people" disabled={first === 0} onClick={() => go(-1)} className={`${arrow} border-[1.5px] border-maroon text-maroon hover:bg-blush`}><ArrowLeft size={20} /></button>
            <button type="button" aria-label="Next people" onClick={() => go(1)} className={`${arrow} bg-maroon text-white hover:bg-maroon-dark`}><ArrowRight size={20} /></button>
          </div>
        </div>
      </div>
      {open && <TeamModal member={open} onClose={() => setOpen(null)} />}
    </section>
  );
}
