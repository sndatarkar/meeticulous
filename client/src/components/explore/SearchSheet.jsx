/**
 * SearchSheet.jsx — search and filters on phones: a full-screen sheet that rises from
 * the bottom and leaves the same way. Filters are chips, so one tap is enough; a long
 * list shows the first few until asked for the rest.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Search, X } from 'lucide-react';
import useFocusTrap from '../community/useFocusTrap';
import QueryField from './QueryField';

const FEW = 8;

function Chips({ field, onPick }) {
  const name = useId();
  const [all, setAll] = useState(false);
  const options = [{ value: '', label: field.any }, ...field.options];
  const shown = all ? options : options.filter((option, index) => index < FEW || option.value === field.value);
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-[var(--space-4)] p-0 text-[length:var(--text-body)] font-semibold text-[var(--fg-1)]">{field.label}</legend>
      <div className="flex flex-wrap gap-[var(--space-3)]">
        {shown.map(option => (
          <label key={option.value} className="xs-chip">
            <input type="radio" name={name} className="sr-only" checked={option.value === field.value} onChange={() => onPick(field, option.value)} />
            <span>{option.label}</span>
          </label>
        ))}
        {shown.length < options.length && (
          <button type="button" onClick={() => setAll(true)} className="min-h-[var(--control-m)] px-[var(--space-3)] text-[length:var(--text-body-s)] font-semibold text-[var(--fg-brand)] underline underline-offset-4">
            {`Show all ${options.length - 1}`}
          </button>
        )}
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
        <span aria-hidden="true" className="text-[length:var(--text-body)] font-semibold text-[var(--fg-1)]">Search and filters</span>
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
