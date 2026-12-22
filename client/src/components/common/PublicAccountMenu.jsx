import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import './PublicAccountMenu.css';

// Small account control shared by a host's public page and its checkout.
export default function PublicAccountMenu() {
  const { user, logout, mode, setMode } = useAuth();
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (event.key === 'Escape' || (event.type === 'pointerdown' && !root.current?.contains(event.target))) setOpen(false);
    };
    document.addEventListener('keydown', close);
    document.addEventListener('pointerdown', close);
    return () => { document.removeEventListener('keydown', close); document.removeEventListener('pointerdown', close); };
  }, [open]);

  if (!user) return <Link to="/login" className="hp-signin">Sign in</Link>;
  const isHost = mode === 'hosting' && (user.is_host || user.role === 'host');
  const item = 'public-account-menu__item';
  return (
    <div className="public-account-menu" ref={root}>
      <button type="button" className="public-account-menu__trigger" aria-label="Account menu" aria-expanded={open}
        aria-haspopup="menu" onClick={() => setOpen((value) => !value)}>
        {user.profile_image ? <img src={user.profile_image} alt="" /> : <span aria-hidden="true">{(user.name || 'A')[0].toUpperCase()}</span>}
      </button>
      {open && <div className="public-account-menu__panel" role="menu" aria-label="Account">
        <div className="public-account-menu__identity"><strong>{user.name || 'Your account'}</strong><small>{user.email || (user.username ? `meeticulous.com/${user.username}` : '')}</small></div>
        {isHost ? <>
          {user.username && <Link role="menuitem" className={item} to={`/${user.username}`} onClick={() => setOpen(false)}>View public page</Link>}
          <Link role="menuitem" className={item} to="/user" onClick={() => { setMode?.('traveling'); setOpen(false); }}>Switch to Guest</Link>
          <Link role="menuitem" className={item} to="/dashboard/settings/account" onClick={() => setOpen(false)}>Account &amp; billing</Link>
          <Link role="menuitem" className={item} to="/dashboard/referrals" onClick={() => setOpen(false)}>Refer &amp; earn</Link>
          <Link role="menuitem" className={item} to="/dashboard/chat" onClick={() => setOpen(false)}>Help &amp; support</Link>
        </> : <>
          <Link role="menuitem" className={item} to={user.is_host ? '/dashboard' : '/become-a-host'} onClick={() => { if (user.is_host) setMode?.('hosting'); setOpen(false); }}>{user.is_host ? 'Switch to Host Dashboard' : 'Become a Host'}</Link>
          <Link role="menuitem" className={item} to="/user/my-bookings" onClick={() => setOpen(false)}>My bookings</Link>
          <Link role="menuitem" className={item} to="/user/courses" onClick={() => setOpen(false)}>Library</Link>
          <Link role="menuitem" className={item} to="/user/profile" onClick={() => setOpen(false)}>Profile &amp; settings</Link>
          <Link role="menuitem" className={item} to="/user/chat" onClick={() => setOpen(false)}>Help &amp; support</Link>
        </>}
        <button type="button" role="menuitem" className={item} onClick={() => { setOpen(false); logout?.(); }}>Sign out</button>
      </div>}
    </div>
  );
}
