// Event catalog — the single source of truth for analytics event names.
//
// WHY this file exists: naming drift is what forces analytics rebuilds. If one
// component fires 'BookingStarted' and another 'booking-started', funnels break
// silently and you re-instrument everything. Lock every name here, reference the
// constant, never type a raw string at a call site.
//
// CONVENTION: snake_case, object_action (noun first, past-tense verb). This
// matches the server-side names already in use (booking_created, booking_paid,
// product_purchased) so client + server events land on the same PostHog event.
//
// Each entry maps to a server-side conversion event (see server/utils/trackServer
// CONVERSIONS) when it is money/acquisition-significant — those also fan out to
// GA4 Measurement Protocol + Meta CAPI. Client-only UI events stay client-side.

export const EVENTS = Object.freeze({
  // ── Acquisition / top of funnel (client-only, retargeting-relevant) ──
  PAGE_VIEWED:        'page_viewed',        // manual SPA route change (autocapture also runs)
  PROFILE_VIEWED:     'host_profile_viewed', // guest landed on a host's public page
  SERVICE_VIEWED:     'service_viewed',      // guest opened a bookable service
  // The only two events Creator Intelligence adds. Everything else it needs is
  // already state in Postgres — bookings.status, cancelled_at, completed_at,
  // reviews — and tracking those would be a second, lossier copy of facts we
  // hold authoritatively. These two leave no server trace at all.
  // props: { host_id, link_type: instagram|linkedin|youtube|website|whatsapp|cta }
  PROFILE_LINK_CLICKED: 'profile_link_clicked', // guest clicked a host's outbound link
  // props: { host_id, service_id, channel: whatsapp|copy|native|… }
  SERVICE_SHARED:     'service_shared',      // share intent, which has no row anywhere

  // ── Paid landing pages (/compare/*) — ad traffic, retargeting-relevant ──
  LP_VIEWED:          'lp_viewed',           // ad visitor landed on a conversion LP
  LP_CTA_CLICKED:     'lp_cta_clicked',      // clicked a primary CTA on an LP
  LEAD_CAPTURED:      'lead_captured',       // submitted email on an LP (→ Meta 'Lead')

  // ── Booking funnel (client emits intent; server confirms paid) ──
  BOOKING_STARTED:    'booking_started',     // guest opened the booking flow
  BOOKING_SLOT_PICKED:'booking_slot_picked', // guest selected a time slot
  CHECKOUT_STARTED:   'checkout_started',    // guest clicked Pay (Razorpay opening)
  // Steps between booking_started and checkout_started. Props never carry
  // name/email/phone/OTP — only ids, channel and an HTTP status.
  // (booking_created stays server-owned: bookingController emits it for every
  //  booking, logged-in or OTP, so the client does not fire a second copy.)
  BOOKING_OTP_SENT:     'booking_otp_sent',     // "Send my code" succeeded; { channel: whatsapp|email }
  BOOKING_OTP_VERIFIED: 'booking_otp_verified', // code accepted
  BOOKING_OTP_FAILED:   'booking_otp_failed',   // code rejected / verify errored; { status }
  BOOKING_CREATE_FAILED:'booking_create_failed', // createBooking errored; { status, logged_in }
  BOOKING_PAYMENT_SHOWN:'booking_payment_shown', // payment step rendered (before Pay click)

  // ── Host / account ──
  SIGNUP_STARTED:     'signup_started',      // vendor opened onboarding
  ONBOARDING_STEP:    'onboarding_step_completed',
  ONBOARDING_COMPLETED:'onboarding_completed', // server-emitted (markComplete)
  SERVICE_PUBLISHED:  'service_published',    // server-emitted — activation (first live service)
  FIRST_SERVICE_SKIPPED:'first_service_skipped', // host dismissed the /live skip-confirm and finished with 0 services
  PROFILE_LINK_SHARED:'profile_link_shared',  // host copied/shared their profile link (activation funnel)
  CALENDAR_CONNECTED: 'calendar_connected',  // host connected Google Calendar in onboarding (skips are tracked server-side)
  PLAN_VIEWED:        'plan_viewed',         // pricing/plans seen
  // ── Pro upgrade funnel (props: { trigger, cadence?, founding? }) ──
  //   trigger = where the host came from (?src= on /dashboard/upgrade, e.g. taste_ending)
  UPGRADE_PROMPT_VIEWED: 'upgrade_prompt_viewed', // free host opened the upgrade page
  UPGRADE_CTA_CLICKED: 'upgrade_cta_clicked', // tapped Get Pro, billing step opened; { placement: card | pinned }
  UPGRADE_STARTED:    'upgrade_started',      // opened Razorpay checkout for Pro
  UPGRADE_COMPLETED:  'upgrade_completed',    // mandate set up + plan synced

  // ── Host activation funnel (all keyed to the HOST distinct_id) ──
  //   user_registered → service_published → profile_link_shared → host_first_booking
  HOST_FIRST_BOOKING: 'host_first_booking',   // server-emitted — host received their first paid booking

  // ── Churn / drop-off (server-emitted, PostHog-only) ──
  PAYMENT_FAILED:        'payment_failed',        // booking/product payment failed at the gateway
  SUBSCRIPTION_CANCELLED:'subscription_cancelled', // host churn (webhook or user-initiated)

  // ── Conversions (ALSO fired server-side → GA4 MP + Meta CAPI). Listed here so
  //    client retargeting pixels can fire the browser-side counterpart. ──
  BOOKING_CREATED:    'booking_created',
  BOOKING_PAID:       'booking_paid',
  PRODUCT_PURCHASED:  'product_purchased',
  SUBSCRIPTION_STARTED:'subscription_started',
  // Server-emitted only (services/saleEvents.js), one per booked payment. Renewals stay
  // out of Meta and GA4.
  SUBSCRIPTION_PURCHASED:'subscription_purchased',
  SUBSCRIPTION_RENEWED:'subscription_renewed',
  COURSE_PURCHASED:   'course_purchased',
  MEMBERSHIP_PURCHASED:'membership_purchased',
  MEMBERSHIP_UPGRADED:'membership_upgraded',
  MEMBERSHIP_RENEWED: 'membership_renewed',
  USER_REGISTERED:    'user_registered',

  // ── Enterprise landing page (/enterprise) — client-only ──
  ENTERPRISE_HERO_CTA:     'enterprise_hero_cta',
  ENTERPRISE_DEMO_CTA:     'enterprise_demo_cta',
  ENTERPRISE_SALES_CTA:    'enterprise_sales_cta',
  ENTERPRISE_LEAD_SUBMITTED: 'enterprise_lead_submitted',
  ENTERPRISE_FAQ_OPENED:   'enterprise_faq_opened',
  ENTERPRISE_SCROLL_DEPTH: 'enterprise_scroll_depth',

  // ── Community (/community) — client-only ──
  COMMUNITY_VIEWED:         'community_viewed',          // feed tab / space / item page loaded ({tab} | {space})
  COMMUNITY_POST_CREATED:   'community_post_created',
  COMMUNITY_REPLY_CREATED:  'community_reply_created',
  COMMUNITY_LIKED:          'community_liked',           // { target_type: 'post' | 'comment' }
  COMMUNITY_REPORTED:       'community_reported',
  COMMUNITY_TERMS_ACCEPTED: 'community_terms_accepted',
  // Sidebar ad slot — props: { ad_code, audience: 'upgrade' | 'advertise' | 'guest' }.
  // ad_code is the unique per-variant tracking code (e.g. 'upgrade_price').
  COMMUNITY_AD_IMPRESSION:  'community_ad_impression',   // a variant rendered in the rail
  COMMUNITY_AD_CLICKED:     'community_ad_clicked',       // its CTA was clicked

  // ── Free tools in articles and on /templates — client-only ──
  TEMPLATE_COPIED:      'template_copied',      // a ready-made message was copied; { path, title }
  RATE_CALCULATOR_USED: 'rate_calculator_used', // first change in the pricing-guide calculator; { preset }, never the figures

  // ── Logged-in product usage — emitted ONLY by apiActions.js (API interceptor),
  //    never from a click handler, so they survive every dashboard redesign.
  //    props always: { route, method } (+ kind / action where noted). ──
  CATALOG_ITEM_CREATED:   'catalog_item_created',   // { kind: service|product|course }
  CATALOG_ITEM_UPDATED:   'catalog_item_updated',   // { kind }
  CATALOG_ITEM_DELETED:   'catalog_item_deleted',   // { kind }
  CATALOG_ITEM_TOGGLED:   'catalog_item_toggled',   // live/hidden switch
  CATALOG_ITEM_DUPLICATED:'catalog_item_duplicated',
  CATALOG_REORDERED:      'catalog_reordered',
  AI_LISTING_GENERATED:   'ai_listing_generated',
  AVAILABILITY_SAVED:     'availability_saved',
  PROFILE_UPDATED:        'profile_updated',
  USERNAME_CHANGED:       'username_changed',
  KYC_SUBMITTED:          'kyc_submitted',
  BOOKING_MANAGED:        'booking_managed',        // { action: cancel|complete|no-show|reschedule|… }
  COUPON_CREATED:         'coupon_created',
  TESTIMONIAL_ADDED:      'testimonial_added',
  MEMBERSHIP_TIER_CREATED:'membership_tier_created',
  MEMBERSHIP_PUBLISHED:   'membership_published',
  PAYOUT_REQUESTED:       'payout_requested',
  CLIENT_NOTE_ADDED:      'client_note_added',
  SUPPORT_THREAD_OPENED:  'support_thread_opened',
  FEATURE_INTEREST_SHOWN: 'feature_interest_shown',
  HOST_MODE_ENABLED:      'host_mode_enabled',      // guest became a host
  SUBSCRIPTION_CANCEL_REQUESTED: 'subscription_cancel_requested', // intent; server emits the actual cancel
  APP_ACTION:             'app_action',             // catch-all: any other logged-in write, { route, method }
  APP_ACTION_FAILED:      'app_action_failed',      // { route, method, status, intended } — friction signal

  // ── System / reliability (client-only) ──
  ERROR_PAGE_VIEWED:  'error_page_viewed',   // a branded error/offline page rendered
  APP_ERROR:          'app_error_boundary',  // an uncaught render error hit RouteErrorBoundary
});

// Dev guard: reject unknown event names so a typo throws in dev instead of
// silently polluting the dataset. No-op in production (never break a money path).
const KNOWN = new Set(Object.values(EVENTS));
export function assertKnownEvent(name) {
  if (import.meta.env.DEV && !KNOWN.has(name)) {
    // eslint-disable-next-line no-console
    console.warn(`[analytics] unknown event "${name}" — add it to events.js EVENTS`);
  }
  return name;
}
