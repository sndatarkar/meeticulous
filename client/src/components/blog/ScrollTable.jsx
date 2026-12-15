// A wide table on a narrow screen: columns keep a readable width and the table scrolls
// sideways, with a slider under it that is always visible. Phones hide the browser's own
// scrollbar, so without the slider nobody knows there is more. The slider is a real range
// input: it drags, taps and takes arrow keys. The first column stays put while scrolling.
import { useCallback, useEffect, useRef, useState } from 'react';

export default function ScrollTable({ children, label }) {
  const boxRef = useRef(null);
  const [room, setRoom] = useState(0); // px of table hidden to the side; 0 = it all fits
  const [x, setX] = useState(0);

  const measure = useCallback(() => {
    const el = boxRef.current;
    if (!el) return;
    const hidden = el.scrollWidth - el.clientWidth;
    setRoom(hidden > 1 ? hidden : 0);
    setX(el.scrollLeft);
  }, []);

  useEffect(() => {
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(boxRef.current);
    if (boxRef.current.firstElementChild) ro.observe(boxRef.current.firstElementChild);
    return () => ro.disconnect();
  }, [measure]);

  const atEnd = x >= room - 1;
  return (
    <div>
      <div className={`bp-table ${room && !atEnd ? 'has-more' : ''} ${room && x > 0 ? 'is-moved' : ''}`}>
        <div ref={boxRef} className="bp-table__box" onScroll={measure}
          {...(room ? { tabIndex: 0, role: 'region', 'aria-label': label } : {})}>
          {children}
        </div>
      </div>
      {room > 0 && (
        <input type="range" className="bp-slider" min="0" max={room} step="1" value={Math.min(x, room)}
          onChange={(e) => { boxRef.current.scrollLeft = Number(e.target.value); }} aria-label="Scroll table sideways" />
      )}
    </div>
  );
}
