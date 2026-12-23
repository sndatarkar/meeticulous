// Shared pieces of the membership pages (listing, tier detail, checkout):
// the Monthly/Yearly toggle, the digital member pass, the perks list, and the
// per-tier surface. Styles: styles/membership.css.
import { Link } from 'react-router-dom';
import { Check, Clock } from 'lucide-react';

/** In-card Monthly / Yearly switch. Renders nothing for a tier with no yearly price. */
export function BillingToggle({ view, onChange, onBrand = false, small = false, label = 'Billing' }) {
  if (!view?.hasYearly) return null;
  return (
    <div className={`mp-toggle ${onBrand ? 'mp-toggle--onbrand' : ''} ${small ? 'mp-toggle--sm' : ''}`} role="group" aria-label={label}>
      <button type="button" aria-pressed={view.billing === 'monthly'} onClick={() => onChange('monthly')}>
        Monthly
      </button>
      <button type="button" aria-pressed={view.billing === 'yearly'} onClick={() => onChange('yearly')}>
        Yearly
      </button>
    </div>
  );
}

/** One line under the price: what yearly saves, or how monthly renews. */
export function billingNote(view) {
  if (view.free) return 'No card needed';
  if (view.billing === 'yearly') {
    return `₹${view.perMonth.toLocaleString('en-IN')}/mo billed yearly · you save ₹${view.savingsInr.toLocaleString('en-IN')}`;
  }
  if (view.hasYearly && view.savingsInr > 0) return `Save ₹${view.savingsInr.toLocaleString('en-IN')} a year on yearly`;
  return 'UPI AutoPay or card · cancel anytime';
}

export function PerkList({ perks = [], className = '' }) {
  if (!perks.length) return null;
  return (
    <ul className={`mp-perks ${className}`}>
      {perks.map((p, i) => (
        <li key={i}>
          <Check size={16} strokeWidth={2} className="mp-check" aria-hidden="true" />
          <span>{p}</span>
        </li>
      ))}
    </ul>
  );
}

/** A tier's own benefits, the ready ones first. What is still coming says so. A long list stops
 *  at `max` and links to the tier's own page (`moreHref`), which has them all. */
export function BenefitList({ benefits = [], max = 6, moreHref }) {
  const ordered = [...benefits.filter((b) => b.status === 'active'), ...benefits.filter((b) => b.status !== 'active')];
  const shown = ordered.length > max + 1 ? ordered.slice(0, max) : ordered;
  const rest = ordered.length - shown.length;
  return (
    <ul className="mp-perks">
      {shown.map((b) => (
        <li key={b.text} {...(b.status === 'active' ? {} : { 'data-coming': '' })}>
          {b.status === 'active'
            ? <Check size={16} strokeWidth={2} className="mp-check" aria-hidden="true" />
            : <Clock size={16} strokeWidth={2} className="mp-check" aria-hidden="true" />}
          <span>{b.text}{b.status !== 'active' && ' (coming)'}{max === Infinity && b.note && <small className="mp-note-line">{b.note}</small>}</span>
        </li>
      ))}
      {rest > 0 && <li><Link to={moreHref} className="ms-more">See all {ordered.length}</Link></li>}
    </ul>
  );
}

/** Which posts a tier unlocks: anything gated at or below its price. */
export function dropsForTier(posts = [], tiers = [], tier) {
  const priceOf = (id) => Number(tiers.find((t) => t.id === id)?.price_inr) || 0;
  const mine = tier.type === 'free' ? 0 : Number(tier.price_inr) || 0;
  return posts.filter((p) => {
    const aud = p.audience || (p.locked ? 'tier' : 'public');
    if (aud === 'public') return false;
    if (aud === 'free_subscribers') return true;
    return priceOf(p.audience_tier_id || p.lock?.tier_id) <= mine;
  });
}
