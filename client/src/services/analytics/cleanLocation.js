// What outside tools may learn about where a visitor is.
//
// Our addresses carry things a vendor must not see: a booking-management token, an
// unsubscribe token, a host's name next to the service booked (which can be a health
// matter). So every address is reduced to its route pattern, and only campaign tags
// survive from the query string.
import { RESERVED_FIRST_SEGMENTS } from '../../config/reservedSegments';

const RESERVED = new Set(RESERVED_FIRST_SEGMENTS);
// Words that are part of the route under /:username; any other segment is a slug.
const HOST_WORDS = new Set(['review', 'badges', 'products', 'product', 'courses', 'course', 'membership', 'booking', 'checkout', 'enrolled']);
// Our own routes whose SECOND segment is private (token, id, person).
const PRIVATE_SECOND = new Set(['manage-booking', 'review', 'invite', 'vendor-register']);
const CAMPAIGN = /^(utm_(source|medium|campaign|content|term)|gclid|gbraid|wbraid|fbclid)$/;
// uuid · number · anything with a dot and 20+ chars (JWT-like) · long mixed-case token
const ID_LIKE = /^([0-9a-f]{8}-[0-9a-f-]{27,}|\d+|(?=.*\.)[\w.-]{20,}|(?=.*\d)(?=.*[A-Z])[\w-]{16,})$/;

export function cleanPath(path = '/') {
  const segs = String(path).split(/[?#]/)[0].split('/').filter(Boolean);
  if (!segs.length) return '/';
  const first = segs[0].toLowerCase();
  let out;
  if (first === 'embed') out = segs.map((s, i) => [s, ':username', ':slug'][i] || ':slug');
  else if (!RESERVED.has(first)) out = segs.map((s, i) => (i === 0 ? ':username' : HOST_WORDS.has(s) ? s : ':slug'));
  else out = segs.map((s, i) => ((i === 1 && PRIVATE_SECOND.has(first)) || (i > 0 && ID_LIKE.test(s)) ? ':id' : s));
  return '/' + out.join('/');
}

// Campaign tags only, and never one somebody put an email address in.
function campaignQuery(params) {
  const keep = new URLSearchParams();
  params.forEach((v, k) => { if (CAMPAIGN.test(k) && !v.includes('@')) keep.append(k, v); });
  const s = keep.toString();
  return s ? `?${s}` : '';
}

const ownOrigin = () => (typeof window === 'undefined' ? '' : window.location.origin);

export function cleanUrl(value, origin = ownOrigin()) {
  if (typeof value !== 'string') return value;
  if (value.startsWith('/')) return cleanPath(value);
  if (!/^https?:\/\//i.test(value)) return value;
  try {
    const u = new URL(value);
    if (u.origin !== origin) return `${u.origin}/`;
    return `${u.origin}${cleanPath(u.pathname)}${campaignQuery(u.searchParams)}`;
  } catch { return ''; }
}

// Meta Pixel, Clarity and GTM read the address bar themselves and cannot be handed a
// cleaned one, so they may only run where the address is already clean.
export function isCleanLocation(loc = window.location, referrer = document.referrer) {
  if (cleanPath(loc.pathname) !== loc.pathname) return false;
  const params = [...new URLSearchParams(loc.search)];
  if (params.some(([k, v]) => !CAMPAIGN.test(k) || v.includes('@'))) return false;
  if (loc.hash && !/^#[\w-]{1,40}$/.test(loc.hash)) return false;
  try {
    const r = referrer ? new URL(referrer) : null;
    if (r && r.origin === loc.origin && (cleanPath(r.pathname) !== r.pathname || r.search)) return false;
  } catch { /* unparseable referrer: nothing of ours in it */ }
  return true;
}

// PostHog before_send. Addresses turn up in many automatic fields ($current_url,
// $pathname, $set_once.$initial_…, heatmap keys), so walk the event instead of
// listing them. `route` is already a template from apiActions.js.
function scrub(v, origin) {
  if (typeof v === 'string') return cleanUrl(v, origin);
  if (Array.isArray(v)) return v.map((x) => scrub(x, origin));
  if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) {
    const out = {};
    for (const [k, x] of Object.entries(v)) {
      if (k === 'title' || k === '$title') continue; // page titles name the service
      out[cleanUrl(k, origin)] = k === 'route' ? x : scrub(x, origin);
    }
    return out;
  }
  return v;
}

export function cleanPosthogEvent(e, origin = ownOrigin()) {
  if (!e || e.event === '$snapshot') return e; // replay: logged-in routes only, own masking
  const out = { ...e, properties: scrub(e.properties, origin) };
  if (e.$set) out.$set = scrub(e.$set, origin);
  if (e.$set_once) out.$set_once = scrub(e.$set_once, origin);
  return out;
}
