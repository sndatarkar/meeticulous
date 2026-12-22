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
function setPage() {
  const path = cleanPath(window.location.pathname);
  window.gtag('set', {
    page_location: cleanUrl(window.location.href),
    page_referrer: cleanUrl(document.referrer),
    page_title: path === window.location.pathname ? document.title : path,
  });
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
    setPage();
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
  track(event, props) {
    if (!window.gtag) return;
    setPage();
    window.gtag('event', event, props);
  },
  page(props) {
    if (!window.gtag) return;
    setPage();
    window.gtag('event', 'page_view', props);
  },
};
