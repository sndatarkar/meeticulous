import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';

// Below this a count makes a new host look empty, so the tray names who the post is for instead.
const MIN_MEMBERS = 3;

// `priceInr`: 0 = free, null = not known (then no price is shown). `closed`: nobody can join the tier now.
export default function ValuePassFooter({ tierName, freeSubscribers, closed, priceInr, memberCount, commentCount, joinTo }) {
  const free = priceInr === 0;
  const showCount = memberCount >= MIN_MEMBERS;
  const audience = freeSubscribers ? 'For free subscribers' : tierName ? `Exclusive to ${tierName}` : 'Members only';
  const inside = [
    'Full post',
    commentCount > 0 && `${commentCount} ${commentCount === 1 ? 'reply' : 'replies'}`,
    free ? 'Free' : priceInr != null && `₹${Number(priceInr).toLocaleString('en-IN')}/mo`,
  ].filter(Boolean).join(' · ');
  const cta = closed ? 'See membership' : free ? 'Subscribe free' : tierName ? `Unlock with ${tierName}` : 'Join to unlock';

  return (
    <div className="mt-gated__tray">
      <div className="mt-gated__proof">
        <p className="mt-gated__who">
          {showCount && <span className="mt-gated__faces" aria-hidden="true"><i /><i /><i /></span>}
          {showCount ? `${memberCount.toLocaleString('en-IN')} members` : audience}
        </p>
        <p className="mt-gated__inside">{inside}</p>
      </div>
      {joinTo && (
        <Link to={joinTo} className="mt-btn mt-btn--primary mt-gated__cta">
          <Sparkles size={16} aria-hidden="true" /><span>{cta}</span>
        </Link>
      )}
    </div>
  );
}
