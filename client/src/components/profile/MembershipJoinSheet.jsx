import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { sendOtp, updateMe } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { toastError } from '../../utils/toastError';
import Dialog from '../community/Dialog';
import OtpSlots from '../common/OtpSlots';

const rupees = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const isPhone = (v) => String(v || '').replace(/\D/g, '').length >= 10;

// Quick join for a membership tier, in place, without the /login wall.
// A guest verifies their WhatsApp number with the same login code /login uses
// (purpose 'login' → verify-otp-login mints the session), then confirms. A
// signed-in viewer lands straight on the confirm step. `onConfirm(user)` runs
// the existing join / Razorpay flow in ProfileMembership with that user.
export default function MembershipJoinSheet({ tier, programName, onConfirm, onClose }) {
  const { user, loginWithOtp, setMode } = useAuth();
  const [step, setStep] = useState(user ? 'confirm' : 'phone');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  // Field errors show under their field, not as toasts.
  const [errs, setErrs] = useState({});
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [me, setMe] = useState(user || null);
  const verifying = useRef(false);

  const free = tier.type === 'free';
  const price = free ? 'Free' : rupees(tier.price_inr);

  const confirm = async (who) => {
    setBusy(true);
    try {
      await onConfirm(who);
    } finally {
      setBusy(false);
    }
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
      .then(async (data) => {
        setMode?.('traveling');
        // A new guest has no name yet: save the one typed here (best effort).
        if (name.trim() && !data?.name) { try { await updateMe({ name: name.trim() }); } catch { /* keep going */ } }
        // Name + email prefill Razorpay; the email is not saved to the account here.
        const who = { ...data, name: data?.name || name.trim(), email: email.trim() || data?.email };
        setMe(who);
        // A free tier needs no second tap: they asked to join, and nothing is charged.
        if (free) return confirm(who);
        setStep('confirm');
        return undefined;
      })
      .catch((err) => {
        toastError(err, 'That code did not work');
        setOtp('');
      })
      .finally(() => {
        verifying.current = false;
        setBusy(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otp, step]);

  // Portalled to <body>: the profile page resets every button and heading inside
  // .host-profile (profileElevation.css), which would strip the kit's button fill.
  return createPortal(
    <Dialog title="Your details" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <p className="text-[13px] text-neutral-600 -mt-2">{programName}</p>

        <div className="flex items-center justify-between rounded-lg bg-cream px-4 py-3">
          <span className="text-sm font-semibold text-ink">Due today</span>
          <span className="font-display text-2xl font-extrabold text-ink">{price}</span>
        </div>

        {step === 'phone' && (
          <form onSubmit={sendCode} className="mp-line-form flex flex-col gap-3">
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
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  value={phone}
                  onChange={(e) => { setPhone(e.target.value); setErrs((x) => ({ ...x, phone: null })); }}
                  placeholder="98xxx xxxxx"
                  aria-invalid={!!errs.phone} aria-label="WhatsApp number"
                />
              </span>
            </label>
            {errs.phone && <p className="mp-field-err" role="alert">{errs.phone}</p>}
            <button type="submit" disabled={busy} className="mt-btn mt-btn--block">
              {busy ? 'Sending…' : 'Send me a code'}
            </button>
          </form>
        )}

        {step === 'code' && (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-neutral-600">
              We sent a 6-digit code on WhatsApp to <b className="text-ink">+91 {phone.replace(/\D/g, '').slice(-10)}</b>.
            </p>
            <OtpSlots
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              aria-label="6-digit code"
              className="mp-otp-slots"
              autoFocus
            />
            {busy && <p className="text-sm text-neutral-600">Checking…</p>}
            <div className="flex justify-between text-[13px] font-semibold">
              <button type="button" className="text-maroon hover:underline" onClick={() => setStep('phone')}>Change number</button>
              <button type="button" className="text-maroon hover:underline" disabled={busy} onClick={sendCode}>Resend code</button>
            </div>
          </div>
        )}

        {step === 'confirm' && (
          <div className="flex flex-col gap-3">
            {me && (
              <p className="text-sm text-ink">Signed in as {me.name || me.phone || me.email}</p>
            )}
            <button type="button" disabled={busy} onClick={() => confirm(me)} className="mt-btn mt-btn--block">
              {busy ? 'Opening…' : free ? 'Join free' : 'Subscribe'}
            </button>
            {!free && (
              <p className="text-[12.5px] leading-relaxed text-neutral-600">
                Renews monthly. Cancel anytime from Your memberships.
              </p>
            )}
          </div>
        )}
      </div>
    </Dialog>,
    document.body,
  );
}
