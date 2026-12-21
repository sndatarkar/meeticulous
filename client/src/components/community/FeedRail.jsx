import { useEffect, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import useSheet from './useSheet';

// The feed rail: "For you" plus the topics a member pins, and an audience filter.
// Saved in this browser only (founder, 2026-12-19) — no account sync yet.
const KEY = 'community:rail';
export const AUDIENCES = [
  { key: 'everyone', label: 'Everyone' },
  { key: 'hosts', label: 'Hosts' },
  { key: 'guests', label: 'Guests' },
];

export function useRailPrefs() {
  const [prefs, setPrefs] = useState(() => {
    try {
      const p = JSON.parse(localStorage.getItem(KEY) || '{}');
      return { pins: Array.isArray(p.pins) ? p.pins : [], audience: AUDIENCES.some((a) => a.key === p.audience) ? p.audience : 'everyone' };
    } catch { return { pins: [], audience: 'everyone' }; }
  });
  const save = (patch) => setPrefs((prev) => {
    const next = { ...prev, ...patch };
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode */ }
    return next;
  });
  return [prefs, save];
}

// Author roles from serialize.js / store.js: host, host_guest, guest, staff.
// A dual host_guest member counts in both; staff only under Everyone.
export const byAudience = (audience) => (it) => {
  if (audience === 'everyone') return true;
  const role = it.author?.role;
  return audience === 'hosts' ? role === 'host' || role === 'host_guest' : role === 'guest' || role === 'host_guest';
};

function Picker({ tags, prefs, save, onClose }) {
  const toggle = (tag) => save({ pins: prefs.pins.includes(tag) ? prefs.pins.filter((t) => t !== tag) : [...prefs.pins, tag] });
  return (
    <>
      <div className="flex items-center justify-between px-1 pb-2">
        <h2 className="m-0 font-display text-base font-extrabold text-ink">Pin tabs to your rail</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-blush hover:text-ink">
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      {tags.length ? (
        <div className="flex flex-col gap-2">
          {tags.map((t) => {
            const on = prefs.pins.includes(t.tag);
            return (
              <label key={t.tag} className={`mt-check w-full justify-between rounded-md px-4 py-3 ${on ? 'bg-pink-100' : 'bg-cream'}`}>
                <span className="flex flex-col">
                  <span className={`font-semibold ${on ? 'text-maroon' : 'text-ink'}`}>{t.name}</span>
                  {t.count > 0 && <span className="mt-check__desc">{t.count} {t.count === 1 ? 'post' : 'posts'}</span>}
                </span>
                <input type="checkbox" checked={on} onChange={() => toggle(t.tag)} />
                <span className="mt-check__box" aria-hidden="true" />
              </label>
            );
          })}
        </div>
      ) : (
        <p className="px-1 text-sm text-muted">No topics yet.</p>
      )}
      <div className="mt-4 border-t border-line pt-3">
        <p id="rail-audience" className="mb-2 px-1 text-sm text-muted">Audience filter</p>
        <div role="radiogroup" aria-labelledby="rail-audience" className="flex rounded-full bg-blush p-1">
          {AUDIENCES.map((a) => (
            <button
              key={a.key}
              type="button"
              role="radio"
              aria-checked={prefs.audience === a.key}
              onClick={() => save({ audience: a.key })}
              className={`h-10 flex-1 rounded-full text-sm font-semibold transition-colors ${prefs.audience === a.key ? 'bg-white text-ink' : 'text-muted hover:text-ink'}`}
            >
              {a.label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

// Tab row + "+" that opens the picker: a bottom sheet on phones, a popover on desktop.
export default function FeedRail({ tags, prefs, save, active, onSelect }) {
  const [open, setOpen] = useState(false);
  // .mt-bsheet sets its own display, so lg:hidden can't hide it: pick the surface in JS.
  const desktop = typeof window !== 'undefined' && window.matchMedia?.('(min-width: 1024px)').matches;
  const sheet = useSheet(open && !desktop);
  const wrap = useRef(null);
  const pinned = prefs.pins.map((p) => tags.find((t) => t.tag === p)).filter(Boolean);
  const tabs = [{ tag: 'for-you', name: 'For you' }, ...pinned];

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    const onDown = (e) => { if (desktop && wrap.current && !wrap.current.contains(e.target)) setOpen(false); };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onDown); };
  }, [open, desktop]);

  const picker = <Picker tags={tags} prefs={prefs} save={save} onClose={() => setOpen(false)} />;
  return (
    <div ref={wrap} className="relative">
      <div className="flex items-stretch border-b border-line">
        <div role="tablist" aria-label="Feed" className="mt-tabs mt-tabs--underline flex min-w-0 flex-1 gap-0 overflow-x-auto overflow-y-hidden border-b-0">
          {tabs.map((t) => (
            <button
              key={t.tag}
              type="button"
              role="tab"
              aria-selected={t.tag === active}
              onClick={() => onSelect(t.tag)}
              className="mt-tab shrink-0 flex-1 justify-center whitespace-nowrap !px-4"
            >
              {t.name}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label={open ? 'Close tab picker' : 'Pin tabs to your rail'}
          aria-expanded={open}
          className={`grid w-12 shrink-0 place-items-center border-l border-line ${open ? 'bg-pink-100 text-maroon' : 'text-ink hover:text-maroon'}`}
        >
          {open ? <X size={18} aria-hidden="true" /> : <Plus size={20} aria-hidden="true" />}
        </button>
      </div>

      {/* Desktop popover */}
      {open && desktop && (
        <div role="dialog" aria-label="Pin tabs to your rail" className="mt-card absolute right-0 top-full z-30 mt-2 w-[340px]">
          {picker}
        </div>
      )}
      {/* Phone bottom sheet */}
      {sheet.mounted && (
        <div className="mt-bsheet" data-phase={sheet.phase} role="dialog" aria-modal="true" aria-label="Pin tabs to your rail">
          <div className="mt-bsheet__scrim" onClick={() => setOpen(false)} />
          <div className="mt-bsheet__panel">
            <div className="mt-bsheet__grip" />
            {picker}
          </div>
        </div>
      )}
    </div>
  );
}
