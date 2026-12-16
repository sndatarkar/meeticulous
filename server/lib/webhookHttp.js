'use strict';
/**
 * webhookHttp.js — the only way host webhooks reach the network.
 * URLs are typed by hosts, so every send goes through safeRequest (address checked at
 * connection time, redirects never followed).
 */
const net = require('net');
const { safeRequest } = require('./safeFetch');
const { isPrivateOrReservedIp } = require('./ipBlocklist');

const MAX_URL_LENGTH = 2000;

/** Checks a URL a host typed. Messages are shown to the host as written. */
function parseWebhookUrl(raw) {
  const text = typeof raw === 'string' ? raw.trim() : '';
  if (!text) return { ok: false, message: 'Enter a link' };
  if (text.length > MAX_URL_LENGTH) return { ok: false, message: 'That link is too long' };
  let u;
  try { u = new URL(text); } catch { return { ok: false, message: 'That does not look like a link' }; }
  if (u.protocol !== 'https:') return { ok: false, message: 'Use a link that starts with https://' };
  if (u.username || u.password) return { ok: false, message: 'Remove the username and password from the link' };
  if (u.port) return { ok: false, message: 'Remove the port number from the link' };
  const host = u.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '').toLowerCase();
  const isIp = net.isIP(host) !== 0;
  if (isIp ? isPrivateOrReservedIp(host) : (!host.includes('.') || /\.(localhost|local|internal|localdomain|home|lan)$/.test(host))) {
    return { ok: false, message: 'Use a public website link, not one on a private network' };
  }
  if (u.href.length > MAX_URL_LENGTH) return { ok: false, message: 'That link is too long' }; // after percent-encoding
  return { ok: true, url: u.href };
}

/**
 * POST a JSON string. Never rejects. Success is decided from the status line alone; the
 * response is destroyed unread so a slow body cannot hold the caller.
 */
async function postJson(url, body, headers, { timeoutMs = 10000 } = {}) {
  // The saved URL is re-checked at send time: rules can tighten after a host saved it.
  const parsed = parseWebhookUrl(url);
  if (!parsed.ok) return { ok: false, statusCode: null, error: 'blocked_address' };
  url = parsed.url;
  const ctrl = new AbortController();
  let timer;
  const timedOut = new Promise((resolve) => {
    timer = setTimeout(() => { ctrl.abort(); resolve('timeout'); }, timeoutMs);
  });
  const fail = (error, statusCode = null) => ({ ok: false, statusCode, error });
  try {
    const sent = (async () => safeRequest(url, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json', 'Content-Length': String(Buffer.byteLength(body)) },
      body,
      signal: ctrl.signal,
    }))();
    const res = await Promise.race([sent, timedOut]);
    if (res === 'timeout') {
      sent.then((late) => late.destroy(), () => {}); // a reply that lands after we gave up
      return fail('timeout');
    }
    res.destroy();
    const { statusCode } = res;
    if (statusCode >= 200 && statusCode < 300) return { ok: true, statusCode, error: null };
    return fail(statusCode >= 300 && statusCode < 400 ? 'redirect' : 'http_error', statusCode);
  } catch (e) {
    if (e && e.code === 'ESSRF') return fail('blocked_address');
    return fail(ctrl.signal.aborted ? 'timeout' : 'network');
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { parseWebhookUrl, postJson };
