// /:username/membership/:tierSlug/checkout?billing=monthly|yearly
// On the one checkout frame (CheckoutFrame), like service booking: the step on the
// left, the summary with the main button on the right; on a phone, one job per screen
// with the button pinned at the bottom and the total in the top bar.
//
//   Guest:      your details → the code → Razorpay opens by itself (paid) or the
//               membership starts (free) → the crew → you're in.
//   Signed in:  one confirm step → Razorpay / join → the crew → you're in.
//
// The server prices everything; this page sends a tier and a billing cycle, never an
// amount. The upgrade figure shown is a preview: startMembershipJoin compares it with
// the server's quote and stops for a look when they differ.
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarClock, Check, CreditCard, FileText, Lock, Users } from 'lucide-react';
import { sendOtp, updateMe } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { toastError } from '../../utils/toastError';
import { startMembershipJoin } from '../../utils/membershipCheckout';
import { billingView, nextRenewal, normBilling, previewUpgrade, rupees } from '../../utils/membershipPricing';
import { MEMBERSHIP_TERMS_PATH, MEMBERSHIP_TERMS_VERSION } from '../../config/membershipTerms';
import { DEFAULT_THEME_COLOR, isValidHex, applyProfileTheme } from '../../utils/themeUtils';
import CheckoutFrame, { CheckoutButton, useCheckoutWide } from '../checkout/CheckoutFrame';
import CheckoutCrew, { CheckoutField } from '../checkout/CheckoutCrew';
import SwipeToPay from '../checkout/SwipeToPay';
import OtpSlots, { useOtpAnswer } from '../common/OtpSlots';
import { isPhone, PHONE_HINT } from '../../utils/phone';
import MemberPass from '../membership/MemberPass';
import { passView } from '../../utils/memberPass';

const EMAIL_OK = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const firstName = (n) => String(n || '').trim().split(/\s+/)[0];

const crewJobs = (paid, hostFirst) => [
  ...(paid ? [{ agent: 'rupy', doing: 'Rupy is checking your payment', done: 'Payment received' }] : []),
  { agent: 'pal', doing: 'Pal is making your pass', done: 'Your pass is ready' },
  { agent: 'ankur', doing: `Ankur is telling ${hostFirst} you joined`, done: `${hostFirst} knows you're in` },
  { agent: 'tara', doing: 'Tara is opening member posts', done: 'Member posts are open' },
];

