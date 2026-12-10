import { useRef, useState } from 'react';

// Swipe a right-side drawer to the right to close it (touch only, no library: the
// public Navbar loads on every page, so it stays off framer-motion). The panel
// follows the finger; past 80px it closes, otherwise it springs back. A mostly
// vertical gesture is left alone, so the drawer's own list still scrolls.
export default function useSwipeClose(onClose) {
  const start = useRef(null); // { x, y, horizontal: null | boolean }
  const [dx, setDx] = useState(0);

  const onTouchStart = (e) => { start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, horizontal: null }; };
  const onTouchMove = (e) => {
    const s = start.current;
    if (!s) return;
    const mx = e.touches[0].clientX - s.x;
    const my = e.touches[0].clientY - s.y;
    if (s.horizontal === null && (Math.abs(mx) > 8 || Math.abs(my) > 8)) s.horizontal = Math.abs(mx) > Math.abs(my);
    if (s.horizontal) setDx(Math.max(0, mx));
  };
  const onTouchEnd = () => {
    if (dx > 80) onClose();
    setDx(0);
    start.current = null;
  };

  return {
    handlers: { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel: onTouchEnd },
    style: dx
      ? { transform: `translateX(${dx}px)`, transition: 'none' }
      : { transition: 'transform var(--dur-base) var(--ease-out)' },
  };
}
