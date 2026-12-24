'use strict';
// talkLimit.js — how many messages one person may send the free-talking Tithi in a day
// (founder, 2026-12-24: 40 for a visitor, 100 signed in). botBudget caps the whole site; this
// stops one person using her as a free ChatGPT.
//
// A visitor is counted by the id in their browser, because thousands of people share one
// address on Indian mobile networks. That id is easy to make up, so an address has its own,
// much higher, ceiling. Any store error lets the message through: a cost guard must not
// silence her.
const { makeRateLimitStore } = require('../middleware/rateLimitStore');

const DAY = 24 * 60 * 60 * 1000;
const VISITOR_MAX = 40;
const SIGNED_IN_MAX = 100;
const ADDRESS_MAX = 400;
const KEYS_MAX = 20000; // memory ceiling for the in-process counter

const store = makeRateLimitStore('tithi-talk-day'); // undefined unless RATE_LIMIT_STORE_URL is set
if (store) store.init({ windowMs: DAY });

let hits = new Map(); // key -> { n, until }
async function count(key) {
  if (store) return (await store.increment(key)).totalHits;
  const now = Date.now();
  const cur = hits.get(key);
  if (cur && now < cur.until) { cur.n += 1; return cur.n; }
  if (hits.size >= KEYS_MAX) hits = new Map();
  hits.set(key, { n: 1, until: now + DAY });
  return 1;
}

// take({ userId, visitorId, ip }) → { allowed }. Counts this message.
async function take({ userId = null, visitorId = null, ip = null } = {}) {
  try {
    if (userId) return { allowed: (await count(`u:${userId}`)) <= SIGNED_IN_MAX };
    if (ip && (await count(`ip:${ip}`)) > ADDRESS_MAX) return { allowed: false };
    const who = visitorId || ip;
    return { allowed: !who || (await count(`v:${String(who).slice(0, 80)}`)) <= VISITOR_MAX };
  } catch (e) {
    console.error('[bot] talk limit failed, letting the message through:', e.message);
    return { allowed: true };
  }
}

module.exports = { take, _reset: () => { hits = new Map(); } };
