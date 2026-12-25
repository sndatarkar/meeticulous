import { useState, useEffect, useRef } from 'react';
import { Btn } from '../../../components/admin/ui';
import { STATUS_LABEL } from './salesConstants';

// Reason prompt for a guarded status move (backward, into an exit, or into a first paid stage). Mirrors the
// server guard: these moves must record WHY. `open` carries { id, from, to, name };
// onConfirm(reason) runs the move, onCancel reverts. Exit moves suggest a reason.
const EXIT_REASONS = {
  not_reachable: 'No response after repeated attempts',
  not_interested: 'Declined — not interested',
  disqualified: 'Not an ICP (spam / competitor / wrong geo)',
  lost: 'Lost',
  churned: 'Cancelled a paid plan',
  do_not_contact: 'Requested no further contact',
};

export default function ReasonModal({ open, onConfirm, onCancel, busy }) {
  const [reason, setReason] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) { setReason(EXIT_REASONS[open.to] || ''); setTimeout(() => inputRef.current?.focus(), 40); }
  }, [open]);

  if (!open) return null;
  const label = (s) => STATUS_LABEL[s] || s;
  const submit = () => { const r = reason.trim(); if (r) onConfirm(r); };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40" onMouseDown={onCancel}>
      <div role="dialog" aria-modal="true" aria-labelledby="reason-title" className="w-full max-w-md rounded-3xl adm-card p-6"
        onMouseDown={(e) => e.stopPropagation()}>
        <h3 id="reason-title" className="!mb-0 text-base leading-6 font-bold adm-t1">
          Move {open.name || 'lead'} → {label(open.to)}
        </h3>
        <p className="text-[13px] adm-t2 mt-1">
          Moving <b>{label(open.from)}</b> → <b>{label(open.to)}</b> needs a reason. It is saved on the lead’s timeline.
        </p>
        <label htmlFor="reason-text" className="block text-[12px] font-semibold adm-t2 mt-4 mb-1">Reason</label>
        <textarea
          id="reason-text"
          ref={inputRef}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(); }}
          rows={3}
          placeholder="Why is this lead moving here?"
          className="w-full rounded-xs border adm-border bg-transparent px-3 py-2 text-[13px] adm-t1 adm-focus"
        />
        <div className="flex justify-end gap-2 mt-4">
          <Btn type="button" variant="outline" size="sm" onClick={onCancel} disabled={busy}>Cancel</Btn>
          <Btn type="button" size="sm" onClick={submit} disabled={busy || !reason.trim()}>
            {busy ? 'Moving…' : 'Confirm move'}
          </Btn>
        </div>
      </div>
    </div>
  );
}
