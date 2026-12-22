import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { isHost } from '../../utils/roleRoutes';
import { getPlanBorderLabel, normalizePlan } from '../../utils/themeUtils';
import { markLinkShared } from '../../services/api';
import DashboardAvatar from './DashboardAvatar';

// Inline handoff artwork preserves the pink accents and inherits the row stroke.
const artwork = {
  verification: <><path d="M12 3 20 6v5c0 5-3.5 8.2-8 10-4.5-1.8-8-5-8-10V6Z"/><path d="m8.5 12 2.5 2.5 4.5-5" stroke="var(--mt-pink)"/></>,
  bookings: <><rect x="3.5" y="5" width="17" height="15" rx="3.2"/><path d="M8 3v3.5M16 3v3.5M3.5 10h17"/><circle cx="15.2" cy="14.8" r="2.2" fill="var(--mt-pink)" stroke="none"/></>,
  settings: <><circle cx="12" cy="12" r="3.2"/><path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6 18 18M18 6l-1.4 1.4M7.4 16.6 6 18"/><circle cx="12" cy="12" r="1.8" fill="var(--mt-pink)" stroke="none"/></>,
  library: <><rect x="4" y="4.5" width="16" height="14.5" rx="2.8"/><path d="M12 4.5v14.5"/><circle cx="12" cy="11.8" r="2.2" fill="var(--mt-pink)" stroke="none"/></>,
  rewards: <><rect x="3.5" y="8" width="17" height="12" rx="3"/><path d="M12 8v12M3.5 12h17M8.5 8c-2 0-2.5-3.5 0-3.5 2 0 3.5 3.5 3.5 3.5s1.5-3.5 3.5-3.5c2.5 0 2 3.5 0 3.5"/><circle cx="12" cy="12" r="2" fill="var(--mt-pink)" stroke="none"/></>,
  help: <><circle cx="12" cy="12" r="8.6"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.7c0 1.6-2.4 2.1-2.4 3.3"/><circle cx="12" cy="16.8" r="1.8" fill="var(--mt-pink)" stroke="none"/></>,
  swap: <><path d="m16 4 4 4-4 4M4 8h16M8 20l-4-4 4-4M20 16H4"/><circle cx="12" cy="12" r="2" fill="var(--mt-pink)" stroke="none"/></>,
  copy: <><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M6 15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1"/></>,
  logout: <><path d="M12 3.5v7.5M6.8 6.8a7.5 7.5 0 1 0 10.4 0"/></>,
};

function AccountIcon({ name, size = 15, className }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2.15" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      {artwork[name]}
    </svg>
  );
}

const guestLinks = [
  ['My Bookings', '/user/my-bookings', 'bookings'],
  ['Library', '/user/courses', 'library'],
  ['Profile & Settings', '/user/profile', 'settings'],
  ['Help & Support', '/user/chat', 'help'],
];
const hostLinks = [
  ['Switch to Guest', '/user', 'swap'],
  ['Account & Billing', '/dashboard/settings/account', 'settings'],
  ['Refer & Earn', '/dashboard/referrals', 'rewards'],
  ['Help & Support', '/dashboard/chat', 'help'],
];

// `!`: public profiles reset every <button> with a stronger selector (profileElevation.css).
const focus = 'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-rose';
const row = `flex w-full items-center gap-2.5 !px-3.5 !py-2 !min-h-[40px] lg:!min-h-[34px] text-left font-medium hover:!bg-pink-50 hover:no-underline ${focus}`;

/** The view the person is in: a host in Hosting mode sees host links, everyone else guest links. */
export const isGuestView = (user, mode) => !(isHost(user) && mode === 'hosting');

