/**
 * ExploreSearch.jsx — the search bar of the Explore hub.
 *
 * Start page (type = null): one box. Results pages: the same box plus the filters
 * of that type. It lives in the page, and once scrolled away a compact version sits
 * in the top bar (slots in Navbar.jsx): a panel on desktop, a full-screen sheet on phones.
 *
 * Props:
 *   type     — null, or a key of TYPES (config/exploreTypes.js)
 *   filters  — readFilters() result: the address is the source of truth
 *   facets   — { professions: [{ slug, label }], cities: [string], kinds: [{ value, label }] } from the API
 *   onSearch(q)      — the guest searched ('' clears the words; never sent on the start page)
 *   onFilter(patch)  — a filter changed, applied at once (results pages only)
 */
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Briefcase, ChevronDown, Download, GraduationCap, Search, User, X } from 'lucide-react';
import useFocusTrap from '../community/useFocusTrap';
import { useExploreMobileLayout } from '../guest/ExploreRecommendations';
import { KIND_OPTIONS, MODE_OPTIONS, PRICE_OPTIONS, TYPES } from '../../config/exploreTypes';
import useDocked from './useDocked';
import useSuggestions from './useSuggestions';
import './exploreSearch.css';

const NO_FILTERS = { q: '', category: '', service: '', city: '', mode: '', price: '', kind: '' };
const START_LABEL = 'What are you looking for?';
const same = (a, b) => a.toLowerCase() === b.toLowerCase();

// One native select per filter. A value the list doesn't have (a city with no
// hosts, a profession from an old link) is added, so the bar never lies about it.
function filterFields(type, filters, facets) {
  const withCurrent = (options, value) => {
    if (!value) return { options, value };
    const known = options.find(option => same(option.value, value));
    if (known) return { options, value: known.value };
    return { options: [...options, { value, label: value.replace(/-/g, ' ') }], value };
  };
  const all = {
    category: {
      label: 'Profession', any: 'Any profession',
      ...withCurrent((facets?.professions || []).map(p => ({ value: p.slug, label: p.label })), filters.category),
    },
    city: {
      label: 'City', any: 'Any city',
      ...withCurrent((facets?.cities || []).map(city => ({ value: city, label: city })), filters.city),
    },
    kind: {
      label: 'Type', any: 'Any type', value: filters.kind,
      options: KIND_OPTIONS.filter(option => option.value === filters.kind || facets?.kinds?.some(kind => kind.value === option.value)),
    },
    mode: { label: 'Where', any: 'Anywhere', options: MODE_OPTIONS, value: filters.mode },
    price: { label: 'Price', any: 'Any price', options: PRICE_OPTIONS, value: filters.price },
  };
  return (TYPES[type]?.filters || []).map(key => {
    const field = all[key];
    const chosen = field.options.find(option => option.value === field.value);
    return { key, ...field, summary: chosen?.label || '' };
  });
}

const bareInput = '!min-h-0 !border-0 !bg-transparent !p-0 !shadow-none !outline-none focus:!shadow-none focus:!outline-none';

