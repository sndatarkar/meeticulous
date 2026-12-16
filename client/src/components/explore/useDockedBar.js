import { useCallback, useLayoutEffect, useRef, useState, useEffect } from 'react';

const px = (element, token) => parseFloat(getComputedStyle(element).getPropertyValue(token)) || 0;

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
    const duration = px(bar, '--dur-slow'); // 0 with reduced motion
    if (!duration) return;
    const easing = getComputedStyle(bar).getPropertyValue('--ease-out').trim() || 'ease-out';
    let arriving = 0;
    for (const part of parts()) {
      part.getAnimations?.().forEach(animation => { if (animation.id === 'dock') animation.cancel(); });
      const start = from.get(part.dataset.barShell ?? part.dataset.barPart);
      const end = part.getBoundingClientRect();
      if (!end.width) continue;
      const frames = !start?.width
        ? [{ opacity: 0, transform: 'translateX(-8px)' }, { opacity: 1, transform: 'none' }]
        : 'barShell' in part.dataset
          ? [{ transform: `translate(${start.left - end.left}px, ${start.top - end.top}px) scale(${start.width / end.width}, ${start.height / end.height})` }, { transform: 'none' }]
          // Parts are centred on their old middle: their own height changes as the label goes.
          : [{ transform: `translate(${start.left - end.left}px, ${start.top + start.height / 2 - end.top - end.height / 2}px)` }, { transform: 'none' }];
      const delay = start?.width ? 0 : 40 + 30 * arriving++;
      part.animate(frames, { id: 'dock', duration: start?.width ? duration : duration / 1.5, delay, easing, fill: 'backwards' });
    }
  }, [docked, barRef, parts]);

  return { docked, height };
}
