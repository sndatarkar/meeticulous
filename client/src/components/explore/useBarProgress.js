import { useEffect } from 'react';

const REDUCED = '(prefers-reduced-motion: reduce)';
const clamp = value => Math.max(0, Math.min(1, value));
const HOLD_AFTER = 200; // px past the place where it came to rest
const NARROW_OVER = 130; // px of scroll the width takes, some of it after the bar is in place

// Ties the search bar to the scroll. Its place is CSS alone: `position: sticky`, so it moves
// with the page until it rests in the top bar, and nothing can jump. This adds how far it
// has come, as two numbers the stylesheet turns into shape:
//   --p  0 in the page, 1 in the top bar (height, labels, shadow)
//   --w  the same for the width, over a longer stretch
// Written straight to the elements: a render per scroll frame would drop frames.
//
// Sticky ends with its container, and the footer comes after it. So once the bar has long been
// at rest it is held there with `fixed`, at the same spot, and the marker keeps its room.
export default function useBarProgress({ markRef, dockRef, onMove }) {
  useEffect(() => {
    const dock = dockRef.current;
    const mark = markRef.current; // kept: on the way out the refs are already empty
    const nav = document.querySelector('[data-navbar-main-row]')?.closest('nav');
    if (!nav) return undefined; // nothing to become part of
    const reduced = window.matchMedia?.(REDUCED);
    let rest = 0;
    let last = -1;
    let shownEdge = '';
    let held = false;
    const hold = (on) => {
      if (on === held) return;
      held = on;
      mark.style.height = on ? `${dock.offsetHeight}px` : '';
      dock.style.width = on ? `${dock.getBoundingClientRect().width}px` : '';
      dock.toggleAttribute('data-held', on);
    };
    const measure = () => { hold(false); rest = parseFloat(getComputedStyle(dock).top) || 0; last = -1; update(); };
    const update = () => {
      const top = mark.getBoundingClientRect().top; // where it would be, were it not resting
      hold(top - rest < -HOLD_AFTER);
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
      dock.toggleAttribute('data-docked', p === 1);
      nav.toggleAttribute('data-joining', p > 0.3); // the start page's links make room
    };
    measure();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', measure);
      hold(false);
      nav.style.removeProperty('--edge');
      nav.removeAttribute('data-joining');
    };
  }, [markRef, dockRef, onMove]);
}