function SearchForm({ type, fields, search, layout = 'bar', inputRef }) {
  const id = useId();
  const { draft, setDraft, submit, message, onFilter, items, suggest, clear, openSuggestion } = search;
  const [listOpen, setListOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const formRef = useRef(null);
  const solo = !type;
  const sheet = layout === 'sheet';
  const words = draft.trim();
  const showList = listOpen && words.length >= 2;
  const rows = showList ? [{ type: 'search', title: `Search “${words}”` }, ...items] : [];

  const closeList = () => { setListOpen(false); setActive(-1); clear(); };
  const run = () => { closeList(); submit(); };
  const choose = row => { closeList(); if (row.type === 'search') submit(); else openSuggestion(row.url); };

  useEffect(() => {
    if (!listOpen) return undefined;
    const away = event => { if (!formRef.current?.contains(event.target)) setListOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [listOpen]);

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

  const fieldBox = sheet
    ? 'rounded-md border border-[var(--border-2)] bg-[var(--bg-surface)] px-[var(--space-5)] py-[var(--space-3)]'
    : 'rounded-md border border-[var(--border-1)] px-[var(--space-4)] py-[var(--space-2)] lg:rounded-full lg:border-transparent lg:px-[var(--space-5)] lg:py-[var(--space-3)]';
  const fieldState = 'transition-colors duration-150 hover:bg-[var(--bg-page)] focus-within:bg-[var(--bg-sunken)]';

  const queryField = (
    <div className={`relative flex min-w-0 items-center gap-[var(--space-2)] text-left ${solo && !sheet
      ? 'flex-1 px-[var(--space-5)] py-[var(--space-3)] sm:px-[var(--space-6)]'
      : `${fieldBox} ${fieldState} ${sheet ? '' : 'lg:flex-[2.2]'}`}`}>
      <div className="min-w-0 flex-1">
        <label htmlFor={`${id}-q`} className={solo ? 'sr-only' : 'block text-xs font-semibold text-[var(--fg-1)]'}>
          {solo ? START_LABEL : 'Search'}
        </label>
        <input id={`${id}-q`} ref={inputRef} type="text" role="combobox" autoComplete="off" enterKeyHint="search"
          aria-expanded={showList} aria-controls={`${id}-list`} aria-autocomplete="list"
          aria-activedescendant={active > -1 ? `${id}-option-${active}` : undefined}
          aria-describedby={message ? `${id}-message` : undefined}
          value={draft}
          onChange={event => { setDraft(event.target.value); setActive(-1); setListOpen(true); suggest(event.target.value); }}
          onKeyDown={onKeyDown}
          onBlur={() => { setListOpen(false); setActive(-1); }}
          placeholder={solo ? 'Try “mock interview” or “resume template”' : TYPES[type].placeholder}
          className={`block w-full ${bareInput} text-ellipsis leading-normal !text-[var(--fg-1)] placeholder:text-[var(--fg-2)] ${solo ? 'text-base sm:text-lg' : 'text-base'}`} />
      </div>
      {draft && (
        <button type="button" aria-label="Clear search words"
          onClick={() => { setDraft(''); closeList(); document.getElementById(`${id}-q`)?.focus(); }}
          className="-mr-[var(--space-2)] grid size-[var(--control-m)] shrink-0 place-items-center rounded-full text-[var(--fg-2)] hover:text-[var(--fg-brand)]">
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );

  // Two columns on phones: an odd last filter takes the whole row.
  const wide = index => (!sheet && fields.length % 2 && index === fields.length - 1 ? 'max-lg:col-span-2' : '');
  const selects = fields.map((field, index) => (
    <div key={field.key} className={`relative min-w-0 ${wide(index)} text-left ${fieldBox} ${fieldState} lg:flex-1 ${sheet ? '' : 'lg:before:absolute lg:before:left-0 lg:before:top-1/2 lg:before:h-[var(--space-8)] lg:before:w-px lg:before:-translate-y-1/2 lg:before:bg-[var(--border-2)]'}`}>
      <label htmlFor={`${id}-${field.key}`} className="block text-xs font-semibold text-[var(--fg-1)]">{field.label}</label>
      <select id={`${id}-${field.key}`} value={field.value}
        onChange={event => {
          closeList();
          onFilter(field.key === 'category'
            ? { category: event.target.value, service: '' }
            : { [field.key]: event.target.value });
        }}
        className={`block w-full cursor-pointer appearance-none ${bareInput} !bg-none !pr-[var(--space-6)] text-ellipsis text-base leading-normal ${field.value ? '!text-[var(--fg-1)]' : '!text-[var(--fg-2)]'}`}>
        <option value="">{field.any}</option>
        {field.options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      <ChevronDown size={16} aria-hidden="true" className="pointer-events-none absolute bottom-[var(--space-4)] right-[var(--space-4)] text-[var(--fg-2)]" />
    </div>
  ));

  const submitButton = (
    <button type="submit" aria-label={sheet ? undefined : 'Search'}
      className={`flex shrink-0 items-center justify-center gap-[var(--space-2)] rounded-full bg-[var(--action-primary)] font-semibold text-[var(--fg-on-brand)] transition-[background-color,transform] duration-150 hover:bg-[var(--action-primary-hover)] active:scale-[0.97] motion-reduce:active:scale-100 ${sheet
        ? 'h-[var(--control-l)] px-[var(--space-7)]' : 'size-[var(--space-10)]'}`}>
      <Search size={18} aria-hidden="true" />
      {sheet && 'Search'}
    </button>
  );

  const list = showList && (
    <ul id={`${id}-list`} role="listbox" aria-label="Suggestions"
      className={`m-0 list-none rounded-xl border border-[var(--border-1)] bg-[var(--bg-surface)] p-[var(--space-3)] text-left ${sheet
        ? 'mt-[var(--space-3)]'
        : 'absolute inset-x-0 top-full z-30 mt-[var(--space-3)] max-w-3xl [box-shadow:var(--shadow-lg)]'}`}>
      {rows.map((row, index) => {
        const Icon = { search: Search, host: User, service: Briefcase, course: GraduationCap, product: Download }[row.type] || Search;
        return (
          <li key={row.url || 'search'} id={`${id}-option-${index}`} role="option" aria-selected={index === active}
            onPointerDown={event => event.preventDefault()}
            onClick={() => choose(row)}
            onPointerMove={() => setActive(index)}
            className={`flex min-h-[var(--control-l)] cursor-pointer items-center gap-[var(--space-4)] rounded-md px-[var(--space-3)] py-[var(--space-2)] ${index === active ? 'bg-[var(--bg-page)]' : ''}`}>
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
  );

  const alert = message && (
    <p id={`${id}-message`} role="alert" className="m-0 mt-[var(--space-2)] px-[var(--space-5)] text-left text-sm text-[var(--danger)]">{message}</p>
  );

  const onSubmit = event => { event.preventDefault(); run(); };

  if (sheet) {
    return (
      <form ref={formRef} onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 space-y-[var(--space-3)] overflow-auto overscroll-contain px-[var(--space-5)] pb-[var(--space-6)]">
          <div>{queryField}{alert}{list}</div>
          {selects}
        </div>
        <div className="flex items-center justify-between border-t border-[var(--border-1)] bg-[var(--bg-surface)] px-[var(--space-5)] pt-[var(--space-4)] pb-[max(var(--space-4),env(safe-area-inset-bottom))]">
          <button type="button" onClick={() => { closeList(); setDraft(''); onFilter(NO_FILTERS); }}
            className="min-h-[var(--control-m)] text-[length:var(--text-body-s)] font-semibold text-[var(--fg-1)] underline underline-offset-4">
            Clear all
          </button>
          {submitButton}
        </div>
      </form>
    );
  }

  return (
    <div ref={formRef} className="relative">
      <form role="search" onSubmit={onSubmit}
        className={`border border-[var(--border-2)] bg-[var(--bg-surface)] [box-shadow:var(--shadow-md)] focus-within:border-[var(--focus-ring-color)] ${solo
          ? 'flex items-center rounded-full p-[var(--space-2)]'
          : 'grid grid-cols-2 gap-[var(--space-2)] rounded-xl p-[var(--space-3)] lg:flex lg:items-center lg:gap-0 lg:rounded-full lg:p-[var(--space-2)]'}`}>
        {solo ? <>{queryField}{submitButton}</> : (
          <>
            {/* Below lg the box and button share the first row; from lg all sit in one pill. */}
            <div className="col-span-2 flex min-w-0 items-center gap-[var(--space-2)] lg:contents [&>div]:flex-1">{queryField}<span className="lg:hidden">{submitButton}</span></div>
            {selects}
            <span className="hidden pl-[var(--space-2)] lg:block">{submitButton}</span>
          </>
        )}
      </form>
      {alert}
      {list}
    </div>
  );
}

function SearchSheet({ onClose, children, inputRef }) {
  const { ref, onKeyDown } = useFocusTrap(onClose);
  useEffect(() => { inputRef.current?.focus(); }, [inputRef]);
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, []);
  return createPortal(
    <div ref={ref} role="dialog" aria-modal="true" aria-label="Search" onKeyDown={onKeyDown}
      className="explore-search-sheet fixed inset-0 z-[60] flex h-[100dvh] flex-col bg-[var(--bg-page)]">
      <div className="flex items-center justify-between px-[var(--space-5)] py-[var(--space-4)]">
        <button type="button" onClick={onClose} aria-label="Close search"
          className="grid size-[var(--control-m)] place-items-center rounded-full border border-[var(--border-2)] bg-[var(--bg-surface)] text-[var(--fg-1)]">
          <X size={18} aria-hidden="true" />
        </button>
        <span aria-hidden="true" className="text-[length:var(--text-body-s)] font-semibold text-[var(--fg-1)]">Search</span>
        <span className="size-[var(--control-m)]" aria-hidden="true" />
      </div>
      {children}
    </div>,
    document.body,
  );
}

// The bar slides between its place in the page and the top bar, as Find did.
function slideFrom(element, from) {
  if (!element?.animate || !from?.width) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return;
  const to = element.getBoundingClientRect();
  if (!to.width) return;
  const styles = getComputedStyle(element);
  // Cap the distance: a fast scroll must not send the bar across the whole screen.
  const offset = Math.max(-96, Math.min(96, from.top - to.top));
  element.animate(
    [{ transform: `translateY(${offset}px)`, opacity: 0.4 }, { transform: 'none', opacity: 1 }],
    { duration: parseFloat(styles.getPropertyValue('--dur-base')) || 220, easing: styles.getPropertyValue('--ease-out').trim() || 'ease-out' },
  );
}

export default function ExploreSearch({ type, filters, facets, onSearch, onFilter }) {
  const navigate = useNavigate();
  const mobile = useExploreMobileLayout();
  const anchorRef = useRef(null);
  const inlineRef = useRef(null);
  const compactRef = useRef(null);
  const compactRect = useRef(null);
  const panelRef = useRef(null);
  const panelInputRef = useRef(null);
  const docked = useDocked(anchorRef, mobile);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(filters.q);
  const [message, setMessage] = useState('');
  const { items, suggest, clear } = useSuggestions();

  // Follow the address: Back, "Clear search" and a typed city moving to its filter.
  useEffect(() => { setDraft(filters.q); setMessage(''); }, [filters]);
  // Scrolling back to the page's own bar closes the desktop panel. The phone sheet
  // covers the page, so it stays until the guest closes it.
  useEffect(() => { if (!docked && !mobile) setOpen(false); }, [docked, mobile]);

  useLayoutEffect(() => {
    if (docked) {
      slideFrom(compactRef.current, inlineRef.current?.getBoundingClientRect());
      compactRect.current = compactRef.current?.getBoundingClientRect();
    } else if (compactRect.current) {
      slideFrom(inlineRef.current, compactRect.current);
      compactRect.current = null;
    }
  }, [docked]);

  const close = () => { setOpen(false); clear(); compactRef.current?.focus(); };
  useEffect(() => { if (open && !mobile) panelInputRef.current?.focus(); }, [open, mobile]);
  useEffect(() => {
    if (!open || mobile) return undefined;
    const away = event => {
      if (!panelRef.current?.contains(event.target) && !compactRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open, mobile]);

  const submit = () => {
    const q = draft.trim();
    if (q.length === 1) { setMessage('Enter at least 2 characters to search.'); return; }
    setMessage('');
    if (!q && !type) return;
    setOpen(false);
    onSearch(q);
  };

  // Words typed but not searched yet count too: the box must not promise what the list ignores.
  const applyFilter = patch => {
    const words = draft.trim();
    const pending = words !== filters.q && words.length !== 1 && !('q' in patch);
    onFilter?.(pending ? { ...patch, q: words } : patch);
  };

  const search = {
    draft, submit, message, onFilter: applyFilter, items, suggest, clear,
    setDraft: value => { setDraft(value); setMessage(''); },
    openSuggestion: url => { setOpen(false); navigate(url); },
  };
  const fields = filterFields(type, filters, facets);

  const slot = docked || open
    ? document.getElementById(mobile ? 'explore-navbar-filter-trigger' : 'explore-navbar-filter')
    : null;
  const summary = type
    ? [filters.q || 'Search', ...fields.slice(0, mobile ? 0 : 2).map(field => field.summary || field.label)]
    : [START_LABEL];

  const compact = slot && (
    <button ref={compactRef} type="button" aria-expanded={open}
      aria-label={`Edit search: ${summary.join(', ')}`}
      onClick={() => setOpen(current => !current)}
      className="mx-auto flex h-[var(--control-m)] w-full max-w-md items-center rounded-full border border-[var(--border-2)] bg-[var(--bg-surface)] pl-[var(--space-3)] pr-[var(--space-1)] text-[length:var(--text-body-s)] font-medium text-[var(--fg-1)] transition-colors duration-150 [box-shadow:var(--shadow-sm)] hover:border-[var(--focus-ring-color)]">
      {summary.map((part, index) => (
        <span key={`${part}-${index}`} className={`min-w-0 flex-1 truncate px-[var(--space-3)] ${index ? 'border-l border-[var(--border-2)]' : ''}`}>{part}</span>
      ))}
      <span className="grid size-[var(--control-s)] shrink-0 place-items-center rounded-full bg-[var(--action-primary)] text-[var(--fg-on-brand)]">
        <Search size={16} aria-hidden="true" />
      </span>
    </button>
  );

  return (
    <div ref={anchorRef}>
      {/* Stays in place while docked, so the page never jumps; visibility keeps it out of reach. */}
      <div ref={inlineRef} style={docked ? { visibility: 'hidden' } : undefined}>
        <SearchForm type={type} fields={fields} search={search} />
      </div>

      {slot && createPortal(
        <>
          {compact}
          {open && !mobile && (
            <div ref={panelRef} onKeyDown={event => { if (event.key === 'Escape') close(); }}
              className="explore-search-panel absolute left-1/2 top-full mt-[var(--space-4)] w-[min(64rem,calc(100vw-2rem))] -translate-x-1/2">
              <SearchForm type={type} fields={fields} search={search} inputRef={panelInputRef} />
            </div>
          )}
        </>,
        slot,
      )}

      {/* Rendered in the page, not the body: #root isolates, so a body overlay would dim the top bar too. */}
      {open && !mobile && <div aria-hidden="true" className="fixed inset-0 z-40 bg-[var(--bg-overlay)]" />}

      {open && mobile && (
        <SearchSheet onClose={close} inputRef={panelInputRef}>
          <SearchForm type={type} fields={fields} search={search} layout="sheet" inputRef={panelInputRef} />
        </SearchSheet>
      )}
    </div>
  );
}
