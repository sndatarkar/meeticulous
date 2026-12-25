// Signup v2 (/start), founder decision 2026-12-20: the host builds their page
// first and signs in with Google last, to keep it. Five screens here (what you
// do → goal → first service → sample booking → sign in); the sixth ("You're
// live") is the existing LiveStep, reached via PublishV2 after Google.
// Every question changes something the host sees next. Nothing typed but an
// optional custom price. The primary button sits in the same spot on every screen.
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { analytics } from '../../../services/analytics';
import { EVENTS } from '../../../services/analytics/events';
import { PERSONAS, DEFAULT_SUGGESTIONS } from '../personas';
import { saveDraft, readDraft, encodeDraft } from '../../../utils/onboardingDraft';
import { STARTER_COMMISSION_PCT } from '../../../data/plans';
import { starterKeeps } from '../../../data/allIn';
import './signupV2.css';

const M = (f) => `/brand/mascots/${f}.svg`;
const TOP = ['life-coach', 'psychologist', 'language-tutor', 'business-consultant', 'fitness-coach'];
const DURATIONS = [15, 30, 45, 60];
const PRICES = [0, 499, 999, 1999];

const GOALS = [
  { id: 'first_clients', label: 'My first paying clients', hint: 'Start with a free intro that leads to paid sessions', img: M('04-ankur-holding-link') },
  { id: 'no_back_and_forth', label: 'No more WhatsApp back-and-forth', hint: 'One link with your open times, booked without the chat', img: M('12-pal-after-calm-sorted') },
  { id: 'paid_upfront', label: 'Get paid before the session', hint: 'Guests pay when they book, no chasing', img: M('19-rupy-upi-paid-coin') },
  { id: 'fuller_week', label: 'A fuller week', hint: 'Get found by new people on Meeticulous Explore', img: M('34-tara-scale-rocket') },
];
const STEPS = ['welcome', 'goal', 'service', 'aha', 'signin'];

// A free intro first for hosts who want first clients; their main session otherwise.
const suggestFor = (persona, goal) => {
  const list = persona?.suggestions || DEFAULT_SUGGESTIONS;
  return goal === 'first_clients' ? { title: `Free ${list[0].toLowerCase()}`.replace(/^Free free /i, 'Free '), price: 0 } : { title: list[1], price: 999 };
};
const rupees = (p) => (p ? `₹${p.toLocaleString('en-IN')}` : 'Free');

const Chip = ({ on, onClick, children }) => (
  <button type="button" onClick={onClick}
    className={`sv2-press whitespace-nowrap min-h-[44px] rounded-full px-3 text-sm ${on ? 'border-[3px] border-rose bg-blush font-semibold text-maroon' : 'border-2 border-maroon-100 bg-white text-ink'}`}>
    {children}
  </button>
);

const Overline = ({ children, className = '', tone = 'text-maroon' }) => (
  <p className={`m-0 text-[11px] font-semibold uppercase tracking-[0.08em] ${tone} ${className}`}>{children}</p>
);

// The guest-facing page as it builds: cover, Ankur until Google adds their photo, service.
const PageCard = ({ name, sub, service, compact }) => (
  <div className="overflow-hidden rounded-xl border-2 border-maroon-100 bg-white">
    <img src="/brand/default-cover.webp" alt="" className={`block w-full object-cover ${compact ? 'h-16' : 'h-24'}`} />
    <div className={`${compact ? '-mt-4' : '-mt-7'} flex flex-col items-center px-3.5 pb-3.5 text-center`}>
      <img src="/about/mascot-ankur.png" alt="" className="h-14 w-14 rounded-lg border-4 border-white bg-blush object-cover" />
      <p className="m-0 mt-1.5 font-display text-[17px] font-extrabold tracking-tight text-ink">{name}</p>
      <p className="m-0 mt-0.5 text-xs text-maroon">{sub}</p>
      {service && (
        <div key={service.key} className="sv2-in mt-3 flex w-full items-center justify-between gap-2 rounded-md bg-cream px-3.5 py-3 text-left">
          <span className="text-sm font-semibold text-ink">{service.title}</span>
          <span className="whitespace-nowrap text-xs text-ink/70">{service.meta}</span>
        </div>
      )}
    </div>
  </div>
);

