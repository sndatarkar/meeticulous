// The one checkout frame (founder, 2026-12-17). Every checkout is meant to use it:
// service booking first, then products, courses, memberships and the host plan.
//
//   Desktop: host bar on top, the current step on the left, the summary with the main
//            button on the right. Both fit one screen.
//   Phone:   host bar with the total (opens the summary sheet), one job per screen,
//            the main button pinned at the bottom, above the keyboard.
//   Embed:   the website widget. The iframe grows with its content, so nothing is
//            pinned and the summary sits under the step on a narrow frame.
//
// The page owns the flow and the money; this file only lays it out. Colours come from
// the host's theme (applyProfileTheme sets the --profile-accent* variables).
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronLeft, Lock, X } from 'lucide-react';
import { HostAvatar } from '../common/HostAvatar';
import CheckoutSheet from './CheckoutSheet';
import PublicAccountMenu from '../common/PublicAccountMenu';
import { useAuth } from '../../context/AuthContext';
import '../../styles/checkout.css';

const WIDE = '(min-width: 900px)';

/** True when the summary sits beside the step instead of inside the price sheet. */
export function useCheckoutWide() {
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia(WIDE).matches);
  useEffect(() => {
    const mq = window.matchMedia(WIDE);
    const on = (e) => setWide(e.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return wide;
}

/** The one main button of a checkout step. */
export function CheckoutButton({ busy = false, disabled = false, children, ...rest }) {
  return (
    <button type="button" className="ck-go" disabled={disabled || busy} aria-busy={busy || undefined} {...rest}>
      {children}
    </button>
  );
}

/**
 * @param {string} byline      "Services by", "Courses by", …
 * @param {string} offeringTitle  what is being bought; without it the header reads "<byline> <host>"
 * @param {object} host        { name, profile_image, theme_color, show_branding }
 * @param {object} back        { to } or { onClick }, plus { label, close } ; null hides it
 * @param {number} progress    0 to 1
 * @param {string} total       formatted total for the phone's price button
 * @param {string} stepKey     changes with the step: replays the entrance, resets scroll
 * @param {node}   summary     what is being bought, and the price lines
 * @param {node}   action      the main button (or link)
 * @param {node}   dockAction  the phone's pinned version of it, when it differs (swipe to pay)
 * @param {node}   note        small print under the button
 * @param {node}   sheetNote   small print in the phone's summary sheet (default: note)
 * @param {node}   dockInfo    one line above the button, phone only
 */
export default function CheckoutFrame({
  byline, host, offeringTitle, back, progress = 0, total, stepKey, summary, sheetTitle = 'Your booking',
  action, dockAction, note, sheetNote = note, dockInfo, embedded = false, children,
}) {
  const wide = useCheckoutWide();
  const { user } = useAuth();
  const [sheetOpen, setSheetOpen] = useState(false);
  const dockRef = useRef(null);
  const docked = !wide && !embedded && !!action;

  // The cookie banner and toasts are pinned to the bottom too. Tell them how tall the
  // pinned button is (--page-dock), so they rest above it instead of covering it.
  useLayoutEffect(() => {
    const root = document.documentElement;
    const el = dockRef.current;
    if (!docked || !el) return undefined;
    const set = () => root.style.setProperty('--page-dock', `${el.offsetHeight}px`);
    set();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(set);
    ro?.observe(el);
    return () => { ro?.disconnect(); root.style.removeProperty('--page-dock'); };
  }, [docked]);

  // Each step starts at its top. In the widget the host's page owns the scroll.
  const firstStep = useRef(true);
  useEffect(() => {
    if (firstStep.current) { firstStep.current = false; return; }
    setSheetOpen(false);
    if (!embedded) window.scrollTo(0, 0);
  }, [stepKey, embedded]);

  const BackIcon = back?.close ? X : ChevronLeft;
  const backBody = (
    <>
      <BackIcon size={20} strokeWidth={2} aria-hidden="true" />
      <span>{back?.label || 'Back'}</span>
    </>
  );

  return (
    <div className={`ck${embedded ? ' ck--embed' : ''}`}>
      <header className="ck-top">
        <div className="ck-top__in">
          <div className="ck-top__side">
            {back?.to && <Link to={back.to} className="ck-back" aria-label={back.label || 'Back'}>{backBody}</Link>}
            {back?.onClick && <button type="button" onClick={back.onClick} className="ck-back" aria-label={back.label || 'Back'}>{backBody}</button>}
          </div>
          {/* Meeticulous is the seller (the host's own plan): its wordmark, no host. */}
          {host?.meeticulous ? (
            <div className="ck-host ck-host--mt">
              <img src="/brand/ds/01-logo/wordmark/mt-wordmark-full-color.svg" alt="Meeticulous" />
            </div>
          ) : (
            <div className="ck-host">
              <HostAvatar src={host?.profile_image} name={host?.name} themeColor={host?.theme_color} size={28} eager decorative />
              {offeringTitle
                ? <p className="ck-host__title"><b>{offeringTitle}</b><span>by {host?.name}</span></p>
                : <p><span>{byline}</span> <b>{host?.name}</b></p>}
            </div>
          )}
          {wide || embedded ? (
            <div className="ck-top__actions"><p className="ck-safe"><Lock size={16} strokeWidth={2} aria-hidden="true" />Secure checkout</p>{!host?.meeticulous && user && <PublicAccountMenu />}</div>
          ) : (
            <div className="ck-top__actions"><button type="button" className="ck-total" onClick={() => setSheetOpen(true)} aria-haspopup="dialog"
              aria-label={`Show summary, total ${total}`}>
              <Lock size={14} strokeWidth={2} aria-hidden="true" /><span className="ck-total__secure">Secure</span>{total}<ChevronDown size={16} strokeWidth={2.4} aria-hidden="true" />
            </button>{!host?.meeticulous && user && <PublicAccountMenu />}</div>
          )}
        </div>
        <div className="ck-bar" role="progressbar" aria-label="Checkout progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
          <i style={{ transform: `scaleX(${progress})` }} />
        </div>
      </header>

      <div className="ck-cols">
        <section className="ck-card ck-step" key={stepKey}>{children}</section>
        {(wide || embedded) && (
          <aside className="ck-card ck-sum" aria-label="Summary">
            {summary}
            {(action || note) && <div className="ck-sum__foot">{action}{note}</div>}
          </aside>
        )}
      </div>

      {docked && (
        <div className="ck-dock" ref={dockRef}>
          {dockInfo && <div className="ck-dock__info">{dockInfo}</div>}
          {dockAction || action}
          {note && <div className="mt-hide-while-typing">{note}</div>}
        </div>
      )}

      {/* Pro hosts hide Meeticulous branding: the server decides (host.show_branding). */}
      {!embedded && wide && host?.show_branding === true && (
        <a className="ck-powered" href="/" target="_blank" rel="noreferrer">
          Powered by <img src="/brand/ds/01-logo/wordmark/mt-wordmark-full-color.svg" alt="Meeticulous" />
        </a>
      )}

      <CheckoutSheet open={sheetOpen && !wide && !embedded} onClose={() => setSheetOpen(false)} title={sheetTitle}>
        {summary}
        {sheetNote}
      </CheckoutSheet>
    </div>
  );
}
