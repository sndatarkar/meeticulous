// Business Email Verified — the inline earn flow on the badge page.
// Step 1: a work email (free-mail refused by the server). Step 2: the 6-box
// code we email. Never a login, never an account: it only proves the address.
import { useEffect, useRef, useState } from 'react';
import { sendBusinessEmailCode, verifyBusinessEmailCode } from '../../../services/api';
import CodeBoxes from './CodeBoxes';

const errMsg = (e, fallback) => e?.response?.data?.message || fallback;

export default function BusinessEmailFlow({ onEarned, onCancel }) {
  const [step, setStep] = useState('email');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [wait, setWait] = useState(0);
  const boxes = useRef(null);
  const emailRef = useRef(null);

  useEffect(() => { if (step === 'email') emailRef.current?.focus(); }, [step]);
  useEffect(() => {
    if (wait <= 0) return undefined;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const send = async (e) => {
    e?.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) { setError("That doesn't look like an email address."); return; }
    setBusy(true); setError('');
    try {
      const { data } = await sendBusinessEmailCode(value);
      setStep('code'); setStatus(''); setWait(data?.resend_in || 30);
      setTimeout(() => boxes.current?.clear(), 0);
    } catch (err) {
      setError(errMsg(err, "We couldn't send the code. Try again."));
    } finally { setBusy(false); }
  };

  const verify = async (code) => {
    setBusy(true); setError(''); setStatus('');
    try {
      const { data } = await verifyBusinessEmailCode(email.trim(), code);
      setStatus('good');
      setTimeout(() => onEarned?.(data), 450);
    } catch (err) {
      setStatus('bad');
      const msg = errMsg(err, "That code doesn't match.");
      setError(msg);
      // Locked (3 wrong) → only a new code helps; otherwise clear for another try.
      if (!/too many/i.test(msg)) setTimeout(() => { setStatus(''); boxes.current?.clear(); }, 400);
    } finally { setBusy(false); }
  };

  if (step === 'email') {
    return (
      <form onSubmit={send} noValidate className="flex max-w-[440px] flex-col gap-2">
        <p className="mb-0 text-[13px] font-medium text-muted">Step 1 of 2</p>
        <label htmlFor="bdg-email" className="text-[14px] font-semibold text-ink">Your work email</label>
        <input id="bdg-email" ref={emailRef} type="email" inputMode="email" autoComplete="email" placeholder="you@yourclinic.in"
          className="bdg-field" value={email} onChange={(e) => { setEmail(e.target.value); setError(''); }}
          aria-invalid={!!error} aria-describedby="bdg-email-help bdg-email-err" />
        <p id="bdg-email-help" className="mb-0 text-[13px] text-muted">We email a 6-character code. This doesn't change how you sign in.</p>
        <p id="bdg-email-err" role="alert" className="mb-0 min-h-[1.4em] text-[13.5px] text-error-fg">{error}</p>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="bdg-btn" disabled={busy}>{busy ? 'Sending…' : 'Send code'}</button>
          <button type="button" className="bdg-btn bdg-btn--ghost" onClick={onCancel}>Cancel</button>
        </div>
      </form>
    );
  }

  const locked = /too many/i.test(error);
  return (
    <div className="flex max-w-[440px] flex-col gap-2">
      <p className="mb-0 text-[13px] font-medium text-muted">Step 2 of 2</p>
      <p className="mb-1 text-[14px] text-ink">Enter the code we sent to <b className="break-all">{email.trim()}</b></p>
      <CodeBoxes ref={boxes} onComplete={verify} disabled={busy || locked || status === 'good'} status={status} />
      <p role="alert" className="mb-0 min-h-[1.4em] text-[13.5px] text-error-fg">{error}</p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
        <button type="button" className="bdg-link h-11 text-[14px] disabled:text-faint disabled:no-underline" disabled={wait > 0 || busy}
          onClick={() => send()}>{wait > 0 ? `Resend in ${wait}s` : 'Send a new code'}</button>
        <button type="button" className="bdg-link h-11 text-[14px]" onClick={() => { setStep('email'); setError(''); }}>Use another email</button>
      </div>
    </div>
  );
}
