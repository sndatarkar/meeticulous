// Server-side conversion fan-out: PostHog + GA4 Measurement Protocol + Meta CAPI.
//
// WHY server-side: browser pixels degrade (ad-blockers, Safari ITP, third-party
// cookie death). Money events (booking_paid, product_purchased, subscription_started,
// user_registered) MUST be reported server-side so conversion counts survive past
// 1 year of platform changes. The browser-side pixel still fires for retargeting;
// Meta/GA4 de-dupe browser vs server on a shared event_id.
//
// This wraps the existing PostHog capture() so PostHog behaviour is unchanged —
// call sites move from capture() to trackServer() and additionally feed GA4 + Meta
// when configured. Every network path is fire-and-forget and never throws: analytics
// must never break a payment.
//
// Disabled per-tool when its env keys are unset → safe in dev/test/local.
const crypto = require('crypto');
const { capture: phCapture } = require('./posthog');
const { readCookie, parseConsent, consentValue } = require('../lib/consent');
const { getClientIp } = require('../lib/clientIp');

const GA4_ID     = process.env.GA4_MEASUREMENT_ID;     // G-XXXXXXXXXX
const GA4_SECRET = process.env.GA4_API_SECRET;          // GA4 → Data Streams → MP API secret
const FB_PIXEL   = process.env.FB_PIXEL_ID;             // numeric pixel id
const FB_TOKEN   = process.env.FB_CAPI_ACCESS_TOKEN;    // Events Manager → Conversions API token
const FB_TEST    = process.env.FB_TEST_EVENT_CODE;      // optional: route to Test Events tab
// Graph API version, shared with metaLeadgenController. Meta retires each version after about
// two years and then answers with its oldest live one; review this yearly.
const FB_API_VER = process.env.FB_API_VERSION || 'v27.0';

const isTest = process.env.NODE_ENV === 'test';
const canFetch = typeof fetch === 'function'; // Node 18+ global fetch

// Internal event name → { ga4: GA4 event name, meta: Meta standard event }.
// Only events listed here fan out to ad networks; everything else is PostHog-only.
// null = that tool does not get the event.
const CONVERSIONS = {
  booking_paid:          { ga4: 'purchase',       meta: 'Purchase' },
  product_purchased:     { ga4: 'purchase',       meta: 'Purchase' },
  course_purchased:      { ga4: 'purchase',       meta: 'Purchase' },
  membership_purchased:  { ga4: 'purchase',       meta: 'Subscribe' },
  membership_upgraded:   { ga4: 'purchase',       meta: 'Purchase' },
  subscription_purchased:{ ga4: 'purchase',       meta: 'Subscribe' },
  subscription_renewed:  { ga4: 'purchase',       meta: 'Subscribe' },
  booking_created:       { ga4: 'begin_checkout', meta: 'InitiateCheckout' },
  user_registered:       { ga4: 'sign_up',        meta: 'CompleteRegistration' },
  // Sent at the same moment as user_registered. sign_up and generate_lead are both key
  // events in GA4, so a lead there counted every new host twice. Meta uses Lead for audiences.
  lead_captured:         { ga4: null,             meta: 'Lead' },
  // Activation milestone (host received their first paid booking). CUSTOM names,
  // NOT 'purchase'/'Purchase' — the guest's payment already fired booking_paid, so
  // reusing Purchase here would double-count revenue. Sent so Meta/GA4 can build an
  // "activated hosts" audience to exclude from acquisition ads and optimize toward.
  host_first_booking:    { ga4: 'host_first_booking', meta: 'HostFirstBooking' },
  booking_cancelled:     { ga4: 'booking_cancelled', meta: null },
};

// ── Consent ──────────────────────────────────────────────────────────────────
// lib/consent.js reads the banner's choice. GA4 needs Analytics, Meta needs Marketing.
// Unknown = no: a webhook, reconciler or cron has no visitor to ask, so it sends nothing
// to either (founder, 2026-12-23). PostHog then gets the event without any identity.

const sha256 = (v) =>
  v ? crypto.createHash('sha256').update(String(v).trim().toLowerCase()).digest('hex') : undefined;

