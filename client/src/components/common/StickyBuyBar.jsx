// StickyBuyBar — the price + primary action bar pinned to the bottom of a buy page
// (digital product, course; the membership tier page has its own .mp-bar) below lg, where the desktop sticky buy
// card is not shown. Styles: design-system `.mt-buybar` (components.css → brand.css).
//
// The page passes its own action element as children, wired to exactly what its
// in-page CTA does (navigate to the same checkout, scroll to the same player, …):
// no checkout logic lives here. While `hidden` the bar slides away and is inert, so
// its button can't be tabbed to or read out next to the identical in-page one.
import { useEffect, useState } from 'react';

export default function StickyBuyBar({ figure, note = null, hidden = false, label = 'Price and checkout', children }) {
  return (
    <div
      role="region"
      aria-label={label}
      aria-hidden={hidden || undefined}
      inert={hidden ? '' : undefined}
      data-testid="sticky-buy-bar"
      className={`mt-buybar${hidden ? ' is-hidden' : ''}`}
    >
      <p className="mt-buybar__price">
        <b className="mt-buybar__figure">{figure}</b>
        {note && <span className="mt-buybar__note">· {note}</span>}
      </p>
      {children}
    </div>
  );
}

// True while any element returned by `getTargets()` is on screen. Pages use it to
// hide the bar while their own in-page CTA is visible (no two identical buttons at
// once). Starts true, so the bar slides in after the first observation instead of
// flashing over a CTA that is already on screen. Without IntersectionObserver it
// reports false: the bar simply stays up.
export function useAnyInView(getTargets, deps) {
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const els = (getTargets() || []).filter(Boolean);
    if (typeof IntersectionObserver === 'undefined') {
      setInView(false);
      return undefined;
    }
    if (!els.length) {
      setInView(false);
      return undefined;
    }
    const seen = new Map(els.map((el) => [el, false]));
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((e) => seen.set(e.target, e.isIntersecting));
      setInView([...seen.values()].some(Boolean));
    }, { threshold: 0 });
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, deps);
  return inView;
}
