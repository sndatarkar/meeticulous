import { useEffect, useState } from 'react';

const REDUCED = '(prefers-reduced-motion: reduce)';
const clamp = value => Math.max(0, Math.min(1, value));
const NARROW_OVER = 130; // px of scroll the width takes, some of it after the bar is in place

// Ties the search bar to the scroll. Its place is CSS alone: `position: sticky`, so it moves
// with the page until it rests in the top bar, and nothing can jump. This adds how far it
// has come, as two numbers the stylesheet turns into shape:
//   --p  0 in the page, 1 in the top bar (height, labels, shadow, the start page's filters)
//   --w  the same for the width, over a longer stretch
// Written straight to the elements: a render per scroll frame would drop frames.
//
// Returns `joined`: far enough along for what unfolds on the way to be used.
export default function useBarProgress({ markRef, dockRef, onMove }) {
  const [joined, setJoined] = useState(false);
  useEffect(() => {
    const dock = dockRef.current;
    const nav = document.querySelector('[data-navbar-main-row]')?.closest('nav');
    if (!nav) return undefined; // nothing to become part of
    const reduced = window.matchMedia?.(REDUCED);
    let rest = 0;
    let last = -1;
    let shownEdge = '';
    const measure = () => { rest = parseFloat(getComputedStyle(dock).top) || 0; last = -1; update(); };
    const update = () => {
      const top = markRef.current.getBoundingClientRect().top; // where it would be, were it not resting
      const start = Math.min(top + window.scrollY - rest, 120); // distance the change is spread over
      const gone = start - (top - rest);
      let p = start > 0 ? clamp(gone / start) : Number(top <= rest);
      let w = clamp(gone / Math.max(start, NARROW_OVER));
      if (reduced?.matches) { p = Math.floor(p); w = p; }
      if (p + w === last) return;
      if (last >= 0) onMove();
      last = p + w;
      dock.style.setProperty('--p', p.toFixed(3));
      dock.style.setProperty('--w', w.toFixed(3));
      // The top bar only shows its edge at the very end, so it is left alone until then.
      const edge = clamp((p - 0.85) / 0.15).toFixed(2);
      if (edge !== shownEdge) { shownEdge = edge; nav.style.setProperty('--edge', edge); }
      setJoined(p > 0.6);
    };
    measure();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', measure);
      nav.style.removeProperty('--edge');
    };
  }, [markRef, dockRef, onMove]);
  return joined;
}
