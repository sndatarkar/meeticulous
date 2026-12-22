// "Turn on booking alerts" nudge for hosts. Shows once per session (each login /
// app open) on host pages until alerts are on for this device.
//   phone   → bottom sheet (modal)
//   desktop → corner popover with a toggle (non-modal)
//   iPhone Safari tab → sheet with the Add-to-Home-Screen steps (iOS only pushes there)
// Never shows when alerts are on, blocked (we can't re-ask), or unsupported.
// "Not now" hides it until the next session; logout clears that (AuthContext).
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { BellRing, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import usePushState from '../../hooks/usePushState';
import { IosInstallSteps } from './EnablePushCard';
import { useFeatures } from '../../context/FeatureContext';
import { setMarketingOptIn } from '../../utils/push';

export const PROMPT_KEY = 'mt_push_prompt_dismissed';
const SHOW_DELAY_MS = 1200; // let the page paint first

const dismissed = () => { try { return sessionStorage.getItem(PROMPT_KEY) === '1'; } catch { return false; } };
const markDismissed = () => { try { sessionStorage.setItem(PROMPT_KEY, '1'); } catch { /* private mode */ } };
const isPhone = () => typeof window !== 'undefined' && window.matchMedia?.('(max-width: 767px)').matches;

export default function PushPrompt() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const { kind, state, turnOn } = usePushState();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);
  const [offers, setOffers] = useState(false); // consent: never pre-ticked
  const offersOn = useFeatures().flags.marketing_push === true;

  const isHost = user?.is_host === true || user?.role === 'host';
  const wanted = isHost
    && pathname.startsWith('/dashboard')
    && pathname !== '/dashboard/notifications' // the full card is already on that page
    && (kind === 'ios-tab' || (kind === 'ready' && state === 'idle'));

  useEffect(() => {
    if (!wanted || open || dismissed()) return undefined;
    const t = setTimeout(() => setOpen(true), SHOW_DELAY_MS);
    return () => clearTimeout(t);
  }, [wanted, open]);

  const close = () => { markDismissed(); setOpen(false); };

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open || (!wanted && state !== 'busy')) return null;

  const enable = async () => {
    setError(false);
    const next = await turnOn();
    if (next === 'on') {
      if (offersOn && offers) setMarketingOptIn(true);
      toast.success('Booking alerts are on'); setOpen(false); return;
    }
    if (next === 'error') { setError(true); return; }
    close(); // denied / dismissed the browser prompt: don't nag again this session
  };

  const busy = state === 'busy';
  const ios = kind === 'ios-tab';
  const title = ios ? 'Get booking alerts on your iPhone' : 'Never miss a booking';
  const body = ios
    ? 'iPhone only sends alerts to the Meeticulous app on your Home Screen. It takes 10 seconds:'
    : 'Get an alert the moment someone books, cancels or reschedules, even with Meeticulous closed.';
  const offersBox = offersOn && !ios && (
    <label className="mt-3 flex items-center gap-2 text-[14px] text-ink">
      <input type="checkbox" checked={offers} onChange={(e) => setOffers(e.target.checked)} />
      Also send me offers &amp; tips (max 1 a day)
    </label>
  );
  const errorLine = error && <p className="mb-0 mt-2 text-[14px] text-error-fg">That didn’t work. Try again in a moment.</p>;

  // Desktop: small non-modal corner card with a toggle.
  if (!isPhone() && !ios) {
    return (
      <div role="dialog" aria-labelledby="push-prompt-title" className="mt-dialog mt-dialog--popover">
        <div className="mt-dialog__head">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blush text-maroon" aria-hidden="true">
              <BellRing className="h-5 w-5" strokeWidth={2} />
            </span>
            <h3 id="push-prompt-title" className="mt-dialog__title">{title}</h3>
          </div>
          <button type="button" onClick={close} className="mt-btn mt-iconbtn mt-btn--ghost mt-btn--s" aria-label="Not now">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-dialog__body">
          {body}
          {offersBox}
          {errorLine}
        </div>
        <label className="mt-switch">
          <input type="checkbox" checked={busy} disabled={busy} onChange={enable} />
          <span className="mt-switch__track" aria-hidden="true" />
          {busy ? 'Turning on…' : 'Booking alerts on this computer'}
        </label>
      </div>
    );
  }

  // The dashboard tab bar is portalled to body too. Keep the modal above it.
  return createPortal(
    <div className="mt-dialog-backdrop mt-dialog-backdrop--sheet mt-push-overlay" onClick={close}>
      <div role="dialog" aria-modal="true" aria-labelledby="push-prompt-title"
        data-lenis-prevent=""
        className="mt-dialog mt-dialog--sheet mt-push-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blush text-maroon" aria-hidden="true">
            <BellRing className="h-5 w-5" strokeWidth={2} />
          </span>
          <h3 id="push-prompt-title" className="mt-dialog__title">{title}</h3>
        </div>
        <div className="mt-dialog__body">
          {body}
          {ios && <IosInstallSteps />}
          {offersBox}
          {errorLine}
        </div>
        <div className="mt-dialog__actions">
          <button type="button" onClick={close} className="mt-btn mt-btn--ghost">{ios ? 'Got it' : 'Not now'}</button>
          {!ios && (
            // eslint-disable-next-line jsx-a11y/no-autofocus
            <button type="button" onClick={enable} disabled={busy} className="mt-btn" autoFocus>
              {busy ? 'Turning on…' : 'Turn on alerts'}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
