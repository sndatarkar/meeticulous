// The words, and suggestions for them. ARIA combobox: focus stays in the box and the
// arrow keys point at rows. Used by the bar, and on phones by the card and the sheet.
import { useEffect, useId, useState } from 'react';
import { Briefcase, Download, GraduationCap, Search, User, X } from 'lucide-react';

const ICONS = { search: Search, host: User, service: Briefcase, course: GraduationCap, product: Download };

export default function QueryField({ search, label, labelHidden, placeholder, inputRef, inputClass = '', listClass = '', onOpen, children }) {
  const id = useId();
  const { draft, setDraft, submit, message, items, suggest, clear, openSuggestion, ideas = [], openIdea } = search;
  const [listOpen, setListOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const words = draft.trim();
  const showList = listOpen && (words.length >= 2 || (!words && ideas.length > 0));
  // An empty box may offer ideas; with words in it, the search itself and what matches.
  const rows = !showList ? [] : words ? [{ type: 'search', title: `Search “${words}”` }, ...items] : ideas.map(title => ({ type: 'idea', title }));

  const closeList = () => { setListOpen(false); setActive(-1); clear(); };
  const choose = row => { closeList(); if (row.type === 'search') submit(); else if (row.type === 'idea') openIdea(row.title); else openSuggestion(row.url); };
  // A search from the button beside the box, or a filter, ends the suggestions too.
  useEffect(() => { setListOpen(false); setActive(-1); }, [search.settled]);

  const onKeyDown = event => {
    if (event.key === 'Escape' && showList) {
      event.stopPropagation();
      closeList();
    } else if (showList && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive(current => (current + step + (current < 0 && step < 0 ? 1 : 0) + rows.length) % rows.length);
    } else if (event.key === 'Enter' && active > -1 && rows[active]) {
      event.preventDefault();
      choose(rows[active]);
    }
  };

  return (
    <>
      <div className="xs-query">
        <div className="min-w-0 flex-1">
          <label htmlFor={`${id}-q`} className={labelHidden ? 'sr-only' : 'xs-label'}>{label}</label>
          <input id={`${id}-q`} ref={inputRef} type="text" role="combobox" autoComplete="off" enterKeyHint="search"
            aria-expanded={showList} aria-controls={`${id}-list`} aria-autocomplete="list"
            aria-activedescendant={active > -1 ? `${id}-option-${active}` : undefined}
            aria-describedby={message ? `${id}-message` : undefined}
            value={draft} placeholder={placeholder} className={`xs-input ${inputClass}`}
            onFocus={() => { onOpen?.(); if (!words && ideas.length) setListOpen(true); }}
            onClick={() => { if (!words && ideas.length) setListOpen(true); }}
            onChange={event => { setDraft(event.target.value); setActive(-1); setListOpen(true); suggest(event.target.value); }}
            onKeyDown={onKeyDown}
            onBlur={() => { setListOpen(false); setActive(-1); }} />
        </div>
        {draft && (
          <button type="button" aria-label="Clear search words" className="xs-clear"
            onClick={() => { setDraft(''); closeList(); document.getElementById(`${id}-q`)?.focus(); }}>
            <X size={16} aria-hidden="true" />
          </button>
        )}
        {children}
      </div>
      {message && <p id={`${id}-message`} role="alert" className="xs-alert">{message}</p>}
      {showList && (
        <ul id={`${id}-list`} role="listbox" aria-label="Suggestions" className={`xs-suggest ${listClass}`}>
          {rows.map((row, index) => {
            const Icon = ICONS[row.type] || Search;
            return (
              <li key={row.url || row.title} id={`${id}-option-${index}`} role="option" aria-selected={index === active}
                data-active={index === active || undefined} className="xs-suggest__item"
                onPointerDown={event => event.preventDefault()}
                onClick={() => choose(row)}
                onPointerMove={() => setActive(index)}>
                <span className="grid size-[var(--space-9)] shrink-0 place-items-center rounded-full bg-[var(--bg-blush)] text-[var(--fg-brand)]">
                  <Icon size={18} aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[length:var(--text-body-s)] font-semibold text-[var(--fg-1)]">{row.title}</span>
                  {row.subtitle && <span className="block truncate text-[length:var(--text-caption)] text-[var(--fg-2)]">{row.subtitle}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
