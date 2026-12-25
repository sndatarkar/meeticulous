import { useState, useEffect } from 'react';
import { Badge, Btn, Card } from './ui';
import Ic from './Ic';
import { IC } from './icons';

// Side panel for moderating one review. Same width and look as the shared DetailPanel,
// but it stays open after an action, so the note and the new status can be seen.

const STATUS_TONE = { visible: 'ok', flagged: 'warn', hidden: 'neutral' };
const DIR_LABEL = { guest_to_host: 'Guest → Host', host_to_guest: 'Host → Guest' };
const fmt = (d) => d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

export const Stars = ({ n, size = 14 }) => (
  <span role="img" aria-label={`${n} out of 5 stars`} title={`${n}/5`} className="inline-flex flex-shrink-0 items-center gap-0.5 align-middle">
    {[1, 2, 3, 4, 5].map((i) => (
      <Ic key={i} d={IC.star} size={size} className={i <= n ? 'fill-current text-marigold' : 'opacity-40 adm-t3'} />
    ))}
  </span>
);
const H3 = '!mb-0 text-[14px] leading-5 font-bold adm-t1';
const person = (p) => (p?.name ? `${p.name}${p.username ? ` (@${p.username})` : ''}` : '—');

const ReviewDrawer = ({ review, busy, onClose, onModerate, onDelete }) => {
  const [note, setNote] = useState(review?.admin_note || '');
  const [confirmDel, setConfirmDel] = useState(false);

  // Re-sync note + reset delete confirm when the drawer switches reviews.
  useEffect(() => { setNote(review?.admin_note || ''); setConfirmDel(false); }, [review?.id]);

  // Lock page scroll while mounted so only the panel scrolls.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!review) return null;
  const r = review;
  const noteChanged = (note || '') !== (r.admin_note || '');
  const facts = [
    ['Reviewer', person(r.reviewer)], ['About', person(r.subject)], ['Direction', DIR_LABEL[r.direction] || r.direction],
    ...(r.service?.title ? [['Service', r.service.title]] : []),
    ['Created', fmt(r.created_at)], ['Moderated', fmt(r.moderated_at)],
  ];

  return (
    <div className="fixed inset-0 z-50 !mt-0 flex justify-end">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={`Review by ${r.reviewer?.name || 'unknown'}`}
        className="adm-panel adm-canvas relative flex h-full w-full flex-col sm:w-[92vw] lg:w-[88vw] xl:w-[80vw]">
        <header className="flex flex-shrink-0 items-center justify-between gap-4 border-b adm-border bg-[var(--adm-card)] px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="adm-badge-info grid h-10 w-10 flex-shrink-0 place-items-center rounded-sm sm:h-11 sm:w-11"><Ic d={IC.star} size={19} /></span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="!mb-0 text-lg leading-6 font-bold adm-t1 sm:text-xl">{r.reviewer?.name || '—'}</h2>
                <Badge tone={STATUS_TONE[r.status] || 'neutral'}><span className="capitalize">{r.status}</span></Badge>
              </div>
              <p className="mt-0.5 truncate text-[12px] adm-t3">{DIR_LABEL[r.direction] || r.direction}: {r.subject?.name || '—'}</p>
            </div>
          </div>
          <div className="flex flex-shrink-0 items-center gap-3">
            <p className="hidden border-r adm-border pr-4 font-display text-2xl leading-none font-bold tabular-nums adm-t1 sm:block">{r.rating}/5</p>
            <button type="button" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-sm adm-t2 adm-hoverable adm-focus" aria-label="Close"><Ic d={IC.x} size={18} /></button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          <div className="grid items-start gap-4 xl:grid-cols-12">
            <div className="min-w-0 space-y-4 xl:col-span-7">
              <Card className="!p-4">
                <div className="mb-3 flex items-center justify-between gap-3"><h3 className={H3}>Comment</h3><Stars n={r.rating} size={16} /></div>
                <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed adm-t2">{r.comment || <span className="adm-t3">No comment</span>}</p>
              </Card>
              <Card className="!p-4">
                <h3 className={H3}>Admin note</h3>
                <textarea value={note} onChange={e => setNote(e.target.value)} rows={4} aria-label="Admin note"
                  placeholder="Internal note (hosts never see this)…" className="mt-3 w-full px-3 py-2 text-[13px]" />
                <div className="mt-2 flex justify-end">
                  <Btn size="sm" variant="outline" disabled={busy || !noteChanged} onClick={() => onModerate(r, { admin_note: note })}>Save note</Btn>
                </div>
              </Card>
            </div>
            <Card className="min-w-0 !p-4 xl:col-span-5">
              <h3 className={H3}>Details</h3>
              <dl className="mt-2">
                {facts.map(([k, v]) => (
                  <div key={k} className="flex items-start justify-between gap-4 border-b adm-border py-2 text-[13px]">
                    <dt className="flex-shrink-0 adm-t3">{k}</dt><dd className="min-w-0 break-words text-right font-medium adm-t1">{v}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          </div>
        </div>

        <footer className="flex flex-shrink-0 flex-wrap items-center gap-2 border-t adm-border bg-[var(--adm-card)] px-4 py-3 sm:px-5">
          {confirmDel ? (
            <>
              <Btn size="sm" variant="outline" disabled={busy} onClick={() => setConfirmDel(false)}>Cancel</Btn>
              <Btn size="sm" variant="danger" icon="trash" disabled={busy} onClick={() => onDelete(r)}>Confirm delete</Btn>
            </>
          ) : (
            <Btn size="sm" variant="outline" icon="trash" disabled={busy} onClick={() => setConfirmDel(true)} className="!text-[color:var(--adm-accent)]">Delete</Btn>
          )}
          <div className="ml-auto flex flex-wrap gap-2">
            {r.status === 'flagged' ? (
              <Btn size="sm" variant="outline" icon="flag" disabled={busy} onClick={() => onModerate(r, { status: 'visible' })}>Unflag</Btn>
            ) : r.status !== 'hidden' && (
              <Btn size="sm" variant="outline" icon="flag" disabled={busy} onClick={() => onModerate(r, { status: 'flagged' })}>Flag</Btn>
            )}
            {r.status !== 'hidden' ? (
              <Btn size="sm" disabled={busy} onClick={() => onModerate(r, { status: 'hidden' })}>Hide review</Btn>
            ) : (
              <Btn size="sm" icon="eye" disabled={busy} onClick={() => onModerate(r, { status: 'visible' })}>Unhide</Btn>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
};

export default ReviewDrawer;
