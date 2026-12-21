// /:username/membership/:tierSlug/checkout?billing=monthly|yearly
// Same shape as the booking checkout (ServiceBooking): a summary on one side, one
// step at a time on the other — verify your WhatsApp number (guests only), pay via
// Razorpay (UPI AutoPay / cards), done. The server prices everything; this page
// only shows the tier's own monthly or yearly figure and never sends an amount.
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Check, ShieldCheck } from 'lucide-react';
import { sendOtp, updateMe } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { toastError } from '../../utils/toastError';
import { startMembershipJoin } from '../../utils/membershipCheckout';
import { billingView, formatInr, nextRenewal, normBilling } from '../../utils/membershipPricing';
import { BillingToggle } from './MembershipUi';
import MembershipPrice from '../membership/Odometer';
import MemberPass from '../membership/MemberPass';
import OtpSlots from '../common/OtpSlots';
import { passView } from '../../utils/memberPass';

const isPhone = (v) => String(v || '').replace(/\D/g, '').length >= 10;
const fmtDate = (d) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export default function MembershipCheckout({ host, data, tier, tierSlug, onReload }) {
  const { user, loginWithOtp, setMode } = useAuth();
  const [params, setParams] = useSearchParams();
  const [billing, setBillingState] = useState(normBilling(params.get('billing')));
  const [me, setMe] = useState(user || null);
  const [step, setStep] = useState(user ? 'pay' : 'phone'); // phone | code | pay | done
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  // Field errors show under their field, not as toasts.
  const [errs, setErrs] = useState({});
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const verifying = useRef(false);

  const { program, tiers = [], viewer_membership: mine } = data;
  const view = billingView(tier, billing);
  const base = `/${host.username}/membership`;
  const passHref = `${base}/${tierSlug}`;
  // Once this checkout has paid, the reload makes the tier 'held' — keep the done panel.
  const held = mine?.tier_id === tier.id && step !== 'done';
  const heldTier = mine ? tiers.find((t) => t.id === mine.tier_id) : null;
  const heldPrice = heldTier && heldTier.type !== 'free' ? Number(heldTier.price_inr) || 0 : 0;
  const price = view.free ? 0 : Number(tier.price_inr) || 0;
  const isUpgrade = !!mine && !held && heldPrice > 0 && price > heldPrice;
  const isDowngrade = !!mine && !held && price <= heldPrice && heldPrice > 0;

  // A signed-in viewer arriving (or signing in elsewhere) skips the code step.
  useEffect(() => {
    if (user && (step === 'phone' || step === 'code')) { setMe(user); setStep('pay'); }
  }, [user, step]);

  const setBilling = (b) => {
    setBillingState(b);
    const next = new URLSearchParams(params);
    next.set('billing', b);
    setParams(next, { replace: true });
  };

  const sendCode = async (e) => {
    e?.preventDefault();
    if (busy) return;
    const next = {};
    if (!name.trim()) next.name = 'Enter your name';
    if (email && !/^\S+@\S+\.\S+$/.test(email)) next.email = 'Check your email';
    if (!isPhone(phone)) next.phone = 'Enter your WhatsApp number';
    setErrs(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      await sendOtp({ phone, purpose: 'login' });
      setOtp('');
      setStep('code');
    } catch (err) {
      toastError(err, 'Could not send the code');
    } finally {
      setBusy(false);
    }
  };

  // Verify the moment all six digits land, like /login. A wrong code clears the box.
  useEffect(() => {
    if (step !== 'code' || otp.length !== 6 || verifying.current) return;
    verifying.current = true;
    setBusy(true);
    loginWithOtp(phone, otp)
      .then(async (who) => {
        setMode?.('traveling');
        // A new guest has no name yet: save the one typed here (best effort).
        if (name.trim() && !who?.name) { try { await updateMe({ name: name.trim() }); } catch { /* keep going */ } }
        // Name + email prefill Razorpay; the email is not saved to the account here.
        setMe({ ...who, name: who?.name || name.trim(), email: email.trim() || who?.email });
        setStep('pay');
      })
      .catch((err) => { toastError(err, 'That code did not work'); setOtp(''); })
      .finally(() => { verifying.current = false; setBusy(false); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otp, step]);

  const pay = async () => {
    setBusy(true);
    try {
      const r = await startMembershipJoin({
        tier,
        billing: view.billing,
        programName: program?.name,
        user: me,
        onPaid: async () => { setStep('done'); setBusy(false); await onReload?.(); },
        onUnverified: async (err) => {
          toastError(err, "Payment taken, but the upgrade did not apply. We're on it.");
          setBusy(false);
          await onReload?.();
        },
        onDismiss: () => setBusy(false),
      });
      if (r.joined) { setStep('done'); setBusy(false); await onReload?.(); }
    } catch (e) {
      toastError(e, 'Could not start your membership');
      setBusy(false);
    }
  };

  const renewsOn = fmtDate(nextRenewal(view.billing));

  return (
    <div className="mp-enter">
      <div className="mp-checkout">
        {/* ── Summary ── */}
        <section className="mp-panel flex flex-col gap-5" aria-label="Order summary">
          <MemberPass
            back={(
              <Link to={passHref} className="mpass-back" aria-label={`Back to ${tier.name}`}>
                <ArrowLeft size={14} aria-hidden="true" /> Back
              </Link>
            )}
            showPrice={false}
            hostHref={base}
            topRight={step !== 'done' && !held && view.hasYearly
              ? <BillingToggle view={view} onChange={setBilling} small label="Billing cycle" />
              : null}
            foot={(
              <div className="mpass-foot mpass-foot--price">
                <strong><MembershipPrice value={view.free ? 'Free' : view.label} /></strong>
                {!view.free && <span>{view.unit}</span>}
              </div>
            )}
            view={passView({
              tier, program, host: { name: host.name, username: host.username, avatar_url: host.profile_image || null },
              // Just paid: show the pass as active; numbers arrive with the next reload.
              membership: step === 'done' ? { status: 'active', billing_cadence: view.billing === 'yearly' ? 'annual' : 'monthly' } : null,
              billing: view.billing,
            })}
          />
          <dl className="mp-rows">
            <div><dt>Plan</dt><dd>{tier.name}</dd></div>
            <div><dt>Billing</dt><dd>{view.free ? 'Free' : view.billing === 'yearly' ? 'Yearly' : 'Monthly'}</dd></div>
            {!view.free && !isUpgrade && <div><dt>Next renewal</dt><dd>{renewsOn}</dd></div>}
            <div className="mp-total">
              <dt>Due today</dt>
              <dd>
                {/* Yearly: twelve monthly payments, struck through, then the yearly price. */}
                {!view.free && !isUpgrade && view.billing === 'yearly' && view.savingsInr > 0 && (
                  <s className="mp-was">{formatInr(view.amount + view.savingsInr)}</s>
                )}
                {view.free ? 'Free' : isUpgrade ? 'The difference' : view.label}
              </dd>
            </div>
          </dl>
          {!view.free && (
            <p className="mp-note">
              {isUpgrade
                ? 'You pay the difference for the days left on your current tier; Razorpay shows the exact amount before you pay. The new plan renews when your current period ends.'
                : `Renews ${view.billing === 'yearly' ? 'every year' : 'every month'} at ${view.label} by UPI AutoPay or card. Cancel in one tap from Your memberships; access stays until the paid period ends.`}
            </p>
          )}
        </section>

        {/* ── Steps ── */}
        <section className="mp-panel" aria-label="Checkout">

          {held ? (
            <div className="mp-done">
              <h2 className="mp-h2" style={{ marginBottom: 0 }}>You're already on {tier.name}</h2>
              <Link to={passHref} className="mp-btn">Open your pass</Link>
            </div>
          ) : tier.seats?.full && step !== 'done' ? (
            <div>
              <h2>This tier is full</h2>
              <Link to={base} className="mp-linkbtn">View other tiers</Link>
            </div>
          ) : isDowngrade ? (
            <div className="flex flex-col gap-4">
              <h2 className="mp-h2" style={{ marginBottom: 0 }}>Move to {tier.name}</h2>
              <p className="mp-note">
                Cancel your current tier ({heldTier?.name}) first. It stays active until the period you have paid for ends; then you can join {tier.name}.
              </p>
              <Link to="/user/memberships" className="mp-btn mp-btn--outline">Your memberships</Link>
            </div>
          ) : step === 'phone' ? (
            <form onSubmit={sendCode} className="flex flex-col gap-4">
              <h2 className="mp-h2" style={{ marginBottom: 0 }}>Your details</h2>
              <label className="mt-field">
                <span className="mt-label">Name</span>
                <span className="mt-input">
                  <input type="text" autoComplete="name" value={name} onChange={(e) => { setName(e.target.value); setErrs((x) => ({ ...x, name: null })); }} placeholder="e.g. Riya Sharma" aria-invalid={!!errs.name} aria-label="Name" />
                </span>
              </label>
              {errs.name && <p className="mp-field-err" role="alert">{errs.name}</p>}
              <label className="mt-field">
                <span className="mt-label">Email</span>
                <span className="mt-input">
                  <input type="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setErrs((x) => ({ ...x, email: null })); }} placeholder="you@example.com" aria-invalid={!!errs.email} aria-label="Email" />
                </span>
              </label>
              {errs.email && <p className="mp-field-err" role="alert">{errs.email}</p>}
              <label className="mt-field">
                <span className="mt-label">WhatsApp number</span>
                <span className="mt-input">
                  <span className="mt-affix">+91</span>
                  <input
                    type="tel" inputMode="tel" autoComplete="tel-national"
                    value={phone} onChange={(e) => { setPhone(e.target.value); setErrs((x) => ({ ...x, phone: null })); }}
                    placeholder="98xxx xxxxx" aria-invalid={!!errs.phone} aria-label="WhatsApp number"
                  />
                </span>
              </label>
              {errs.phone && <p className="mp-field-err" role="alert">{errs.phone}</p>}
              <button type="submit" disabled={busy} className="mp-btn mp-btn--block mp-btn--l">
                {busy ? 'Sending…' : 'Send me a code'}
              </button>
            </form>
          ) : step === 'code' ? (
            <div className="flex flex-col gap-4">
              <div>
                <h2 className="mp-h2" style={{ marginBottom: 4 }}>Check WhatsApp</h2>
                <p className="mp-note">We sent a 6-digit code on WhatsApp to <b>+91 {phone.replace(/\D/g, '').slice(-10)}</b>.</p>
              </div>
              <OtpSlots
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                aria-label="6-digit code"
                className="mp-otp-slots"
                autoFocus
              />
              {busy && <p className="mp-note">Checking…</p>}
              <div className="flex justify-between">
                <button type="button" className="mp-linkbtn" onClick={() => setStep('phone')}>Change number</button>
                <button type="button" className="mp-linkbtn" disabled={busy} onClick={sendCode}>Resend code</button>
              </div>
            </div>
          ) : step === 'pay' ? (
            <div className="flex flex-col gap-4">
              <div>
                <h2 className="mp-h2" style={{ marginBottom: 4 }}>{view.free ? 'One tap to join' : 'One last step'}</h2>
                {me && <p className="mp-note">Signed in as {me.name || me.phone || me.email}</p>}
              </div>
              <button type="button" disabled={busy} onClick={pay} className="mp-btn mp-btn--block mp-btn--l">
                {busy ? 'Opening…' : view.free ? 'Join free' : 'Subscribe'}
              </button>
              {!view.free && (
                <p className="mp-trust flex items-center justify-center gap-2">
                  <ShieldCheck size={14} aria-hidden="true" />
                  Secured by Razorpay · UPI AutoPay, GPay, PhonePe and cards
                </p>
              )}
            </div>
          ) : (
            <div className="mp-done" role="status">
              <span className="mp-done-mark"><Check size={30} strokeWidth={2.4} aria-hidden="true" /></span>
              <h2 className="mp-h2" style={{ marginBottom: 0 }}>You're in</h2>
              <p className="mp-note">
                Your {tier.name} pass is active{view.free ? '' : `. Next charge ${renewsOn}`}. Everything for members is open now.
              </p>
              <Link to={`${passHref}?welcome=1`} className="mp-btn mp-btn--l">Open your pass</Link>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
