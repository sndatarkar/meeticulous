// /compare/cal-com-alternative: the hero's product window.
//
// Where cal.com plays a recorded-looking booking, this plays ours: a cursor books and pays
// for an appointment on our checkout. It is not a drawing. The screens use the real checkout
// styles (styles/checkout.css, components/checkout) and the words of pages/ServiceBooking.jsx,
// so a visitor sees the pages their own clients will see. Keep the copy in step with it.
//
// The autopilot presses the same buttons a visitor would (data-cue marks them), so there is one
// flow, not a film and a copy of it. While it plays, the window is inert and hidden from screen
// readers, and the step list below says what happens. "Try it yourself" hands the window over.
// Its titles are not headings, so the page's outline stays about the page.
// Nothing is sent anywhere: the details are filled in and read-only, and no money moves.

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CalendarDays, Check, ChevronLeft, ChevronRight, CreditCard, Lock, MousePointerClick, Pause, Play, ReceiptText, RotateCcw, Smartphone, Video,
} from 'lucide-react';
import { HostAvatar } from '../../../components/common/HostAvatar';
import OtpSlots from '../../../components/common/OtpSlots';
import CheckoutCrew, { CheckoutField } from '../../../components/checkout/CheckoutCrew';
import { CheckoutButton, useCheckoutWide } from '../../../components/checkout/CheckoutFrame';
import { cancellationSegments } from '../../../lib/cancellationPolicy';
import { PLATFORM_FEE_INR } from '../../../data/plans';
import { inr } from './shared';
import './bookingDemo.css';

const HOST = 'Your Name';
const SERVICE = 'Consultation';
const PRICE = 1000;
const TOTAL = inr(PRICE + PLATFORM_FEE_INR);
const GUEST = { name: 'Asha Mehta', email: 'asha@example.com', phone: '98765 43210', state: 'Maharashtra' };
const CODE = '482913';

