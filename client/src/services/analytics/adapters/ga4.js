// GA4 adapter (gtag.js). Loads the gtag script on init (only called after consent).
// Browser-side GA4 covers acquisition/channel attribution + Google Ads audiences.
// Server-side conversions ALSO go to GA4 via Measurement Protocol (server/utils/
// trackServer) so paid events survive ad-blockers/ITP — the browser hit here is
// the best-effort counterpart, GA4 de-dupes on the shared event + client params.
import { cleanPath, cleanUrl } from '../cleanLocation';

const MEASUREMENT_ID = import.meta.env.VITE_GA4_MEASUREMENT_ID;

let loaded = false;

// gtag reads the address bar and title by itself unless told otherwise. Host pages
// report their route pattern as the title: the real one names the service.
function currentPage() {
  const path = cleanPath(window.location.pathname);
  return {
    page_location: cleanUrl(window.location.href),
    page_referrer: cleanUrl(document.referrer),
    page_title: path === window.location.pathname ? document.title : path,
  };
}

// GA4 reads these names on any event as where the visit came from, so our own
// `source: 'onboarding'` became a traffic source. They go out as event_source and so on.
// Returns a copy: the bus hands the same props object to every tool.
const TRAFFIC_KEYS = new Set(['source', 'medium', 'campaign', 'term', 'content']);
const safeProps = (props) => Object.fromEntries(
  Object.entries(props || {}).map(([k, v]) => [TRAFFIC_KEYS.has(k) ? `event_${k}` : k, v]),
);

// `at` is the page an event queued before boot happened on. It goes on that one event,
// so it overrides the current page without changing it for later events.
function send(event, props, at) {
  if (!window.gtag) return;
  window.gtag('set', currentPage());
  window.gtag('event', event, { ...safeProps(props), ...at });
}

export default {
  name: 'ga4',
  consent: 'analytics',
  init() {
    if (loaded || !MEASUREMENT_ID || typeof document === 'undefined') return;
    loaded = true;
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`;
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('set', currentPage());
    // send_page_view:false — we drive page views explicitly via page() so SPA
    // route changes are counted (gtag's auto pageview only fires once on load).
    window.gtag('config', MEASUREMENT_ID, { send_page_view: false });
  },
  identify(id) {
    if (!window.gtag || !MEASUREMENT_ID) return;
    // 'set', not 'config': a second 'config' call fires a page_view, and identify
    // now re-runs whenever a person property changes.
    window.gtag('set', { user_id: String(id) });
  },
  snapshot: currentPage,
  track(event, props, at) { send(event, props, at); },
  page(props, at) { send('page_view', props, at); },
};
