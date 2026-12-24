'use strict';
/**
 * hostPage.js: is this host's public page closed, and why?
 * Either the host (or an admin) closed it (profiles.page_closed, v3.279), or the account is
 * suspended (profiles.is_banned). Both close the same things; when both are true, suspended wins.
 * A suspended guest has no page, so only hosts count.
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
const { runInBackground } = require('../utils/background');

const TTL_MS = 60_000;
const RETRY_MS = 5_000; // after a failed read
const WAIT_MS = 2_000; // the longest a visitor waits, and only when there is no answer to give yet
const READ_MS = 30_000; // a read that hangs is given up, so the next one can start
const SUSPENDED = 'HOST_SUSPENDED';
const CLOSED = 'HOST_PAGE_CLOSED';
const PAGE_MESSAGE = {
  [SUSPENDED]: 'This account is suspended for violating Meeticulous policies.',
  [CLOSED]: 'This host has closed their page.', // never a hint of a suspension
};
const SALE_MESSAGE = "This host isn't taking new bookings or orders.";
const COLS = 'id, username, role, is_host, is_banned';

const db = () => require('../config/supabase').supabaseAdmin; // lazy: pure page builders load this file too
const lower = (s) => String(s || '').toLowerCase();
// v3.279 not applied yet: nobody closed their own page.
const isMissingColumn = (e) => /page_closed/.test(e?.message || '') && /does not exist|could not find/i.test(e.message);

const isHost = (p) => p.role === 'host' || p.is_host === true;
const codeOf = (p) => (p.is_banned === true && isHost(p) ? SUSPENDED : p.page_closed === true ? CLOSED : null);

function index(rows) {
  const shut = rows.filter(codeOf);
  return {
    rows: shut,
    ids: new Map(shut.map((p) => [p.id, codeOf(p)])),
    usernames: new Map(shut.filter((p) => p.username).map((p) => [lower(p.username), codeOf(p)])),
    pageClosed: new Set(shut.filter((p) => p.page_closed === true).map((p) => p.id)),
  };
}

let known = index([]); // the last good answer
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

async function readClosed() {
  const read = (cols, only) => fetchAll(() => only(db().from('profiles').select(cols)).order('id'));
  let r = await read(`${COLS}, page_closed`, (q) => q.or('is_banned.eq.true,page_closed.eq.true'));
  if (isMissingColumn(r.error)) r = await read(COLS, (q) => q.eq('is_banned', true));
  if (r.error) throw r.error;
  return index(r.data || []);
}

// Never rejects: a failed read is logged and leaves the last answer in place.
function load() {
  const mine = (async () => {
    let next = null;
    try {
      next = await within(readClosed(), READ_MS);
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

/**
 * Every closed host. Never throws. ids and usernames (lower case) are Maps to the reason code;
 * pageClosed holds the ids whose own setting is Closed, suspended or not.
 */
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

/** 'HOST_SUSPENDED', 'HOST_PAGE_CLOSED', or null for an open page. */
async function closedCode({ id, username } = {}) {
  const closed = await closedHosts();
  return closed.ids.get(id) || closed.usernames.get(lower(username)) || null;
}

const isHostPageClosed = async (who) => !!(await closedCode(who));

// 404 for a closed page, with the reason. no-store, so reopening shows at once.
function sendPageClosed(res, code, extra) {
  res.set?.('Cache-Control', 'no-store');
  return res.status(404).json({ message: PAGE_MESSAGE[code], code, ...extra });
}

/** Route guard for public GETs under a host's username. */
async function openHostPage(req, res, next) {
  const username = req.params.username || req.params.profileSlug;
  const code = await closedCode({ username });
  return code ? sendPageClosed(res, code) : next();
}

/** Pages a buyer may still open: find out who is asking only when the host is closed. */
const whenHostClosed = (identify) => async (req, res, next) => (
  (await isHostPageClosed({ username: req.params.username })) ? identify(req, res, next) : next());

/** For a new sale: answers 409 and returns true when the host is closed. */
async function refuseClosedSale(res, hostId) {
  const code = await closedCode({ id: hostId });
  if (!code) return false;
  res.status(409).json({ message: SALE_MESSAGE, code });
  return true;
}

// A profile was saved: use its new state from now on, and clear every cache that could still list it.
async function applyChange(rows) {
  const ids = new Set(rows.map((p) => p.id));
  known = index([...known.rows.filter((p) => !ids.has(p.id)), ...rows]);
  clear();
  bustPublicReadCaches();
  bustSitemapCache();
  require('./karma/karmaService').invalidate(); // lazy: karma reads closedHosts from here
  await Promise.all([responseCache.bust('explore:'), responseCache.bust('svcdir:')]);
}

/** Call after every write of is_banned, with the saved profile rows. Guests are ignored.
 *  Never throws: the change is already saved, so a cache fault must not fail the admin's action. */
async function suspensionChanged(rows) {
  try {
    const hosts = (rows || []).filter(isHost);
    const hostIds = hosts.filter((p) => p.is_banned === true).map((p) => p.id);
    // Their paying members are asked to cancel the payment. After the answer; missed = the hourly run sends it.
    if (hostIds.length) runInBackground('membership:host-suspended', () => require('./community/suspendedHostEmails').run({ hostIds }));
    if (hosts.length) await applyChange(hosts);
  } catch (e) {
    console.error('[hostPage] caches not cleared after a suspension change:', e.message);
  }
}

/** Close or reopen. { ok: true, page_closed } or { ok: false } before v3.279; other errors throw. */
async function setHostPageClosed(hostId, closed) {
  const { data, error } = await db().from('profiles')
    .update({ page_closed: closed, updated_at: new Date().toISOString() })
    .eq('id', hostId).select(`${COLS}, page_closed`).single();
  if (isMissingColumn(error)) return closed ? { ok: false } : { ok: true, page_closed: false };
  if (error) throw error;
  await applyChange([{ ...data, id: hostId, page_closed: closed }]);
  return { ok: true, page_closed: closed };
}

module.exports = {
  closedHosts, closedCode, isHostPageClosed, sendPageClosed, openHostPage, whenHostClosed, refuseClosedSale,
  setHostPageClosed, suspensionChanged, clear, isHost, SUSPENDED,
};
