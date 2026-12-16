/**
 * ExploreSearch.jsx — search and filters of the Explore hub.
 *
 * Tablets and desktops: SearchBar, which becomes part of the top bar as the page scrolls.
 * Render it directly inside the page's tall container (see SearchBar).
 * Phones: the words in the page, and a full-screen SearchSheet for the rest, also
 * opened from the top bar once the page has scrolled.
 *
 * Props:
 *   type     — null on the start page (words only at rest; docked, the filters of
 *              Services join), or a key of TYPES (config/exploreTypes.js)
 *   filters  — readFilters() result: the address is the source of truth
 *   facets   — { professions: [{ slug, label }], cities: [string], kinds: [{ value, label }] } from the API
 *   onSearch(q)      — the guest searched ('' clears the words; never sent on the start page)
 *   onFilter(patch)  — a filter changed, applied at once
 */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Search, SlidersHorizontal } from 'lucide-react';
import { useExploreMobileLayout } from '../guest/ExploreRecommendations';
import { KIND_OPTIONS, MODE_OPTIONS, PRICE_OPTIONS, TYPES } from '../../config/exploreTypes';
import QueryField from './QueryField';
import SearchBar from './SearchBar';
import SearchSheet from './SearchSheet';
import motionMs from './motionMs';
import useSuggestions from './useSuggestions';
import './exploreSearch.css';

const NO_FILTERS = { q: '', category: '', service: '', city: '', mode: '', price: '', kind: '' };
const START_LABEL = 'What are you looking for?';
const START_PLACEHOLDER = 'Try “mock interview” or “resume template”';
const same = (a, b) => a.toLowerCase() === b.toLowerCase();

// A value the list doesn't have (a city with no hosts, a profession from an old link)
// is added, so the bar never lies about it.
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
  return TYPES[type].filters.map(key => {
    const field = all[key];
    const chosen = field.options.find(option => option.value === field.value);
    return { key, ...field, summary: chosen?.label || '' };
  });
}

// Keeps something on screen while it leaves. With reduced motion it goes at once.
function usePresence(open) {
  const [present, setPresent] = useState(open);
  useEffect(() => {
    if (open) { setPresent(true); return undefined; }
    const leave = motionMs('--dur-base');
    if (!leave) { setPresent(false); return undefined; }
    const timer = setTimeout(() => setPresent(false), leave);
    return () => clearTimeout(timer);
  }, [open]);
  return open || present;
}

// Phones: true once the search card has scrolled out of view.
function usePassed(ref, enabled) {
  const [passed, setPassed] = useState(false);
  useEffect(() => {
    if (!enabled) { setPassed(false); return undefined; }
    const update = () => {
      const row = document.querySelector('[data-navbar-main-row]');
      if (row && ref.current) setPassed(ref.current.getBoundingClientRect().bottom <= row.getBoundingClientRect().bottom);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => { window.removeEventListener('scroll', update); window.removeEventListener('resize', update); };
  }, [ref, enabled]);
  return passed;
}

export default function ExploreSearch({ type, filters, facets, onSearch, onFilter }) {
  const navigate = useNavigate();
  const phone = useExploreMobileLayout();
  const cardRef = useRef(null);
  const openerRef = useRef(null);
  const passed = usePassed(cardRef, phone);
  const [open, setOpen] = useState(false);
  const sheet = usePresence(open && phone);
  const [draft, setDraft] = useState(filters.q);
  const [message, setMessage] = useState('');
  const [settled, setSettled] = useState(0); // goes up with every search or filter: suggestions are over
  // The start page's sheet: choosing a filter would leave for the results and close it, so
  // filters wait here until Search. Elsewhere they apply at once.
  const [staged, setStaged] = useState({});
  const staging = !type && open && phone;
  const { items, suggest, clear } = useSuggestions();

  // Follow the address: Back, "Clear search" and a typed city moving to its filter.
  useEffect(() => { setDraft(filters.q); setMessage(''); }, [filters]);

  const close = () => { setOpen(false); setStaged({}); clear(); openerRef.current?.focus(); };
  const endSuggestions = () => { clear(); setSettled(count => count + 1); };
  const submit = () => {
    const q = draft.trim();
    endSuggestions();
    if (q.length === 1) { setMessage('Enter at least 2 characters to search.'); return; }
    setMessage('');
    const chosen = Object.values(staged).some(Boolean);
    if (!q && !type && !chosen) return;
    setOpen(false);
    setStaged({});
    if (chosen) onFilter({ ...staged, q }); else onSearch(q);
  };

  // Words typed but not searched yet count too: the box must not promise what the list ignores.
  const applyFilter = patch => {
    if (staging) { setStaged(current => ({ ...current, ...patch })); return; }
    const words = draft.trim();
    const pending = words !== filters.q && words.length !== 1 && !('q' in patch);
    onFilter?.(pending ? { ...patch, q: words } : patch);
  };

  const search = {
    draft, submit, settled, message, items, suggest, clear,
    setDraft: value => { setDraft(value); setMessage(''); },
    pick: (field, value) => {
      endSuggestions();
      applyFilter(field.key === 'category' ? { category: value, service: '' } : { [field.key]: value });
    },
    openSuggestion: url => { setOpen(false); navigate(url); },
  };
  const fields = filterFields(type || 'services', { ...filters, ...staged }, facets);
  const label = type ? 'Search' : START_LABEL;
  const placeholder = type ? TYPES[type].placeholder : START_PLACEHOLDER;

  if (!phone) return <SearchBar solo={!type} fields={fields} search={search} label={label} placeholder={placeholder} />;

  const on = fields.filter(field => field.value).length;
  const summary = filters.q || (type ? 'Search' : START_LABEL);
  const slot = passed || open ? document.getElementById('explore-navbar-filter-trigger') : null;
  const openSheet = event => { openerRef.current = event.currentTarget; setOpen(true); };
  return (
    <div ref={cardRef} className={type ? undefined : 'px-[var(--space-5)]'}>
      <form role="search" onSubmit={event => { event.preventDefault(); submit(); }} style={passed ? { visibility: 'hidden' } : undefined}
        className="flex items-center gap-[var(--space-3)]">
        <div className="xs-field min-w-0 flex-1">
          <QueryField search={search} label={label} labelHidden placeholder={placeholder} listClass="xs-suggest--bar">
            <button type="submit" aria-label="Search" className="xs-submit"><Search size={18} aria-hidden="true" /></button>
          </QueryField>
        </div>
        {type && (
          <button type="button" onClick={openSheet} aria-label={on ? `Filters, ${on} on` : 'Filters'} className="xs-filters">
            <SlidersHorizontal size={20} aria-hidden="true" />
            {on > 0 && <span aria-hidden="true" className="xs-filters__count">{on}</span>}
          </button>
        )}
      </form>

      {slot && createPortal(
        <button type="button" aria-expanded={open} aria-label={`Edit search: ${summary}`} onClick={openSheet} className="xs-compact">
          <span className="min-w-0 flex-1 truncate px-[var(--space-3)] text-left">{summary}</span>
          <span className="grid size-[var(--control-s)] shrink-0 place-items-center rounded-full bg-[var(--action-primary)] text-[var(--fg-on-brand)]">
            <Search size={16} aria-hidden="true" />
          </span>
        </button>, slot)}

      {sheet && (
        <SearchSheet open={open} onClose={close} fields={fields} search={search} label={label} placeholder={placeholder}
          onClear={() => { setDraft(''); clear(); applyFilter(NO_FILTERS); }} />
      )}
    </div>
  );
}
