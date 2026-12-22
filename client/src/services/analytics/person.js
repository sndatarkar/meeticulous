// Person properties sent with identify() — the columns a data team segments on.
//
// Only fields the session payload (GET /auth/me → serializeProfile) already holds,
// so this adds zero requests. Booleans + low-cardinality strings only: no phone,
// DOB, bio, links or free text. Counts that need a query (bookings, revenue) are
// NOT here on purpose — they belong in the warehouse, joined from Postgres, where
// they are exact instead of a stale client snapshot.
import { getAttribution } from '../../utils/attribution';
import { cleanPath } from './cleanLocation';

// First-touch acquisition (utils/attribution.js), so every funnel splits by
// channel. Referrer is reduced to its host; the click id itself stays out (only
// which network it came from). Empty object when this browser saw no tagged touch.
export function firstTouch(att) {
  if (!att) return {};
  let ref = null;
  try { ref = att.referrer ? new URL(att.referrer).hostname : null; } catch { /* bad url */ }
  return {
    first_utm_source: att.utm_source || null,
    first_utm_medium: att.utm_medium || null,
    first_utm_campaign: att.utm_campaign || null,
    first_utm_content: att.utm_content || null,
    first_click_id: att.fbclid ? 'fbclid' : att.gclid ? 'gclid' : null,
    first_referrer_host: ref,
    first_landing_path: att.landing_page ? cleanPath(att.landing_page) : null,
  };
}

export function personProps(user, mode) {
  if (!user) return null;
  return {
    email: user.email,
    name: user.name,
    role: user.role,
    is_host: !!user.is_host,
    mode: mode || null,                       // hosting | traveling (dual-identity accounts)
    plan: user.plan || 'free',
    billing_cadence: user.billing_cadence || null,
    subscription_status: user.subscription_status || null,
    has_payment_mandate: !!user.has_payment_mandate,
    gifted_plan: !!user.gift,
    username: user.username || null,          // public handle, already on their page
    profession: user.profession || null,
    kyc_verified: !!user.is_verified,
    whatsapp_verified: !!user.whatsapp_verified,
    linkedin_verified: !!user.linkedin_verified,
    calendar_connected: !!user.google_calendar_connected,
    calendar_skipped: !!user.calendar_skipped,
    signed_up_at: user.created_at || null,    // cohort key
    ...firstTouch(getAttribution()),
  };
}