// Meta phone format before hashing: digits only, country code, no '+'/spaces.
// BAS stores Indian numbers in a few shapes → keep digits, prefix 91 when the
// country code is absent, so em/ph both hash to what Meta expects (raises match).
// ponytail: India-default; widen the prefix rule if international numbers appear.
function normPhone(p) {
  if (!p) return undefined;
  let d = String(p).replace(/\D/g, '');
  if (!d) return undefined;
  if (d.length === 10) d = '91' + d;                         // bare 10-digit mobile
  else if (d.length === 11 && d.startsWith('0')) d = '91' + d.slice(1); // 0-prefixed
  return d;
}

// Google's own cookies name the browser (_ga = GA1.1.<a>.<b>) and the visit
// (_ga_<stream> = GS1.1.<session>.… or GS2.1.s<session>$…). GA4 needs both to give a
// server event the traffic source of that visit. The visitor can edit cookies, so only
// digits get through. Call only with Analytics consent, and never log the result.
const GA_CLIENT_RE = /^\d{1,20}\.\d{1,20}$/;
function gaIds(req) {
  const clientId = /^GA\d\.\d+\.(\d{1,20}\.\d{1,20})$/.exec(readCookie(req, '_ga') || '')?.[1];
  if (!clientId) return {};
  const visit = GA4_ID && readCookie(req, `_ga_${GA4_ID.replace(/^G-/, '')}`);
  const m = /^GS(?:1\.\d+\.(\d{1,20})\.|2\.\d+\.s(\d{1,20})\$)/.exec(visit || '');
  return { clientId, sessionId: m?.[1] || m?.[2] };
}

// The ids for one event. An id the caller passed wins over the cookie; the cookie's
// visit is then used only if it belongs to that same browser.
function resolveGaIds({ req, gaClientId, gaSessionId }) {
  const cookie = gaIds(req);
  if (!GA_CLIENT_RE.test(gaClientId || '')) return cookie;
  return { clientId: String(gaClientId), sessionId: gaSessionId || (cookie.clientId === gaClientId ? cookie.sessionId : undefined) };
}

// GA4 Measurement Protocol requires a client_id. The browser's own id is ideal (see
// gaIds above). When absent (pure server context like a webhook), we synthesize a stable
// id from distinctId so the same person maps consistently, accepting it won't stitch to
// their web hits.
function ga4ClientId(distinctId, gaClientId) {
  if (gaClientId) return gaClientId;
  const h = crypto.createHash('md5').update(String(distinctId || 'anon')).digest('hex');
  return `${parseInt(h.slice(0, 8), 16)}.${parseInt(h.slice(8, 16), 16)}`;
}

function sendGA4(distinctId, map, { value, currency = 'INR', gaClientId, gaSessionId, req, eventId, consent }) {
  if (!GA4_ID || !GA4_SECRET || !canFetch) return;
  const ga = resolveGaIds({ req, gaClientId, gaSessionId });
  const body = {
    client_id: ga4ClientId(distinctId, ga.clientId),
    user_id: distinctId ? String(distinctId) : undefined,
    consent: {
      ad_user_data: consent.marketing ? 'GRANTED' : 'DENIED',
      ad_personalization: consent.marketing ? 'GRANTED' : 'DENIED',
    },
    events: [{
      name: map.ga4,
      params: {
        currency,
        value: Number(value) || 0,
        transaction_id: eventId,
        engagement_time_msec: 1,
        ...(ga.sessionId ? { session_id: ga.sessionId } : {}),
      },
    }],
  };
  fetch(`https://www.google-analytics.com/mp/collect?measurement_id=${GA4_ID}&api_secret=${GA4_SECRET}`,
    { method: 'POST', body: JSON.stringify(body) })
    .catch((e) => console.error('ga4 MP error (non-fatal):', e.message));
}

// Meta Event Match Quality (EMQ) fields pulled from the live browser request.
// More match keys = higher match rate = better attribution/optimization. fbp/fbc
// come from the browser pixel's _fbp/_fbc cookies (sent automatically on same-
// domain requests, so no client change needed); fbc falls back to a value built
// from the fbclid query/body param. IP + user-agent are the visitor's. Pass ONLY
// a genuine browser req here — a webhook's req carries the payment provider's
// IP/UA, which would poison match quality. Returns {} when req is absent.
function metaMatchFromReq(req) {
  if (!req) return {};
  let fbc = readCookie(req, '_fbc');
  const fbclid = (req.query && req.query.fbclid) || (req.body && req.body.fbclid);
  if (!fbc && fbclid) fbc = `fb.1.${Date.now()}.${fbclid}`; // Meta: click time in ms
  return {
    ip: getClientIp(req) || req.ip,
    userAgent: req.headers && req.headers['user-agent'],
    fbp: readCookie(req, '_fbp'),
    fbc,
  };
}

