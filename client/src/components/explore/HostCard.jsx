/**
 * HostCard.jsx — one person, on /explore/hosts and the start page. Founder design,
 * 2026-12-17. The card is one link to their page.
 *
 * Only what is true is shown: no rating before the first review, and a dash for a count
 * that could not be read.
 */
import { Link } from 'react-router-dom';
import { BadgeCheck, Star } from 'lucide-react';
import { HostAvatar, HostCover } from '../common/HostAvatar';

const LINKED = [['google', 'Google'], ['linkedin', 'LinkedIn']];
const OFFERS = [['serviceCount', 'Service'], ['courseCount', 'Course'], ['productCount', 'Product'], ['membershipCount', 'Membership']];

export default function HostCard({ host }) {
  const { hostName, hostUsername, hostAvatar, profession, city, avgRating, reviewCount, cover, url } = host;
  const name = hostName || hostUsername;
  return (
    <Link to={url} className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-[var(--border-1)] bg-[var(--bg-surface)] text-[var(--fg-1)] transition-shadow duration-[var(--dur-base)] hover:no-underline hover:[box-shadow:var(--shadow-md)]">
      <div className="relative">
        <HostCover src={cover} className="aspect-[5/2] w-full overflow-hidden" />
        {reviewCount > 0 && (
          <span className="absolute right-[var(--space-5)] top-[var(--space-5)] inline-flex items-center gap-[var(--space-2)] rounded-full bg-[var(--success)] px-[var(--space-4)] py-[var(--space-2)] text-[length:var(--text-body-s)] font-bold text-[var(--fg-on-brand)]">
            <Star size={13} className="fill-current" aria-hidden="true" />{avgRating.toFixed(1)}
            <span className="sr-only">{` from ${reviewCount} review${reviewCount === 1 ? '' : 's'}`}</span>
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col px-[var(--space-5)] sm:px-[var(--space-6)]">
        <div className="flex items-center gap-[var(--space-3)] pb-[var(--space-5)]">
          <span className="relative -mt-[var(--space-8)] shrink-0 rounded-full bg-[var(--bg-surface)] p-1">
            <HostAvatar src={hostAvatar} name={name} size={84} decorative className="max-sm:!size-[var(--space-11)]" />
          </span>
          <span className="min-w-0 flex-1 pt-[var(--space-3)]">
            <span className="flex min-w-0 items-center gap-[var(--space-2)]">
              <h3 className="m-0 min-w-0 truncate text-[length:var(--text-body)] !font-extrabold leading-[var(--lh-h4)] text-[var(--fg-1)] transition-colors sm:text-[length:var(--text-body-l)] group-hover:text-[var(--fg-brand)]">{name}</h3>
              <BadgeCheck size={18} className="shrink-0 text-[var(--fg-brand)]" role="img" aria-label="Verified host" />
            </span>
            <span className="block truncate text-[length:var(--text-body-s)] text-[var(--fg-2)]">{[profession, city].filter(Boolean).join(', ')}</span>
          </span>
          <span className="flex shrink-0 gap-[var(--space-2)] pt-[var(--space-3)]">
            {LINKED.filter(([key]) => host[key]).map(([key, label]) => (
              <img key={key} src={`/assets/brands/${key}.svg`} alt={`${label} account linked`} title={`${label} account linked`} width={20} height={20} loading="lazy" className="block size-5" />
            ))}
          </span>
        </div>

        <ul className="m-0 flex list-none justify-between divide-x divide-[var(--border-2)] border-y border-[var(--border-1)] px-0 py-[var(--space-4)] text-center">
          {OFFERS.map(([key, one]) => (
            <li key={key} className="flex-auto px-[var(--space-2)]">
              <span className="block text-[length:var(--text-body-l)] font-bold leading-tight tabular-nums text-[var(--fg-1)]">{host[key] ?? '–'}</span>{' '}
              <span className="block text-[length:var(--text-caption)] leading-tight text-[var(--fg-2)]">{host[key] === 1 ? one : `${one}s`}</span>
            </li>
          ))}
        </ul>

        {/* The thread runs out of the button, as on the ee itself. Official geometry, longer ends. */}
        <div className="relative -mx-[var(--space-5)] mt-auto px-[var(--space-5)] sm:-mx-[var(--space-6)] sm:px-[var(--space-6)] py-[var(--space-6)]">
          <svg aria-hidden="true" viewBox="-610 3 820 101" preserveAspectRatio="xMaxYMid slice" fill="none" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round"
            className="absolute inset-x-0 top-1/2 h-[var(--space-10)] w-full -translate-y-1/2">
            <path transform="translate(-4.8 0) skewX(5)" className="xs-thread" pathLength="1"
              d="M-700 63 L14 63 C30 62 55 56 62 44 C68 30 55 18 42 22 C25 27 18 50 22 68 C26 86 50 92 72 78 C90 66 110 58 122 46 C130 34 118 18 104 22 C88 27 80 50 84 68 C88 86 112 92 138 74 C150 66 164 63 190 63 L480 63" />
          </svg>
          {/* A long name shortens; the loops always keep their room. */}
          <span className="relative inline-flex h-[var(--control-m)] max-w-[calc(100%-var(--space-12))] items-center whitespace-pre rounded-full bg-[var(--action-primary)] px-[var(--space-5)] text-[length:var(--text-caption)] font-semibold sm:text-[length:var(--text-body-s)] text-[var(--fg-on-brand)] transition-colors duration-[var(--dur-fast)] group-hover:bg-[var(--action-primary-hover)]">
            {'Visit '}<span className="min-w-0 truncate">{name}</span>{'’s Page'}
          </span>
        </div>
      </div>
    </Link>
  );
}
