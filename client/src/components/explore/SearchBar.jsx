/**
 * SearchBar.jsx — the search bar on tablets and desktops. It scrolls with the page and
 * comes to rest in the top bar, getting narrower and flatter on the way (useBarProgress
 * and exploreSearch.css): one element, moved only by the guest's own scrolling.
 *
 * It must be a direct child of the page's tall container, or it cannot stay on top.
 *
 * Start page (solo): the words only, there and in the top bar.
 */
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import FilterMenu, { optionsFor } from './FilterMenu';
import QueryField from './QueryField';
import useBarProgress from './useBarProgress';
import useListKeys from './useListKeys';

function Filter({ field, query, menuId, isOpen, active, setActive, onOpen, onClose, onChoose, register, onHover }) {
  const options = optionsFor(field, isOpen ? query : '');
  const selected = options.findIndex(option => option.value === field.value);
  const onKeyDown = useListKeys({
    options, isOpen, active, setActive, selected, choose: onChoose,
    open: (index, typed) => (field.find && typed ? onOpen(0, true, typed) : onOpen(index, true)), close: () => onClose(true),
  });
  return (
    <button type="button" role="combobox" ref={register} data-set={field.value ? '' : undefined}
      aria-label={field.label} aria-haspopup="listbox" aria-expanded={isOpen} aria-controls={menuId}
      aria-activedescendant={isOpen && options.length ? `${menuId}-${active}` : undefined}
      className="xs-filter" onKeyDown={onKeyDown} onPointerEnter={onHover}
      onClick={() => (isOpen ? onClose(false) : onOpen(Math.max(0, selected), false))}>
      <span className="min-w-0 flex-1">
        <span className="xs-label" aria-hidden="true">{field.label}</span>
        <span className="xs-value">{field.summary || field.any}</span>
      </span>
      <ChevronDown size={16} aria-hidden="true" className="xs-chevron" />
    </button>
  );
}

export default function SearchBar({ solo, accent, fields, search, label, placeholder }) {
  const menuId = useId();
  const markRef = useRef(null);
  const dockRef = useRef(null);
  const barRef = useRef(null);
  const triggers = useRef({});
  const [menu, setMenu] = useState({ key: '', open: false, instant: false });
  const [active, setActive] = useState(0);
  const [hovered, setHovered] = useState('');
  const [query, setQuery] = useState(''); // typed in the menu's own search box
  const field = fields.find(item => item.key === menu.key);

  // Focus goes from the menu's search box back to its filter, never nowhere.
  const close = useCallback((instant = false) => {
    const { activeElement } = document;
    if (activeElement?.closest('.xs-menu')) triggers.current[activeElement.closest('.xs-menu').dataset.field]?.focus({ preventScroll: true });
    setMenu(current => (current.open ? { ...current, open: false, instant } : current));
  }, []);
  // An open menu hangs from a filter that is now changing place.
  const onMove = useCallback(() => { close(true); setHovered(''); }, [close]);
  useBarProgress({ markRef, dockRef, onMove });
  const anchor = useCallback(() => triggers.current[menu.key], [menu.key]);

  useEffect(() => {
    if (!menu.open) return undefined;
    const away = event => { if (!barRef.current?.contains(event.target)) close(); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [menu.open, close]);
  const lit = triggers.current[menu.open ? menu.key : hovered];
  return (
    <>
      <div ref={markRef} aria-hidden="true" />
      <div ref={dockRef} className="xs-dock" data-solo={solo || undefined} style={accent ? { '--scene': accent } : undefined}>
        <div aria-hidden="true" className="xs-strip" />
        <div ref={barRef} className="xs-bar">
        <div aria-hidden="true" className="xs-bar__shell" />
        <form role="search" className="xs-bar__row" onPointerLeave={() => setHovered('')}
          onSubmit={event => { event.preventDefault(); close(); search.submit(); }}>
          <span aria-hidden="true" className="xs-glide" data-on={lit ? '' : undefined}
            style={lit ? { width: lit.offsetWidth, transform: `translateX(${lit.offsetLeft}px)` } : undefined} />
          {/* Start page: an icon in the box, buttons under it. The round button comes in the top bar. */}
          {solo && <Search size={18} aria-hidden="true" className="xs-lead" />}
          <div className="xs-bar__query" onPointerEnter={() => setHovered('')}>
            <QueryField search={search} label={label} labelHidden={solo}
              placeholder={placeholder} onOpen={() => close()} listClass="xs-suggest--bar" />
          </div>
          {fields.map(item => (
            <Filter key={item.key} field={item} query={query} menuId={menuId} isOpen={menu.open && menu.key === item.key}
              active={active} setActive={setActive}
              register={element => { triggers.current[item.key] = element; }}
              onHover={() => setHovered(item.key)}
              onOpen={(index, instant, typed = '') => { setActive(index); setQuery(typed); setMenu({ key: item.key, open: true, instant }); }}
              onClose={close}
              onChoose={value => { close(); search.pick(item, value); }} />
          ))}
          <button type="submit" aria-label="Search" tabIndex={solo ? -1 : undefined} className="xs-submit"><Search size={18} aria-hidden="true" /></button>
        </form>
        <FilterMenu id={menuId} field={field} open={menu.open} instant={menu.instant} anchor={anchor}
          active={active} setActive={setActive} query={query} setQuery={value => { setQuery(value); setActive(0); }}
          onClose={close} onChoose={value => { close(); search.pick(field, value); }} />
        </div>
      </div>
      <div aria-hidden="true" className="xs-scrim" />
    </>
  );
}
