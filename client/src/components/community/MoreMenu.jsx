import { useEffect, useRef, useState } from 'react';
import { Ellipsis } from 'lucide-react';

// Overflow menu for edit / delete / report. `items` = [{label, onSelect}]; Esc or an outside
// click closes it. Returns null when there is nothing to offer.
// Optional per item: `href` (renders a link, opened in a new tab), `icon` (a Lucide
// component), `danger` (destructive styling). `size="m"` gives a 44px trigger and 44px rows
// for touch surfaces (the host Services list); the default stays the compact community size.
export default function MoreMenu({ label = 'More', items, size = 's' }) {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const ref = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  // Near the bottom of the screen the menu opens upward: dropping down, it landed on the
  // fixed tab bar (and its raised + button). 240px ≈ the bar plus a three-item menu.
  // ponytail: a fixed threshold, not measured collision; measure if menus grow longer.
  const toggle = () => {
    if (!open) setUp((ref.current?.getBoundingClientRect().bottom ?? 0) > window.innerHeight - 240);
    setOpen((o) => !o);
  };

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      // Hand focus back to the trigger only when it was inside the menu (keyboard use).
      if (ref.current?.contains(document.activeElement)) triggerRef.current?.focus();
    };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);

  // Opening moves focus into the menu so arrow keys work straight away.
  useEffect(() => {
    if (open) menuRef.current?.querySelector('[role="menuitem"]')?.focus();
  }, [open]);

  // Arrow keys move between items (menu pattern); Home/End jump to the ends.
  const onMenuKey = (e) => {
    const els = Array.from(menuRef.current?.querySelectorAll('[role="menuitem"]') || []);
    if (!els.length) return;
    const i = els.indexOf(document.activeElement);
    let next = null;
    if (e.key === 'ArrowDown') next = els[(i + 1) % els.length];
    else if (e.key === 'ArrowUp') next = els[(i - 1 + els.length) % els.length];
    else if (e.key === 'Home') next = els[0];
    else if (e.key === 'End') next = els[els.length - 1];
    else if (e.key === 'Tab') setOpen(false);
    if (next) { e.preventDefault(); next.focus(); }
  };

  if (!items.length) return null;
  const touch = size === 'm';
  return (
    <span ref={ref} className="mt-more">
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
        className={`mt-btn mt-btn--ghost mt-iconbtn ${touch ? '' : 'mt-btn--s'}`}
      >
        <Ellipsis size={touch ? 20 : 16} aria-hidden="true" />
      </button>
      {open && (
        <div
          ref={menuRef}
          className={`mt-menu ${up ? 'mt-menu--up' : ''} ${touch ? 'mt-menu--touch' : ''}`}
          role="menu"
          aria-label={label}
          onKeyDown={onMenuKey}
        >
          {items.map((it) => {
            const cls = `mt-menu__item ${it.danger ? 'mt-menu__item--danger' : ''}`;
            const body = <>{it.icon && <it.icon size={18} aria-hidden="true" />}{it.label}</>;
            const pick = () => { setOpen(false); it.onSelect?.(); };
            return it.href ? (
              <a key={it.label} role="menuitem" className={cls} href={it.href} target="_blank" rel="noreferrer" onClick={pick}>{body}</a>
            ) : (
              <button key={it.label} type="button" role="menuitem" className={cls} onClick={pick}>{body}</button>
            );
          })}
        </div>
      )}
    </span>
  );
}
