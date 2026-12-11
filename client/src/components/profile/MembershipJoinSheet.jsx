import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { sendOtp } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { toastError } from '../../utils/toastError';
import Dialog from '../community/Dialog';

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
  const [phone, setPhone] = useState('');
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
    if (!isPhone(phone)) {
      toast.error('Enter your WhatsApp number');
      return;
    }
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
      .then((data) => {
        setMode?.('traveling');
        setMe(data);
        // A free tier needs no second tap: they asked to join, and nothing is charged.
        if (free) return confirm(data);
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
    <Dialog title={`Join ${tier.name}`} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <p className="text-[13px] text-neutral-600 -mt-2">{programName}</p>

        <div className="flex items-center justify-between rounded-lg bg-cream px-4 py-3">
          <span className="text-sm font-semibold text-ink">Due today</span>
          <span className="font-display text-2xl font-extrabold text-ink">{price}</span>
        </div>

        {step === 'phone' && (
          <form onSubmit={sendCode} className="flex flex-col gap-3">
            <label className="mt-field">
              <span className="mt-label">WhatsApp number</span>
              <span className="mt-input">
                <span className="mt-affix">+91</span>
                <input
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="98xxx xxxxx"
                  aria-label="WhatsApp number"
                />
              </span>
            </label>
            <button type="submit" disabled={busy} className="mt-btn mt-btn--block">
              {busy ? 'Sending…' : 'Send me a code'}
            </button>
            <p className="text-[12.5px] leading-relaxed text-neutral-600">
              We'll send a 6-digit code on WhatsApp. No password, and no separate sign-up page.
            </p>
          </form>
        )}

        {step === 'code' && (
          <div className="flex flex-col gap-3">
            <label className="mt-field">
              <span className="mt-label">Enter the 6-digit code we sent to {phone}</span>
              <span className="mt-input">
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="tracking-[0.4em] text-lg font-semibold"
                  aria-label="6-digit code"
                  autoFocus
                />
              </span>
            </label>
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
              {busy ? 'Opening…' : free ? 'Join free' : `Pay ${price} and join`}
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