export default function MembershipCheckout({ host, data, tier, tierSlug, onReload }) {
  const { user, loginWithOtp, setMode, logout } = useAuth();
  const wide = useCheckoutWide();
  const [params, setParams] = useSearchParams();
  // Someone already paying this host starts on the cycle they have; a link can say otherwise.
  const [billing, setBillingState] = useState(normBilling(params.get('billing') || data.viewer_membership?.billing_cadence));
  const [me, setMe] = useState(user || null);
  const [step, setStep] = useState(user ? 'confirm' : 'details'); // details | code | confirm | payment | crew | done
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [errs, setErrs] = useState({});
  const [otp, setOtp] = useState('');
  const [otpVia, setOtpVia] = useState('whatsapp');
  const [busy, setBusy] = useState(false);
  const [payState, setPayState] = useState(null); // opening | closed | review | confirming
  const [reviewDue, setReviewDue] = useState(null);
  const [task, setTask] = useState(null);
  const verifying = useRef(false);
  const answer = useOtpAnswer();
  // Asked for while the page that shows the terms is on (the server checks the same flag).
  const termsOn = data.storefront_v2 === true;
  const [agreed, setAgreed] = useState(false);
  const [termsErr, setTermsErr] = useState(false);

  const { program, tiers = [], viewer_membership: liveMine } = data;
  // Once paid, the reload makes this tier "held": keep the membership as it was when
  // checkout began, so the page doesn't swap the success screen for "already on it".
  const settled = step === 'crew' || step === 'done';
  const frozen = useRef(liveMine);
  if (!settled) frozen.current = liveMine;
  const mine = frozen.current;

  const view = billingView(tier, billing);
  const base = `/${host.username}/membership`;
  const passHref = `${base}/${tierSlug}`;
  const hostFirst = firstName(host.name) || 'Your host';
  const held = !settled && mine?.tier_id === tier.id;
  const heldTier = mine ? tiers.find((t) => t.id === mine.tier_id) : null;
  // A paying member is changing plan, not joining. The same rules as the server
  // (services/membershipPlanChange.js planChange): dearer on the same cycle moves today for the
  // difference; anything else moves when the paid period ends, with nothing to pay now; after a
  // failed renewal it is simply a new first payment.
  const heldView = heldTier && heldTier.type !== 'free' ? billingView(heldTier, mine.billing_cadence) : null;
  const changing = !!heldView && !held && !view.free;
  const isRestart = changing && mine.status === 'past_due';
  const isUpgrade = changing && !isRestart && view.billing === heldView.billing && view.amount > heldView.amount;
  const isScheduled = changing && !isRestart && !isUpgrade;
  const quote = isUpgrade
    ? previewUpgrade({ currentPriceInr: heldView.amount, newPriceInr: view.amount, periodEndIso: mine.current_period_end, cycleDays: view.billing === 'yearly' ? 365 : 30 })
    : null;
  const due = view.free || isScheduled ? 0 : quote ? (reviewDue ?? quote.dueNowInr) : view.amount;
  const totalText = view.free ? 'Free' : rupees(due);
  const renewsOn = (isUpgrade || isScheduled) && mine?.current_period_end ? fmtDate(mine.current_period_end) : fmtDate(nextRenewal(view.billing));
  const canSwitch = !view.free && view.hasYearly && (step === 'details' || step === 'confirm');

  // Host colour for the frame, as the booking page does.
  useEffect(() => {
    applyProfileTheme(document.documentElement, isValidHex(host.theme_color) ? host.theme_color : DEFAULT_THEME_COLOR);
  }, [host.theme_color]);

  // Signing in elsewhere mid-checkout skips the details and code steps.
  useEffect(() => {
    if (user && !verifying.current && (step === 'details' || step === 'code')) { setMe(user); setStep('confirm'); }
  }, [user, step]);

  const setBilling = (b) => {
    setBillingState(b);
    const next = new URLSearchParams(params);
    next.set('billing', b);
    setParams(next, { replace: true });
  };

  // Paid only: a free join says next to its button that joining accepts them.
  const needsTerms = termsOn && !view.free && !agreed;
  const askTerms = () => {
    setTermsErr(true);
    const el = document.getElementById('mb-terms');
    el?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    el?.focus({ preventScroll: true });
  };

  const sendCode = async () => {
    if (busy) return;
    if (needsTerms) { askTerms(); return; }
    const next = {};
    if (!name.trim()) next.name = 'Enter your name';
    if (email.trim() && !EMAIL_OK.test(email.trim())) next.email = 'Check your email';
    if (!isPhone(phone)) next.phone = phone.trim() ? PHONE_HINT : 'Enter your mobile number';
    // Drawn before the scroll below, which must leave room for the message above the pinned button.
    flushSync(() => setErrs(next));
    const bad = Object.keys(next)[0];
    if (bad) {
      // On a phone the fields sit under the pass: take them to the first one that needs
      // fixing. Focusing opens the keyboard, and utils/keyboard.js scrolls it clear of
      // the pinned button; the explicit scroll covers desktop and a closed keyboard.
      const el = document.getElementById(`mb-${bad}`);
      el?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
      el?.focus({ preventScroll: true });
      return;
    }
    setBusy(true);
    try {
      const { data: sent } = await sendOtp({ phone, purpose: 'login' });
      setOtpVia(sent?.channels?.whatsapp === false ? 'sms' : 'whatsapp');
      setOtp('');
      answer.clear();
      setStep('code');
    } catch (err) {
      toastError(err, 'Could not send the code');
    } finally {
      setBusy(false);
    }
  };

  const finish = ({ pending = false } = {}) => {
    if (pending) { // approved, but no money seen yet: claim nothing
      setBusy(false);
      setPayState('confirming');
      return;
    }
    if (isScheduled) { // nothing opens today, so there is nothing to set up
      Promise.resolve(onReload?.()).catch(() => {});
      setBusy(false);
      setStep('done');
      return;
    }
    setTask(Promise.resolve(onReload?.()).catch(() => {}));
    setStep('crew');
    setBusy(false);
  };

  // Free: join at once. Paid: Razorpay opens over the current screen; closing it lands
  // on "Payment not finished". The webhook is the source of truth for the membership.
  const pay = async (who = me) => {
    if (needsTerms) { askTerms(); return; }
    setBusy(true);
    if (!view.free) { setPayState('opening'); setStep('payment'); }
    try {
      const r = await startMembershipJoin({
        tier,
        billing: view.billing,
        programName: program?.name,
        user: who,
        expectDueInr: changing ? due : undefined,
        termsVersion: termsOn ? MEMBERSHIP_TERMS_VERSION : undefined,
        onPaid: async (r) => finish(r),
        onDismiss: () => { setBusy(false); setPayState('closed'); },
      });
      if (r.joined) finish();
      if (r.review) { setReviewDue(r.dueNowInr); setPayState('review'); setBusy(false); }
    } catch (e) {
      toastError(e, 'Could not start your membership');
      setBusy(false);
      setPayState(view.free ? null : 'closed');
    }
  };

  // Verify the moment all six digits land. A wrong code clears the slots.
  useEffect(() => {
    if (step !== 'code' || otp.length !== 6 || verifying.current) return;
    verifying.current = true;
    setBusy(true);
    loginWithOtp(phone, otp)
      .then(async (who) => {
        setMode?.('traveling');
        await Promise.all([
          answer.good(),
          name.trim() && !who?.name && updateMe({ name: name.trim() }).catch(() => { /* keep going */ }),
        ]);
        // Name + email prefill Razorpay; the email is not saved to the account here.
        const u = { ...who, name: who?.name || name.trim(), email: email.trim() || who?.email };
        setMe(u);
        // They asked to join: no second tap. Razorpay opens (or the free join runs) now.
        await pay(u);
      })
      .catch(async (err) => { toastError(err, 'That code did not work'); await answer.bad(err); setOtp(''); setBusy(false); })
      .finally(() => { verifying.current = false; });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otp, step]);

  // ── Summary: beside the step on desktop, in the price sheet on a phone ──
  const cover = tier.cover_url || program?.cover_url;
  const cycle = view.billing === 'yearly' ? 'Yearly' : 'Monthly';
  const summary = (
    <>
      <div className="ck-what">
        <div className="ck-what__head">
          {wide && (
            <div className="ck-thumb">
              {cover ? <img src={cover} alt="" /> : <img className="ck-thumb__mark" src="/brand/ds/04-illustrations/mt-camcal-maroon.svg" alt="" />}
            </div>
          )}
          <div>
            {wide ? <h1>{tier.name} membership</h1> : <p>{tier.name} membership</p>}
            <p>{program?.name}{Number(data.member_count) > 0 ? ` · ${data.member_count} ${Number(data.member_count) === 1 ? 'member' : 'members'}` : ''}</p>
          </div>
        </div>
        {tier.description && <p className="ck-desc">{tier.description}</p>}
        {(step === 'details' || step === 'confirm') && <Link to={passHref} className="ck-link ck-link--plain">See every benefit</Link>}
      </div>
      <div className="ck-when">
        <CalendarClock size={20} strokeWidth={2} aria-hidden="true" />
        <div>
          <b>{view.free ? 'Free forever' : isScheduled ? `Starts ${renewsOn}` : isUpgrade ? `Renews ${renewsOn}` : `Next charge ${renewsOn}`}</b>
          <span>{view.free ? 'No card needed' : `${cycle} by AutoPay · cancel any time`}</span>
        </div>
      </div>
      <div className="ck-lines">
        <div>
          <span>{tier.name}{view.free ? '' : `, ${cycle.toLowerCase()}`}{view.billing === 'yearly' && view.savingsInr > 0 && !isUpgrade && <small>{rupees(view.perMonth)} a month · saves {rupees(view.savingsInr)}</small>}</span>
          <span>{view.free ? 'Free' : rupees(view.amount)}</span>
        </div>
        {quote && (
          <div className="ck-good">
            <span>Today: only the difference for {quote.remainingDays} {quote.remainingDays === 1 ? 'day' : 'days'}</span>
            <span>{rupees(due)}</span>
          </div>
        )}
        {!view.free && <div><span>Platform Fee</span><span>₹0</span></div>}
      </div>
      <div className="ck-sumtotal">
        <span>{settled && !isScheduled ? (view.free ? 'Joined' : 'Paid') : 'Due today'}{!view.free && <small>Inclusive of all taxes</small>}</span>
        <b>{totalText}</b>
      </div>
      {!view.free && <p className="ck-renew">Then {view.label} every {view.billing === 'yearly' ? 'year' : 'month'} from {renewsOn}.</p>}
    </>
  );

  // The member pass, filling in as they go: their name on it while they type, Active
  // once they're in. Pass colourways belong on pass surfaces only (BRAND_RULES), so
  // the pass carries them and the frame around it stays in the host's colour.
  const holder = (me || user)?.name || name.trim();
  const passEl = (
    <MemberPass
      showPrice={false}
      view={passView({
        tier, program,
        host: { name: host.name, username: host.username, avatar_url: host.profile_image || null },
        membership: settled && !isScheduled ? { status: 'active', started_at: new Date().toISOString(), billing_cadence: view.billing === 'yearly' ? 'annual' : 'monthly' } : null,
        billing: view.billing,
      })}
      foot={(
        <div className="mpass-foot">
          <span className="mpass-meta">
            <span className="ck-holder">{holder || 'Your name here'}</span>
            <span className="mpass-exp">{settled && !isScheduled ? (view.free ? 'Member · free forever' : `Member · renews ${renewsOn}`) : view.free ? 'Free forever' : `${view.label} ${view.billing === 'yearly' ? 'a year' : 'a month'} · cancel anytime`}</span>
          </span>
        </div>
      )}
    />
  );
  const seats = tier.seats?.showLeft && tier.seats.left != null ? `${tier.seats.left} of ${tier.max_members} seats left` : null;
  const members = Number(data.member_count) > 0 ? `${data.member_count} ${Number(data.member_count) === 1 ? 'member is' : 'members are'} already in` : null;
  // The top of the step: the pass beside what it opens. Once they're in, the side
  // says so instead.
  const hero = (side) => (
    <div className="ck-hero">
      <div className="ck-hero__pass">{passEl}</div>
      <div className="ck-hero__side">
        {side || (
          <>
            <p className="ck-hero__label">What you get</p>
            {tier.perks?.length > 0 && (
              <ul className="ck-perks">
                {tier.perks.slice(0, 5).map((p) => <li key={p}><Check size={16} strokeWidth={2.6} aria-hidden="true" />{p}</li>)}
              </ul>
            )}
            {(seats || members) && <p className="ck-hero__meta"><Users size={15} strokeWidth={2.2} aria-hidden="true" />{[members, seats].filter(Boolean).join(' · ')}</p>}
          </>
        )}
      </div>
    </div>
  );

  const plans = canSwitch && (
    <div className="ck-plans" role="radiogroup" aria-label="Billing">
      {['monthly', 'yearly'].map((b) => {
        const v = billingView(tier, b);
        return (
          <button key={b} type="button" role="radio" aria-checked={view.billing === b} className="ck-plan" onClick={() => setBilling(b)}>
            <Check className="ck-plan__tick" size={18} strokeWidth={3} aria-hidden="true" />
            <span className="ck-plan__name">{b === 'yearly' ? 'Yearly' : 'Monthly'}{b === 'yearly' && v.savingsPct > 0 && <em>Save {v.savingsPct}%</em>}</span>
            <span className="ck-plan__price"><b>{v.label}</b>{b === 'yearly' ? ' / year' : ' / month'}</span>
          </button>
        );
      })}
    </div>
  );

  // ── What each step shows, and its one main button ──
  let screen, action = null, note = null, dockAction;
  const swipe = (label, onConfirm) => (!wide ? <SwipeToPay label={label} onConfirm={onConfirm} busy={busy} /> : null);
  const secure = !view.free && <p className="ck-next"><Lock size={13} strokeWidth={2.2} aria-hidden="true" /> Secure payment via <b>Razorpay</b></p>;
  const cancelNote = !view.free
    ? <p className="ck-note">Renews by UPI AutoPay or card. Cancel any time; access stays until the paid period ends.</p>
    : <p className="ck-note">Nothing to pay. Leave any time.</p>;
  // The code signs them in while it is still on screen: keep its step count, or the boxes jump.
  const FLOW = (user || me) && step !== 'code' ? ['confirm'] : ['details', 'code'];
  const stepNo = FLOW.indexOf(step) + 1;
  const count = FLOW.length > 1 && stepNo > 0 && <p className="ck-count">Step {stepNo} of {FLOW.length}</p>;
  const payWord = view.free ? 'Join free' : isScheduled ? 'Approve AutoPay' : `Pay ${totalText}`;

  const every = view.billing === 'yearly' ? 'year' : 'month';
  const terms = !termsOn ? null : view.free ? (
    <p className="ck-sub">By joining you accept the <Link to={MEMBERSHIP_TERMS_PATH} target="_blank" className="ck-inline">membership terms</Link>.</p>
  ) : (
    <div className="ck-gap">
      <label className="mt-check" htmlFor="mb-terms">
        <input id="mb-terms" type="checkbox" checked={agreed} aria-invalid={termsErr} aria-describedby={termsErr ? 'mb-terms-err' : undefined}
          onChange={(e) => { setAgreed(e.target.checked); setTermsErr(false); }} />
        <span className="mt-check__box" />
        <span>I accept the <Link to={MEMBERSHIP_TERMS_PATH} target="_blank" className="ck-inline">membership terms</Link>. {view.label} is charged every {every} from {renewsOn} until I cancel. Memberships are not refundable.</span>
      </label>
      {termsErr && <p id="mb-terms-err" role="alert" className="ck-terms-error">Please accept the membership terms to continue.</p>}
    </div>
  );

  if (tier.opening_soon && !held && !settled) {
    screen = (
      <div className="ck-mid">
        <h2>{tier.name} is opening soon</h2>
        <p className="ck-sub">You can&apos;t join this tier yet. Nothing has been charged.</p>
      </div>
    );
    action = <Link className="ck-go" to={base}>See the other tiers</Link>;
  } else if (held) {
    screen = (
      <div className="ck-mid">
        <span className="ck-tick ck-tick--mid" aria-hidden="true"><Check size={22} strokeWidth={3} /></span>
        <h2>You&rsquo;re already on {tier.name}</h2>
        <p className="ck-sub">Everything for {tier.name} members is open to you.</p>
      </div>
    );
    action = <Link className="ck-go" to={passHref}>Open your pass</Link>;
  } else if (step === 'details') {
    screen = (
      <>
        {hero()}
        {count}
        <h2>Your details</h2>
        <p className="ck-sub">Your membership lives on this number. You&rsquo;ll sign in with it.</p>
        {plans && <div className="ck-gap">{plans}</div>}
        <form className="ck-form" noValidate onSubmit={(e) => { e.preventDefault(); sendCode(); }}>
          <CheckoutField id="mb-name" label="Your name" error={errs.name} ok={!!name.trim()} wideRow>
            <input id="mb-name" autoComplete="name" placeholder="e.g. Riya Sharma" value={name}
              onChange={(e) => { setName(e.target.value); setErrs((x) => ({ ...x, name: null })); }} />
          </CheckoutField>
          <CheckoutField id="mb-email" label="Email" error={errs.email} ok={EMAIL_OK.test(email.trim())}>
            <input id="mb-email" type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" value={email}
              onChange={(e) => { setEmail(e.target.value); setErrs((x) => ({ ...x, email: null })); }} />
          </CheckoutField>
          <CheckoutField id="mb-phone" label="Mobile number" error={errs.phone} ok={isPhone(phone)}>
            <span className="ck-affix">+91</span>
            <input id="mb-phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="98765 43210" value={phone}
              onChange={(e) => { setPhone(e.target.value); setErrs((x) => ({ ...x, phone: null })); }} />
          </CheckoutField>
          <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
        </form>
        {terms}
      </>
    );
    action = <CheckoutButton busy={busy} onClick={sendCode}>{busy ? 'Please wait…' : 'Send my code'}</CheckoutButton>;
    note = <><p className="ck-next">Next: a <b>6-digit code</b> on WhatsApp{view.free ? ', then you\u2019re in' : ', then payment'}</p>{wide && cancelNote}</>;
  } else if (step === 'code') {
    screen = (
      <div className="ck-mid">
        {count}
        <h2>Enter the code</h2>
        <p className="ck-sub">Sent {otpVia === 'whatsapp' ? 'on WhatsApp ' : ''}to <b>+91 {phone.replace(/\D/g, '').slice(-10)}</b></p>
        <OtpSlots className="ck-otp" value={otp} autoFocus aria-label="6-digit code" disabled={busy} status={answer.status}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} />
        <p className="ck-sub">Paste the whole code or type it in. It checks itself.</p>
        <button type="button" className="ck-link" disabled={busy} onClick={sendCode}>Send it again</button>
        <button type="button" className="ck-link" disabled={busy} onClick={() => setStep('details')}>Change number</button>
      </div>
    );
    action = (
      <CheckoutButton busy={busy} disabled={otp.length !== 6} onClick={() => setOtp((o) => o)}>
        {busy ? 'Checking…' : view.free ? 'Verify and join' : `Verify and pay ${totalText}`}
      </CheckoutButton>
    );
    note = <>{secure || <p className="ck-next">Next: <b>you&rsquo;re in</b></p>}{wide && cancelNote}</>;
  } else if (step === 'confirm') {
    const who = me || user;
    screen = (
      <>
        {hero()}
        <h2>{isUpgrade ? `Move up to ${tier.name}` : isScheduled ? `Move to ${tier.name}` : view.free ? `Join ${program?.name || tier.name}` : 'Confirm your membership'}</h2>
        <p className="ck-sub">
          Signed in as <b>{who?.name || who?.phone || who?.email}</b>.{' '}
          <button type="button" className="ck-inline" onClick={() => logout?.()}>Not you?</button>
        </p>
        {plans && <div className="ck-gap">{plans}</div>}
        {!plans && !view.free && (
          <div className="ck-gap ck-plans">
            <div className="ck-plan" aria-checked="true" role="radio">
              <Check className="ck-plan__tick" size={18} strokeWidth={3} aria-hidden="true" />
              <span className="ck-plan__name">{isUpgrade ? `${tier.name}, ${cycle.toLowerCase()}` : cycle}</span>
              <span className="ck-plan__price"><b>{view.label}</b>{view.billing === 'yearly' ? ' / year' : ' / month'}</span>
            </div>
          </div>
        )}
        {isUpgrade && (
          <p className="ck-explain">
            Your {heldTier?.name} pass moves to {tier.name} today. You pay <b>{totalText}</b> now: the difference between
            the two for the {quote.remainingDays} {quote.remainingDays === 1 ? 'day' : 'days'} left. From {renewsOn} it&rsquo;s {view.label} a {view.billing === 'yearly' ? 'year' : 'month'}.
          </p>
        )}
        {isScheduled && (
          <p className="ck-explain">
            Nothing to pay today. You keep {heldTier?.name} until {renewsOn}, the date you have paid for. Then {tier.name} starts
            at {view.label} a {view.billing === 'yearly' ? 'year' : 'month'}. Razorpay takes a ₹5 check payment and returns it.
          </p>
        )}
        {terms}
      </>
    );
    action = <CheckoutButton busy={busy} onClick={() => pay()}>{busy ? 'Opening…' : payWord}</CheckoutButton>;
    if (!view.free && !isScheduled) dockAction = swipe(payWord, () => pay());
    note = <>{secure}{cancelNote}</>;
  } else if (step === 'payment') {
    screen = (
      <div className="ck-mid" aria-live="polite">
        <img className="ck-mascot" src="/about/mascot-rupy.png" alt="" width="96" height="96" />
        <h2>{{ opening: 'Opening payment', review: 'Check the new total', confirming: 'Confirming your payment' }[payState] || 'Payment not finished'}</h2>
        <p className="ck-sub">
          {{
            opening: 'Razorpay will open in a moment.',
            confirming: <>Your bank has not confirmed it yet. This usually takes a minute. You can close this page: your membership updates by itself, and you won&rsquo;t be charged twice.</>,
            review: <>Today&rsquo;s amount is now <b>{totalText}</b>. Nothing has been charged.</>,
          }[payState] || <>Your membership starts once you pay. Nothing has been charged.</>}
        </p>
      </div>
    );
    if (payState === 'confirming') { // paying again here would be a second payment
      action = <Link className="ck-go" to="/user/memberships">Your memberships</Link>;
    } else {
      action = <CheckoutButton busy={busy} onClick={() => pay()}>{busy ? 'Opening payment…' : payWord}</CheckoutButton>;
      dockAction = isScheduled ? undefined : swipe(payWord, () => pay());
    }
    note = <>{secure}{cancelNote}</>;
  } else if (step === 'crew') {
    screen = (
      <CheckoutCrew title="Setting up your membership" jobs={crewJobs(!view.free, hostFirst)} task={task}
        doneText="All done. Opening your pass…" onDone={() => setStep('done')} />
    );
  } else if (isScheduled) {
    screen = (
      <div className="ck-mid">
        <span className="ck-tick ck-tick--mid" aria-hidden="true"><Check size={22} strokeWidth={3} /></span>
        <h2>Change booked.</h2>
        <p className="ck-sub">You stay on {heldTier?.name} until {renewsOn}. Then {tier.name} starts at {view.label} a {view.billing === 'yearly' ? 'year' : 'month'}.</p>
      </div>
    );
    action = <Link className="ck-go" to="/user/memberships">Your memberships</Link>;
  } else {
    const who = me || user;
    screen = (
      <>
        {hero(
          <>
            <div className="ck-donehead">
              <span className="ck-tick" aria-hidden="true"><Check size={22} strokeWidth={3} /></span>
              <h2 className="ck-done">You&rsquo;re in.</h2>
            </div>
            <p className="ck-see">Welcome to {program?.name || `${hostFirst}'s circle`}{who?.name ? `, ${firstName(who.name)}` : ''}.</p>
          </>,
        )}
        <div className="ck-boxes">
          <div className="ck-box">
            <FileText size={20} strokeWidth={2} aria-hidden="true" />
            <b>Member posts</b>
            <span>Everything for {tier.name} members is open now.</span>
            <Link className="ck-link ck-link--plain" to={base}>Read them</Link>
          </div>
          <div className="ck-box">
            <CreditCard size={20} strokeWidth={2} aria-hidden="true" />
            <b>{view.free ? 'Membership' : 'Billing'}</b>
            <span>{view.free ? 'Move up or leave any time.' : 'Change plan or cancel any time.'}</span>
            <Link className="ck-link ck-link--plain" to="/user/memberships">Manage</Link>
          </div>
        </div>
        <ul className="ck-after">
          <li><b>Now:</b> your pass is live and member posts are unlocked.</li>
          {!view.free && <li><b>Before each charge:</b> a heads-up from your bank or UPI app.</li>}
          <li><b>Any time:</b> {view.free ? 'leave' : 'cancel'} in one tap; access stays {view.free ? 'until you go' : 'until the paid period ends'}.</li>
        </ul>
      </>
    );
    action = <Link className="ck-go" to={`${passHref}?welcome=1`}>Open your pass</Link>;
  }

  const back = step === 'crew' ? null
    : step === 'done' ? { to: base, label: 'Close', close: true }
    : step === 'code' ? { onClick: () => { if (!busy) setStep('details'); } }
    : step === 'payment' && payState !== 'opening' ? { onClick: () => { setPayState(null); setStep('confirm'); } }
    : { to: passHref };
  const progress = settled ? (step === 'done' ? 1 : 0.85) : step === 'payment' ? 0.7 : (stepNo || 1) / (FLOW.length + 1);


  return (
    <CheckoutFrame byline="Membership by" host={host} offeringTitle={tier.name} back={back} progress={progress} total={totalText}
      stepKey={`${step}-${payState || ''}`} summary={summary} sheetTitle="Your membership"
      action={action} dockAction={dockAction} note={note} sheetNote={cancelNote}>
      {screen}
    </CheckoutFrame>
  );
}
