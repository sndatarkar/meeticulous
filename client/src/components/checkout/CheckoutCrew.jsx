// The confirming screen every checkout shows between paying and the success screen: one
// slot per mascot (BRAND_RULES: Rupy = money, Pal = bookings, Ankur = growth/sending,
// Tara = calendar and insights). A slot is empty while it waits, open (blush) while its
// mascot works, and booked (host colour + pink dot) when done. It doubles as cover for
// the payment check running underneath: onDone fires once BOTH the animation and `task`
// have settled. Styles: checkout.css (.ck-crew).
import { useEffect, useState } from 'react';
import ServerRoomMascot, { MASCOT_META } from '../loaders/ServerRoomMascot';

const STEP_MS = 700;

/** jobs: [{ agent, doing, done }] */
export default function CheckoutCrew({ title, jobs, task, onDone, doneText = 'All done. Opening it now…' }) {
  const [active, setActive] = useState(0);
  useEffect(() => {
    let cancelled = false;
    const timers = jobs.map((_, i) => setTimeout(() => { if (!cancelled) setActive(i + 1); }, (i + 1) * STEP_MS));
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