// Meta name keys: lowercase, letters only (Meta strips punctuation before hashing).
// "Priya  Sharma-Rao" → fn "priya", ln "sharmarao". Single word → fn only.
function nameKeys(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
    .map((w) => w.toLowerCase().replace(/[^\p{L}]/gu, '')).filter(Boolean);
  if (!parts.length) return {};
  return parts.length === 1 ? { fn: parts[0] } : { fn: parts[0], ln: parts.slice(1).join('') };
}

// user_data for a website event. Hashed: em/ph/fn/ln/country/external_id.
// Raw: IP, UA, fbp, fbc. country is 'in' — every Meeticulous money event is INR.
// ponytail: India-only, same assumption as normPhone; derive from phone prefix if we go global.
function buildMetaUserData({ email, phone, name, externalId, ip, userAgent, fbp, fbc } = {}) {
  const user_data = {};
  if (email) user_data.em = [sha256(email)];
  if (phone && normPhone(phone)) user_data.ph = [sha256(normPhone(phone))];
  const { fn, ln } = nameKeys(name);
  if (fn) user_data.fn = [sha256(fn)];
  if (ln) user_data.ln = [sha256(ln)];
  user_data.country = [sha256('in')];
  if (externalId) user_data.external_id = [sha256(externalId)];
  if (ip) user_data.client_ip_address = ip;
  if (userAgent) user_data.client_user_agent = userAgent;
  if (fbp) user_data.fbp = fbp;
  if (fbc) user_data.fbc = fbc;
  return user_data;
}

