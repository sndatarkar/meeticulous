'use strict';
// Checks and cleans one Explore results view sent by a browser (v3.264). Anyone can
// call the endpoint, so nothing is stored that is not on this list.
const { OPEN_TYPES, PRODUCT_KINDS } = require('./exploreTypes');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ITEM_ID = /^[a-z0-9_-]{1,64}$/i; // a listing's uuid, or a host's username
const SLUG = /^[a-z0-9-]{1,60}$/;
const MATCHES = ['exact', 'partial', 'relaxed_topic', 'relaxed_location', 'none'];
const MAX_ITEMS = 24;
const MAX_RANK = 96;
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|curl|wget|python|axios|node-fetch/i;

const isBot = (userAgent) => !userAgent || BOT.test(userAgent);
const whole = (n, max) => Math.max(0, Math.min(max, Math.trunc(Number(n)) || 0));

// Lower case, single spaces. People paste contacts into search boxes: an email address
// or a long number is never stored.
const cleanQuery = (q) => String(q || '').toLowerCase()
  .replace(/\S+@\S+/g, '[email]')
  .replace(/\+?\d[\d\s().-]{6,}\d/g, '[number]')
  .replace(/\s+/g, ' ').trim().slice(0, 80);

function cleanItems(list) {
  const out = new Map();
  for (const x of Array.isArray(list) ? list.slice(0, MAX_ITEMS) : []) {
    const rank = whole(x?.rank, MAX_RANK);
    if (ITEM_ID.test(x?.id || '') && rank && !out.has(x.id)) out.set(x.id, { id: String(x.id), rank });
  }
  return [...out.values()];
}

const FILTERS = {
  category: (v) => SLUG.test(v), service: (v) => SLUG.test(v), kind: (v) => Object.hasOwn(PRODUCT_KINDS, v),
  mode: (v) => ['online', 'offline'].includes(v), price: (v) => ['free', 'under-1000', '1000-plus'].includes(v),
  city: (v) => /^[\p{L}\p{M} .'-]{2,60}$/u.test(v),
};

// → the row to store, or null when it is not a real view.
function cleanView(body) {
  const b = body || {};
  if (!UUID.test(b.id || '') || !OPEN_TYPES.includes(b.type) || !MATCHES.includes(b.match)) return null;
  const filters = {};
  for (const [name, ok] of Object.entries(FILTERS)) {
    const value = String(b.filters?.[name] || '').trim();
    if (value && ok(value)) filters[name] = value;
  }
  return {
    id: b.id.toLowerCase(), type: b.type, match: b.match, query: cleanQuery(b.query), filters,
    page: whole(b.page, 8) || 1, total: whole(b.total, MAX_RANK), seen: cleanItems(b.seen), clicked: cleanItems(b.clicked),
  };
}

module.exports = { cleanView, cleanQuery, isBot };
