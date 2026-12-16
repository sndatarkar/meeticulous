'use strict';
/**
 * safeFetch.js — outbound HTTP to URLs that users give us (link previews, host webhooks).
 *
 * The server sits inside a private network, so a user's URL must never reach a private or
 * reserved address (SSRF). Checking the hostname text is not enough: DNS can point a public
 * name anywhere, and can answer differently the second time it is asked. So the check runs
 * inside the socket's own DNS lookup, and the addresses checked are the ones connected to.
 *
 * Use this instead of fetch() whenever a user controls the URL.
 */
const dns = require('dns');
const http = require('http');
const https = require('https');
const net = require('net');
const zlib = require('zlib');
const { pipeline } = require('stream');
const { isPrivateOrReservedIp } = require('./ipBlocklist');

const blocked = (why) => Object.assign(new Error(`Blocked outbound request: ${why}`), { code: 'ESSRF' });

function publicLookup(hostname, options, cb) {
  dns.lookup(hostname, { ...options, all: true }, (err, addrs) => {
    if (err) return cb(err);
    // One bad address rejects the host: a mixed answer is how an attacker gets a retry onto it.
    if (!addrs.length || addrs.some((a) => isPrivateOrReservedIp(a.address))) return cb(blocked('private address'));
    return options.all ? cb(null, addrs) : cb(null, addrs[0].address, addrs[0].family);
  });
}

/**
 * One request, public addresses only. Never follows redirects.
 * Resolves with the raw response stream; the caller must read or destroy it.
 */
function safeRequest(url, { method = 'GET', headers, body, signal } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password) throw blocked('unsupported URL');
    // Node skips the lookup when the host is already an IP, so check literals here.
    const host = u.hostname.replace(/^\[|\]$/g, '');
    if (net.isIP(host) && isPrivateOrReservedIp(host)) throw blocked('private address');
    (u.protocol === 'https:' ? https : http)
      // agent: false — never reuse a pooled socket that was opened without this check.
      .request(u, { method, headers, signal, agent: false, lookup: publicLookup }, resolve)
      .on('error', reject)
      .end(body);
  });
}

const DECODERS = { gzip: zlib.createGunzip, deflate: zlib.createInflate, br: zlib.createBrotliDecompress };

async function readText(res, maxBytes) {
  const decoder = DECODERS[res.headers['content-encoding']];
  // Errors reach the loop below through the stream itself.
  const stream = decoder ? pipeline(res, decoder(), () => {}) : res;
  const chunks = [];
  let size = 0;
  for await (const chunk of stream) {
    chunks.push(chunk);
    size += chunk.length;
    if (size >= maxBytes) break; // also destroys the stream, and the socket with it
  }
  return new TextDecoder().decode(Buffer.concat(chunks).subarray(0, maxBytes));
}

/**
 * GET a page, following up to maxRedirects redirects with the address check on every hop.
 * timeoutMs covers the whole chain and the body. The body is cut at maxBytes; `accept(res)`
 * can turn a response down before its body is read (text is then null).
 */
async function safeGetText(url, { headers, timeoutMs, maxBytes, maxRedirects = 5, accept = () => true }) {
  const signal = AbortSignal.timeout(timeoutMs);
  let target = url;
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const res = await safeRequest(target, { headers: { ...headers, 'Accept-Encoding': 'gzip, deflate, br' }, signal });
    if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
      res.destroy();
      target = new URL(res.headers.location, target).toString();
      continue;
    }
    if (accept(res)) return { status: res.statusCode, headers: res.headers, text: await readText(res, maxBytes) };
    res.destroy();
    return { status: res.statusCode, headers: res.headers, text: null };
  }
  throw new Error('Too many redirects');
}

module.exports = { safeRequest, safeGetText };
