// Labour-illusion: a short screen between paying and the done view. Each job is a slot
// owned by one of the four mascots (BRAND_RULES: Rupy = money, Pal = bookings, Ankur =
// growth/sending, Tara = calendar and insights). A slot is empty while it waits, open
// (blush) while its mascot works, and booked (host colour + pink dot) when done. It
// doubles as cover for the payment check running underneath.
//
// `task` (optional) is a promise the screen awaits before revealing: it must resolve to
// { ok: true } or { ok: false, error } and never reject. Styles: .ck-crew in checkout.css.
import { useEffect, useState } from 'react';
import ServerRoomMascot, { MASCOT_META } from '../loaders/ServerRoomMascot';

const STEP_MS = 700;

export default function CheckoutCrew({ title, jobs, doneText, task, onDone }) {
  const [active, setActive] = useState(0);
  useEffect(() => {
    let cancelled = false;
    const timers = jobs.map((_, i) => setTimeout(() => { if (!cancelled) setActive(i + 1); }, (i + 1) * STEP_MS));
    // Reveal only once BOTH the minimum animation time and the task have settled.
    const minDelay = new Promise((res) => { timers.push(setTimeout(res, jobs.length * STEP_MS + 300)); });
    Promise.all([task || Promise.resolve({ ok: true }), minDelay]).then(([result]) => {
      if (!cancelled) onDone(result || { ok: true });
    });
    return () => { cancelled = true; timers.forEach(clearTimeout); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const now = jobs[Math.min(active, jobs.length - 1)];
  return (
    <div className="ck-crew" role="status" aria-live="polite">
      <h2>{title}</h2>
      <p className="ck-sub">{active < jobs.length ? `${now.doing}…` : doneText}</p>
      <ol className="ck-crew__slots">
        {jobs.map((j, i) => {
          const state = i < active ? 'done' : i === active ? 'work' : 'wait';
          return (
            <li key={j.agent} className={`ck-crew__slot is-${state}`}>
              <ServerRoomMascot agent={j.agent} size={56} expression={state === 'done' ? 'excited' : 'happy'} withShadow={false} />
              <span className="ck-crew__text">
                <b>{MASCOT_META[j.agent].name}</b>
                <span>{state === 'done' ? j.done : state === 'work' ? 'Working on it' : 'Up next'}</span>
              </span>
              {state === 'work' && <i className="ck-crew__bar" aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
      <p className="ck-crew__count">{Math.min(active, jobs.length)} of {jobs.length} done</p>
    </div>
  );
}

/** One form field: label, an underline that takes the host's colour on focus (never a
 *  box), then the hint or the error. */
export const CheckoutField = ({ id, label, error, hint, ok = false, wideRow = false, children }) => (
  <div className={`ck-field${wideRow ? ' ck-wide' : ''}${error ? ' ck-field--bad' : ok ? ' ck-field--ok' : ''}`}>
    <label htmlFor={id}>{label}</label>
    <div className="ck-line">{children}</div>
    {(error || hint) && <p id={`${id}-hint`} className="ck-hint" role={error ? 'alert' : undefined}>{error || hint}</p>}
  </div>
);
