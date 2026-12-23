// The visitor's cookie choice as the server sees it. The banner writes a first-party
// cookie, mt_consent=a<0|1>m<0|1> (client services/analytics/consent.js).
// Unknown = no: a webhook, reconciler or cron has no visitor to ask.
const CONSENT_RE = /^a([01])m([01])$/;

function readCookie(req, name) {
  const raw = req && req.headers && req.headers.cookie;
  if (!raw) return undefined;
  const m = raw.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)'));
  if (!m) return undefined;
  try { return decodeURIComponent(m[1]); } catch { return m[1]; }
}

function parseConsent(value) {
  const m = CONSENT_RE.exec(String(value || ''));
  return { analytics: m?.[1] === '1', marketing: m?.[2] === '1' };
}

// The raw flag value, for carrying through a signed OAuth state (the callback lands on
// the API host, where our site's cookies are not sent). undefined when absent or junk.
function consentValue(req) {
  const v = readCookie(req, 'mt_consent');
  return CONSENT_RE.test(v || '') ? v : undefined;
}

module.exports = { readCookie, parseConsent, consentValue };
