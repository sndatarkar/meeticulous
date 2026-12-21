// Signup v2, on the "You're live" screen: the host's plan (written from the goal
// they picked before sign-in) and the "Clients this month" dial. The dial snaps
// to each number with a soft click and a light vibration where the phone has it.
import { useEffect, useRef, useState } from 'react';
import { saveOnboardingGoal } from '../../../services/api';
import './signupV2.css';

const PLANS = {
  first_clients: ['Send your link to 5 people who know your work', 'Add a paid session for after the free call', 'Set the hours you take calls'],
  no_back_and_forth: ['Put your link in your WhatsApp Business reply', 'Set the hours you take bookings', 'Turn on booking alerts'],
  paid_upfront: ['Verify payouts (PAN + bank, 5 minutes)', 'Share your link with your next client', 'Add a cancellation policy'],
  fuller_week: ['Add a photo and a one-line intro', 'Share your link once on Instagram', 'Ask your first client for a review'],
};
const LABELS = { first_clients: 'My first paying clients', no_back_and_forth: 'No more WhatsApp back-and-forth', paid_upfront: 'Get paid before the session', fuller_week: 'A fuller week' };
const STEP = 44; // px per number on the dial
const hint = (n) => (n === 1 ? 'Your first one' : n <= 4 ? 'About one a week' : n <= 12 ? 'A few a week' : 'Most days');

function tick(ctxRef) {
  try {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    ctxRef.current = ctxRef.current || new C();
    const ac = ctxRef.current; const t = ac.currentTime;
    const o = ac.createOscillator(); const g = ac.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(1600, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.025);
    g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.05);
    if (navigator.vibrate) navigator.vibrate(4);
  } catch { /* sound is a nicety */ }
}

export default function GoalPlan({ goal, initialTarget }) {
  const [target, setTarget] = useState(initialTarget || 3);
  const ruler = useRef(null);
  const audio = useRef(null);
  const saveTimer = useRef(null);

  // Centre the saved value once the ruler has laid out.
  useEffect(() => {
    const el = ruler.current; if (!el) return undefined;
    const go = () => { el.scrollLeft = (target - 1) * STEP; };
    const id = requestAnimationFrame(() => requestAnimationFrame(go));
    return () => cancelAnimationFrame(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const onScroll = (e) => {
    const v = Math.min(30, Math.max(1, Math.round(e.currentTarget.scrollLeft / STEP) + 1));
    if (v === target) return;
    setTarget(v);
    tick(audio);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => { saveOnboardingGoal({ target: v }).catch(() => {}); }, 600);
  };

  const plan = PLANS[goal];
  if (!plan) return null;
  return (
    <section className="onb-rise flex flex-col gap-3">
      <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.08em] text-maroon">Your plan · {LABELS[goal].toLowerCase()}</p>
      <ol className="m-0 flex list-none flex-col gap-2 p-0">
        {plan.map((t, i) => (
          <li key={t} className="flex min-h-[48px] items-center gap-3 rounded-lg border-2 border-maroon-100 bg-white px-3.5 py-2 text-sm font-medium">
            <span className="font-display text-[15px] font-extrabold text-rose">{i + 1}</span>{t}
          </li>
        ))}
      </ol>
      <div className="mt-1 flex items-baseline justify-between">
        <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.08em] text-maroon">Clients this month</p>
        <p className="m-0 text-xs text-ink/70">{hint(target)}</p>
      </div>
      <div className="relative rounded-xl border-2 border-maroon-100 bg-white pb-2.5 pt-3.5">
        <p className="m-0 text-center font-display text-[40px] font-extrabold leading-none tracking-[-0.04em] text-maroon" aria-live="polite">{target}</p>
        <div ref={ruler} onScroll={onScroll} className="sv2-ruler" role="slider" tabIndex={0}
          aria-label="Clients this month" aria-valuemin={1} aria-valuemax={30} aria-valuenow={target}
          onKeyDown={(e) => {
            const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
            if (d && ruler.current) { e.preventDefault(); ruler.current.scrollLeft += d * STEP; }
          }}>
          {Array.from({ length: 30 }, (_, i) => i + 1).map((n) => (
            <span key={n} className="sv2-mark">
              <span className={`w-0.5 rounded-sm transition-[height] duration-150 ${n === target ? 'h-[26px] bg-maroon' : 'h-4 bg-maroon-100'}`} />
              <span className={`text-xs ${n === target ? 'font-semibold text-maroon' : 'text-ink/50'}`}>{n}</span>
            </span>
          ))}
        </div>
        <span aria-hidden="true" className="pointer-events-none absolute bottom-[30px] left-1/2 -ml-0.5 h-[34px] w-1 rounded-full bg-rose" />
      </div>
    </section>
  );
}
