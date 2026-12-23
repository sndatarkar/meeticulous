import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { Badge } from '../../../components/admin/ui';
import { ALL_STATUSES, STATUS_LABEL, STATUS_TONE } from './salesConstants';

// Notion-style inline text edit: click the cell → edit in place → Enter/blur
// saves, Esc cancels. stopPropagation so the row's drawer-open doesn't fire.
export function InlineText({ value, onSave, placeholder = '—', mono = false }) {
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState(value ?? '');
  const ref = useRef(null);
  useEffect(() => { if (editing) ref.current?.focus(); }, [editing]);

  const commit = () => {
    setEditing(false);
    const nv = v.trim();
    if (nv !== (value ?? '')) onSave(nv);
  };
  if (editing) {
    return (
      <input ref={ref} value={v} onClick={(e) => e.stopPropagation()}
        onChange={(e) => setV(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') { setV(value ?? ''); setEditing(false); } }}
        className={`w-full adm-canvas adm-t1 border border-maroon/40 rounded px-1.5 py-0.5 text-[13px] outline-none ${mono ? 'font-mono' : ''}`} />
    );
  }
  return (
    <span onClick={(e) => { e.stopPropagation(); setV(value ?? ''); setEditing(true); }}
      className={`block truncate cursor-text rounded px-1.5 py-0.5 -mx-1.5 adm-hoverable ${value ? '' : 'adm-t3'} ${mono ? 'font-mono' : ''}`}
      title="Click to edit">
      {value || placeholder}
    </span>
  );
}

// Inline status chip → click opens a compact stage menu.
export function InlineStatus({ value, onSave }) {
  const [open, setOpen] = useState(false);
  const btnRef = useRef(null);
  const [pos, setPos] = useState(null);
  // The leads table body scrolls (overflow), so an absolutely-positioned menu
  // gets clipped and "disappears". Portal it to <body> and pin it with fixed
  // coords taken from the trigger instead.
  // ponytail: menu stays put if the table is scrolled while open; it closes on
  // the next click, which is enough for a one-tap stage change.
  useLayoutEffect(() => {
    if (!open || !btnRef.current) return;
    const r = btnRef.current.getBoundingClientRect();
    setPos({ top: r.bottom + 4, left: r.left });
  }, [open]);
  return (
    <div className="relative inline-block" onClick={(e) => e.stopPropagation()}>
      <button ref={btnRef} type="button" onClick={() => setOpen((o) => !o)} className="rounded hover:opacity-80" title="Change stage">
        <Badge tone={STATUS_TONE[value] || 'neutral'}>{STATUS_LABEL[value] || value}</Badge>
      </button>
      {open && pos && createPortal(
        <>
          <div className="fixed inset-0 z-[90]" onClick={() => setOpen(false)} />
          <div className="fixed z-[91] w-44 rounded-lg adm-card shadow-lg py-1" style={{ top: pos.top, left: pos.left }}>
            {ALL_STATUSES.map((s) => (
              <button key={s} type="button"
                onClick={() => { setOpen(false); if (s !== value) onSave(s); }}
                className={`w-full text-left px-2.5 py-1.5 text-[12px] adm-hoverable flex items-center gap-2 ${s === value ? 'font-semibold' : ''}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${TONE_DOT[STATUS_TONE[s]] || 'bg-[var(--adm-text-3)]'}`} />
                {STATUS_LABEL[s]}
              </button>
            ))}
          </div>
        </>,
        // Inside the shell, or the admin tokens (and dark mode) do not reach the menu.
        btnRef.current?.closest('.admin-shell') || document.body,
      )}
    </div>
  );
}

const TONE_DOT = { ok: 'bg-[var(--adm-ok)]', danger: 'bg-[var(--adm-danger)]', warn: 'bg-[var(--adm-warn)]', info: 'bg-[var(--adm-info)]', neutral: 'bg-[var(--adm-text-3)]' };
