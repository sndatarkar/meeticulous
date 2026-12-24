import { Link } from 'react-router-dom';
import PublicAccountMenu from '../common/PublicAccountMenu';
import { DEFAULT_AVATAR_IMAGE } from '../../utils/themeUtils';
import '../../styles/hostHeader.css';

// The host's own bar: their face and name on the left, the guest's account on the right.
// The profile page passes its own identity (desktop link + mobile sheet trigger) and its
// section tabs as children; service, product and course pages use the default, a plain
// link back to the profile, so a guest never leaves the host's space for Meeticulous chrome.
export const HostAvatar = ({ host, size = 32, alt = '' }) => (
  <span className="hp-avatar-circle hp-header-avatar" style={{ width: size, height: size }}>
    <img src={host.profile_image || DEFAULT_AVATAR_IMAGE} alt={alt} width={size} height={size} decoding="async" />
    {host.is_verified && <span className="hp-header-verified-dot" title="Verified" />}
  </span>
);

export default function HostHeader({ host, username, identity, children, plain = false }) {
  const slug = username || host?.username;
  const Home = plain ? 'span' : Link; // plain: the host's page is closed, so nothing to open
  return (
    <header className={`hp-header${identity ? '' : ' hp-header--item'}`}>
      <div className="hp-header-inner">
        {identity ?? (host && (
          <Home {...(!plain && { to: `/${slug}`, 'aria-label': `${host.name} — profile` })} className="hp-header-home">
            <HostAvatar host={host} />
            <span className="hp-header-copy"><span className="hp-header-name">{host.name || slug}</span></span>
          </Home>
        ))}
        {children}
        <div className="hp-header-actions">
          <PublicAccountMenu />
        </div>
      </div>
    </header>
  );
}
