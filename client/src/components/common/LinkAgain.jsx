// "Get your link again" for a product whose host page is closed: email → code → a
// fresh download link, which opens the product with ?dl=.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { sendOtp, resendProductLink } from '../../services/api';
import { toastError } from '../../utils/toastError';
import { useOtpCooldown } from '../ui/OtpVerification';
import OtpSlots from './OtpSlots';

export default function LinkAgain({ productId, productPath }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useOtpCooldown();
  const address = email.trim().toLowerCase();

  const run = async (task, fallback) => {
    if (busy) return;
    setBusy(true);
    try { await task(); } catch (err) { toastError(err, fallback); } finally { setBusy(false); }
  };
  const send = () => run(async () => {
    await sendOtp({ email: address, name: '' });
    setOtp(''); setSent(true); setResendIn(30);
  }, 'Failed to send code');
  const verify = () => run(async () => {
    const { data } = await resendProductLink({ product_id: productId, buyer_email: address, otp });
    if (data.download_token) navigate(`${productPath}?dl=${encodeURIComponent(data.download_token)}`);
    else toast.success(data.message || 'If you bought it, a new link is on its way.');
    setSent(false);
  }, "That code didn't work.");

  return (
    <form className="mb-6 flex w-full flex-col items-start gap-3" onSubmit={(e) => { e.preventDefault(); if (sent) verify(); else send(); }}>
      <p className="mb-0 text-sm text-muted">Already bought it? Use the email you bought with. We’ll send a code, then a fresh download link.</p>
      <label className="text-sm font-semibold text-ink" htmlFor="link-email">Email you bought with</label>
      <div className="mt-input w-full">
        <input id="link-email" type="email" required inputMode="email" autoComplete="email" value={email}
          onChange={(e) => { setEmail(e.target.value); setSent(false); }} />
      </div>
      {sent && <OtpSlots value={otp} autoFocus aria-label="6-digit code" disabled={busy}
        onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} />}
      <button type="submit" className="mt-btn" disabled={busy || !address || (sent && otp.length !== 6)}>
        {sent ? 'Get my link' : 'Send my code'}
      </button>
      {sent && <button type="button" className="text-sm font-semibold text-maroon underline" disabled={resendIn > 0 || busy} onClick={send}>Send the code again</button>}
    </form>
  );
}
