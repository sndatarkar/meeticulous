import { forwardRef, useLayoutEffect, useRef, useState } from "react";

/** A CSS time token ("220ms", ".22s") in ms. The kit sets it to 0 under reduced motion. */
const tokenMs = (value) => (parseFloat(value) || 0) * (/\dms$/.test(value.trim()) ? 1 : 1000);

const Item = forwardRef(function Item({ item, leaving = false }, ref) {
  return (
    <span ref={ref} className={`cycle-word__item${leaving ? " cycle-word__item--leaving" : ""}`} aria-hidden={leaving || undefined}>
      <span className={`cycle-word__pic${item.icon ? " cycle-word__pic--icon" : ""}`}>
        <img src={item.face || item.icon} alt="" width="48" height="48" decoding="sync" />
      </span>
      {item.label}
    </span>
  );
});

/* One changing word of the homepage headline: a button with a small round picture (a face,
   or our own icon of the thing) and a label. When the item changes, the old one fades up and out, the
   new one fades up and in, and the space it takes slides to the new width. The old item is
   in the DOM only while it leaves, so the prerendered HTML holds just the first item. */
export default function CycleWord({ item, hint, onNext }) {
  const [shown, setShown] = useState(item);
  const [leaving, setLeaving] = useState(null);
  const track = useRef(null);
  const current = useRef(null);
  const old = useRef(null);

  if (item !== shown) {
    setLeaving(shown);
    setShown(item);
  }

  useLayoutEffect(() => {
    if (!leaving) return undefined;
    const css = getComputedStyle(track.current);
    const duration = tokenMs(css.getPropertyValue("--dur-base"));
    if (!duration || !track.current.animate) {
      setLeaving(null);
      return undefined;
    }
    const timing = { duration, easing: css.getPropertyValue("--ease-out").trim() || "ease-out" };
    const runs = [
      track.current.animate([{ width: `${old.current.offsetWidth}px` }, { width: `${current.current.offsetWidth}px` }], timing),
      current.current.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], timing),
      old.current.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-6px)" }], { ...timing, fill: "forwards" }),
    ];
    runs[2].onfinish = () => setLeaving(null);
    return () => runs.forEach((r) => r.cancel());
  }, [leaving, shown]);

  return (
    <button type="button" className="cycle-word" onClick={onNext} aria-label={`${item.label}. ${hint}`}>
      <span ref={track} className="cycle-word__track">
        <Item key={shown.label} ref={current} item={shown} />
        {leaving && <Item key={leaving.label} ref={old} item={leaving} leaving />}
      </span>
    </button>
  );
}