/** The menu itself, without its trigger, so the Community phone sheet shows the same thing. */
export function AccountPanel({ guest = false, onClose, signOutTo }) {
  const { user, setMode, logout } = useAuth();
  const name = user?.name?.trim() || user?.username || (guest ? 'Guest' : 'Host');
  const plan = normalizePlan(user?.plan);
  // The session carries is_verified; kyc_status only on some payloads. Never claim "Not verified"
  // from a missing field: an unverified host gets a Verification link instead of a label.
  const verified = user?.is_verified === true || /^(approved|verified)$/i.test(user?.kyc_status || '');
  const url = !guest && user?.username && 'meeticulous.com/' + user.username;
  const links = guest || verified ? (guest ? guestLinks : hostLinks)
    : [...hostLinks.slice(0, 2), ['Verification', '/dashboard/kyc', 'verification'], ...hostLinks.slice(2)];

  const copy = async () => {
    try { await navigator.clipboard.writeText('https://' + url); }
    catch { toast.error('Could not copy link'); return; }
    markLinkShared();
    toast.success('Booking link copied');
    onClose();
  };

  return (
    <div className="text-[12.5px] text-ink [&_a]:min-h-0">
      <div className="p-3.5">
        <div className="flex items-center gap-2.5">
          <DashboardAvatar user={user} guest={guest} className="h-10 w-10 rounded-sm" />
          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-1.5">
              <Link to={guest ? '/user/profile' : '/dashboard/profile'} onClick={onClose}
                className={`truncate max-lg:py-3 rounded-xs text-[13.5px] lg:h-auto font-semibold text-ink hover:text-maroon ${focus}`}>{name}</Link>
              {!guest && <span className="shrink-0 rounded-full bg-marigold/35 px-1.5 py-px text-[12px] font-semibold">{plan === 'free' ? 'Free' : getPlanBorderLabel(plan)}</span>}
            </div>
            <div className="mt-0.5 truncate text-[12px] text-muted">{url || user?.email || user?.phone}</div>
          </div>
        </div>
        {guest && (isHost(user)
          ? <Link to="/dashboard" onClick={() => { setMode('hosting'); onClose(); }} className={primary}>Switch to Host Dashboard</Link>
          : <Link to="/become-a-host" onClick={onClose} className={primary}>Become a Host</Link>)}
        {url && <div className="mt-3 flex items-center overflow-hidden rounded-sm border border-pink-200 bg-pink-50 text-maroon">
          <Link to={'/' + user.username} onClick={onClose} className={`flex-1 py-[11px] pl-3 text-maroon lg:py-2 hover:bg-blush hover:no-underline ${focus}`}>View public page</Link>
          <button type="button" aria-label="Copy booking link" onClick={copy} className={`grid h-10 w-10 !min-h-0 place-items-center border-l border-pink-200 hover:!bg-blush lg:h-[34px] lg:w-[34px] ${focus}`}><AccountIcon name="copy" size={14} /></button>
        </div>}
      </div>
      <div className="border-t border-neutral-200 py-1">
        {links.map(([label, to, icon]) => (
          <Link key={to} to={to} onClick={() => { if (to === '/user') setMode('traveling'); onClose(); }}
            className={`${row} text-ink hover:text-maroon`}>
            <AccountIcon name={icon} className="shrink-0 text-muted" />{label}
            {icon === 'settings' && !guest && verified && <span className="ml-auto text-[12px] text-maroon">Verified</span>}
            {icon === 'verification' && <span className="ml-auto text-[12px] text-maroon">Verify</span>}
          </Link>
        ))}
      </div>
      <div className="border-t border-neutral-200 py-1">
        <button type="button" onClick={() => { onClose(); logout(signOutTo ? { to: signOutTo } : undefined); }}
          className={`${row} text-neutral-700 hover:text-red-600`}><AccountIcon name="logout" />Sign Out</button>
      </div>
    </div>
  );
}
const primary = `mt-3 block rounded-sm bg-maroon py-2.5 text-center font-semibold text-white hover:bg-maroon-dark hover:text-white hover:no-underline lg:py-2 ${focus}`;

/**
 * The one account menu: navbar, host dashboard, guest space, Community, public host pages and
 * checkout. `guest` forces a view (each dashboard knows its own); omitted, it follows the mode.
 * `signOutTo`: private spaces go home; public pages omit it, so the visitor stays on the page.
 */
export default function DashboardAccount({ guest, signOutTo, onOpenChange, panelClassName = '' }) {
  const { user, mode } = useAuth();
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const trigger = useRef(null);
  const { pathname } = useLocation();
  const guestView = guest ?? isGuestView(user, mode);

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => { onOpenChange?.(open); }, [open, onOpenChange]);
  useEffect(() => {
    if (!open) return undefined;
    const outside = e => { if (!root.current?.contains(e.target)) setOpen(false); };
    const escape = e => {
      if (e.key === 'Escape') { setOpen(false); trigger.current?.focus(); }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  if (!user) return null;
  return (
    <div ref={root} className="relative shrink-0">
      <button ref={trigger} type="button" aria-label="Profile menu" aria-expanded={open} onClick={() => setOpen(!open)}
        className="grid h-10 w-10 !min-h-0 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose lg:h-8 lg:w-8">
        <DashboardAvatar user={user} guest={guestView} className={`h-8 w-8 rounded-full ring-2 transition-shadow ${open ? 'ring-maroon' : 'ring-neutral-200 hover:ring-maroon'}`} />
      </button>
      {open && <div aria-label="Account" role="group" data-lenis-prevent=""
        className={`mt-pop mt-nav-overlay absolute right-0 top-[calc(100%+10px)] z-50 max-h-[calc(100dvh-80px)] w-[256px] max-w-[calc(100vw-32px)] origin-top-right overflow-y-auto overscroll-contain rounded-lg border border-neutral-200 bg-white ${panelClassName}`}>
        <AccountPanel guest={guestView} onClose={() => setOpen(false)} signOutTo={signOutTo} />
      </div>}
    </div>
  );
}
