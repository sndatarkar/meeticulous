import { Link } from 'react-router-dom';
import { BadgeCheck } from 'lucide-react';
import { HostAvatar } from '../common/HostAvatar';
import CardAction from '../guest/CardAction';
import { TYPES } from '../../config/exploreTypes';

const priceText = from => (from === 0 ? 'Free sessions' : `From ₹${from.toLocaleString('en-IN')}`);

// One person on /explore/hosts. Shares the frame of FindServiceCard, with the face first.
export default function HostCard({ host }) {
  const { hostName, hostUsername, hostAvatar, profession, city, serviceCount, fromPrice, url } = host;
  const name = hostName || hostUsername;
  const about = [profession, city].filter(Boolean).join(', ');
  return (
    <Link to={url}
      className="group flex min-w-0 flex-col items-center rounded-xl border border-[var(--border-1)] bg-[var(--bg-surface)] p-[var(--space-6)] text-center text-[var(--fg-1)] hover:no-underline">
      <HostAvatar src={hostAvatar} name={name} size={96} decorative />
      <h3 className="m-0 mt-[var(--space-5)] flex max-w-full items-center gap-[var(--space-2)] text-[length:var(--text-body-l)] !font-extrabold leading-[var(--lh-h4)] text-[var(--fg-1)] transition-colors group-hover:text-[var(--fg-brand)]">
        <span className="min-w-0 truncate">{name}</span>
        <BadgeCheck size={16} className="shrink-0 text-[var(--fg-brand)]" aria-hidden="true" />
      </h3>
      <p className="m-0 mt-[var(--space-1)] line-clamp-1 min-h-[calc(var(--text-body-s)*var(--lh-h4))] text-[length:var(--text-body-s)] leading-[var(--lh-h4)] text-[var(--fg-2)]">{about}</p>
      <div className="mt-auto flex w-full items-center justify-between gap-[var(--space-3)] pt-[var(--space-6)] text-left text-[length:var(--text-body-s)]">
        <span className="min-w-0">
          {fromPrice != null && <span className="block truncate font-semibold tabular-nums">{priceText(fromPrice)}</span>}
          <span className="block truncate text-[var(--fg-2)]">{`${serviceCount} service${serviceCount === 1 ? '' : 's'}`}</span>
        </span>
        <CardAction>{TYPES.hosts.action}</CardAction>
      </div>
    </Link>
  );
}
