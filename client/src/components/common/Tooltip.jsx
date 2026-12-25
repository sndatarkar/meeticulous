import { useState, useRef, useEffect, useLayoutEffect, useId } from "react";
import { createPortal } from "react-dom";

const EDGE = 12; // px kept free on both sides of a phone screen
const GAP = 8; // px between the trigger and the card

/**
 * Small accessible tooltip. The trigger is a real <button>, so it works on tap
 * (mobile), hover (mouse) and keyboard focus; Escape and an outside tap close it.
 * Used for the "Limited" chips on /pricing so a small free-plan number lives in
 * the tooltip instead of being printed bare on the page.
 *
 * `wide` is the card for a sentence or two (pricing/AllInNote.jsx). `label` names the
 * button when its content is only an icon. The card is drawn on <body>, so a card with
 * overflow hidden never cuts it off. Never put one inside another button or a link.
 */
export default function Tooltip({ content, children, className = "", buttonClassName = "", wide = false, label }) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(null);
  const wrapRef = useRef(null);
  const tipRef = useRef(null);
  // A second tap closes it. A mouse is already hovering when it clicks, so its click keeps it open.
  const tapCloses = useRef(false);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (!wrapRef.current?.contains(e.target) && !tipRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    const close = () => setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, { passive: true, capture: true });
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, { capture: true });
      window.removeEventListener("resize", close);
    };
  }, [open]);

  // Above the trigger and centred on it, moved in from the screen edge, or below when there is no room above.
  useLayoutEffect(() => {
    if (!open) { setAt(null); return; }
    const t = wrapRef.current.getBoundingClientRect();
    const c = tipRef.current.getBoundingClientRect();
    const middle = t.left + t.width / 2;
    const left = Math.max(EDGE, Math.min(middle - c.width / 2, document.documentElement.clientWidth - c.width - EDGE));
    const below = t.top < c.height + 72; // 72: the sticky navbar
    setAt({ left, top: below ? t.bottom : t.top - c.height, below, arrow: middle - left });
  }, [open, content]);

  return (
    <span
      ref={wrapRef}
      className={`relative inline-flex ${className}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={label}
        aria-describedby={open ? id : undefined}
        aria-expanded={open}
        onPointerDown={(e) => { tapCloses.current = e.pointerType !== "mouse" && open; }}
        onClick={() => { setOpen(!tapCloses.current); tapCloses.current = false; }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className={`inline-flex items-center ${buttonClassName}`}
      >
        {children}
      </button>
      {open && createPortal(
        // The padding joins the card to its trigger, so a mouse can move onto the text without closing it.
        <span
          ref={tipRef}
          className="fixed block"
          style={{ left: at?.left ?? 0, top: at?.top ?? 0, visibility: at ? "visible" : "hidden", zIndex: "var(--z-tooltip)", paddingTop: at?.below ? GAP : 0, paddingBottom: at?.below ? 0 : GAP }}
        >
          <span
            role="tooltip"
            id={id}
            className={`relative block w-max bg-ink font-medium text-white shadow-lg ${wide
              ? "max-w-[min(320px,calc(100vw-24px))] rounded-md px-4 py-3 text-left text-sm leading-relaxed"
              : "max-w-[220px] rounded-md px-3 py-2 text-xs leading-snug"}`}
          >
            {content}
            <span
              className={`absolute -translate-x-1/2 border-4 border-transparent ${at?.below ? "bottom-full border-b-ink" : "top-full border-t-ink"}`}
              style={{ left: at?.arrow ?? 0 }}
              aria-hidden="true"
            />
          </span>
        </span>,
        document.body,
      )}
    </span>
  );
}
