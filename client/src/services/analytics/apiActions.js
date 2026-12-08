// API-layer action tracking — every logged-in WRITE becomes an analytics event.
//
// WHY at the API layer and not per page: the dashboard has ~20 pages in two
// generations (V1 + dashboard_v2) and buttons move every redesign. A click handler
// event drifts or gets lost in the next refactor; the API call it makes does not.
// One interceptor in services/api.js covers every page, old and new, forever.
//
// Two events:
//   - a NAMED event for the actions that matter to a funnel (ACTIONS below)
//   - `app_action` for every other non-excluded write, keyed by a normalized
//     route template ('/services/:id/toggle') so the data warehouse gets full
//     coverage at low cardinality without anyone pre-deciding what matters
//   - `app_action_failed` for 4xx/5xx on the same routes — friction signal
//
// PRIVACY: request/response BODIES are never read. Only method + route template +
// status. IDs, tokens and long segments are collapsed to ':id'.
import { analytics } from './index';
import { EVENTS } from './events';

// Never tracked: admin/staff tooling, auth + OTP (credential flows), payment
// verification (server owns money events), public pings that carry a username or
// token, and chatty background writes.
const EXCLUDE = [
  /^\/admin/, /^\/admin-auth/, /^\/auth\/(login|send-otp|verify-otp|forgot|reset|set-password|login-)/,
  /^\/payment\/verify/, /^\/events\//, /^\/host\/[^/]+\/view$/, /^\/invite\//, /^\/bot\//,
  /^\/upload\//, /^\/onboarding\/slug-available$/, /^\/referrals\/capture$/, /^\/notifications/,
  /^\/whatsapp\/(send|verify)-otp$/, /^\/support\/thread\/[^/]+\/read$/, /^\/manage-booking\//,
  /^\/email\/(un|re)?subscribe$/, /^\/demo-lead\/send-otp$/,
];

const CATALOG = '(services|host\\/services|products|courses)';
const kindOf = (route) => (route.match(/^\/(products|courses)/)?.[1]?.replace(/s$/, '')) || 'service';

// [method, route-template regex, event, extra-props(route)]
const ACTIONS = [
  ['post',   new RegExp(`^\\/${CATALOG}$`),               EVENTS.CATALOG_ITEM_CREATED, (r) => ({ kind: kindOf(r) })],
  ['put',    new RegExp(`^\\/${CATALOG}\\/:id$`),          EVENTS.CATALOG_ITEM_UPDATED, (r) => ({ kind: kindOf(r) })],
  ['delete', new RegExp(`^\\/${CATALOG}\\/:id$`),          EVENTS.CATALOG_ITEM_DELETED, (r) => ({ kind: kindOf(r) })],
  ['put',    /^\/(vendor\/)?services\/:id\/toggle$/,       EVENTS.CATALOG_ITEM_TOGGLED],
  ['post',   /^\/services\/:id\/duplicate$/,               EVENTS.CATALOG_ITEM_DUPLICATED],
  ['put',    /\/reorder$/,                                 EVENTS.CATALOG_REORDERED],
  ['post',   /^\/services\/ai\/listing$/,                  EVENTS.AI_LISTING_GENERATED],
  ['put',    /^\/host\/availability$/,                     EVENTS.AVAILABILITY_SAVED],
  ['put',    /^\/(host\/profile|auth\/me)$/,               EVENTS.PROFILE_UPDATED],
  ['put',    /^\/host\/username$/,                         EVENTS.USERNAME_CHANGED],
  ['post',   /^\/kyc$/,                                    EVENTS.KYC_SUBMITTED],
  ['put',    /^\/bookings\/:id\/(cancel|complete|no-show|reschedule|guest-complete|report-problem)$/,
                                                           EVENTS.BOOKING_MANAGED, (r) => ({ action: r.split('/').pop() })],
  ['post',   /^\/host\/coupons$/,                          EVENTS.COUPON_CREATED],
  ['post',   /^\/host\/testimonials$/,                     EVENTS.TESTIMONIAL_ADDED],
  ['post',   /^\/memberships\/tiers$/,                     EVENTS.MEMBERSHIP_TIER_CREATED],
  ['post',   /^\/memberships\/publish$/,                   EVENTS.MEMBERSHIP_PUBLISHED],
  ['post',   /^\/vendor\/payout\/request$/,                EVENTS.PAYOUT_REQUESTED],
  ['post',   /^\/crm\/customers\/:id\/notes$/,             EVENTS.CLIENT_NOTE_ADDED],
  ['post',   /^\/support\/thread\/new$/,                   EVENTS.SUPPORT_THREAD_OPENED],
  ['post',   /^\/host\/feature-interest$/,                 EVENTS.FEATURE_INTEREST_SHOWN],
  ['post',   /^\/auth\/become-host$/,                      EVENTS.HOST_MODE_ENABLED],
  ['post',   /^\/payment\/subscription\/cancel$/,          EVENTS.SUBSCRIPTION_CANCEL_REQUESTED],
];

const ID_SEG = /^([0-9a-f]{8}-[0-9a-f-]{27,}|\d+|[A-Za-z0-9_-]{20,})$/i;

// '/api/services/3f2a…/toggle?x=1' → '/services/:id/toggle'
export function routeTemplate(url = '', baseURL = '') {
  let path = String(url);
  if (baseURL && path.startsWith(baseURL)) path = path.slice(baseURL.length);
  path = path.replace(/^https?:\/\/[^/]+/, '').split('?')[0].split('#')[0];
  path = path.replace(/^\/api(?=\/)/, '');
  return '/' + path.split('/').filter(Boolean).map((s) => (ID_SEG.test(s) ? ':id' : s)).join('/');
}

export function classify(method = '', url = '', baseURL = '') {
  const m = String(method).toLowerCase();
  if (m === 'get' || m === 'head' || m === 'options') return null;
  const route = routeTemplate(url, baseURL);
  if (EXCLUDE.some((re) => re.test(route))) return null;
  const hit = ACTIONS.find(([am, re]) => am === m && re.test(route));
  return {
    route, method: m,
    event: hit ? hit[2] : EVENTS.APP_ACTION,
    props: hit && hit[3] ? hit[3](route) : {},
  };
}

// ponytail: never throws — analytics must not break a write the user just made.
export function trackApiSuccess(config) {
  try {
    const c = config && classify(config.method, config.url, config.baseURL);
    if (c) analytics.track(c.event, { route: c.route, method: c.method, ...c.props });
  } catch (_) {}
}

export function trackApiFailure(error) {
  try {
    const status = error?.response?.status;
    if (!status || status === 401) return; // offline / auth-refresh noise
    const c = error.config && classify(error.config.method, error.config.url, error.config.baseURL);
    if (c) analytics.track(EVENTS.APP_ACTION_FAILED, { route: c.route, method: c.method, status, intended: c.event });
  } catch (_) {}
}