export default function SignupV2() {
  const { startVendorGoogleAuth } = useAuth() || {};
  const saved = useMemo(() => readDraft(), []);
  const [step, setStep] = useState(0);
  const [prof, setProf] = useState(saved?.profession || 'life-coach');
  const [showAll, setShowAll] = useState(false);
  const [goal, setGoal] = useState(saved?.goal || 'first_clients');
  const persona = PERSONAS.find((p) => p.slug === prof);
  const [title, setTitle] = useState(saved?.service?.title || suggestFor(persona, goal).title);
  const [duration, setDuration] = useState(saved?.service?.duration || 30);
  const [price, setPrice] = useState(saved?.service?.price ?? 0);
  const [busy, setBusy] = useState(false);

  const draft = { profession: prof, goal, service: { title, duration, price }, target: saved?.target ?? 3 };
  useEffect(() => { saveDraft(draft); }, [prof, goal, title, duration, price]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { analytics.track(EVENTS.ONBOARDING_STEP, { flow: 'v2', step: STEPS[step] }); }, [step]);

  const pickGoal = (g) => { setGoal(g); const s = suggestFor(persona, g); setTitle(s.title); setPrice(s.price); };
  const pickProf = (slug) => { setProf(slug); const s = suggestFor(PERSONAS.find((p) => p.slug === slug), goal); setTitle(s.title); setPrice(s.price); };
  const next = () => setStep((n) => Math.min(STEPS.length - 1, n + 1));
  const back = () => setStep((n) => Math.max(0, n - 1));
  const signIn = async () => {
    setBusy(true);
    try { await startVendorGoogleAuth('signup', encodeDraft(draft)); } catch { setBusy(false); }
  };

  const label = persona?.label || 'Host';
  const professions = showAll ? PERSONAS : PERSONAS.filter((p) => TOP.includes(p.slug));
  const suggestions = [suggestFor(persona, 'first_clients').title, ...(persona?.suggestions || DEFAULT_SUGGESTIONS).slice(1)];
  const serviceCard = { key: `${title}${duration}${price}`, title, meta: `${duration} min · ${rupees(price)}` };

  const cta = [
    { text: `Continue as ${/^[aeiou]/i.test(label) ? 'an' : 'a'} ${label.toLowerCase()}`, go: next },
    { text: 'Build my page', go: next },
    { text: 'See it get booked', go: next },
    { text: 'Make it real', go: next },
    { text: busy ? 'Opening Google…' : 'Continue with Google', go: signIn },
  ][step];

  return (
    <div className="min-h-[100dvh] bg-cream font-sans text-ink">
      <div className={`mx-auto min-h-[100dvh] max-w-[440px] pb-28 ${step === 3 ? 'bg-maroon text-white' : ''}`}>

        {step === 0 && (
          <>
            <div className="bg-maroon px-6 pt-7 text-white">
              <div className="sv2-in flex items-center justify-between gap-2">
                <Overline tone="text-blush">Meeticulous</Overline>
                <button type="button" onClick={() => startVendorGoogleAuth('login')} className="text-[13px] font-semibold text-white underline underline-offset-4">Already a host? Sign in</button>
              </div>
              <h1 className="sv2-in-2 m-0 mt-3.5 font-display text-[40px] font-extrabold leading-[1.04] tracking-[-0.04em] text-white">Whatever you're great at, <span className="text-pink">get booked for it.</span></h1>
              <p className="sv2-in-3 m-0 mt-3 text-[15px] leading-relaxed text-blush">Your booking page in about a minute. No account yet. Start with what you do.</p>
              <div className="sv2-in-4 mt-3 flex h-20 items-end justify-between" aria-hidden="true">
                {['01-ankur-welcome-wave', '10-pal-booked-slot', '19-rupy-upi-paid-coin', '28-tara-framework-idea'].map((f) => (
                  <img key={f} src={M(f)} alt="" className="-mb-2 h-[72px] w-[78px] object-contain" />
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-3 px-5 pt-5">
              <Overline>What do you do?</Overline>
              <div className="grid grid-cols-2 gap-2.5">
                {professions.map((p) => (
                  <button key={p.slug} type="button" onClick={() => pickProf(p.slug)}
                    className={`sv2-press flex min-h-[64px] flex-col justify-center gap-0.5 rounded-lg px-3.5 py-2.5 text-left text-sm font-semibold ${p.slug === prof ? 'border-[3px] border-rose bg-blush text-maroon' : 'border-2 border-maroon-100 bg-white text-ink'}`}>
                    {p.label}<span className="text-xs font-normal text-ink/70">{p.tag}</span>
                  </button>
                ))}
                {!showAll && (
                  <button type="button" onClick={() => setShowAll(true)} className="sv2-press flex min-h-[64px] flex-col justify-center rounded-lg border-2 border-maroon-100 bg-white px-3.5 text-left text-sm font-semibold">
                    Something else<span className="text-xs font-normal text-ink/70">Show all {PERSONAS.length}</span>
                  </button>
                )}
              </div>
            </div>
          </>
        )}

        {step === 1 && (
          <div className="flex flex-col gap-3.5 px-5 pt-7">
            <Overline className="sv2-in">{label} · step 2 of 5</Overline>
            <h1 className="sv2-in-2 m-0 font-display text-[32px] font-extrabold leading-[1.04] tracking-[-0.04em] text-maroon">What do you want <span className="text-rose">first?</span></h1>
            <p className="sv2-in-2 m-0 text-[15px] text-ink/80">Your page, your first service and your plan get built around this.</p>
            <div className="sv2-in-3 flex flex-col gap-2.5">
              {GOALS.map((g) => (
                <button key={g.id} type="button" onClick={() => pickGoal(g.id)}
                  className={`sv2-press flex min-h-[76px] items-center gap-3 rounded-lg px-3.5 py-2.5 text-left ${g.id === goal ? 'border-[3px] border-rose bg-blush text-maroon' : 'border-2 border-maroon-100 bg-white text-ink'}`}>
                  <img src={g.img} alt="" aria-hidden="true" className="h-12 w-[52px] shrink-0 object-contain" />
                  <span className="flex flex-col gap-0.5 text-sm font-semibold">{g.label}<span className="text-xs font-normal text-ink/70">{g.hint}</span></span>
                </button>
              ))}
            </div>
            <p className="m-0 text-center text-[13px] text-ink/70">You can change this anytime.</p>
          </div>
        )}

        {step === 2 && (
          <div className="flex flex-col gap-3.5 px-5 pt-5">
            <div className="sv2-in"><PageCard compact name="Your name" sub={`${label} · Online`} service={serviceCard} /></div>
            <h1 className="sv2-in-2 m-0 font-display text-[28px] font-extrabold leading-[1.04] tracking-[-0.04em] text-maroon">What can people <span className="text-rose">book with you?</span></h1>
            <Overline className="sv2-in-2">{goal === 'first_clients' ? `${persona?.plural || 'Hosts'} who want first clients start with` : `Popular with ${persona?.plural || 'hosts'}`}</Overline>
            <div className="sv2-in-2 sv2-row -mx-5 flex gap-2 overflow-x-auto px-5">
              {suggestions.map((s) => <Chip key={s} on={s === title} onClick={() => setTitle(s)}>{s}</Chip>)}
            </div>
            <Overline className="sv2-in-3">How long?</Overline>
            <div className="sv2-in-3 flex flex-wrap gap-2">{DURATIONS.map((d) => <Chip key={d} on={d === duration} onClick={() => setDuration(d)}>{d} min</Chip>)}</div>
            <Overline className="sv2-in-4">Price</Overline>
            <div className="sv2-in-4 flex flex-wrap gap-2">{PRICES.map((p) => <Chip key={p} on={p === price} onClick={() => setPrice(p)}>{rupees(p)}</Chip>)}</div>
            {price > 0 && <p className="m-0 text-[13px] text-ink/70">You&rsquo;ll get <b className="text-ink">{starterKeeps(price)}</b>. Our {STARTER_COMMISSION_PCT}% covers the payment charge and tax, with your PAN on file.</p>}
          </div>
        )}

        {step === 3 && (
          <div className="flex flex-col gap-3.5 px-5 pt-7">
            <Overline tone="text-blush" className="sv2-in">A sample booking · this is what you get</Overline>
            <div className="sv2-in-2 flex items-center gap-2.5">
              <h1 className="m-0 flex-1 font-display text-[32px] font-extrabold leading-[1.04] tracking-[-0.04em] text-white">That's you, <span className="text-pink">getting booked.</span></h1>
              <img src={M('17-pal-confirmed-wink')} alt="" aria-hidden="true" className="h-[66px] w-[72px] object-contain" />
            </div>
            <div className="sv2-in-3 flex flex-col gap-2.5 rounded-xl bg-white p-4 text-ink">
              <p className="m-0 text-[13px] text-ink/70">Priya opens your page · <b className="text-ink">{title}</b> · Tue 23 Dec</p>
              <div className="grid grid-cols-3 gap-2 text-center text-sm">
                <span className="rounded-md border-2 border-pink bg-blush py-3 text-maroon">10:00</span>
                <span className="relative">
                  <span className="sv2-pick block rounded-md border-[3px] border-rose bg-blush py-3 text-maroon">10:30</span>
                  <span className="sv2-book absolute inset-0 flex items-center justify-center rounded-md bg-maroon font-semibold text-white">10:30<span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-pink" /></span>
                </span>
                <span className="rounded-md border-2 border-pink bg-blush py-3 text-maroon">11:00</span>
              </div>
            </div>
            {[
              ['sv2-n1', '10-pal-booked-slot', 'WhatsApp · now', <><b>New booking:</b> Priya, Tue 10:30, {title}</>],
              ['sv2-n2', '12-pal-after-calm-sorted', 'Google Calendar · now', 'Added to your calendar, busy time blocked'],
              ['sv2-n3', '13-pal-reminder-bell', 'Reminder · Mon 7 pm', 'Priya gets a reminder with the Meet link'],
            ].map(([cls, img, head, body]) => (
              <div key={cls} className={`${cls} flex items-center gap-3 rounded-lg bg-white px-3.5 py-2.5 text-ink`}>
                <img src={M(img)} alt="" aria-hidden="true" className="h-[38px] w-10 shrink-0 object-contain" />
                <div><p className="m-0 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink/70">{head}</p><p className="m-0 mt-0.5 text-sm">{body}</p></div>
              </div>
            ))}
            <p className="sv2-n4 m-0 text-[13px] text-blush">You did nothing. That's the point.</p>
          </div>
        )}

        {step === 4 && (
          <div className="flex flex-col gap-3.5 px-5 pt-7">
            <div className="sv2-in flex items-center justify-between"><Overline>Last step</Overline><img src={M('07-ankur-setup-checklist')} alt="" aria-hidden="true" className="h-[66px] w-[72px] object-contain" /></div>
            <h1 className="sv2-in-2 m-0 font-display text-[32px] font-extrabold leading-[1.04] tracking-[-0.04em] text-maroon">Your page is ready. <span className="whitespace-nowrap text-rose">Keep it.</span></h1>
            <div className="sv2-in-3 flex flex-col gap-3 rounded-xl bg-white p-4">
              <Overline tone="text-ink/70">What you've built</Overline>
              {[`Your ${label.toLowerCase()} page`, `${title} · ${duration} min · ${rupees(price)}`, `Your plan: ${GOALS.find((g) => g.id === goal)?.label.toLowerCase()}`].map((t) => (
                <div key={t} className="flex items-center gap-3"><span className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full bg-maroon text-[13px] text-white" aria-hidden="true">✓</span><span className="text-sm">{t}</span></div>
              ))}
            </div>
            <div className="sv2-in-4"><PageCard name="Your name, from Google" sub={`${label} · ${title}`} /></div>
            <p className="m-0 text-sm leading-relaxed text-ink/80">Google adds your name, your photo and your calendar. No password to remember, no card.</p>
            <p className="m-0 text-center text-xs text-ink/70">Free to start. You can change everything later.</p>
          </div>
        )}
      </div>

      {/* One spot for the primary button on every screen; content scrolls above it. */}
      <div className={`fixed inset-x-0 bottom-0 z-20 pb-[max(20px,env(safe-area-inset-bottom))] pt-3 ${step === 3 ? 'bg-maroon' : 'bg-cream'}`}>
        <div className="mx-auto flex max-w-[440px] gap-2.5 px-5">
          {step > 0 && (
            <button type="button" onClick={back} aria-label="Back"
              className={`sv2-press min-h-[54px] rounded-full border-2 px-5 text-sm font-semibold ${step === 3 ? 'border-pink text-white' : 'border-maroon-100 text-maroon'}`}>Back</button>
          )}
          <button type="button" onClick={cta.go} disabled={busy}
            className={`sv2-press min-h-[54px] flex-1 rounded-full text-base font-semibold disabled:opacity-70 ${step === 3 ? 'bg-white text-maroon' : step === 4 ? 'bg-ink text-white' : 'bg-maroon text-white'}`}>
            {cta.text}
          </button>
        </div>
      </div>
    </div>
  );
}
