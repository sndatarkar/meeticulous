/**
 * SearchSheet.jsx — search and filters on phones: a full-screen sheet that rises from
 * the bottom and leaves the same way. Filters are chips, so one tap is enough; a long
 * list shows the first five, and a search box finds the rest.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Search, X } from 'lucide-react';
import useFocusTrap from '../community/useFocusTrap';
import { optionsFor } from './FilterMenu';
import QueryField from './QueryField';

const FEW = 5;

function Chips({ field, onPick }) {
  const name = useId();
  const [query, setQuery] = useState('');
  const long = Boolean(field.find) && field.options.length > FEW;
  const found = optionsFor(field, query);
  const kept = long ? found.filter((option, index) => index <= (query ? FEW - 1 : FEW) || option.value === field.value) : found;
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-[var(--space-4)] p-0 text-[length:var(--text-body)] font-semibold text-[var(--fg-1)]">{field.label}</legend>
      {long && (
        <div className="xs-menu__find xs-menu__find--sheet">
          <Search size={16} aria-hidden="true" />
          <input type="search" aria-label={field.find} placeholder={field.find} autoComplete="off" value={query} onChange={event => setQuery(event.target.value)}
            onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }} />
        </div>
      )}
      <div className="flex flex-wrap gap-[var(--space-3)]">
        {kept.map(option => (
          <label key={option.value} className="xs-chip">
            <input type="radio" name={name} className="sr-only" checked={option.value === field.value} onChange={() => onPick(field, option.value)} />
            <span>{option.label}</span>
          </label>
        ))}
        {!kept.length && <p role="status" className="m-0 text-[length:var(--text-body-s)] text-[var(--fg-2)]">Nothing matches. Try another word.</p>}
      </div>
    </fieldset>
  );
}

export default function SearchSheet({ open, onClose, fields, search, label, placeholder, onClear }) {
  const { ref, onKeyDown } = useFocusTrap(onClose);
  const inputRef = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    // On the root, as Navbar does: locking the body sent the page back to its top.
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => { root.style.overflow = previous; };
  }, [open]);

  return createPortal(
    <div ref={ref} role="dialog" aria-modal="true" aria-label="Search" aria-hidden={!open || undefined} data-leaving={!open || undefined}
      onKeyDown={onKeyDown} className="xs-sheet">
      <div className="flex items-center justify-between px-[var(--space-5)] py-[var(--space-4)]">
        <button type="button" onClick={onClose} aria-label="Close search"
          className="grid size-[var(--control-m)] place-items-center rounded-full border border-[var(--border-2)] bg-[var(--bg-surface)] text-[var(--fg-1)] transition-transform duration-150 active:scale-95 motion-reduce:active:scale-100">
          <X size={18} aria-hidden="true" />
        </button>
        <span aria-hidden="true" className="text-[length:var(--text-body)] font-semibold text-[var(--fg-1)]">{fields.length ? 'Search and filters' : 'Search'}</span>
        <span className="size-[var(--control-m)]" aria-hidden="true" />
      </div>
      <form role="search" onSubmit={event => { event.preventDefault(); search.submit(); }} className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 space-y-[var(--space-8)] overflow-auto overscroll-contain px-[var(--space-5)] pb-[var(--space-8)] pt-[var(--space-3)]">
          <div className="xs-field">
            <QueryField search={search} label={label} labelHidden placeholder={placeholder} inputRef={inputRef} listClass="xs-suggest--flow" />
          </div>
          {fields.map(field => <Chips key={field.key} field={field} onPick={search.pick} />)}
        </div>
        <div className="flex items-center justify-between border-t border-[var(--border-1)] bg-[var(--bg-surface)] px-[var(--space-5)] pt-[var(--space-4)] pb-[max(var(--space-4),env(safe-area-inset-bottom))]">
          <button type="button" onClick={onClear} className="min-h-[var(--control-m)] text-[length:var(--text-body-s)] font-semibold text-[var(--fg-1)] underline underline-offset-4">Clear all</button>
          <button type="submit" className="mt-btn mt-btn--primary"><Search size={18} aria-hidden="true" /> Search</button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