// Five fixed weeks from Sunday 10 January, so the first paint never depends on today's date.
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const LONG_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const TODAY = 2;
const DAYS = Array.from({ length: 35 }, (_, i) => {
  const jan = 10 + i <= 31;
  const date = jan ? 10 + i : 10 + i - 31;
  return {
    date,
    month: jan ? 'Jan' : 'Feb',
    short: `${WEEKDAYS[i % 7]}, ${date} ${jan ? 'Jan' : 'Feb'}`,
    long: `${LONG_DAYS[i % 7]}, ${date} ${jan ? 'January' : 'February'}`,
    open: i >= TODAY && i % 7 !== 0,
  };
});
const THURSDAY = 4;
const HALF_PAST_FOUR = 990;
const MINUTES = [600, 645, 690, 735, 870, 915, HALF_PAST_FOUR, 1035, 1080];
const clock = (m) => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, '0')} ${m < 720 ? 'AM' : 'PM'}`;
const timesOn = (day) => (day === THURSDAY ? MINUTES : MINUTES.filter((_, i) => (i + day) % 3));

const JOBS = [
  { agent: 'rupy', doing: 'Rupy is checking your payment', done: 'Payment received' },
  { agent: 'pal', doing: 'Pal is holding your slot', done: 'Your slot is held' },
  { agent: 'ankur', doing: 'Ankur is sending your confirmation', done: 'Confirmation sent' },
  { agent: 'tara', doing: 'Tara is adding it to your calendar', done: 'Calendar invite ready' },
];

const STEPS = ['Pick a time', 'Add details', 'Enter the code', 'Pay by UPI', 'Booked'];
const STEP_OF = { time: 0, details: 1, code: 2, pay: 3, crew: 3, booked: 4 };

const FRESH = { scene: 'time', day: TODAY, time: null, typed: 0, code: '', payBy: null };
const FILLED = { ...FRESH, typed: 99, code: CODE }; // a visitor never has to type
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ── Autopilot ── */
// Waits run on a clock that stops while paused, off screen or in a hidden tab.
function makeRun(isHeld) {
  const run = { dead: false };
  run.wait = (ms) => new Promise((resolve, reject) => {
    let left = ms;
    const id = setInterval(() => {
      if (run.dead) { clearInterval(id); reject(run); return; }
      if (isHeld()) return;
      left -= 50;
      if (left <= 0) { clearInterval(id); resolve(); }
    }, 50);
  });
  return run;
}

export default function BookingDemo() {
  const wide = useCheckoutWide();
  const [mode, setMode] = useState(() => (reducedMotion() ? 'yours' : 'playing')); // 'playing' | 'paused' | 'yours'
  const [s, setS] = useState(mode === 'yours' ? FILLED : FRESH);
  const [cursor, setCursor] = useState({ x: 0, y: 0, shown: false, press: 0 });
  const [take, setTake] = useState(0); // a new take restarts the film
  const stageRef = useRef(null);
  const live = useRef({});
  live.current = { ...live.current, mode, scene: s.scene };
  const patch = useCallback((next) => setS((old) => ({ ...old, ...next })), []);
  const filming = mode !== 'yours';

  useEffect(() => {
    const io = new IntersectionObserver(([entry]) => { live.current.seen = entry.isIntersecting; }, { threshold: 0.25 });
    io.observe(stageRef.current);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!filming) return undefined;
    const run = makeRun(() => live.current.mode !== 'playing' || !live.current.seen || document.hidden);
    const press = async (cue) => {
      const stage = stageRef.current;
      const el = stage?.querySelector(`[data-cue="${cue}"]`);
      if (!el) return;
      const [a, b] = [el.getBoundingClientRect(), stage.getBoundingClientRect()];
      setCursor((c) => ({ ...c, shown: true, x: a.left - b.left + a.width * 0.6, y: a.top - b.top + a.height * 0.6 }));
      await run.wait(850);
      setCursor((c) => ({ ...c, press: c.press + 1 }));
      el.classList.add('is-pressed');
      await run.wait(150);
      el.classList.remove('is-pressed');
      el.click();
    };
    const film = async () => {
      for (;;) {
        setS(FRESH);
        await run.wait(900);
        await press('day');
        await run.wait(450);
        await press('time');
        await run.wait(450);
        await press('continue');
        await run.wait(400);
        await press('name');
        for (let n = 1; n <= 40; n += 1) { patch({ typed: n }); await run.wait(50); }
        await press('send');
        await run.wait(700);
        for (let n = 1; n <= CODE.length; n += 1) { patch({ code: CODE.slice(0, n) }); await run.wait(130); }
        await press('verify');
        await run.wait(700);
        await press('upi');
        await run.wait(350);
        await press('pay');
        setCursor((c) => ({ ...c, shown: false }));
        while (live.current.scene !== 'booked') await run.wait(100); // the crew keeps its own time
        await run.wait(4500);
      }
    };
    film().catch((stop) => { if (stop !== run) throw stop; });
    return () => { run.dead = true; };
  }, [filming, take, patch]);

  const tryIt = () => { setMode('yours'); setS(FILLED); setCursor((c) => ({ ...c, shown: false })); };
  const watch = () => { setTake((n) => n + 1); setMode('playing'); };

  const step = STEP_OF[s.scene];
  const day = DAYS[s.day];
  const at = s.time == null ? null : clock(s.time);
  const typedText = (text, from) => text.slice(0, Math.max(0, s.typed - from));
  const policy = cancellationSegments()[0];
  const count = <p className="ck-count">Step {step + 1} of 3</p>;
  const secure = <p className="ck-next"><Lock size={13} strokeWidth={2.2} aria-hidden="true" /> Secure payment via <b>Razorpay</b></p>;

  let screen; let action; let info = null; let note = null;
  if (s.scene === 'time') {
    const dayButton = (d, i, strip) => (
      <button
        key={d.short}
        type="button"
        className={strip ? 'ck-chip' : 'ck-day'}
        disabled={!d.open}
        aria-pressed={s.day === i}
        aria-label={d.long}
        data-cue={i === THURSDAY ? 'day' : undefined}
        onClick={() => patch({ day: i, time: null })}
      >
        {strip
          ? <>{i === TODAY ? 'Today' : WEEKDAYS[i % 7]}<b>{d.date}</b>{d.month}</>
          : <>{(i === 0 || d.date === 1) && <em>{d.month}</em>}{d.date}</>}
      </button>
    );
    screen = (
      <>
        {!wide && <p className="ck-svc">{SERVICE} · 30 min · Online</p>}
        {count}
        <div className="ck-head"><p className="cal-demo__h">When works for you?</p></div>
        <div className="ck-pick">
          {wide ? (
            <div>
              <div className="ck-row">
                <b>January to February</b>
                <div aria-hidden="true">
                  <span className="ck-icon opacity-30"><ChevronLeft size={20} /></span>
                  <span className="ck-icon"><ChevronRight size={20} /></span>
                </div>
              </div>
              <div className="ck-cal">
                {WEEKDAYS.map((d) => <small key={d}>{d}</small>)}
                {DAYS.map((d, i) => dayButton(d, i, false))}
              </div>
            </div>
          ) : (
            <div className="ck-strip">{DAYS.map((d, i) => i >= TODAY && i < TODAY + 12 && dayButton(d, i, true))}</div>
          )}
          <div className="ck-timecol">
            <div className="ck-row"><b>{day.long}</b></div>
            <div className="ck-times">
              <div className="ck-slots">
                {timesOn(s.day).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className="ck-slot"
                    aria-pressed={s.time === m}
                    data-cue={m === HALF_PAST_FOUR ? 'time' : undefined}
                    onClick={() => patch({ time: m })}
                  >
                    {clock(m)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
        <p className="ck-tz">Times are in India time (IST).</p>
      </>
    );
    action = <CheckoutButton data-cue="continue" disabled={!at} onClick={() => patch({ scene: 'details' })}>{at ? 'Continue' : 'Pick a time'}</CheckoutButton>;
    info = at ? <><b>{day.short}, {at}</b><span>30 min</span></> : <span>Choose a day and a time</span>;
    note = wide ? <p className="ck-note">{policy.pct} if you cancel {policy.when}.</p> : null;
  } else if (s.scene === 'details') {
    // One counter types all four fields, one after the other.
    const fields = [['name', 'Your name', GUEST.name, 0], ['email', 'Email', GUEST.email, 10], ['phone', 'Mobile number', GUEST.phone, 26], ['state', 'State', GUEST.state, 37]];
    screen = (
      <>
        {count}
        <p className="cal-demo__h">Who&rsquo;s coming?</p>
        <p className="ck-sub">We&rsquo;ll send your booking details and reminders here.</p>
        <div className="ck-form">
          {fields.map(([key, label, text, from]) => {
            const shown = key === 'state' && s.typed > from ? text : typedText(text, from);
            return (
              <CheckoutField key={key} id={`demo-${key}`} label={label} ok={shown === text} wideRow={key === 'name' || key === 'state'} hint={key === 'state' ? 'Needed for your GST invoice.' : undefined}>
                {key === 'phone' && <span className="text-neutral-700">+91</span>}
                <input id={`demo-${key}`} type="text" value={shown} readOnly data-cue={key} />
              </CheckoutField>
            );
          })}
        </div>
      </>
    );
    action = <CheckoutButton data-cue="send" onClick={() => patch({ scene: 'code' })}>Send my code</CheckoutButton>;
    note = <p className="ck-next">Next: a <b>6-digit code</b> to your email</p>;
  } else if (s.scene === 'code') {
    screen = (
      <div className="ck-mid">
        {count}
        <p className="cal-demo__h">Enter the code</p>
        <p className="ck-sub">Sent to <b>{GUEST.email}</b>.</p>
        <OtpSlots className="ck-otp" value={s.code} aria-label="Example 6-digit code" disabled onChange={() => {}} />
        <p className="ck-sub">Paste the whole code or type it in. It checks itself.</p>
      </div>
    );
    action = <CheckoutButton data-cue="verify" onClick={() => patch({ scene: 'pay' })}>Verify and pay {TOTAL}</CheckoutButton>;
    note = secure;
  } else if (s.scene === 'pay') {
    screen = (
      <div className="ck-mid">
        <img className="ck-mascot" src="/about/mascot-rupy.png" alt="" width="96" height="96" />
        <p className="cal-demo__h">Opening payment</p>
        <p className="ck-sub">Razorpay will open in a moment.</p>
      </div>
    );
    action = <CheckoutButton busy>Opening payment…</CheckoutButton>;
    note = secure;
  } else if (s.scene === 'crew') {
    screen = <CheckoutCrew title="Locking in your booking" doneText="All done. Opening your booking…" jobs={JOBS} onDone={() => patch({ scene: 'booked' })} />;
  } else {
    screen = (
      <>
        <div className="ck-donehead">
          <span className="ck-tick" aria-hidden="true"><Check size={22} strokeWidth={3} /></span>
          <p className="cal-demo__h ck-done">You&rsquo;re booked.</p>
        </div>
        <p className="ck-see">See you soon, Asha.</p>
        <div className="ck-ticket">
          <div className="ck-ticket__top"><span className="ck-dot">Booked</span><span>30 min · Online</span></div>
          <div className="ck-ticket__when">
            <div><small>Date</small><b>{day.short}</b></div>
            <div><small>Time</small><b>{at}</b><span>to {clock(s.time + 30)}, India time</span></div>
          </div>
          <p className="ck-ticket__what">{SERVICE} with {HOST}</p>
        </div>
        <div className="ck-boxes">
          <div className="ck-box"><Video size={20} aria-hidden="true" /><b>Meeting link</b><span>Google Meet</span></div>
          <div className="ck-box"><ReceiptText size={20} aria-hidden="true" /><b>Payment</b><span>{TOTAL} paid by {s.payBy === 'Card' ? 'card' : 'UPI'}</span></div>
        </div>
        <ul className="ck-after">
          <li><b>Now:</b> your confirmation and invoice are on the way to {GUEST.email}.</li>
          <li><b>Before it:</b> a reminder a day ahead, and another an hour before.</li>
        </ul>
      </>
    );
  }

  const summary = (
    <>
      <div className="ck-what">
        <div className="ck-what__head">
          <div className="ck-thumb"><img src="/images/professions/business-consultant.webp" alt="" width="64" height="64" /></div>
          <div><p>{SERVICE}</p><p>30 min · Online</p></div>
        </div>
      </div>
      <div className="ck-when">
        <CalendarDays size={20} aria-hidden="true" />
        <div><b>{day.short}{at && `, ${at}`}</b><span>{at ? `to ${clock(s.time + 30)}, India time` : 'No time picked yet'}</span></div>
      </div>
      <div className="ck-lines">
        <div><span>{SERVICE}</span><span>{inr(PRICE)}</span></div>
        <div><span>Platform Fee, GST included</span><span>{inr(PLATFORM_FEE_INR)}</span></div>
      </div>
      <div className="ck-sumtotal"><span>{s.scene === 'booked' ? 'Paid' : 'Total'}<small>Inclusive of all taxes</small></span><b>{TOTAL}</b></div>
    </>
  );

  return (
    <div className="mx-auto w-full max-w-[420px] min-[900px]:max-w-[1120px]">
      <div
        ref={stageRef}
        role="group"
        aria-label="Example Meeticulous booking page"
        className="cal-demo relative isolate overflow-hidden rounded-xl bg-cream [box-shadow:var(--shadow-lg)]"
      >
        <div aria-hidden="true" className="flex h-11 items-center gap-3 border-b-2 border-neutral-200 bg-white px-4">
          <span className="flex gap-1.5">
            {[0, 1, 2].map((i) => <span key={i} className="h-2.5 w-2.5 rounded-full bg-neutral-300" />)}
          </span>
          <span className="flex h-7 min-w-0 flex-1 items-center gap-2 rounded-full bg-neutral-100 px-4 text-xs text-neutral-600 sm:max-w-sm">
            <Lock size={12} />meeticulous.com/your-name
          </span>
        </div>

        <div className="ck" aria-hidden={filming || undefined} inert={filming ? '' : undefined}>
          <div className="ck-top">
            <div className="ck-top__in">
              <span className="ck-back" aria-hidden="true"><ChevronLeft size={20} /><span>Back</span></span>
              <div className="ck-host">
                <HostAvatar name={HOST} size={28} eager decorative />
                <p className="ck-host__title"><b>{SERVICE}</b><span>by {HOST}</span></p>
              </div>
              <div className="ck-top__actions">
                {wide ? <p className="ck-safe"><Lock size={16} aria-hidden="true" />Secure checkout</p> : <span className="ck-total"><Lock size={14} aria-hidden="true" />{TOTAL}</span>}
              </div>
            </div>
          </div>
          <div className="ck-cols">
            <div className="ck-card ck-step" key={s.scene}>{screen}</div>
            {wide && <div className="ck-card ck-sum">{summary}{(action || note) && <div className="ck-sum__foot">{action}{note}</div>}</div>}
          </div>
          {!wide && action && <div className="ck-dock">{info && <div className="ck-dock__info">{info}</div>}{action}{note}</div>}

          {/* Stands in for the payment window, which is Razorpay's own page: not a copy of it. */}
          {s.scene === 'pay' && (
            <div className="cal-demo__scrim">
              <div className="cal-demo__pay">
                <p className="text-sm text-neutral-700">Payment by Razorpay</p>
                <p className="mt-1 font-display text-4xl font-extrabold tracking-[-0.04em] text-ink">{TOTAL}</p>
                <div className="mt-5 grid gap-2">
                  {[['UPI', Smartphone], ['Card', CreditCard]].map(([label, Icon]) => (
                    <button
                      key={label}
                      type="button"
                      aria-pressed={s.payBy === label}
                      data-cue={label === 'UPI' ? 'upi' : undefined}
                      onClick={() => patch({ payBy: label })}
                      className={`cal-demo__way ${s.payBy === label ? 'is-on' : ''}`}
                    >
                      <Icon size={20} aria-hidden="true" />{label}
                      {s.payBy === label && <Check size={20} strokeWidth={3} className="ml-auto" aria-hidden="true" />}
                    </button>
                  ))}
                </div>
                <button type="button" className="ck-go mt-4" data-cue="pay" onClick={() => patch({ scene: 'crew' })}>Pay {TOTAL}</button>
              </div>
            </div>
          )}
        </div>

        <span
          aria-hidden="true"
          className={`cal-demo__cursor ${cursor.shown && filming ? 'is-shown' : ''}`}
          style={{ transform: `translate(${cursor.x}px, ${cursor.y}px)` }}
        >
          {cursor.press > 0 && <span key={cursor.press} className="cal-demo__ring" />}
          {/* A mouse arrow on a computer, a fingertip on a phone. */}
          {wide
            ? <svg width="28" height="32" viewBox="0 0 28 32"><path d="M3 2.5v22.2l5.9-5.4 3.9 9 4.7-2-3.9-8.9 8-.6z" className="fill-ink stroke-white" strokeWidth="2.5" strokeLinejoin="round" /></svg>
            : <span className="cal-demo__tip" />}
        </span>
      </div>

      <div className="mt-5 flex flex-col gap-5 min-[900px]:flex-row min-[900px]:items-center min-[900px]:justify-between">
        <ol className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-white">
          {STEPS.map((label, i) => (
            <li key={label} aria-current={i === step ? 'step' : undefined} className={`flex items-center gap-2 ${i === step ? 'font-semibold' : ''}`}>
              <span aria-hidden="true" className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold transition-colors duration-200 motion-reduce:transition-none ${i <= step ? 'bg-pink text-maroon-dark' : 'bg-maroon-dark text-white'}`}>
                {i < step ? <Check size={14} strokeWidth={3} /> : i + 1}
              </span>
              {label}
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-2">
          {filming ? (
            <>
              <button type="button" className="mt-btn mt-btn--s cal-demo__quiet" onClick={() => setMode(mode === 'playing' ? 'paused' : 'playing')}>
                {mode === 'playing' ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}{mode === 'playing' ? 'Pause' : 'Play'}
              </button>
              <button type="button" className="mt-btn mt-btn--s mt-btn--onbrand" onClick={tryIt}><MousePointerClick size={16} aria-hidden="true" />Try it yourself</button>
            </>
          ) : (
            <>
              <button type="button" className="mt-btn mt-btn--s cal-demo__quiet" onClick={() => setS(FILLED)}><RotateCcw size={16} aria-hidden="true" />Start again</button>
              <button type="button" className="mt-btn mt-btn--s mt-btn--onbrand" onClick={watch}><Play size={16} aria-hidden="true" />Watch it</button>
            </>
          )}
        </div>
      </div>
      <p className="mt-4 text-sm text-white">An example with made-up details. No money moves.</p>
      {!filming && <p className="sr-only" role="status">{s.scene === 'crew' ? 'Confirming the booking' : `${STEPS[step]}, step ${step + 1} of ${STEPS.length}`}</p>}
    </div>
  );
}
