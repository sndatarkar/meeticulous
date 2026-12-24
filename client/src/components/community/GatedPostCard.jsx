import { Lock } from 'lucide-react';
import { relTime } from '../../utils/relTime';
import AuthorChip from './AuthorChip';
import IdentityBadge from './IdentityBadge';
import FrostedPeekStage from './FrostedPeekStage';
import ValuePassFooter from './ValuePassFooter';

// Hosts name tiers "Ultimate Member" as often as "Pro", so "<tier> members" printed
// "Ultimate Member members". `short` (the header pill) drops the trailing word, `full` keeps
// the host's own name, and neither ever adds "members".
export function tierNames(lock) {
  if (lock?.audience === 'free_subscribers') return { short: 'Free subscribers', full: 'Free subscribers' };
  const full = lock?.tier_name?.trim() || 'Members only';
  return { short: full.replace(/\s+members?$/i, ''), full };
}

// A post this viewer can't open (M4). The server has already withheld the body, photos and
// replies (entitlement.js, postToTeaser); `item.lock` carries only counts and labels.
export default function GatedPostCard({ item }) {
  const lock = item.lock || {};
  const freeSubscribers = lock.audience === 'free_subscribers';
  const { short, full } = tierNames(lock);
  // Open the host's membership space (profile_url is "/<username>") with ?join= so the
  // quick-join sheet opens for the tier this post needs (ProfileMembership).
  // Nobody can join this tier right now (archived, still to open, or a host who can't take
  // payments yet): link to the page without a tier, so it never leads to a refused checkout.
  const closed = lock.tier_open === false;
  const joinKey = closed ? null : freeSubscribers ? 'free' : lock.tier_name;
  const joinTo = item.author?.profile_url
    ? `${item.author.profile_url}/membership${joinKey ? `?join=${encodeURIComponent(joinKey)}` : ''}`
    : null; // no page to join on

  return (
    <article data-testid="item-card" aria-label="Members-only post" className="mt-card mt-card--feed mt-gated">
      <div className="mt-gated__main">
        <div className="mt-gated__head">
          <AuthorChip author={item.author} meta={relTime(item.created_at)} badge={<IdentityBadge author={item.author} />} />
          <span className="mt-gated__tier" title={full}>
            <Lock size={13} aria-hidden="true" /><span>{short}</span>
          </span>
        </div>
        {item.title && <h3 className="mt-post__title">{item.title}</h3>}
        {item.teaser && <p className="mt-post__body">{item.teaser}</p>}
        <FrostedPeekStage tierLabel={full} mediaCount={lock.media_count || 0} readMinutes={lock.read_minutes || 1} />
      </div>
      <ValuePassFooter
        tierName={lock.tier_name}
        freeSubscribers={freeSubscribers}
        closed={closed}
        priceInr={freeSubscribers ? 0 : lock.tier_price_inr ?? null}
        memberCount={lock.member_count}
        commentCount={item.comment_count || 0}
        joinTo={joinTo}
      />
    </article>
  );
}
