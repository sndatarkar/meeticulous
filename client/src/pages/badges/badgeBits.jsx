// Shared pieces of the public badge pages (/badges and /badges/<slug>).
import { useState } from 'react';
import { Link } from 'react-router-dom';

const RARITY = { common: [1, 'Common'], uncommon: [2, 'Uncommon'], rare: [3, 'Rare'], very_rare: [4, 'Very rare'], legendary: [5, 'Legendary'] };
export const rarityLabel = (r) => (RARITY[r] || RARITY.common)[1];
const hostCount = (n) => `${n} host${n === 1 ? '' : 's'}`;
// "7 of 14 hosts": the count behind the rarity label. Without a total (an older cached answer), just the count.
export const heldBy = ({ holders, hosts }) => (hosts ? `${holders} of ${hostCount(hosts)}` : hostCount(holders));
export const heldShare = ({ holders, hosts }) => {
  if (!hosts) return '';
  const share = (100 * holders) / hosts;
  return share < 1 ? ' (under 1%)' : ` (${Math.round(share)}%)`;
};

export function Face({ host, className = '' }) {
  const [broken, setBroken] = useState(false);
  return host.profile_image && !broken
    ? <img className={className} src={host.profile_image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
    : <span className={`bdp-initial ${className}`} aria-hidden="true">{(host.name || '?').trim().charAt(0).toUpperCase()}</span>;
}

export function BadgeArt({ badge, lazy = true }) {
  return badge.image_url
    ? <img src={badge.image_url} alt="" width="104" height="104" loading={lazy ? 'lazy' : undefined} style={{ objectFit: 'contain' }} />
    : <span className="bdp-initial" style={{ width: 80, height: 80, borderRadius: 'var(--radius-lg)', fontSize: 32 }} aria-hidden="true">{badge.name.charAt(0)}</span>;
}

export function BadgeCard({ badge, as: Title = 'h3' }) {
  const [dots, label] = RARITY[badge.rarity] || RARITY.common;
  return (
    <Link className="bdp-card" to={`/badges/${badge.slug}`}>
      <span className="bdp-card__art"><BadgeArt badge={badge} /></span>
      <span className="bdp-rar">
        <i aria-hidden="true">{[1, 2, 3, 4, 5].map((n) => <b key={n} className={n <= dots ? 'on' : undefined} />)}</i>{label}
      </span>
      <Title>{badge.name}</Title>
      <p className="bdp-card__how">{badge.how}</p>
      <span className="bdp-card__foot">
        {badge.holders ? (
          <span className="bdp-faces">
            <span className="bdp-stack" aria-hidden="true">{badge.faces.map((f, i) => <Face key={i} host={f} />)}</span>
            {heldBy(badge)}
          </span>
        ) : <span className="bdp-first">{badge.manual ? 'Nobody yet' : 'Be the first'}</span>}
      </span>
    </Link>
  );
}
