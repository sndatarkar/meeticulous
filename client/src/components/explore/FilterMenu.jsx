/**
 * FilterMenu.jsx — the one menu shared by every filter in the search bar.
 *
 * It opens out of the filter that was clicked. Going from one filter to the next, the
 * same panel glides across and its options change, so the bar reads as one control.
 * It stays mounted: opening, closing and switching are CSS transitions, which can be
 * interrupted and simply turn around.
 *
 * Five options show at once and the rest scroll. A field with `find` gets a search box on top.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import useListKeys from './useListKeys';

const WIDTH = 272;

// What the menu lists: everything, or the options with a word starting like the one typed.
export function optionsFor(field, query = '') {
  if (!field) return [];
  const words = query.trim().toLowerCase();
  if (!words) return [{ value: '', label: field.any }, ...field.options];
  return field.options.filter(option => ` ${option.label.toLowerCase().replace(/[₹,/&()-]/g, match => (match === ',' ? '' : ' '))}`.includes(` ${words.replace(/[₹,]/g, '')}`));
}

export default function FilterMenu({ id, field, open, instant, anchor, active, setActive, query, setQuery, onChoose, onClose }) {
  const options = optionsFor(field, query);
  const inputRef = useRef(null);
  const onKeyDown = useListKeys({ typing: true, options, isOpen: open, active, setActive, choose: onChoose, close: () => onClose(true) });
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
  }, [open, field?.key, options.length, anchor]);

  // Ready to type at once, but a touch screen gets its keyboard only when asked for.
  useLayoutEffect(() => {
    if (open && !window.matchMedia?.('(pointer: coarse)').matches) inputRef.current?.focus({ preventScroll: true });
  }, [open, field?.key]);

  // Scroll the list only, never the page.
  useLayoutEffect(() => {
    const list = listRef.current;
    const row = open && list?.children[active];
    if (!row) return;
    if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
    else if (row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight;
  }, [active, open, query]);

  return (
    <div className="xs-menu" data-field={field?.key} data-open={open || undefined} data-gliding={(gliding && !instant) || undefined} data-instant={instant || undefined}
      aria-hidden={!open} style={{ width: WIDTH, transform: `translateX(${place.x}px)` }}>
      <div className="xs-menu__panel" style={{ transformOrigin: `${place.origin}px 0` }}>
        {field?.find && (
          <div key={field.key} className="xs-menu__find">
            <Search size={16} aria-hidden="true" />
            <input ref={inputRef} type="text" role="combobox" aria-label={field.find} placeholder={field.find} autoComplete="off" spellCheck="false"
              aria-expanded={open} aria-controls={id} aria-autocomplete="list" aria-activedescendant={open && options.length ? `${id}-${active}` : undefined}
              value={query} onChange={event => setQuery(event.target.value)} onKeyDown={onKeyDown} />
          </div>
        )}
        <div className="xs-menu__clip" style={{ height: place.height || undefined }}>
          <ul key={field?.key} ref={listRef} id={id} role="listbox" aria-label={field?.label} className="xs-menu__list">
            {options.map((option, index) => (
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
        {field?.find && !options.length && <p role="status" className="xs-menu__none">Nothing matches. Try another word.</p>}
      </div>
    </div>
  );
}
