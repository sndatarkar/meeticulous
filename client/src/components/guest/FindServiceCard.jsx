/**
 * ServiceCard.jsx — grid card for a single service, course or product (hosts: explore/HostCard).
 *
 * Props:
 *   service — flat card from GET /api/explore .services[]:
 *     { id, slug, title, description, price, currency, coverImage, hostName,
 *       hostUsername, hostAvatar, avgRating, reviewCount,
 *       url }
 *     teamPick: our team placed it here by hand, so the card says so (a legal promise
 *     on the ranking page; never remove the label).
 *     Courses add lessonCount and comparePrice; products add kindLabel.
 *   type    — 'services' (default) | 'courses' | 'products'
 *   rank    — 1-based position in the current result set (for click analytics).
 *
 * Explore-only. HostProfile has its OWN local ServiceCard (defined inline there),
 * so restyling this one cannot reach it — checked by import, not by name.
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Star, BadgeCheck, ArrowRight } from 'lucide-react';
import { logExploreClick } from '../../services/api';
import { HostAvatar } from '../common/HostAvatar';
import { TYPES } from '../../config/exploreTypes';

export default function ServiceCard({ service, type = 'services', rank, preview = false }) {
  const {
    id, slug, title = '', description = '', price, currency = 'INR', coverImage,
    hostName = 'Host', hostUsername = '#', hostAvatar,
    avgRating, reviewCount = 0,
    url, categoryLabel, category, lessonCount, comparePrice, kindLabel, teamPick,
  } = service || {};

  const [failedCover, setFailedCover] = useState(null);
  const to        = url || (hostUsername && slug ? `/${hostUsername}/${slug}` : '#');
  const isFree    = !(price > 0);
  const priceText = isFree ? 'Free' : Number(price).toLocaleString('en-IN');
  // Slugs drop the colon of "1:1 …" ("11-mentorship").
  const categoryText = {
    services: categoryLabel || category?.replace(/^11[-_]/, '1:1 ').replace(/[-_]/g, ' '),
    courses: lessonCount > 0 ? `${lessonCount} lesson${lessonCount === 1 ? '' : 's'}` : '',
    products: kindLabel,
  }[type];

  const Card = preview ? 'article' : Link;
  const linkProps = preview ? {} : { to, onClick: type === 'services' ? () => logExploreClick({ serviceId: id, rank }) : undefined };

  return (
    <Card
      {...linkProps}
      className="group flex min-w-0 flex-col rounded-xl border border-[var(--border-1)] bg-[var(--bg-surface)] p-[calc(var(--space-3)+var(--space-1))] text-[var(--fg-1)] hover:no-underline"
    >
      <div className="relative aspect-[4/3] shrink-0 overflow-hidden rounded-md bg-[var(--bg-sunken)]">
        {coverImage && coverImage !== failedCover ? (
          <img src={coverImage} alt={title} loading="lazy" onError={() => setFailedCover(coverImage)} className="h-full w-full object-cover" />
        ) : (
          <div className="grid h-full place-items-center bg-gradient-to-br from-[var(--bg-page)] to-[var(--bg-blush)] text-[length:var(--text-h4)] font-bold text-[var(--fg-brand)] sm:text-[length:var(--text-h3)]" aria-hidden="true">
            Meeticulous
          </div>
        )}

        <div className="absolute inset-x-[var(--space-4)] top-[var(--space-4)] flex flex-wrap items-start justify-between gap-[var(--space-2)]">
          <span className="rounded-full bg-[var(--bg-surface)] px-[var(--space-4)] py-[var(--space-2)] text-[length:var(--text-body-s)] font-semibold [box-shadow:var(--shadow-sm)]">
            {!isFree && <span className="sr-only">{`Price in ${currency}${type === 'services' ? ' per session' : ''}:`}</span>}
            <span className="inline-flex items-baseline gap-[var(--space-1)] whitespace-nowrap tabular-nums">
              {!isFree && currency === 'INR' && <span aria-hidden="true">₹</span>}
              <span className={!isFree && currency === 'INR' ? '-translate-y-[var(--stroke-hairline)]' : undefined}>{priceText}</span>
            </span>
            {comparePrice > 0 && (
              <>
                <span className="sr-only"> was </span>
                <s className="ml-[var(--space-2)] font-normal tabular-nums text-[var(--fg-2)]">{`₹${comparePrice.toLocaleString('en-IN')}`}</s>
              </>
            )}
          </span>
          {reviewCount > 0 && (
            <span className="inline-flex items-center gap-[var(--space-2)] rounded-full bg-[var(--bg-surface)] px-[var(--space-4)] py-[var(--space-2)] text-[length:var(--text-body-s)] font-semibold [box-shadow:var(--shadow-sm)]">
              <Star size={13} className="fill-current text-[var(--fg-1)]" aria-hidden="true" />
              {avgRating?.toFixed(1)}
              <span className="sr-only"> from {reviewCount} review{reviewCount === 1 ? '' : 's'}</span>
            </span>
          )}
        </div>
        {teamPick && (
          <span className="absolute bottom-[var(--space-4)] left-[var(--space-4)] rounded-full bg-[var(--bg-surface)] px-[var(--space-4)] py-[var(--space-2)] text-[length:var(--text-body-s)] font-semibold text-[var(--fg-brand)] [box-shadow:var(--shadow-sm)]">
            Team pick
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-[var(--space-4)] pt-[var(--space-7)]">
        <div className="grid gap-[var(--space-2)]">
          <h3 className="m-0 truncate text-[length:var(--text-body-l)] !font-extrabold leading-[var(--lh-h4)] text-[var(--fg-1)] transition-colors group-hover:text-[var(--fg-brand)]">
            {title}
          </h3>
          <p aria-hidden={!description || undefined}
            className="m-0 line-clamp-1 min-h-[calc(var(--text-body-s)*var(--lh-h4))] text-[length:var(--text-body-s)] leading-[var(--lh-h4)] text-[var(--fg-2)]">{description}</p>
        </div>

        <div className="mt-auto flex items-center justify-between gap-[var(--space-3)] pt-[var(--space-4)] [&:has([data-schedule-action]:hover)_[data-host-details]]:opacity-0 group-focus-visible:[&_[data-host-details]]:opacity-0">
          <div className="flex min-w-0 flex-1 items-center gap-[var(--space-3)]">
            <HostAvatar src={hostAvatar} name={hostName} size={36} decorative />
            <div data-host-details className="min-w-0 flex-1">
              <span className="flex min-w-0 items-center gap-[var(--space-2)] text-[length:var(--text-body-s)] font-semibold leading-[var(--lh-h4)]">
                <span className="min-w-0 truncate">{hostName}</span>
                <BadgeCheck size={14} className="shrink-0 text-[var(--fg-brand)]" role="img"
                  aria-label={preview ? 'Sample verification badge' : 'Verified host'} />
              </span>
              {categoryText && <span className="block truncate text-[length:var(--text-overline)] uppercase leading-[var(--lh-caption)] tracking-[var(--ls-overline)] text-[var(--fg-2)]">{categoryText}</span>}
            </div>
          </div>
          <span data-schedule-action aria-disabled={preview || undefined}
            className="group/book inline-flex h-[var(--space-9)] shrink-0 items-center rounded-full bg-[var(--action-primary)] px-[var(--space-4)] text-[length:var(--text-body-s)] font-semibold text-[var(--fg-on-brand)] transition-colors hover:bg-[var(--action-primary-hover)]">
            <span className="grid grid-cols-[0fr] transition-[grid-template-columns] duration-[var(--dur-slow)] ease-[var(--ease-out)] group-hover/book:grid-cols-[1fr] group-focus-visible:grid-cols-[1fr]">
              <span className="min-w-0 overflow-hidden whitespace-nowrap">
                <span className="pr-[var(--space-3)]">{TYPES[type].action}</span>
              </span>
            </span>
            <ArrowRight size={16} aria-hidden="true" className="shrink-0" />
          </span>
        </div>
      </div>
    </Card>
  );
}
