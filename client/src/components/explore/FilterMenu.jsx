/**
 * FilterMenu.jsx — the one menu shared by every filter in the search bar.
 *
 * It opens out of the filter that was clicked. Going from one filter to the next, the
 * same panel glides across and its options change, so the bar reads as one control.
 * It stays mounted: opening, closing and switching are CSS transitions, which can be
 * interrupted and simply turn around.
 */
import { useLayoutEffect, useRef, useState } from 'react';

const WIDTH = 272;

export default function FilterMenu({ id, field, open, instant, anchor, active, setActive, onChoose }) {
  const listRef = useRef(null);
  const [place, setPlace] = useState({ x: 0, origin: 0, height: 0 });
  const [gliding, setGliding] = useState(false);
  const wasOpen = useRef(false);

  useLayoutEffect(() => {
    const trigger = anchor();
    if (open && trigger) {
      const x = Math.max(0, Math.min(trigger.offsetLeft, trigger.parentElement.clientWidth - WIDTH));
      setPlace({ x, origin: trigger.offsetLeft - x + trigger.offsetWidth / 2, height: listRef.current?.scrollHeight || 0 });
      setGliding(wasOpen.current);
    }
    wasOpen.current = open;
  }, [open, field?.key, field?.options.length, anchor]);

  // Scroll the list only, never the page.
  useLayoutEffect(() => {
    const list = listRef.current;
    const row = open && list?.children[active];
    if (!row) return;
    if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
    else if (row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight;
  }, [active, open]);

  return (
    <div className="xs-menu" data-open={open || undefined} data-gliding={(gliding && !instant) || undefined} data-instant={instant || undefined}
      aria-hidden={!open} style={{ width: WIDTH, transform: `translateX(${place.x}px)` }}>
      <div className="xs-menu__panel" style={{ transformOrigin: `${place.origin}px 0` }}>
        <div className="xs-menu__clip" style={{ height: place.height || undefined }}>
          <ul key={field?.key} ref={listRef} id={id} role="listbox" aria-label={field?.label} className="xs-menu__list">
            {field && [{ value: '', label: field.any }, ...field.options].map((option, index) => (
              <li key={option.value} id={`${id}-${index}`} role="option" aria-selected={option.value === field.value}
                data-active={index === active || undefined} className="xs-menu__item"
                onPointerDown={event => event.preventDefault()} // focus stays on the filter
                onPointerMove={() => { if (index !== active) setActive(index); }}
                onClick={() => onChoose(option.value)}>
                <span className="min-w-0 truncate">{option.label}</span>
                <span aria-hidden="true" className="xs-menu__dot" />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
