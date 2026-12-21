// Swipe to pay: the phone's pinned pay button (founder, 2026-12-18). Paying takes a
// deliberate swipe, so a stray tap never opens the payment window. On arrival the thumb
// nudges right a few times to show the gesture, then rests.
//
// Keyboards and screen readers can't swipe: Enter or Space activates it, and so does a
// click that no pointer made (`detail === 0`, what assistive tech sends).
import { useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';

const DONE_AT = 0.85; // share of the track the thumb must travel

export default function SwipeToPay({ label, onConfirm, busy = false, disabled = false }) {
  const trackRef = useRef(null);
  const start = useRef(null); // { x, max } while dragging
  const [dx, setDx] = useState(0);
  const [touched, setTouched] = useState(false);
  const [max, setMax] = useState(1);
  const off = busy || disabled;

  const confirm = () => {
    if (off) return;
    setDx(0);
    onConfirm();
  };
  const onPointerDown = (e) => {
    if (off) return;
    const track = trackRef.current;
    const max = track.clientWidth - track.querySelector('.ck-swipe__thumb').offsetWidth - 8;
    start.current = { x: e.clientX - dx, max };
    setMax(max);
    setTouched(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e) => {
    const s = start.current;
    if (s) setDx(Math.min(s.max, Math.max(0, e.clientX - s.x)));
  };
  const onPointerUp = () => {
    const s = start.current;
    start.current = null;
    if (s && dx >= s.max * DONE_AT) confirm();
    else setDx(0);
  };

  return (
    <div
      ref={trackRef}
      role="button"
      tabIndex={off ? -1 : 0}
      aria-disabled={off || undefined}
      aria-label={`Swipe to pay. ${label}`}
      className={`ck-swipe${touched ? ' is-touched' : ''}${off ? ' is-off' : ''}`}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); confirm(); } }}
      onClick={(e) => { if (e.detail === 0) confirm(); }}
    >
      {/* The label fades as the thumb crosses it. */}
      <span className="ck-swipe__label" aria-hidden="true" style={{ opacity: 1 - Math.min(1, dx / max) }}>{busy ? 'Opening payment…' : label}</span>
      <span
        className="ck-swipe__thumb"
        aria-hidden="true"
        style={{ transform: `translateX(${dx}px)`, transition: start.current ? 'none' : undefined }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <ChevronRight size={22} strokeWidth={2.6} />
      </span>
    </div>
  );
}