// POST to the Graph events endpoint. A rejected event (expired token, bad
// payload) comes back as HTTP 4xx with a JSON error — fetch does NOT throw on
// that, so without this check a dead token fails silently (it did, 2026-12-09).
function postMetaEvents(payload, label) {
  fetch(`https://graph.facebook.com/${FB_API_VER}/${FB_PIXEL}/events?access_token=${FB_TOKEN}`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
    .then(async (r) => {
      if (r.ok) return;
      const j = await r.json().catch(() => ({}));
      console.error(`${label} rejected (non-fatal): HTTP ${r.status}`,
        j.error ? `${j.error.type || ''} ${j.error.code || ''} ${j.error.message || ''}`.trim() : '');
    })
    .catch((e) => console.error(`${label} error (non-fatal):`, e.message));
}

function sendMetaCapi(map, { value, currency = 'INR', eventId, ...match }) {
  if (!FB_PIXEL || !FB_TOKEN || !canFetch) return;
  const payload = {
    data: [{
      event_name: map.meta,
      event_time: Math.floor(Date.now() / 1000),
      action_source: 'website',
      event_id: eventId, // de-dupe vs browser pixel
      user_data: buildMetaUserData(match),
      custom_data: { value: Number(value) || 0, currency },
    }],
    ...(FB_TEST ? { test_event_code: FB_TEST } : {}),
  };
  postMetaEvents(payload, 'meta CAPI');
}

// trackServer(distinctId, event, properties, conversion?)
//   - distinctId/event/properties: identical contract to posthog capture()
//   - conversion (optional): { value, currency, email, phone, name, gaClientId, gaSessionId, eventId }
//     supplied for money/acquisition events so GA4 MP + Meta CAPI get amount + match keys.
//     eventId should be stable+unique per conversion (e.g. razorpay_payment_id) so the
//     browser pixel and this server hit de-dupe into one conversion.
//     Pass req (its cookie holds the visitor's consent) or its raw value as `consent`; without
//     either, nothing goes to GA4 or Meta. GA4's browser and visit ids are read from req's
//     cookies too; pass gaClientId/gaSessionId only when those cookies cannot be there.
//     ga4: { name, value } replaces what GA4 gets for this one call (a free booking is not a
//     checkout); PostHog and Meta are not affected.
// Never throws: it runs inside bookings and cancellations that are already saved.
function trackServer(...args) {
  try { fanOut(...args); } catch (e) { console.error('trackServer error (non-fatal):', e.message); }
}

function fanOut(distinctId, event, properties = {}, conversion = {}) {
  const flags = conversion.consent || consentValue(conversion.req);
  phCapture(distinctId, event, properties, ...(flags ? [flags] : [])); // decides on identity itself
  if (isTest) return;
  const map = { ...CONVERSIONS[event], ...(conversion.ga4 && { ga4: conversion.ga4.name }) };
  if (!map.ga4 && !map.meta) return;
  const consent = parseConsent(flags);
  // Enrich with Meta match keys: IP/UA/fbp/fbc from the browser req (conversion.req,
  // present only on genuine browser call sites) + external_id from the distinctId we
  // already have. GA4/Meta senders destructure named fields, so `req` is never
  // serialized into an outbound body.
  const enriched = {
    ...conversion,
    ...metaMatchFromReq(conversion.req),
    externalId: distinctId ? String(distinctId) : undefined,
    consent,
  };
  if (map.ga4 && consent.analytics) try { sendGA4(distinctId, map, { ...enriched, ...conversion.ga4 }); } catch (e) { console.error('ga4 fanout error:', e.message); }
  if (map.meta && consent.marketing) try { sendMetaCapi(map, enriched); } catch (e) { console.error('meta fanout error:', e.message); }
}

// ── CRM Lead offline events (Meta "CRM implementation guide") ────────────────
// Distinct from the website money events above: when a lead enters or advances
// in the sales CRM, we report it to Meta with action_source 'system_generated'
// and custom_data.event_source 'crm', matched on hashed em/ph (+ the raw Meta
// lead_id when a Facebook Lead Ad sourced the lead — RAW integer, never hashed).
// This lets Meta attribute CRM pipeline outcomes back to the ad that generated
// the lead and optimize toward leads that actually convert.
// Shape mirrors Meta's documented CRM Lead payload exactly.
function buildCrmLeadPayload({ email, phone, leadId, eventName = 'Lead', eventId, ts, req } = {}) {
  const user_data = {};
  const em = sha256(email);
  const ph = phone ? sha256(normPhone(phone)) : undefined;
  if (em) user_data.em = [em];
  if (ph) user_data.ph = [ph];
  // EMQ keys when a browser request is available (website form): IP/UA/fbp/fbc.
  // Raw, never hashed. Absent on webhook/import paths — em/ph/lead_id still match.
  const match = metaMatchFromReq(req);
  if (match.ip) user_data.client_ip_address = match.ip;
  if (match.userAgent) user_data.client_user_agent = match.userAgent;
  if (match.fbp) user_data.fbp = match.fbp;
  if (match.fbc) user_data.fbc = match.fbc;
  const lid = leadId == null ? '' : String(leadId).trim();
  if (lid) {
    // Raw, never hashed. Send as a Number when it fits a JS safe integer; a longer
    // leadgen id would lose precision as Number, so keep it as the exact string.
    const n = Number(lid);
    user_data.lead_id = /^\d+$/.test(lid) && Number.isSafeInteger(n) ? n : lid;
  }
  const event = {
    event_name: eventName,
    event_time: ts || Math.floor(Date.now() / 1000),
    action_source: 'system_generated',
    custom_data: { event_source: 'crm', lead_event_source: 'Meeticulous' },
    user_data,
  };
  if (eventId) event.event_id = eventId; // de-dupe re-sends of the same lead stage
  return { data: [event], ...(FB_TEST ? { test_event_code: FB_TEST } : {}) };
}

// Fire-and-forget CRM Lead → Meta CAPI. OFF until FB creds set; never throws.
// Skips the network hit entirely when there's nothing to match on, or when the request
// carries no Marketing consent (imports and webhooks have no request, so never send).
function sendMetaCrmLead(opts = {}) {
  if (isTest || !FB_PIXEL || !FB_TOKEN || !canFetch) return;
  if (!parseConsent(consentValue(opts.req)).marketing) return;
  const payload = buildCrmLeadPayload(opts);
  const ud = payload.data[0].user_data;
  if (!ud.em && !ud.ph && ud.lead_id == null) return; // no identifiers → un-matchable
  postMetaEvents(payload, 'meta CRM lead');
}

module.exports = {
  trackServer, CONVERSIONS, FB_API_VER, sendMetaCrmLead, parseConsent, consentValue, gaIds,
  _internal: { sha256, nameKeys, buildMetaUserData, normPhone, ga4ClientId, metaMatchFromReq, buildCrmLeadPayload },
};
