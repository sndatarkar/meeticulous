/**
 * SearchSheet.jsx — search and filters on phones: a full-screen sheet that rises from
 * the bottom and leaves the same way. The filters are one list, a row each with what is
 * chosen now; a row opens into its options, one at a time, and closes on a choice.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import useFocusTrap from '../community/useFocusTrap';
import { optionsFor } from './FilterMenu';
import QueryField from './QueryField';

const FEW = 5; // a longer list gets a search box

function Row({ field, open, onToggle, onPick }) {
  const id = useId();
  const [query, setQuery] = useState('');
  useEffect(() => { setQuery(''); }, [open]);
  const found = optionsFor(field, query);
  return (
    <div role="group" aria-label={field.label} className="border-b border-[var(--border-1)] last:border-b-0">
      <button type="button" aria-expanded={open} aria-controls={id} onClick={onToggle}
        className="flex min-h-[var(--space-11)] w-full items-center gap-[var(--space-4)] px-[var(--space-5)] text-left">
        <span className="shrink-0 text-[length:var(--text-body)] font-semibold text-[var(--fg-1)]">{field.label}</span>{' '}
        <span className={`min-w-0 flex-1 truncate text-right text-[length:var(--text-body-s)] ${field.value ? 'font-semibold text-[var(--fg-brand)]' : 'text-[var(--fg-2)]'}`}>{field.summary || field.any}</span>
        <ChevronDown size={18} aria-hidden="true" className={`shrink-0 text-[var(--fg-2)] transition-transform duration-[var(--dur-base)] ${open ? 'rotate-180' : ''}`} />
      </button>
      <div id={id} hidden={!open}>
        {open && (
          <div className="xs-options">
            {field.find && field.options.length > FEW && (
              <div className="xs-menu__find">
                <Search size={16} aria-hidden="true" />
                <input type="search" aria-label={field.find} placeholder={field.find} autoComplete="off" value={query} onChange={event => setQuery(event.target.value)}
                  onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }} />
              </div>
            )}
            <div className="xs-options__list">
              {found.map(option => (
                <label key={option.value} className="xs-option">
                  <input type="radio" name={id} className="sr-only" checked={option.value === field.value}
                    onChange={() => onPick(field, option.value)} onClick={event => { if (event.detail) onToggle(); }} />
                  <span className="min-w-0 truncate">{option.label}</span>
                  <Check size={18} aria-hidden="true" className="xs-option__check" />
                </label>
              ))}
            </div>
            {!found.length && <p role="status" className="xs-menu__none">Nothing matches. Try another word.</p>}
          </div>
        )}
      </div>
    </div>
  );
}

export default function SearchSheet({ open, onClose, fields, search, label, placeholder, onClear }) {
  const { ref, onKeyDown } = useFocusTrap(onClose);
  const inputRef = useRef(null);
  const [row, setRow] = useState(''); // the filter that is open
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
        <div className="flex-1 space-y-[var(--space-6)] overflow-auto overscroll-contain px-[var(--space-5)] pb-[var(--space-8)] pt-[var(--space-3)]">
          <div className="xs-field">
            <QueryField search={search} label={label} labelHidden placeholder={placeholder} inputRef={inputRef} listClass="xs-suggest--flow" />
          </div>
          {fields.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-[var(--border-1)] bg-[var(--bg-surface)]">
              {fields.map(field => (
                <Row key={field.key} field={field} open={row === field.key} onPick={search.pick}
                  onToggle={() => setRow(current => (current === field.key ? '' : field.key))} />
              ))}
            </div>
          )}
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
