import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import motionMs from './motionMs';

// The search bar is one element. When its place in the page reaches the top bar it
// becomes fixed there, and every part travels from where it was to where it is now
// (FLIP: transform and opacity only). Turning back mid-way starts from what is on screen.
//
// Marked parts: [data-bar-shell] is scaled, [data-bar-part] is moved, and a part that was
// not there before fades in.
export default function useDockedBar(anchorRef, barRef, enabled) {
  const [docked, setDocked] = useState(false);
  const [height, setHeight] = useState(0); // kept free in the page, so nothing below jumps
  const before = useRef(null);
  const state = useRef(false);

  const parts = useCallback(() => [...(barRef.current?.querySelectorAll('[data-bar-shell],[data-bar-part]') || [])], [barRef]);

  useEffect(() => {
    if (!enabled) { state.current = false; setDocked(false); return undefined; }
    const update = () => {
      const row = document.querySelector('[data-navbar-main-row]');
      const anchor = anchorRef.current;
      if (!row || !anchor) return;
      const next = anchor.getBoundingClientRect().top <= row.getBoundingClientRect().bottom;
      if (next === state.current) return;
      state.current = next;
      before.current = new Map(parts().map(part => [part.dataset.barShell ?? part.dataset.barPart, part.getBoundingClientRect()]));
      if (next) setHeight(anchor.offsetHeight);
      setDocked(next);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => { window.removeEventListener('scroll', update); window.removeEventListener('resize', update); };
  }, [anchorRef, parts, enabled]);

  useLayoutEffect(() => {
    const from = before.current;
    before.current = null;
    const bar = barRef.current;
    if (!from || !bar?.animate) return;
    const duration = motionMs('--dur-slow', bar); // 0 with reduced motion
    if (!duration) return;
    const easing = getComputedStyle(bar).getPropertyValue('--ease-out').trim() || 'ease-out';
    let arriving = 0;
    let rise = 0; // how far the bar itself travels: a part that joins on the way goes with it
    for (const part of parts()) {
      part.getAnimations?.().forEach(animation => { if (animation.id === 'dock') animation.cancel(); });
      const start = from.get(part.dataset.barShell ?? part.dataset.barPart);
      const end = part.getBoundingClientRect();
      if (!end.width) continue;
      if ('barShell' in part.dataset && start) rise = start.top + start.height / 2 - end.top - end.height / 2;
      const frames = !start?.width
        ? [{ transform: `translate(-8px, ${rise}px)` }, { transform: 'none' }]
        : 'barShell' in part.dataset
          ? [{ transform: `translate(${start.left - end.left}px, ${start.top - end.top}px) scale(${start.width / end.width}, ${start.height / end.height})` }, { transform: 'none' }]
          // Parts are centred on their old middle: their own height changes as the label goes.
          : [{ transform: `translate(${start.left - end.left}px, ${start.top + start.height / 2 - end.top - end.height / 2}px)` }, { transform: 'none' }];
      part.animate(frames, { id: 'dock', duration, easing });
      if (!start?.width) part.animate({ opacity: [0, 1] }, { id: 'dock', duration: duration / 1.5, delay: 40 + 30 * arriving++, easing, fill: 'backwards' });
    }
  }, [docked, barRef, parts]);

  return { docked, height };
}
