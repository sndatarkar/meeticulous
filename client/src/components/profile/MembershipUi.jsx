// Shared pieces of the membership pages (listing, tier detail, checkout):
// the Monthly/Yearly toggle, the digital member pass, the perks list, and the
// per-tier surface. Styles: styles/membership.css.
import { Check } from 'lucide-react';

/** In-card Monthly / Yearly switch. Renders nothing for a tier with no yearly price. */
export function BillingToggle({ view, onChange, onBrand = false, small = false, label = 'Billing' }) {
  if (!view?.hasYearly) return null;
  return (
    <div className={`mp-toggle ${onBrand ? 'mp-toggle--onbrand' : ''} ${small ? 'mp-toggle--sm' : ''}`} role="group" aria-label={label}>
      <button type="button" aria-pressed={view.billing === 'monthly'} onClick={() => onChange('monthly')}>
        Monthly
      </button>
      <button type="button" aria-pressed={view.billing === 'yearly'} onClick={() => onChange('yearly')}>
        Yearly{view.savingsPct > 0 ? ` −${view.savingsPct}%` : ''}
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

/**
 * The tactile maroon pass. `active` = the viewer holds it (pink live dot);
 * otherwise it previews what they get.
 */
export function MemberPass({ tierName, host, active = false, footLeft, footRight, mini = false }) {
  return (
    <div className={`mp-pass ${mini ? 'mp-pass--mini' : ''}`}>
      <div className="mp-pass-top">
        <span>Meeticulous member pass</span>
        <span className="mp-pass-state">
          {active && <span className="mp-dot" aria-hidden="true" />}
          {active ? 'Active' : 'Preview'}
        </span>
      </div>
      <div>
        <div className="mp-pass-name">{tierName}</div>
        {host && (
          <div className="mp-pass-host">
            {host.avatar_url && <img src={host.avatar_url} alt="" width={24} height={24} />}
            <span>{host.name}</span>
          </div>
        )}
      </div>
      {!mini && (footLeft || footRight) && (
        <div className="mp-pass-foot">
          <span>{footLeft}</span>
          <span>{footRight}</span>
        </div>
      )}
    </div>
  );
}

/**
 * Surface per tier (flat fills only): free = white, the one paid tier (or the
 * cheaper of two) = maroon, the dearer of two paid tiers = blush.
 */
export function tierTone(tiers, tier) {
  if (tier.type === 'free' || !(Number(tier.price_inr) > 0)) return 'white';
  const paid = tiers.filter((t) => t.type !== 'free' && Number(t.price_inr) > 0)
    .sort((a, b) => Number(a.price_inr) - Number(b.price_inr));
  if (paid.length > 1 && paid[paid.length - 1].id === tier.id) return 'blush';
  return 'maroon';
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
