import { useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";

/* Avatar with graceful initials fallback (CDN image may be unset during setup). */
const TAvatar = ({ src, name }) => {
  const [err, setErr] = useState(false);
  if (err || !src) {
    return (
      <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-primary/10 text-sm font-bold text-primary">
        {name?.charAt(0) || "★"}
      </div>
    );
  }
  return (
    <img
      src={src}
      onError={() => setErr(true)}
      alt={name}
      loading="lazy"
      width={44}
      height={44}
      className="h-11 w-11 flex-shrink-0 rounded-xl object-cover"
    />
  );
};

/* Centred testimonial carousel. The active card fills the 28%→72% middle cell.
   Transform-based track (Lenis blocks inner scrollLeft, so we translate, not
   scroll). The list is tripled; the auto-advance walks forward and, on reaching
   the 3rd copy, jumps back one copy with animation off: seamless. */
export default function TestimonialCarousel({ items }) {
  const N_T = items.length;
  const T_GAP = 20; // px gap between cards
  const [activeT, setActiveT] = useState(N_T); // start in the middle copy
  const [tAnim, setTAnim] = useState(false); // transition on? (off on mount + during the seamless jump)
  const [tW, setTW] = useState(0);
  const tWrapRef = useRef(null);
  const tPausedRef = useRef(false);
  // Drag-to-navigate (pointer): follow the finger live, snap to nearest card on release.
  const [dragDX, setDragDX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef({ active: false, startX: 0 });
  useEffect(() => {
    const el = tWrapRef.current;
    if (!el) return;
    const measure = () => setTW(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Enable the transition a frame AFTER the offset has applied instantly (covers first
  // paint and the post-jump frame) so the track never animates in from the left.
  useEffect(() => {
    if (tAnim || !tW) return;
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setTAnim(true)));
    return () => cancelAnimationFrame(id);
  }, [tAnim, tW]);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => {
      if (!tPausedRef.current) setActiveT((a) => a + 1);
    }, 2500);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (activeT < 2 * N_T) return;
    const id = setTimeout(() => { setTAnim(false); setActiveT((a) => a - N_T); }, 700);
    return () => clearTimeout(id);
  }, [activeT, N_T]);
  // Mirror reset for backward (drag) travel — keep activeT in the middle copy.
  useEffect(() => {
    if (activeT >= N_T) return;
    const id = setTimeout(() => { setTAnim(false); setActiveT((a) => a + N_T); }, 700);
    return () => clearTimeout(id);
  }, [activeT, N_T]);

  const tFrac = tW >= 1024 ? 0.44 : tW >= 640 ? 0.6 : 0.84;
  const tCardW = tW ? tW * tFrac : 0;
  const tOffset = tW ? (tW - tCardW) / 2 - activeT * (tCardW + T_GAP) : 0;

  return (
    <div className="relative mt-8">
      {/* Blueprint guide lines (desktop) — at 28%/72% = the active card's edges */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-12 top-12 z-0 hidden lg:block">
        <div className="absolute inset-x-0 top-0 border-t border-dashed border-neutral-200" />
        <div className="absolute inset-x-0 bottom-0 border-t border-dashed border-neutral-200" />
        <div className="absolute inset-y-0 left-[28%] border-l border-dashed border-neutral-200" />
        <div className="absolute inset-y-0 left-[72%] border-l border-dashed border-neutral-200" />
      </div>

      {/* Transform track — Lenis blocks inner scrollLeft, so we translate.
          Loops forward forever (tripled list, animation-off seamless reset). */}
      <div
        ref={tWrapRef}
        role="region"
        aria-roledescription="carousel"
        aria-label="What our customers say — use the arrow keys to browse"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") { e.preventDefault(); setActiveT((a) => a + 1); }
          else if (e.key === "ArrowLeft") { e.preventDefault(); setActiveT((a) => a - 1); }
        }}
        onMouseEnter={() => { tPausedRef.current = true; }}
        onMouseLeave={() => { tPausedRef.current = false; }}
        onPointerDown={(e) => {
          dragRef.current = { active: true, startX: e.clientX };
          setDragging(true);
          tPausedRef.current = true;
          e.currentTarget.setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          setDragDX(e.clientX - dragRef.current.startX);
        }}
        onPointerUp={(e) => {
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.startX;
          const step = tCardW + T_GAP;
          let moved = step ? Math.round(-dx / step) : 0;
          // A short flick (under half a card) still advances one in its direction.
          if (moved === 0 && Math.abs(dx) > 48) moved = dx < 0 ? 1 : -1;
          const lim = N_T - 1;
          moved = Math.max(-lim, Math.min(lim, moved));
          dragRef.current.active = false;
          setDragging(false);
          setDragDX(0);
          if (moved !== 0) setActiveT((a) => a + moved);
          tPausedRef.current = false;
          e.currentTarget.releasePointerCapture?.(e.pointerId);
        }}
        onPointerCancel={() => {
          dragRef.current.active = false;
          setDragging(false);
          setDragDX(0);
          tPausedRef.current = false;
        }}
        className="relative z-10 cursor-grab touch-pan-y select-none overflow-hidden rounded-md py-12 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:cursor-grabbing"
      >
        <div
          className={`flex ${tAnim && !dragging ? "transition-transform duration-700 ease-out motion-reduce:transition-none" : ""}`}
          style={{ transform: `translate3d(${tOffset + dragDX}px, 0, 0)`, columnGap: `${T_GAP}px` }}
        >
          {tW > 0 &&
            [...items, ...items, ...items].map((t, i) => {
              const isActive = i === activeT;
              return (
                <figure
                  key={i}
                  // Inactive/duplicate slides are dimmed to opacity-40 (fails
                  // Lighthouse contrast) and the list is triplicated for the
                  // infinite loop — hide all but the active one from the a11y
                  // tree. Fixes the contrast audit AND stops screen readers
                  // reading every testimonial 3×. Purely visual otherwise.
                  aria-hidden={!isActive}
                  style={{ width: `${tCardW}px` }}
                  className={`relative flex h-[14rem] flex-shrink-0 flex-col justify-between overflow-hidden rounded-2xl p-7 text-left transition-[opacity,border-color] duration-500 sm:p-9 ${
                    isActive
                      ? "border-2 border-neutral-200 bg-white opacity-100"
                      : "border border-transparent bg-transparent opacity-40"
                  }`}
                >
                  {/* Quote — top-left, full width (font ~50% of before) */}
                  <blockquote className="text-[15px] font-semibold leading-snug text-ink sm:text-[18px]">
                    “{t.quote}”
                  </blockquote>
                  {/* Photo · name · profession — bottom-left (size unchanged) */}
                  <figcaption className="flex items-center gap-3">
                    <TAvatar src={t.avatar} name={t.name} />
                    <div>
                      <div className="text-sm font-semibold text-ink">{t.name}</div>
                      <div className="text-xs text-muted">{t.role}</div>
                    </div>
                  </figcaption>
                </figure>
              );
            })}
        </div>
      </div>

      {/* Blueprint crosshairs (desktop) — at the middle cell's corners */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-12 top-12 z-20 hidden lg:block">
        {[
          "left-[28%] top-0 -translate-x-1/2 -translate-y-1/2",
          "left-[72%] top-0 -translate-x-1/2 -translate-y-1/2",
          "left-[28%] bottom-0 -translate-x-1/2 translate-y-1/2",
          "left-[72%] bottom-0 -translate-x-1/2 translate-y-1/2",
        ].map((pos) => (
          <Plus key={pos} size={18} className={`absolute ${pos} text-neutral-300`} />
        ))}
      </div>
    </div>
  );
}
