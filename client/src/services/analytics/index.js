// Unified analytics bus — the ONLY analytics surface components may import.
//
// Rule that prevents rebuilds: never call posthog/gtag/fbq/clarity directly in a
// component. Call analytics.track(EVENTS.X, props). Adding/removing a tool next
// year = edit one adapter file; zero call-site churn.
//
//   import { analytics } from '@/services/analytics';
//   import { EVENTS } from '@/services/analytics/events';
//   analytics.track(EVENTS.BOOKING_STARTED, { service_id });
//
// Consent model (per category — see consent.js):
//   - First-party (no `consent` category) is always on. Tools start on first
//     interaction / 4s after load (see AnalyticsBridge) so they stay out of the
//     initial bundle and off the first-paint critical path.
//   - PostHog / GA4 / Clarity (consent: 'analytics') and Meta Pixel / GTM (consent:
//     'marketing') load ONLY after the visitor allows that category. Events fired
//     before consent are dropped for those tools (not replayed) — we never backfill
//     pre-consent activity. Events fired WITH consent but before boot wait in `early`
//     and are sent once when the tool starts. Accepting Analytics sends GA4 and PostHog one new view
//     of the page the visitor is on (founder, 2026-12-23), as the Pixel's init() does
//     for Marketing. (The Pixel used to fire pre-consent; founder moved it
//     behind the Marketing toggle on 2026-11-28.)
import { assertKnownEvent } from './events';
import { getConsent, onConsentChange, setConsent, isGranted, hasDecided } from './consent';
import { cleanPath } from './cleanLocation';
import { isTeam, setTeam } from './team';
import posthog from './adapters/posthog';
import ga4 from './adapters/ga4';
import pixel from './adapters/pixel';
import clarity from './adapters/clarity';
import gtm from './adapters/gtm';
// First-party, same-origin, and therefore the only adapter an ad-blocker cannot
// quietly delete. It is last in the list for no reason beyond reading order:
// each adapter is independent and a throw in one cannot reach another.
import firstParty from './adapters/firstParty';

const ADAPTERS = [posthog, ga4, pixel, clarity, gtm, firstParty];

// Only the real production site may send analytics. Vite's import.meta.env.PROD is
// ALSO true on Vercel preview builds, so it can't tell preview from prod — gate on
// the hostname instead. Without this gate every developer localhost session and
// every *.vercel.app preview deploy lands in the ONE production PostHog project:
// measured over 90 days that was ~78 phantom "users" / ~4k events from localhost
// plus a swarm of preview domains, polluting the activation + booking funnels and
// inflating the crash stats (RouteErrorBoundary reports through here too). Set
// VITE_ANALYTICS_DEBUG=true to force-enable while testing analytics off-prod.
const PROD_ANALYTICS_HOSTS = new Set(['meeticulous.com', 'www.meeticulous.com']);
export function analyticsEnabled() {
  if (import.meta.env.VITE_ANALYTICS_DEBUG === 'true') return true;
  if (typeof window === 'undefined' || !window.location) return false;
  return PROD_ANALYTICS_HOSTS.has(window.location.hostname);
}

// Session replay scope. Recorded ONLY when all hold:
//   - a logged-in app surface (host dashboard, guest space, host onboarding) —
//     never marketing pages, never /admin (staff tooling + other people's data)
//   - the visitor allowed Analytics cookies (replay is not 'necessary')
//   - this browser session was sampled in (REPLAY_SAMPLE) — keeps PostHog's free
//     5k recordings/month from running out in week one
// Inputs are always masked (adapters/posthog.js session_recording).
const REPLAY_PATHS = /^\/(dashboard|user|vendor-register)(\/|$)/;
const REPLAY_SAMPLE = 0.5; // ponytail: flat 50%; raise to 1 for a debugging week
let replaying = false;
function sampledIn() {
  try {
    let v = sessionStorage.getItem('mt_replay');
    if (v == null) { v = Math.random() < REPLAY_SAMPLE ? '1' : '0'; sessionStorage.setItem('mt_replay', v); }
    return v === '1';
  } catch (_) { return false; }
}
export function shouldReplay(pathname, analyticsConsent) {
  return !!analyticsConsent && REPLAY_PATHS.test(pathname || '') && sampledIn();
}

// `path` props are reduced to a route pattern here, once, for every tool.
const clean = (props) => (typeof props?.path === 'string' ? { ...props, path: cleanPath(props.path) } : props);

const ready = new Set();   // adapters that have run init()
let booted = false;
// Calls made after consent but before boot, for tools that can still report them
// correctly later (those with snapshot(), which records the page of the moment).
let early = [];
// Path whose view GA4 and PostHog have (or have waiting in `early`); null when none.
let viewed = null;

