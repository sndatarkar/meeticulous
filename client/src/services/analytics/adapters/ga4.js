// GA4 adapter (gtag.js). Loads the gtag script on init (only called after consent).
// Browser-side GA4 covers acquisition/channel attribution + Google Ads audiences.
// Server-side conversions ALSO go to GA4 via Measurement Protocol (server/utils/
// trackServer) so paid events survive ad-blockers/ITP — the browser hit here is
// the best-effort counterpart, GA4 de-dupes on the shared event + client params.
import { cleanPath, cleanUrl } from '../cleanLocation';
import { isTeam } from '../team';

const MEASUREMENT_ID = import.meta.env.VITE_GA4_MEASUREMENT_ID;

let loaded = false;

// Coming back from these is a step of our own (sign-in, calendar connect, our SEO work),
// not a new visitor. LinkedIn also sends real visitors, so it counts as sign-in only when
// this page load began on our /auth/ return page: read now, before the app moves on.
const OWN_STEPS = new Set(['accounts.google.com', 'search.google.com']);
const beganOnAuth = typeof window !== 'undefined' && window.location.pathname.startsWith('/auth/');

function outsideReferrer() {
  let host = '';
  try { host = new URL(document.referrer).hostname; } catch { /* no referrer */ }
  const ownStep = OWN_STEPS.has(host) || (beganOnAuth && host === 'www.linkedin.com');
  return cleanUrl(ownStep ? window.location.origin : document.referrer);
}

// The page GA4 was last told about. document.referrer never changes inside the app, so
// sending it with every event may let an old tab start a new "google / organic" session. Only
// the first page GA4 hears of (page 2 if the visitor accepts there) carries it; later
// pages name the one before. `address` is the raw one, to notice a move; never sent.
let told = null;

// gtag reads the address bar and title by itself unless told otherwise. Host pages
// report their route pattern as the title: the real one names the service.
function currentPage() {
  const path = cleanPath(window.location.pathname);
  const address = window.location.pathname + window.location.search;
  if (told?.address !== address) {
    told = {
      address,
      location: cleanUrl(window.location.href),
      referrer: told ? told.location : outsideReferrer(),
    };
  }
  return {
    page_location: told.location,
    page_referrer: told.referrer,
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

// GA4's "Internal traffic" data filter reads traffic_type. `set` is for every later event
// on the page, GA4's automatic ones included. Not in `config`: that outranks `set`, so it
// could not be taken back when the mark is cleared.
let internal = false;
function syncTeam() {
  if (!window.gtag || internal === isTeam()) return;
  internal = !internal;
  window.gtag('set', { traffic_type: internal ? 'internal' : undefined });
}

// `at` is the page an event queued before boot happened on. It goes on that one event,
// so it overrides the current page without changing it for later events.
function send(event, props, at) {
  if (!window.gtag) return;
  window.gtag('set', currentPage());
  syncTeam();
  window.gtag('event', event, { ...safeProps(props), ...at, ...(internal && { traffic_type: 'internal' }) });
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
    syncTeam();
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
  syncTeam,
  track(event, props, at) {
    // page() has already sent this page as page_view, GA4's only page count. Other tools
    // keep page_viewed; here it would only be the same page a second time.
    if (event === 'page_viewed') return;
    send(event, props, at);
  },
  page(props, at) { send('page_view', props, at); },
};
