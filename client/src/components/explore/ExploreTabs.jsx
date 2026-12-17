import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { OPEN_TYPES, TYPES } from '../../config/exploreTypes';
import { tabHref } from '../../utils/exploreUrl';

// The way across the Explore pages. They are links, not ARIA tabs: each is its own page.
// Start page: type = null and no counts. `counts` may lack a page whose list failed to load.
export default function ExploreTabs({ type, filters, counts = {}, extra, state }) {
  const listRef = useRef(null);
  // On a phone the open page may start off screen. Moves the row only, never the page.
  useEffect(() => {
    const list = listRef.current;
    const open = list?.querySelector('[aria-current]');
    if (open) list.scrollLeft = open.offsetLeft - (list.clientWidth - open.offsetWidth) / 2;
  }, [type]);

  return (
    <nav aria-label="Explore pages">
      <ul ref={listRef} className={`relative -mx-[var(--space-2)] my-0 flex list-none gap-[var(--space-3)] overflow-x-auto p-[var(--space-2)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${type ? '' : 'sm:justify-center'}`}>
        {OPEN_TYPES.map(name => {
          const { label } = TYPES[name];
          const count = counts[name];
          const open = name === type;
          return (
            <li key={name} className="shrink-0">
              <Link to={tabHref(name, filters, extra)} state={state} aria-current={open ? 'page' : undefined}
                aria-label={count == null ? undefined : `${label}, ${count} match${count === 1 ? '' : 'es'}`}
                className={`inline-flex min-h-[var(--control-m)] items-center gap-[var(--space-3)] rounded-full border px-[var(--space-5)] text-[length:var(--text-body-s)] font-semibold transition-colors duration-150 hover:no-underline ${open
                  ? 'border-[var(--action-primary)] bg-[var(--action-primary)] text-[var(--fg-on-brand)]'
                  : 'border-[var(--border-2)] bg-[var(--bg-surface)] text-[var(--fg-1)] hover:bg-[var(--bg-blush)]'}`}>
                {label}
                {count != null && <span className={`font-medium tabular-nums ${open ? '' : 'text-[var(--fg-2)]'}`}>{count}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