onConsentChange((state) => {
  // Withdrawn before boot: forget them, so allowing again later cannot bring them back.
  early = early.filter((e) => state[e.adapter.consent]);
  if (!booted && !state.analytics) viewed = null;
  if (!state.analytics) posthog.withdraw?.();
  // Withdrawing a category after it was allowed would need a reload to fully unload the
  // other SDKs; we simply stop routing new events to them (activeAdapters()).
  if (booted) {
    if (state.analytics && ready.has(posthog)) { posthog.init(); replayIdentity(posthog); }
    ADAPTERS.filter((a) => a.consent && state[a.consent]).forEach(initAdapter);
  }
  // Just accepted: count this page, unless saving choices again on a page already counted.
  if (state.analytics && analyticsEnabled() && viewed !== window.location.pathname) {
    viewed = window.location.pathname;
    [ga4, posthog].forEach((a) => deliver(a, 'page', clean({ path: viewed })));
  }
  analytics.syncReplay(window.location.pathname); // a refusal ends a running replay now
});
let lastIdentify = null;   // re-apply identity to adapters that init after login

// If a user already logged in before this (gated) adapter loaded, replay identity.
function replayIdentity(a) {
  if (lastIdentify && a.identify) {
    try { a.identify(lastIdentify.id, lastIdentify.props); } catch (_) {}
  }
}

function initAdapter(a) {
  if (ready.has(a)) return;
  try { a.init(); ready.add(a); } catch (_) { /* never break the app for analytics */ }
  replayIdentity(a);
  early.filter((e) => e.adapter === a).forEach((e) => {
    try { a[e.fn](...e.args, e.at); } catch (_) {}
  });
}

function activeAdapters() {
  return ADAPTERS.filter((a) => !a.consent || isGranted(a.consent));
}

// A consent-gated tool gets no calls until it has started: before boot they are kept
// (see `early`), after a failed start they are dropped.
function deliver(a, fn, ...args) {
  // Hosts see these numbers, so our own team's visits never enter them.
  if (a === firstParty && isTeam()) return;
  try {
    if (!a.consent || ready.has(a)) a[fn]?.(...args);
    else if (!booted && a.snapshot) early.push({ adapter: a, fn, args, at: a.snapshot() });
  } catch (_) {}
}

// Boot (call on first idle): always-on adapters now; gated adapters when (and if)
// consent is granted.
export function initAnalytics() {
  if (!analyticsEnabled()) return;
  booted = true;
  if (!isGranted('analytics')) posthog.withdraw?.(); // clear ids from before it needed consent
  activeAdapters().forEach(initAdapter);
  early = [];
}

export const analytics = {
  // Link events to a known user, fanning to every active adapter (incl. PostHog).
  // AuthContext's central watcher is the only caller — see its useEffect.
  identify(id, props = {}) {
    if (!id || !analyticsEnabled()) return;
    lastIdentify = { id, props };
    // Before boot a gated tool gets it from initAdapter instead.
    activeAdapters().filter((a) => !a.consent || ready.has(a)).forEach((a) => { try { a.identify?.(id, props); } catch (_) {} });
  },

  // Unlink on logout. Fires the reset hook on adapters that support it (PostHog).
  reset() {
    lastIdentify = null;
    if (!analyticsEnabled()) return;
    activeAdapters().forEach((a) => { try { a.reset?.(); } catch (_) {} });
  },

  track(event, props = {}) {
    const name = assertKnownEvent(event);
    if (!analyticsEnabled()) return;
    activeAdapters().forEach((a) => deliver(a, 'track', name, clean(props)));
  },

  page(props = {}) {
    if (!analyticsEnabled()) return;
    viewed = isGranted('analytics') ? window.location.pathname : null;
    activeAdapters().forEach((a) => deliver(a, 'page', clean(props)));
  },

  // Session replay follows the route: on inside the logged-in app, off everywhere
  // else. Called by AnalyticsBridge on every navigation.
  syncReplay(pathname) {
    const on = analyticsEnabled() && shouldReplay(pathname, isGranted('analytics'));
    if (on === replaying) return;
    replaying = on;
    try { posthog.replay(on); } catch (_) {}
  },

  // This browser belongs to our team (see team.js). GA4 is told at once, so its own
  // automatic events on this page are marked too.
  markTeam() {
    setTeam(true);
    try { ga4.syncTeam?.(); } catch (_) {}
  },

  // re-exported so UI (consent banner) can drive consent without a second import.
  setConsent, getConsent, isGranted, hasDecided,
};

// Read the GA4 browser client_id from the _ga cookie, to forward to the backend at
// checkout so server-side GA4 Measurement Protocol events join the SAME web session
// (instead of a synthesized id). Returns undefined if GA4 hasn't set the cookie
// (no consent / not loaded) — backend then falls back to a synthesized id.
export function gaClientId() {
  try {
    const m = document.cookie.match(/_ga=GA\d\.\d\.([\d.]+)/);
    return m ? m[1] : undefined;
  } catch (_) { return undefined; }
}

export { EVENTS } from './events';
