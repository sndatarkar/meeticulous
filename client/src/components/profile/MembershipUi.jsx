// Shared pieces of the membership pages (listing, tier detail, checkout):
// the Monthly/Yearly toggle, the digital member pass, the perks list, and the
// per-tier surface. Styles: styles/membership.css.
import { useState } from 'react';
import { Check } from 'lucide-react';

/** In-card Monthly / Yearly switch. Renders nothing for a tier with no yearly price. */
export function BillingToggle({ view, onChange, onBrand = false, small = false, label = 'Billing' }) {
  // Set on the first switch, so the jelly plays when the choice moves, not on page load.
  const [moved, setMoved] = useState(false);
  if (!view?.hasYearly) return null;
  const pick = (b) => { if (b !== view.billing) setMoved(true); onChange(b); };
  return (
    <div className={`mp-toggle ${onBrand ? 'mp-toggle--onbrand' : ''} ${small ? 'mp-toggle--sm' : ''}`} role="group" aria-label={label} data-moved={moved || undefined}>
      <button type="button" aria-pressed={view.billing === 'monthly'} onClick={() => pick('monthly')}>
        Monthly
      </button>
      <button type="button" aria-pressed={view.billing === 'yearly'} onClick={() => pick('yearly')}>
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
          <Check size={16} strokeWidth={2.4} className="mp-check" aria-hidden="true" />
          <span>{p}</span>
        </li>
      ))}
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
