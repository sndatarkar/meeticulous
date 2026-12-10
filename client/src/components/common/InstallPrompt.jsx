// "Install Meeticulous" card for the host and guest dashboards, on phones.
//   Android / Chrome → one-tap Install (the saved beforeinstallprompt event)
//   iPhone / iPad    → the two Add-to-Home-Screen steps (iOS has no install API)
// The right moment: from the 2nd app visit on, a few seconds after the page paints,
// never when already installed, never next to PushPrompt (iPhone hosts already get
// the Home Screen steps there), and "Not now" keeps it away for 30 days.
import { useEffect, useState } from 'react';
import { Share, SquarePlus, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import useIsMobile from '../../hooks/useIsMobile';
import usePushState from '../../hooks/usePushState';
import { isIos, isStandalone } from '../../utils/push';
import { consumeInstallEvent, getInstallEvent, onInstallEvent } from '../../utils/installPrompt';
import { PROMPT_KEY } from './PushPrompt';

export const VISITS_KEY = 'mt_app_visits';
export const DISMISS_KEY = 'mt_install_dismissed_at';
const SESSION_KEY = 'mt_app_visit_counted';
const SNOOZE_MS = 30 * 24 * 60 * 60 * 1000;
const SHOW_DELAY_MS = 4000;

const store = (s, k, v) => { try { if (v === undefined) return s.getItem(k); s.setItem(k, v); } catch { /* private mode */ } return null; };

// Count one visit per browser session; returns the running total.
const countVisit = () => {
  let n = Number(store(localStorage, VISITS_KEY)) || 0;
  if (!store(sessionStorage, SESSION_KEY)) {
    n += 1;
    store(localStorage, VISITS_KEY, String(n));
    store(sessionStorage, SESSION_KEY, '1');
  }
  return n;
};
const snoozed = () => Date.now() - (Number(store(localStorage, DISMISS_KEY)) || 0) < SNOOZE_MS;

export default function InstallPrompt() {
  const { user } = useAuth();
  const phone = useIsMobile('(max-width: 1023px)');
  const { kind, state } = usePushState();
  const [evt, setEvt] = useState(getInstallEvent);
  const [open, setOpen] = useState(false);
  const [visits] = useState(countVisit); // once per mount; the session guard keeps it to one per visit

  useEffect(() => onInstallEvent(setEvt), []);

  const isHost = user?.is_host === true || user?.role === 'host';
  const ios = isIos();
  const pushPromptPending = isHost && store(sessionStorage, PROMPT_KEY) !== '1'
    && (kind === 'ios-tab' || (kind === 'ready' && state === 'idle'));
  const canOffer = ios ? !isHost : !!evt; // iPhone hosts: PushPrompt carries the steps
  const wanted = phone && !isStandalone() && canOffer && !pushPromptPending;

  useEffect(() => {
    if (!wanted || open || snoozed() || visits < 2) return undefined;
    const t = setTimeout(() => setOpen(true), SHOW_DELAY_MS);
    return () => clearTimeout(t);
  }, [wanted, open, visits]);

  if (!open || !wanted) return null;

  const close = () => { store(localStorage, DISMISS_KEY, String(Date.now())); setOpen(false); };
  const install = async () => {
    const e = consumeInstallEvent();
    if (!e) return;
    e.prompt();
    const { outcome } = await e.userChoice.catch(() => ({ outcome: 'dismissed' }));
    if (outcome !== 'accepted') store(localStorage, DISMISS_KEY, String(Date.now()));
    setOpen(false);
  };

  return (
    <div role="dialog" aria-labelledby="install-title"
      className="fixed inset-x-3 z-[60] flex items-start gap-3 rounded-2xl bg-white p-4 dash-elev-3 lg:hidden"
      style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 76px)' }}>
      <img src="/icons/ee/ee-192.png" alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-md" />
      <div className="min-w-0 flex-1">
        <h2 id="install-title" className="mb-0 text-[15px] font-semibold text-ink">Add Meeticulous to your phone</h2>
        {ios ? (
          <ol className="mb-0 mt-1.5 flex list-none flex-col gap-1 p-0 text-[14px] text-muted">
            <li className="flex items-center gap-1.5">1. Tap <Share className="h-4 w-4 text-maroon" aria-label="Share" /> in the browser bar</li>
            <li className="flex items-center gap-1.5">2. Choose <SquarePlus className="h-4 w-4 text-maroon" aria-hidden="true" /> Add to Home Screen</li>
          </ol>
        ) : (
          <>
            <p className="mb-0 mt-1 text-[14px] text-muted">Opens full screen, one tap from your home screen.</p>
            <button type="button" onClick={install} className="mt-btn mt-btn--s mt-3">Install app</button>
          </>
        )}
      </div>
      <button type="button" onClick={close} aria-label="Not now" className="mt-btn mt-iconbtn mt-btn--ghost mt-btn--s -mr-1 -mt-1 shrink-0">
        <X className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
      </button>
    </div>
  );
}
