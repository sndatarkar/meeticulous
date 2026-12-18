// The host's own plan checkout on the shared frame (CheckoutFrame), Meeticulous as the
// seller. Approved by the founder on 2026-12-18 (now-vs-proposed artifact XRWMFMen…).
//
//   mode="dashboard"   /dashboard/upgrade/checkout: a host buying Pro or switching
//                      cadence. Full screen; the offer page (/dashboard/upgrade) sends
//                      hosts here with ?cadence= and ?src= (the funnel trigger).
//   mode="onboarding"  /vendor-register/:slug/plan: Pro or Starter (go live free).
//
// Money rules kept: prices come from subscription_plans (getPublicPlans), GST on top,
// the founding row is picked by the server (createSubscription), nothing about cards
// is stored. Every amount here is display only.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Check, CreditCard, Lock, ReceiptText, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import CheckoutFrame, { CheckoutButton, useCheckoutWide } from '../../components/checkout/CheckoutFrame';
import SwipeToPay from '../../components/checkout/SwipeToPay';
import BillingStateInput from '../../components/ui/BillingStateInput';
import ServerRoomMascot, { MASCOT_META } from '../../components/loaders/ServerRoomMascot';
import { useAuth } from '../../context/AuthContext';
import { getPublicPlans, createSubscription, syncSubscription, getMe, activateFreePlan, advanceToLive } from '../../services/api';
import useFoundingSpots from '../../hooks/useFoundingSpots';
import loadRazorpay from '../../utils/loadRazorpay';
import { DEFAULT_THEME_COLOR, isFreePlan } from '../../utils/themeUtils';
import { fireCelebration } from '../../utils/celebration';
import { analytics, EVENTS } from '../../services/analytics';
import { needsCalendar } from '../onboarding/needsCalendar';
import { FOUNDING, STARTER_COMMISSION_PCT, STARTER_GOODS_COMMISSION_PCT } from '../../data/plans';
import { breakEven } from './offerModel';
import firstNameOf from '../../utils/firstName';
import '../../styles/checkout.css';

const GST = 0.18; // subscription_plans stores the ex-GST base
const rupees = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
const r2 = (n) => Math.round(n * 100) / 100;
const PAN_OK = /^[A-Z]{5}\d{4}[A-Z]$/;
const GSTIN_OK = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const fmtDay = (d) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/** Every line the summary shows: base, founding discount, GST, total (GST-inclusive). */
export const priceLines = (plan, cadence, foundingOpen) => {
  const base = Number(cadence === 'monthly' ? plan?.monthly_price : plan?.annual_price) || 0;
  if (foundingOpen && cadence === 'annual' && plan?.slug === 'premium') {
    const net = r2(FOUNDING.yearly / (1 + GST));
    return { base, discount: r2(base - net), gst: r2(FOUNDING.yearly - net), total: FOUNDING.yearly };
  }
  const total = Math.round(base * (1 + GST));
  return { base, discount: 0, gst: r2(total - base), total };
};

const renewDate = (cadence) => {
  const d = new Date();
  if (cadence === 'monthly') d.setMonth(d.getMonth() + 1); else d.setFullYear(d.getFullYear() + 1);
  return d;
};

// Starter's commission, as the founder wants it said (2026-12-18).
const STARTER_FEES = `${STARTER_COMMISSION_PCT}% on appointments, ${STARTER_GOODS_COMMISSION_PCT}% on the rest`;

const PRO_ADDS = ['WhatsApp reminders on every booking', 'Guests reschedule themselves', 'Your full client book, with history'];

