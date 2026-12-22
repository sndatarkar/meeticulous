// Meta (Facebook) Pixel adapter. Browser-side pixel = retargeting audiences +
// ad-side conversion signal. The AUTHORITATIVE conversion signal is server-side
// via the Conversions API (server/utils/trackServer); Meta de-dupes browser+server
// on event_id. Browser pixels degrade (ad-blockers, ITP) — never rely on this
// alone for conversion counts, only for audience building.
//
// Event-name mapping: Meta has a fixed standard-event vocabulary. Our internal
// names map to the nearest standard event; unmapped names go as trackCustom.
//
// The pixel always sends the full address and offers no way to change it, so it stays
// silent on host, booking and token pages (isCleanLocation). Bookings and purchases
// made there are reported by the server, with consent.
import { isCleanLocation } from '../cleanLocation';

const PIXEL_ID = import.meta.env.VITE_FB_PIXEL_ID;

const STANDARD = {
  // booking_started (opening the flow) stays a custom event on purpose: only
  // checkout_started maps to InitiateCheckout, and it carries event_id=booking.id
  // so Meta de-dupes it against the server's booking_created InitiateCheckout hit.
  // Mapping booking_started here too fired a second, event_id-less InitiateCheckout
  // that Meta could never merge — inflating the metric. One mapped event, deduped.
  checkout_started:  'InitiateCheckout',
  booking_paid:      'Purchase',
  product_purchased: 'Purchase',
  user_registered:   'CompleteRegistration',
  subscription_started: 'Subscribe',
  service_viewed:    'ViewContent',
  host_profile_viewed: 'ViewContent',
  lead_captured:     'Lead',
};

// Custom events Meta is allowed to see — each one is an audience we build:
//   service_published → activated-host lookalike seed
//   plan_viewed       → Pro-intent retargeting
//   signup_started    → signup-abandoner retargeting
// Everything else (page_viewed, error_page_viewed, lp_viewed, …) stays in
// PostHog/GA4. Sending it all as trackCustom duplicated PageView and buried the
// money signal Meta optimizes on. Add a name here only with the audience it feeds.
const CUSTOM_ALLOW = new Set(['service_published', 'plan_viewed', 'signup_started']);

let loaded = false;

// Compared in memory only, never sent.
const here = () => window.location.pathname + window.location.search;

export default {
  name: 'pixel',
  // Loads only after the visitor allows Marketing cookies (founder decision
  // 2026-11-28 — it used to fire pre-consent to fill retargeting audiences).
  // Still prod-host gated in the bus (meeticulous.com only).
  consent: 'marketing',
  init() {
    if (loaded || !PIXEL_ID || typeof window === 'undefined') return;
    loaded = true;
    /* eslint-disable */
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
      n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
      n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
      t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
      document,'script','https://connect.facebook.net/en_US/fbevents.js');
    /* eslint-enable */
    // Ours are the only events: no automatic page views on navigation, and no automatic
    // collection of button text and page details.
    window.fbq.disablePushState = true;
    window.fbq('set', 'autoConfig', false, PIXEL_ID);
    window.fbq('init', PIXEL_ID);
    if (isCleanLocation()) window.fbq('track', 'PageView');
  },
  identify() { /* Meta matches via cookie/_fbp; advanced matching is server-side (CAPI) */ },
  // `at` marks an event queued before boot. The pixel reports the address bar as it is
  // now, so an event from a page the visitor has left cannot be sent.
  snapshot: here,
  track(event, props = {}, at) {
    if (!window.fbq || !isCleanLocation() || (at && at !== here())) return;
    const std = STANDARD[event];
    // event_id lets Meta de-dupe this browser hit against the server CAPI hit.
    const opts = props.event_id ? { eventID: props.event_id } : undefined;
    if (std) window.fbq('track', std, props, opts);
    else if (CUSTOM_ALLOW.has(event)) window.fbq('trackCustom', event, props, opts);
  },
  page(_props, at) {
    // init() has already sent the PageView for a page opened before boot.
    if (at || !window.fbq || !isCleanLocation()) return;
    window.fbq('track', 'PageView');
  },
};
