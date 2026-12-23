'use strict';

// One-time codes sign people in, so staff must never find one in a log. New rows are
// masked before they are written (communicationEngine, notificationEngine); hideLoggedCode
// covers older rows on every screen that shows them.

const MASK = '••••••';
const CODE_EVENTS = new Set(['BOOKING_OTP', 'WHATSAPP_VERIFY_OTP', 'PASSWORD_RESET']);
const isCodeEvent = (event) => CODE_EVENTS.has(event);

// A copy of a JSON value with each code replaced wherever it stands in a string.
function maskCodes(value, codes) {
  const known = (codes || []).map((c) => String(c ?? '')).filter(Boolean);
  if (typeof value === 'string') return known.reduce((s, c) => s.split(c).join(MASK), value);
  if (Array.isArray(value)) return value.map((v) => maskCodes(v, known));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, maskCodes(v, known)]));
  }
  return value;
}

// An email_logs / notification_logs row as staff may see it. The code of an old row is
// not known here (it can hold letters too), so its whole subject and body go.
function hideLoggedCode(row) {
  if (!row || !isCodeEvent(row.event_key)) return row;
  const out = { ...row };
  if (out.subject && !out.subject.includes(MASK)) out.subject = 'Code hidden';
  if ('html' in out) out.html = null;
  if (out.payload && typeof out.payload === 'object') {
    out.payload = { ...out.payload };
    for (const k of ['templateParams', 'buttonParams']) {
      if (Array.isArray(out.payload[k])) out.payload[k] = out.payload[k].map(() => MASK);
    }
  }
  return out;
}

const CODE_RETRY_MESSAGE = 'A code cannot be sent again. Ask the person to request a new code.';

module.exports = { MASK, isCodeEvent, maskCodes, hideLoggedCode, CODE_RETRY_MESSAGE };
