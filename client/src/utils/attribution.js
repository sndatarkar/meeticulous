// attribution.js — capture marketing attribution once, remember first touch.
//
// On first arrival we snapshot the URL's UTM params + referrer + landing path
// and persist them (first-touch, sticky). getAttribution() returns that snapshot
// so signup / newsletter / enterprise calls can send it to the CRM. localStorage
// is best-effort — a private window or blocked storage just yields no attribution.

import { isGranted, onConsentChange, syncConsentCookie } from '../services/analytics/consent';

const KEY = 'bas_attribution';
const UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];

// Instagram/Meta (Advantage+) and Google Ads frequently append ONLY a click id —
// fbclid / gclid — and no utm_* params. Without this, a Reels-ad visitor arrived
// with no stored source and the lead's source column came back null ("which Reel
// converted?" was unanswerable). We infer the source from the click id so the
// reportable column is populated; the raw click id is still preserved verbatim
// inside landing_page below for exact attribution. A real utm_source always wins.
const CLICK_ID_SOURCE = {
  fbclid: { utm_source: 'facebook', utm_medium: 'paid' },
  gclid: { utm_source: 'google', utm_medium: 'cpc' },
};

// Organic search and AI answer engines, matched on the referrer host when the URL
// has no utm_* and no click id. Google is www only: accounts.google.com is the
// referrer after Google sign-in, so a wider match would label every direct signup
// "google / organic". mail./calendar.google.com are not search either.
const REFERRER_SOURCES = [
  [/^(www\.)?chatgpt\.com$|^chat\.openai\.com$/, 'chatgpt', 'ai_referral'],
  [/^(www\.)?perplexity\.ai$/, 'perplexity', 'ai_referral'],
  [/^claude\.ai$/, 'claude', 'ai_referral'],
  [/^gemini\.google\.com$/, 'gemini', 'ai_referral'],
  [/^copilot\.microsoft\.com$/, 'copilot', 'ai_referral'],
  [/^(www\.)?google\.(com|co\.[a-z]{2}|com\.[a-z]{2}|[a-z]{2})$/, 'google', 'organic'],
  [/^([a-z]{2}\.|www\.)?bing\.com$/, 'bing', 'organic'],
  [/^(www\.)?duckduckgo\.com$/, 'duckduckgo', 'organic'],
  [/^([a-z]{2}\.)?search\.yahoo\.com$/, 'yahoo', 'organic'],
];

function fromReferrer() {
  try {
    const host = new URL(document.referrer).hostname;
    const hit = REFERRER_SOURCES.find(([re]) => re.test(host));
    return hit ? { utm_source: hit[1], utm_medium: hit[2] } : null;
  } catch { return null; } // no referrer
}

function readStore() {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; }
}

// Read attribution from the current URL (else the referrer), or null if none.
function fromUrl() {
  try {
    const q = new URLSearchParams(window.location.search);
    const out = {};
    for (const k of UTM) { const v = q.get(k); if (v) out[k] = v.slice(0, 200); }
    // Click-id-only arrival: infer source so the touch isn't dropped.
    if (!UTM.some((k) => out[k])) {
      for (const [id, infer] of Object.entries(CLICK_ID_SOURCE)) {
        if (q.get(id)) { Object.assign(out, infer); break; }
      }
    }
    if (!UTM.some((k) => out[k])) Object.assign(out, fromReferrer());
    if (!UTM.some((k) => out[k])) return null; // no utm, click id or known referrer → not a real touch
    // Keep the raw click id as its own field (server stores it in a first-class
    // leads column) — the join key back to the exact ad, kept even when a real
    // utm_source is also present.
    for (const id of Object.keys(CLICK_ID_SOURCE)) {
      const v = q.get(id);
      if (v) out[id] = v.slice(0, 255);
    }
    if (document.referrer) out.referrer = document.referrer.slice(0, 500);
    out.landing_page = (window.location.pathname + window.location.search).slice(0, 500);
    return out;
  } catch { return null; }
}

// Meta click id → first-party `_fbc` cookie, in Meta's own format
// (fb.1.<click ms>.<fbclid>). The pixel sets this cookie too, but only after
// Marketing consent and once it has loaded, so many ad visitors had none and server conversions
// (trackServer → CAPI reads `_fbc` off the same-origin /api request) reached Meta
// with no click id: the low "fbc coverage" Events Manager warns about. This is
// what Meta's Parameter Builder SDK does, minus the SDK. Last click wins (Meta's
// rule); the same fbclid again keeps its original click time; 90-day life.
export function fbcFrom(fbclid, nowMs, existing) {
  if (!fbclid || !/^[\w-]{1,500}$/.test(fbclid)) return null;
  if (existing && existing.split('.').slice(3).join('.') === fbclid) return null;
  return `fb.1.${nowMs}.${fbclid}`;
}

// Advertising cookie: written only with Marketing consent (banner). The click id waits
// in memory for a visitor who accepts a few pages later; a reload before that loses it.
let landingFbclid = null;
function captureFbc() {
  try {
    landingFbclid = new URLSearchParams(window.location.search).get('fbclid') || landingFbclid;
    if (!isGranted('marketing')) {
      document.cookie = '_fbc=; max-age=0; path=/; SameSite=Lax; Secure';
      return;
    }
    const fbclid = landingFbclid;
    const existing = (document.cookie.match(/(?:^|;\s*)_fbc=([^;]+)/) || [])[1];
    const fbc = fbcFrom(fbclid, Date.now(), existing);
    if (fbc) document.cookie = `_fbc=${fbc}; max-age=7776000; path=/; SameSite=Lax; Secure`;
  } catch { /* cookies blocked — no-op */ }
}

// Call once on app load. Stores the FIRST utm-tagged touch and never overwrites
// it — so the acquisition source survives later untagged navigation.
let watching = false;
export function captureAttribution() {
  syncConsentCookie();
  captureFbc();
  if (!watching) { watching = true; onConsentChange(captureFbc); }
  try {
    if (readStore()) return;            // first touch already recorded
    const att = fromUrl();
    if (att) localStorage.setItem(KEY, JSON.stringify({ ...att, at: new Date().toISOString() }));
  } catch { /* storage blocked — no-op */ }
}

// The stored attribution payload to attach to a lead-creating request, or null.
export function getAttribution() {
  const s = readStore();
  if (!s) return null;
  const { at, ...att } = s; // send the fields; the server stamps its own timestamp
  return Object.keys(att).length ? att : null;
}
