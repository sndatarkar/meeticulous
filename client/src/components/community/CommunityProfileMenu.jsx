import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeftRight, Check, ChevronDown, Copy, CreditCard, ExternalLink, Headset, LogOut, ShieldCheck, User,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const MENU_ROW = 'flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-[13.5px] font-medium text-ink no-underline transition-colors hover:bg-blush/50 hover:text-maroon focus-visible:outline-none focus-visible:bg-blush/50';
const ROW_TILE = 'grid h-7 w-7 shrink-0 place-items-center rounded-lg text-muted';

// Topbar profile dropdown matching the host dashboard (DashboardLayout.jsx):
// mini cover + overlapping avatar, mode switch, account links, public profile + copy link,
// account manager, and log out.
export default function CommunityProfileMenu() {
  const { user, mode, setMode, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const onPointer = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  if (!user) return null;

  const isHost = !!user.is_host;
  const guest = !isHost || mode === 'traveling';
  const name = user.name || user.first_name || (guest ? 'You' : 'Host');
  const initial = name.charAt(0).toUpperCase();
  const kycVerified = user.kyc_status === 'verified' || user.is_verified === true;
  const publicUrl = user.username ? `${window.location.origin}/${user.username}` : null;
  const close = () => setOpen(false);

  const switchMode = (next) => {
    setMode?.(next);
    close();
    navigate(next === 'hosting' ? '/dashboard' : '/user/bookings');
  };

  const copyLink = () => {
    if (!publicUrl) return;
    try { navigator.clipboard?.writeText(publicUrl); } catch { /* ignore */ }
    setCopied(true);
    toast.success('Booking link copied');
    setTimeout(() => setCopied(false), 1800);
  };

  const Avatar = ({ className }) => (
    <span className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-blush font-display font-extrabold text-maroon ${className}`}>
      {user.profile_image
        ? <img src={user.profile_image} alt={name} className="h-full w-full object-cover" />
        : initial}
    </span>
  );

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Profile menu"
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-1.5 rounded-full p-0.5 pr-1.5 transition-colors hover:bg-blush/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose"
      >
        <Avatar className="h-[34px] w-[34px] text-[13px]" />
        <ChevronDown
          size={15}
          aria-hidden="true"
          className={`text-muted transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Account"
          className="absolute right-0 top-[calc(100%+8px)] z-50 w-72 overflow-hidden rounded-[20px] border border-line bg-white shadow-xl"
        >
          {/* Mini identity header — mirrors DashboardLayout.jsx */}
          <div>
            {user.cover_image
              ? <img src={user.cover_image} alt="" className="block h-14 w-full bg-maroon object-cover" />
              : <div aria-hidden="true" className="h-14 bg-maroon" />}
            <div className="relative -mt-7 flex flex-col items-center px-4 pb-3 text-center">
              <Avatar className="h-14 w-14 border-4 border-white text-lg" />
              <p className="mb-0 mt-1.5 max-w-full truncate text-[15px] font-bold text-ink">{name}</p>
              <p className="mb-0 max-w-full truncate text-[13px] font-medium text-maroon/70">
                {guest ? (user.email || user.phone || '') : (user.username ? `@${user.username}` : (user.profession || 'Host'))}
              </p>
            </div>
          </div>

          {isHost && (
            <div className="border-t border-line py-1">
              <button
                type="button"
                role="menuitem"
                onClick={() => switchMode(mode === 'traveling' ? 'hosting' : 'traveling')}
                className={MENU_ROW}
              >
                <span className={ROW_TILE}><ArrowLeftRight size={16} strokeWidth={1.8} aria-hidden="true" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">Switch to {mode === 'traveling' ? 'Host' : 'Guest'}</span>
                  <span className="block truncate text-[12px] font-normal text-muted">
                    Viewing as: <b className="font-semibold text-ink">{mode === 'traveling' ? 'Guest' : 'Host'}</b>
                  </span>
                </span>
              </button>
            </div>
          )}

          {guest ? (
            <div className="border-t border-line py-1">
              <Link to="/user/profile" onClick={close} role="menuitem" className={MENU_ROW}>
                <span className={ROW_TILE}><User size={16} strokeWidth={1.8} aria-hidden="true" /></span>
                <span className="flex-1">Profile</span>
              </Link>
            </div>
          ) : (
            <>
              <div className="border-t border-line py-1">
                <Link to="/dashboard/settings/account" onClick={close} role="menuitem" className={MENU_ROW}>
                  <span className={ROW_TILE}><User size={16} strokeWidth={1.8} aria-hidden="true" /></span>
                  <span className="flex-1">Account information</span>
                </Link>
                <Link to="/dashboard/upgrade" onClick={close} role="menuitem" className={MENU_ROW}>
                  <span className={ROW_TILE}><CreditCard size={16} strokeWidth={1.8} aria-hidden="true" /></span>
                  <span className="flex-1">Plan &amp; billing</span>
                </Link>
                <Link to="/dashboard/kyc" onClick={close} role="menuitem" className={MENU_ROW}>
                  <span className={ROW_TILE}><ShieldCheck size={16} strokeWidth={1.8} aria-hidden="true" /></span>
                  <span className="flex-1">Verification</span>
                  {kycVerified ? (
                    <span className="flex shrink-0 items-center gap-1.5 text-[12px] font-semibold text-success-fg">
                      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-success-fg" />Verified
                    </span>
                  ) : (
                    <span className="shrink-0 text-[12px] font-semibold text-maroon">Verify</span>
                  )}
                </Link>
              </div>

              <div className="border-t border-line py-1">
                {user.username && (
                  <a href={`/${user.username}`} target="_blank" rel="noreferrer" onClick={close} role="menuitem" className={MENU_ROW}>
                    <span className={ROW_TILE}><ExternalLink size={16} strokeWidth={1.8} aria-hidden="true" /></span>
                    <span className="flex-1">View public profile</span>
                  </a>
                )}
                {publicUrl && (
                  <button type="button" onClick={copyLink} role="menuitem" className={MENU_ROW}>
                    <span className={ROW_TILE}>
                      {copied
                        ? <Check size={16} strokeWidth={2.4} className="text-success-fg" aria-hidden="true" />
                        : <Copy size={16} strokeWidth={1.8} aria-hidden="true" />}
                    </span>
                    <span className="flex-1">{copied ? 'Copied' : 'Copy link'}</span>
                  </button>
                )}
              </div>

              <div className="border-t border-line py-1">
                <a href="/bolt958" target="_blank" rel="noreferrer" onClick={close} role="menuitem" className={MENU_ROW}>
                  <span className={ROW_TILE}><Headset size={16} strokeWidth={1.8} aria-hidden="true" /></span>
                  <span className="flex-1">Account manager</span>
                  <ExternalLink size={14} strokeWidth={1.8} className="shrink-0 text-neutral-300" aria-hidden="true" />
                </a>
              </div>
            </>
          )}

          <div className="border-t border-line py-1">
            <button
              type="button"
              role="menuitem"
              onClick={() => { close(); logout?.(); }}
              className={`${MENU_ROW} text-error-fg hover:bg-error-bg hover:text-error-fg`}
            >
              <span className={`${ROW_TILE} text-error-fg`}><LogOut size={16} strokeWidth={1.8} aria-hidden="true" /></span>
              <span className="flex-1">Log out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
