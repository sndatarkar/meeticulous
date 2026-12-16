/**
 * SearchBar.jsx — the search bar on tablets and desktops. One element for both places:
 * in the page, and docked in the top bar once its place has scrolled up there
 * (useDockedBar). The words, the focus and an open menu survive the trip.
 *
 * Start page (solo): only the words at rest; the filters join when it docks.
 */
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import FilterMenu from './FilterMenu';
import QueryField from './QueryField';
import useDockedBar from './useDockedBar';
import useListKeys from './useListKeys';

function Filter({ field, menuId, isOpen, active, setActive, onOpen, onClose, onChoose, register, onHover }) {
  const options = [{ value: '', label: field.any }, ...field.options];
  const selected = options.findIndex(option => option.value === field.value);
  const onKeyDown = useListKeys({
    options, isOpen, active, setActive, selected, choose: onChoose,
    open: index => onOpen(index, true), close: () => onClose(true),
  });
  return (
    <button type="button" role="combobox" ref={register} data-bar-part={field.key} data-set={field.value ? '' : undefined}
      aria-label={field.label} aria-haspopup="listbox" aria-expanded={isOpen} aria-controls={menuId}
      aria-activedescendant={isOpen ? `${menuId}-${active}` : undefined}
      className="xs-filter" onKeyDown={onKeyDown} onPointerEnter={onHover}
      onClick={() => (isOpen ? onClose(false) : onOpen(Math.max(0, selected), false))}>
      <span className="min-w-0 flex-1">
        <span className="xs-label" aria-hidden="true">{field.label}</span>
        <span className="xs-value">{field.summary || <><span className="xs-any">{field.any}</span><span className="xs-name">{field.label}</span></>}</span>
      </span>
      <ChevronDown size={16} aria-hidden="true" className="xs-chevron" />
    </button>
  );
}

export default function SearchBar({ solo, fields, search, label, placeholder, enabled }) {
  const menuId = useId();
  const anchorRef = useRef(null);
  const barRef = useRef(null);
  const triggers = useRef({});
  const { docked, height } = useDockedBar(anchorRef, barRef, enabled);
  const [menu, setMenu] = useState({ key: '', open: false, instant: false });
  const [active, setActive] = useState(0);
  const [hovered, setHovered] = useState('');
  const shown = docked || !solo ? fields : [];
  const field = fields.find(item => item.key === menu.key);

  const close = useCallback((instant = false) => setMenu(current => (current.open ? { ...current, open: false, instant } : current)), []);
  const anchor = useCallback(() => triggers.current[menu.key], [menu.key]);

  useEffect(() => {
    if (!menu.open) return undefined;
    const away = event => { if (!barRef.current?.contains(event.target)) close(); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [menu.open, close]);
  // Its filter may have gone with the bar (start page), and the panel has a new place to hang from.
  useEffect(() => { close(true); setHovered(''); }, [docked, close]);

  const lit = triggers.current[menu.open ? menu.key : hovered];
  return (
    <div ref={anchorRef} style={docked ? { height } : undefined}>
      <div aria-hidden="true" className="xs-strip" data-docked={docked || undefined} />
      <div ref={barRef} className="xs-bar" data-docked={docked || undefined} data-solo={(solo && !docked) || undefined}>
        <div aria-hidden="true" data-bar-shell="shell" className="xs-bar__shell" />
        <form role="search" className="xs-bar__row" onPointerLeave={() => setHovered('')}
          onSubmit={event => { event.preventDefault(); close(); search.submit(); }}>
          <span aria-hidden="true" className="xs-glide" data-on={lit ? '' : undefined}
            style={lit ? { width: lit.offsetWidth, transform: `translateX(${lit.offsetLeft}px)` } : undefined} />
          <div data-bar-part="q" className="xs-bar__query" onPointerEnter={() => setHovered('')}>
            <QueryField search={search} label={docked ? 'Search' : label} labelHidden={solo || docked}
              placeholder={docked ? 'Search' : placeholder} onOpen={() => close()} listClass="xs-suggest--bar" />
          </div>
          {shown.map(item => (
            <Filter key={item.key} field={item} menuId={menuId} isOpen={menu.open && menu.key === item.key}
              active={active} setActive={setActive}
              register={element => { triggers.current[item.key] = element; }}
              onHover={() => setHovered(item.key)}
              onOpen={(index, instant) => { setActive(index); setMenu({ key: item.key, open: true, instant }); }}
              onClose={close}
              onChoose={value => { close(); search.pick(item, value); }} />
          ))}
          <button type="submit" aria-label="Search" data-bar-part="submit" className="xs-submit"><Search size={18} aria-hidden="true" /></button>
        </form>
        <FilterMenu id={menuId} field={field} open={menu.open} instant={menu.instant} anchor={anchor}
          active={active} setActive={setActive} onChoose={value => { close(); search.pick(field, value); }} />
      </div>
    </div>
  );
}