// Confirming: one slot per mascot (BRAND_RULES: Rupy money, Pal bookings, Ankur sending, Tara insights).
const JOBS = [
  { agent: 'rupy', doing: 'Rupy is checking your payment', done: 'Payment received' },
  { agent: 'pal', doing: 'Pal is switching on Pro', done: 'Pro is on' },
  { agent: 'ankur', doing: 'Ankur is sending your invoice', done: 'Invoice sent' },
  { agent: 'tara', doing: 'Tara is opening your insights', done: 'Insights ready' },
];
function Crew({ task, onDone }) {
  const [active, setActive] = useState(0);
  useEffect(() => {
    let off = false;
    const t = JOBS.map((_, i) => setTimeout(() => !off && setActive(i + 1), (i + 1) * 700));
    const min = new Promise((r) => t.push(setTimeout(r, JOBS.length * 700 + 300)));
    Promise.all([task, min]).then(([res]) => !off && onDone(res));
    return () => { off = true; t.forEach(clearTimeout); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const now = JOBS[Math.min(active, JOBS.length - 1)];
  return (
    <div className="ck-crew" role="status" aria-live="polite">
      <h2>Switching on Pro</h2>
      <p className="ck-sub">{active < JOBS.length ? `${now.doing}…` : 'All done. Opening your plan…'}</p>
      <ol className="ck-crew__slots">
        {JOBS.map((j, i) => {
          const s = i < active ? 'done' : i === active ? 'work' : 'wait';
          return (
            <li key={j.agent} className={`ck-crew__slot is-${s}`}>
              <ServerRoomMascot agent={j.agent} size={56} expression={s === 'done' ? 'excited' : 'happy'} withShadow={false} />
              <span className="ck-crew__text"><b>{MASCOT_META[j.agent].name}</b><span>{s === 'done' ? j.done : s === 'work' ? 'Working on it' : 'Up next'}</span></span>
              {s === 'work' && <i className="ck-crew__bar" aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
      <p className="ck-crew__count">{Math.min(active, JOBS.length)} of {JOBS.length} done</p>
    </div>
  );
}

const Field = ({ id, label, error, hint, ok, wideRow, children }) => (
  <div className={`ck-field${wideRow ? ' ck-wide' : ''}${error ? ' ck-field--bad' : ok ? ' ck-field--ok' : ''}`}>
    <label htmlFor={id}>{label}</label>
    <div className="ck-line">{children}</div>
    {(error || hint) && <p id={`${id}-hint`} className="ck-hint" role={error ? 'alert' : undefined}>{error || hint}</p>}
  </div>
);

export default function PlanCheckout({ mode = 'dashboard' }) {
  const onboarding = mode === 'onboarding';
  const { slug } = useParams();
  const [params] = useSearchParams();
  const trigger = params.get('src') || 'direct'; // which prompt sent the host here
  const navigate = useNavigate();
  const wide = useCheckoutWide();
  const { user, updateUser } = useAuth();
  const founding = useFoundingSpots();
  const [plans, setPlans] = useState(null);
  const [me, setMe] = useState(user);
  // 'starter' | 'annual' | 'monthly'
  // Pro yearly is picked first everywhere; Starter is the last, quiet option (founder, 2026-12-18).
  const [choice, setChoice] = useState(params.get('cadence') === 'monthly' ? 'monthly' : 'annual');
  const [step, setStep] = useState('plan'); // plan → billing → payment (not finished) → done
  const [busy, setBusy] = useState(false);
  const [finalizing, setFinalizing] = useState(null); // the payment check's promise
  const [stuck, setStuck] = useState(false); // paid, but the plan is not active yet
  const [billing, setBilling] = useState({ name: '', state: '', state_code: '', gstin: '', pan: '', address: '' });
  const [more, setMore] = useState(false);
  const [errors, setErrors] = useState({});
  const subCache = useRef({});

  // A failed or empty load must never strand the host: the page offers Retry (and, in
  // onboarding, going live free, which needs no plan list).
  const loadPlans = () => {
    setPlans(null);
    getPublicPlans().then((r) => setPlans(r.data || [])).catch(() => setPlans([]));
  };
  useEffect(() => {
    loadPlans();
    getMe().then((r) => setMe(r.data)).catch(() => {});
  }, []);
  useEffect(() => {
    const bd = me?.billing_details || {};
    setBilling((b) => ({ ...b, name: b.name || bd.name || me?.name || '', state: b.state || bd.state || '', state_code: b.state_code || bd.state_code || '', gstin: b.gstin || bd.gstin || '', pan: b.pan || bd.pan || '', address: b.address || bd.address || '' }));
  }, [me]);

  const pro = plans?.find((p) => p.slug === 'premium') || null;
  const cadence = choice === 'monthly' ? 'monthly' : 'annual';
  const isPro = choice !== 'starter';
  const lines = useMemo(() => (pro ? priceLines(pro, cadence, !!founding) : null), [pro, cadence, founding]);
  const totalText = isPro && lines ? rupees(lines.total) : '₹0';
  const yearly = priceLines(pro || {}, 'annual', !!founding);
  const monthly = priceLines(pro || {}, 'monthly', false);
  const renews = renewDate(cadence);

  // Onboarding: hosts without a working Google Calendar get the (skippable) calendar
  // screen before /live. The server step is already 6 by then, so there is no loop.
  const goNext = (profile) => navigate(onboarding
    ? `/vendor-register/${slug}/${needsCalendar(profile) ? 'calendar' : 'live'}`
    : '/dashboard');

  const goFree = async () => {
    setBusy(true);
    try {
      await activateFreePlan();
      fireCelebration();
      toast.success('You’re live!');
      goNext(me);
    } catch (e) { toast.error(e.response?.data?.message || 'Could not publish your page'); setBusy(false); }
  };

  // After Razorpay's success callback: sync, then trust only the server's profile. A
  // webhook can lag, and a failed read is not a success: no advance, no navigation.
  const confirmPro = async () => {
    try {
      const { data } = await syncSubscription();
      if (data?.profile) updateUser?.({ plan: data.profile.plan, plan_expires_at: data.profile.plan_expires_at, billing_cadence: data.profile.billing_cadence, subscription_status: data.profile.subscription_status });
    } catch { /* the webhook will finalize */ }
    let fresh;
    try { ({ data: fresh } = await getMe()); } catch { return false; }
    if (!fresh || isFreePlan(fresh.plan)) return false;
    if (onboarding) await advanceToLive();
    setMe(fresh);
    return true;
  };
  const finalize = () => {
    setStuck(false);
    setFinalizing((async () => {
      if (await confirmPro()) return { ok: true };
      if (import.meta.env?.MODE !== 'test') await new Promise((r) => setTimeout(r, 2000));
      return { ok: await confirmPro() };
    })());
  };
  const finished = ({ ok }) => {
    setFinalizing(null);
    if (!ok) { setStuck(true); return; }
    if (!onboarding) analytics.track(EVENTS.UPGRADE_COMPLETED, { trigger, cadence, plan: 'premium' });
    else fireCelebration();
    setStep('done');
  };

  const pay = async () => {
    const errs = {};
    if (!billing.state_code) errs.state = 'Pick your state. It decides which GST applies.';
    if (billing.gstin && !GSTIN_OK.test(billing.gstin)) errs.gstin = 'That GSTIN doesn’t look right. It has 15 characters.';
    if (billing.pan && !PAN_OK.test(billing.pan)) errs.pan = 'That PAN doesn’t look right. It has 10 characters, like ABCDE1234F.';
    setErrors(errs);
    if (Object.keys(errs).length) { if (errs.gstin || errs.pan) setMore(true); return; }
    if (!(await loadRazorpay())) { toast.error('Payment gateway failed to load'); return; }
    setBusy(true);
    if (!onboarding) analytics.track(EVENTS.UPGRADE_STARTED, { trigger, cadence, plan: 'premium' });
    try {
      // Reuse a subscription already made for this cadence (a retry after closing
      // Razorpay, or webhook lag): never mint a second one.
      const key = `premium:${cadence}`;
      let sub = subCache.current[key];
      if (!sub) {
        ({ data: sub } = await createSubscription({ plan: 'premium', cadence, billing }));
        subCache.current[key] = sub;
        if (sub.free_days > 0) {
          toast.success(`${sub.free_days} free day${sub.free_days === 1 ? '' : 's'} credited from your current plan${sub.forfeited > 0 ? ` (${rupees(sub.forfeited)} excess forfeited)` : ''}.`, { duration: 6000 });
        }
      }
      new window.Razorpay({
        key: sub.key,
        subscription_id: sub.subscription_id,
        name: 'Meeticulous',
        description: `Pro, ${cadence === 'annual' ? 'yearly' : 'monthly'} (auto-renews)`,
        prefill: { name: me?.name, email: me?.email, ...(me?.phone && { contact: me.phone }) },
        theme: { color: DEFAULT_THEME_COLOR },
        handler: () => { setBusy(false); finalize(); },
        modal: { ondismiss: () => { setBusy(false); setStep('payment'); } },
      }).open();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Could not start the payment');
      setBusy(false);
    }
  };

  // ── Summary: what is being bought, every charge on its own line ──
  const summary = (
    <>
      <div className="ck-what">
        <div className="ck-what__head">
          {wide && <div className="ck-thumb"><img className="ck-thumb__mark" src="/brand/ds/04-illustrations/mt-camcal-maroon.svg" alt="" /></div>}
          <div>
            {wide ? <h1>{isPro ? 'Meeticulous Pro' : 'Meeticulous Starter'}</h1> : <p>{isPro ? 'Meeticulous Pro' : 'Meeticulous Starter'}</p>}
            <p>{isPro ? `Billed ${cadence === 'annual' ? 'yearly' : 'monthly'} · renews ${fmtDay(renews)}` : STARTER_FEES}</p>
          </div>
        </div>
      </div>
      {isPro && lines && (
        <div className="ck-lines">
          <div><span>Pro, {cadence === 'annual' ? '1 year' : '1 month'}</span><span>{rupees(lines.base)}</span></div>
          {lines.discount > 0 && (
            <div className="ck-good"><span>Founding offer<small>Locked for life · {founding?.left} of {founding?.limit} spots left</small></span><span>−{rupees(lines.discount)}</span></div>
          )}
          <div><span>GST (18%)</span><span>{rupees(lines.gst)}</span></div>
        </div>
      )}
      <div className="ck-sumtotal">
        <span>{step === 'done' ? 'Paid' : isPro ? 'Due today' : 'Total'}{isPro && <small>Inclusive of all taxes</small>}</span>
        <b>{totalText}</b>
      </div>
      {isPro && <p className="ck-renew">Then {rupees(lines?.total)} every {cadence === 'annual' ? 'year' : 'month'}. Cancel anytime in Plan &amp; billing.</p>}
    </>
  );

  const swipe = (label, fn) => (!wide ? <SwipeToPay label={label} onConfirm={fn} busy={busy} /> : null);
  const count = (n) => <p className="ck-count">Step {n} of 2</p>;
  const secure = <p className="ck-next"><Lock size={13} strokeWidth={2.2} aria-hidden="true" /> Secure payment via <b>Razorpay</b></p>;

  let screen; let action; let note = null; let dockAction; let dockInfo = null;
  if (finalizing) {
    screen = <Crew task={finalizing} onDone={finished} />;
  } else if (stuck) {
    // Paid, but the server doesn't show Pro yet (webhook lag or a failed read).
    screen = (
      <div className="ck-mid" role="alert">
        <img className="ck-mascot" src="/about/mascot-rupy.png" alt="" width="96" height="96" />
        <h2>Still confirming your payment</h2>
        <p className="ck-sub">Razorpay has your payment. Switching on Pro can take a minute. Please <b>don&rsquo;t pay again</b>.</p>
      </div>
    );
    action = <CheckoutButton onClick={finalize}>Check again</CheckoutButton>;
    note = <p className="ck-next">Still stuck? Write to <a href="mailto:team@meeticulous.com">team@meeticulous.com</a></p>;
  } else if (!plans) {
    screen = <div className="ck-mid" aria-busy="true"><p className="ck-sub">Loading plans…</p></div>;
  } else if (!pro) {
    screen = (
      <div className="ck-mid" role="alert">
        <h2>Couldn&rsquo;t load the plans</h2>
        <p className="ck-sub">{onboarding ? 'Try again, or go live free now and upgrade later.' : 'Check your connection and try again.'}</p>
        {onboarding && <button type="button" className="ck-link" disabled={busy} onClick={goFree}>{busy ? 'Publishing…' : 'Go live free'}</button>}
      </div>
    );
    action = <CheckoutButton onClick={loadPlans}>Try again</CheckoutButton>;
  } else if (step === 'plan') {
    // Pricing that shows the value of Pro (founder, 2026-12-18), with honest numbers only:
    //  • Order and default: Pro yearly first and picked; Starter last, as a quiet row.
    //  • Decoy: Pro monthly sits beside yearly with its yearly cost, so yearly reads as the deal.
    //  • Anchor: yearly shows monthly's price struck through, and the real saving.
    //  • Loss: the commission Starter keeps taking, and where Pro pays for itself.
    //  • Scarcity: the live founding count, never a timer.
    // Both Pro options lead with a monthly price, exact to the paisa (₹899 / 12 = ₹74.92), never rounded.
    const monthlyYear = r2(monthly.total * 12);
    const save = r2(monthlyYear - yearly.total);
    const savePct = Math.round((1 - yearly.total / monthlyYear) * 100);
    const opts = [
      { id: 'annual', name: 'Pro yearly', price: rupees(r2(yearly.total / 12)), was: rupees(monthly.total), per: '/ month', tag: `Save ${savePct}%`,
        sub: `${rupees(yearly.total)} billed yearly · save ${rupees(save)}`,
        extra: yearly.discount > 0 ? `Founding price for life · ${founding?.left} spots left` : null },
      monthly.base > 0 && { id: 'monthly', name: 'Pro monthly', price: rupees(monthly.total), per: '/ month', sub: `${rupees(monthlyYear)} a year` },
      ...(onboarding ? [{ id: 'starter', name: 'Starter', price: '₹0', per: '', sub: STARTER_FEES }] : []),
    ].filter(Boolean);
    const tiles = opts.filter((o) => o.id !== 'starter');
    const starter = opts.find((o) => o.id === 'starter');
    const pick = (o, cls = 'ck-opt') => (
      <button key={o.id} type="button" role="radio" aria-checked={choice === o.id} className={cls} onClick={() => setChoice(o.id)}>
        <span className="ck-opt__head"><b>{o.name}</b>{o.tag && <em>{o.tag}</em>}</span>
        <span className="ck-opt__price">{o.was && <s aria-label={`was ${o.was}`}>{o.was}</s>}<b>{o.price}</b>{o.per && <span>{o.per}</span>}</span>
        <span className="ck-opt__sub">{o.sub}{o.extra && <i>{o.extra}</i>}</span>
      </button>
    );
    screen = (
      <>
        {count(1)}
        <h2>{onboarding ? 'Go live on Pro' : 'Choose how you pay for Pro'}</h2>
        <p className="ck-sub">0% commission. Pays for itself at {rupees(breakEven(yearly.total, 'annual'))} a month in bookings.</p>
        <div className="ck-opts" role="radiogroup" aria-label="Plan">
          {tiles.map((o) => pick(o))}
          {starter && pick(starter, 'ck-opt ck-opt--free')}
        </div>
        {isPro ? (
          <ul className="ck-adds" aria-label="What Pro adds">
            {PRO_ADDS.map((t) => <li key={t}><Check size={16} strokeWidth={2.4} aria-hidden="true" />{t}</li>)}
          </ul>
        ) : (
          <p className="ck-loss">₹10,000 in bookings: {rupees(10000 * STARTER_COMMISSION_PCT / 100)} commission on Starter, ₹0 on Pro.</p>
        )}
      </>
    );
    action = isPro
      ? <CheckoutButton onClick={() => setStep('billing')}>Continue</CheckoutButton>
      : <CheckoutButton busy={busy} onClick={goFree}>{busy ? 'Publishing…' : 'Go live free'}</CheckoutButton>;
    note = isPro ? <p className="ck-next">Next: <b>billing details</b> for your GST invoice</p> : <p className="ck-next">Your page goes live now. Upgrade any time.</p>;
    dockInfo = <><b>{opts.find((o) => o.id === choice)?.name}</b><span>{isPro ? `${opts.find((o) => o.id === choice)?.price} / month${cadence === 'annual' ? `, billed yearly at ${totalText}` : ''}` : totalText}</span></>;
  } else if (step === 'billing') {
    screen = (
      <>
        {count(2)}
        <h2>Billing details</h2>
        <p className="ck-sub">For your GST invoice. We save them for next time.</p>
        <form className="ck-form" noValidate onSubmit={(e) => { e.preventDefault(); pay(); }}>
          <Field id="pc-name" label="Name on invoice" ok={!!billing.name.trim()} wideRow>
            <input id="pc-name" autoComplete="name" value={billing.name} onChange={(e) => setBilling((b) => ({ ...b, name: e.target.value }))} />
          </Field>
          <Field id="pc-state" label="State" error={errors.state} hint="Decides which GST applies." ok={!!billing.state_code} wideRow>
            <BillingStateInput id="pc-state" value={billing.state} required invalid={!!errors.state} describedBy="pc-state-hint"
              onChange={(state, state_code) => { setBilling((b) => ({ ...b, state, state_code })); setErrors((x) => ({ ...x, state: undefined })); }} />
          </Field>
          {more ? (
            <>
              <Field id="pc-gstin" label="GSTIN (optional)" error={errors.gstin} hint="Claim GST back on your plan." ok={GSTIN_OK.test(billing.gstin)}>
                <input id="pc-gstin" autoCapitalize="characters" value={billing.gstin} onChange={(e) => { setBilling((b) => ({ ...b, gstin: e.target.value.toUpperCase() })); setErrors((x) => ({ ...x, gstin: undefined })); }} />
              </Field>
              {/* PAN stays optional (founder, 2026-12-18). */}
              <Field id="pc-pan" label="PAN (optional)" error={errors.pan} ok={PAN_OK.test(billing.pan)}>
                <input id="pc-pan" autoCapitalize="characters" maxLength={10} value={billing.pan} onChange={(e) => { setBilling((b) => ({ ...b, pan: e.target.value.toUpperCase() })); setErrors((x) => ({ ...x, pan: undefined })); }} />
              </Field>
              <Field id="pc-address" label="Billing address (optional)" wideRow>
                <input id="pc-address" autoComplete="street-address" value={billing.address} onChange={(e) => setBilling((b) => ({ ...b, address: e.target.value }))} />
              </Field>
            </>
          ) : (
            <button type="button" className="ck-link ck-link--plain ck-wide justify-self-start" onClick={() => setMore(true)}>+ Add GSTIN, PAN or address</button>
          )}
          <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
        </form>
      </>
    );
    action = <CheckoutButton busy={busy} onClick={pay}>{busy ? 'Opening payment…' : `Pay ${totalText}`}</CheckoutButton>;
    dockAction = swipe(`Pay ${totalText}`, pay);
    note = <>{secure}<p className="ck-note">Renews {fmtDay(renews)}. Cancel anytime; Pro stays until then.</p></>;
  } else if (step === 'payment') {
    screen = (
      <div className="ck-mid" aria-live="polite">
        <img className="ck-mascot" src="/about/mascot-rupy.png" alt="" width="96" height="96" />
        {count(2)}
        <h2>Payment not finished</h2>
        <p className="ck-sub">You&rsquo;re still on Starter and nothing has been charged. Your billing details are saved, so you can pay now.</p>
      </div>
    );
    action = <CheckoutButton busy={busy} onClick={pay}>{busy ? 'Opening payment…' : `Pay ${totalText}`}</CheckoutButton>;
    dockAction = swipe(`Pay ${totalText}`, pay);
    note = <>{secure}{onboarding && <p className="ck-note"><button type="button" onClick={goFree}>Go live free instead</button></p>}</>;
  } else if (step === 'done') {
    const icon = { size: 20, strokeWidth: 2, 'aria-hidden': true };
    screen = (
      <>
        <div className="ck-donehead">
          <span className="ck-tick" aria-hidden="true"><Check size={22} strokeWidth={3} /></span>
          <h2 className="ck-done">You&rsquo;re on Pro.</h2>
        </div>
        <p className="ck-see">Welcome aboard{me?.name ? `, ${firstNameOf(me.name)}` : ''}.</p>
        <div className="ck-ticket">
          <div className="ck-ticket__top"><span className="ck-dot">Active</span><span>Billed {cadence === 'annual' ? 'yearly' : 'monthly'}</span></div>
          <div className="ck-ticket__when">
            <div><small>Plan</small><b>Pro</b><span>{lines?.discount > 0 ? 'Founding price, locked for life' : 'All Pro tools'}</span></div>
            <div><small>Renews</small><b>{renews.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</b><span>{renews.getFullYear()} · {rupees(lines?.total)}</span></div>
          </div>
          <p className="ck-ticket__what">0% commission on appointments, starting with your next booking</p>
        </div>
        <div className="ck-boxes">
          <div className="ck-box"><ReceiptText {...icon} /><b>GST invoice</b><span>{rupees(lines?.total)} paid · in your Invoices</span><Link className="ck-link ck-link--plain" to="/dashboard/invoices">View invoice</Link></div>
          <div className="ck-box"><CreditCard {...icon} /><b>Subscription</b><span>Auto-renews via Razorpay</span><Link className="ck-link ck-link--plain" to="/dashboard/upgrade">Manage</Link></div>
        </div>
        <ul className="ck-after">
          <li><b>Now:</b> Pro tools are on. Your GST invoice is in Invoices.</li>
          <li><b>Next booking:</b> 0% commission, and a WhatsApp reminder to your guest.</li>
          <li><b>{fmtDay(renews)}:</b> renews by itself. Cancel before then in Plan &amp; billing.</li>
        </ul>
      </>
    );
    action = <CheckoutButton onClick={() => goNext(me)}>{onboarding ? 'See my live page' : 'Go to my dashboard'}</CheckoutButton>;
    note = <p className="ck-next"><Sparkles size={13} strokeWidth={2.2} aria-hidden="true" /> Try <b>Insights</b>: forecasts and win-back lists are open now</p>;
  }

  // No way back once money moved: going back could start a second subscription.
  const back = finalizing || stuck || step === 'done' ? null
    : step === 'billing' ? { onClick: () => setStep('plan') }
    : step === 'payment' ? { onClick: () => setStep('billing'), label: 'Edit details' }
    : onboarding ? { to: `/vendor-register/${slug}/preview` }
    : { to: '/dashboard/upgrade', label: 'Close', close: true };
  const order = ['plan', 'billing', 'payment', 'done'];

  return (
    <CheckoutFrame host={{ meeticulous: true }} back={back} sheetTitle="Your plan"
      progress={finalizing ? 0.9 : (order.indexOf(step) + 1) / order.length} total={totalText}
      stepKey={finalizing ? 'finalizing' : stuck ? 'stuck' : step} summary={summary}
      action={finalizing ? null : action} dockAction={dockAction} note={finalizing ? null : note} dockInfo={dockInfo}>
      {screen}
    </CheckoutFrame>
  );
}
