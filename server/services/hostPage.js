'use strict';
/**
 * hostPage.js: is this host's public page closed? (profiles.page_closed, v3.279)
 *
 * Closed = the page, its services/products/courses/memberships and every list drop out, and
 * nothing new can be booked or bought. People who already paid keep what they have, so this is
 * never asked by payment verify, webhooks, renewals, or paying for / moving an existing booking.
 * Hidden (is_indexable = false) is a different setting: that page still opens and takes bookings.
 *
 * ponytail: every closed host is held in memory. After a minute the old answer is still given at
 * once and refreshed behind it, so a slow database never holds a public page. A change made here
 * shows at once. Another server instance starts to learn of it on its first request after that
 * minute, and that request still gets the old answer.
 * Fine for one instance and a few thousand closed hosts.
 */
const { fetchAll } = require('../lib/fetchAll');
const responseCache = require('./responseCache');
const { bustPublicReadCaches } = require('./publicCacheBust');
const { bustSitemapCache } = require('../utils/sitemapCache');

const TTL_MS = 60_000;
const RETRY_MS = 5_000; // after a failed read
const WAIT_MS = 2_000; // the longest a visitor waits, and only when there is no answer to give yet
const READ_MS = 30_000; // a read that hangs is given up, so the next one can start
const PAGE_CLOSED = { message: "This page isn't available.", code: 'HOST_PAGE_CLOSED' };
const SALE_CLOSED = { message: "This host isn't taking new bookings or orders.", code: 'HOST_PAGE_CLOSED' };

const db = () => require('../config/supabase').supabaseAdmin; // lazy: pure page builders load this file too
const lower = (s) => String(s || '').toLowerCase();
// v3.279 not applied yet: nobody is closed.
const isMissingColumn = (e) => /page_closed/.test(e?.message || '') && /does not exist|could not find/i.test(e.message);

let known = { ids: new Set(), usernames: new Set() }; // the last good answer
let freshUntil = 0;
let mustWait = true; // at start and after a change: wait for a fresh read
let loading = null;

function clear() { freshUntil = 0; mustWait = true; loading = null; }

function within(promise, ms) {
  let timer;
  const limit = new Promise((_ok, fail) => { timer = setTimeout(() => fail(new Error(`no answer in ${ms} ms`)), ms); });
  timer.unref(); // a read nobody waits for must not keep the process alive
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

// Never rejects: a failed read is logged and leaves the last answer in place.
function load() {
  const mine = (async () => {
    let next = null;
    try {
      const { data, error } = await within(fetchAll(() => db().from('profiles').select('id, username, page_closed').eq('page_closed', true).order('id')), READ_MS);
      if (error && !isMissingColumn(error)) throw error;
      const hosts = (data || []).filter((h) => h.page_closed === true);
      next = { ids: new Set(hosts.map((h) => h.id)), usernames: new Set(hosts.map((h) => lower(h.username)).filter(Boolean)) };
    } catch (e) {
      console.error('[hostPage] closed hosts read failed, keeping the last answer:', e.message);
    }
    if (loading !== mine) return; // someone changed a page while we were reading
    loading = null;
    mustWait = false;
    if (next) known = next;
    freshUntil = Date.now() + (next ? TTL_MS : RETRY_MS);
  })();
  loading = mine;
}

/** { ids, usernames (lower case) } of every closed host. Never throws. */
async function closedHosts() {
  if (Date.now() >= freshUntil && !loading) load();
  if (mustWait) {
    const asked = loading;
    try {
      await within(asked, WAIT_MS);
    } catch (e) {
      console.error('[hostPage] closed hosts read is slow, going on with the last answer:', e.message);
      if (loading === asked) mustWait = false; // the read carries on; nobody else waits for it
      return known;
    }
    if (mustWait) return closedHosts(); // changed while we waited: ask for the new answer
  }
  return known;
}

async function isHostPageClosed({ id, username } = {}) {
  const closed = await closedHosts();
  return closed.ids.has(id) || closed.usernames.has(lower(username));
}

// 404 for a closed page. no-store, so reopening shows at once.
function sendPageClosed(res, extra) {
  res.set?.('Cache-Control', 'no-store');
  return res.status(404).json({ ...PAGE_CLOSED, ...extra });
}

/** Route guard for public GETs under a host's username. */
async function openHostPage(req, res, next) {
  const username = req.params.username || req.params.profileSlug;
  return (await isHostPageClosed({ username })) ? sendPageClosed(res) : next();
}

/** Pages a buyer may still open: find out who is asking only when the host is closed. */
const whenHostClosed = (identify) => async (req, res, next) => (
  (await isHostPageClosed({ username: req.params.username })) ? identify(req, res, next) : next());

/** For a new sale: answers 409 and returns true when the host is closed. */
async function refuseClosedSale(res, hostId) {
  if (!(await isHostPageClosed({ id: hostId }))) return false;
  res.status(409).json(SALE_CLOSED);
  return true;
}

/** Close or reopen. { ok: true, page_closed } or { ok: false } before v3.279; other errors throw. */
async function setHostPageClosed(hostId, closed) {
  const { data, error } = await db().from('profiles')
    .update({ page_closed: closed, updated_at: new Date().toISOString() })
    .eq('id', hostId).select('id, username').single();
  if (isMissingColumn(error)) return closed ? { ok: false } : { ok: true, page_closed: false };
  if (error) throw error;

  const change = (set, value) => { const s = new Set(set); if (value) s[closed ? 'add' : 'delete'](value); return s; };
  known = { ids: change(known.ids, hostId), usernames: change(known.usernames, lower(data?.username)) };
  clear();
  bustPublicReadCaches();
  bustSitemapCache();
  require('./karma/karmaService').invalidate(); // lazy: karma reads closedHosts from here
  await Promise.all([responseCache.bust('explore:'), responseCache.bust('svcdir:')]);
  return { ok: true, page_closed: closed };
}

module.exports = {
  closedHosts, isHostPageClosed, sendPageClosed, openHostPage, whenHostClosed, refuseClosedSale, setHostPageClosed, clear,
};
