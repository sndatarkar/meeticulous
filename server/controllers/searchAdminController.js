/**
 * searchAdminController.js — the search console at /admin/search.
 *
 * Shows every active service with its score and its place in Explore, explains any
 * search, and lets an admin hide or pin listings (v3.260). Hiding is not an account
 * ban: the listing's own page keeps working.
 *
 * The console reads the same catalogue and the same ranking code guests get
 * (exploreController.buildCatalog + exploreSearch.explain), so what it shows can
 * never disagree with the live page. It reads fresh instead of from the 120s cache,
 * and clears that cache after every change.
 */
'use strict';

const { supabaseAdmin } = require('../config/supabase');
const { safeError } = require('../utils/httpError');
const { audit } = require('../services/auditService');
const { explain, pinKey } = require('../lib/exploreSearch');
const { resolve } = require('../lib/exploreResolve');
const { everythingIn } = require('../lib/exploreRank');
const { trustItems, MAX_TRUST } = require('../lib/exploreTrust');
const { OPEN_TYPES } = require('../lib/exploreTypes');
const { breakdown } = require('../lib/scoreBreakdown');
const { buildCatalog, loadLists, bustCatalog, liveRanker, controlRows } = require('./exploreController');
const { loadTeamHosts } = require('../services/searchControls');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY = 864e5;
const MAX_PIN_DAYS = 90;
const LIST_CAP = 2000; // same ceiling as the Explore catalogue

const bad = (res, message) => res.status(400).json({ message });
const must = ({ data, error }) => { if (error) throw error; return data; };

const SERVICE_COLUMNS = `id, host_id, slug, title, is_active, thumbnail_url,
  profiles!services_host_id_fkey(name, username, role, is_verified, is_banned),
  service_scores(quality_score, effective_score, score_components, computed_at)`;

// Why a listing that is not hidden still cannot be found. Same rules as
// exploreController.baseQuery, in words.
function blockedReason(row) {
  const h = row.profiles || {};
  if (!row.is_active) return 'Listing is switched off';
  if (h.is_banned) return 'Host is banned';
  if (h.role !== 'host') return 'Owner is not a host';
  if (!h.is_verified) return 'Host is not verified';
  if (!h.username) return 'Host has no username';
  return null;
}

function toListing(row, { hidden, pins, places, team }) {
  const score = (Array.isArray(row.service_scores) ? row.service_scores[0] : row.service_scores) || null;
  const own = hidden.get(`service:${row.id}`);
  const viaHost = hidden.get(`host:${row.host_id}`);
  const blocked = blockedReason(row);
  return {
    id: row.id,
    title: row.title || '',
    url: row.profiles?.username && row.slug ? `/${row.profiles.username}/${row.slug}` : null,
    host: { id: row.host_id, name: row.profiles?.name || '', username: row.profiles?.username || '' },
    score: score ? Number(score.effective_score) || 0 : null,
    place: places.get(row.id) || null, // place when browsing Explore with no search
    state: own || viaHost ? 'hidden' : blocked ? 'blocked' : 'live',
    blocked,
    hidden: own || viaHost || null, // { id, item_type, reason, … } — host rows hide all their listings
    team: team ? team.has(row.host_id) : null, // our own listing: cannot be a team pick. null = could not tell
    pins: pins.filter((p) => p.service_id === row.id),
  };
}

async function loadControls() {
  const [hiddenRes, pinRes, team] = await Promise.all([
    supabaseAdmin.from('search_hidden').select('*').order('created_at', { ascending: false }),
    supabaseAdmin.from('search_pins').select('*').gt('ends_at', new Date().toISOString()).order('ends_at'),
    loadTeamHosts().catch(() => null),
  ]);
  const hidden = controlRows(hiddenRes);
  return { hiddenRows: hidden, hidden: new Map(hidden.map((r) => [`${r.item_type}:${r.item_id}`, r])), pins: controlRows(pinRes), team };
}

const browsePlaces = (catalog, ranker) => new Map(explain(catalog, { ranker }).rows.map((r, i) => [r.card.id, i + 1]));

// GET /admin/search/listings
const listListings = async (req, res) => {
  try {
    const [rows, controls, catalog, ranker] = await Promise.all([
      supabaseAdmin.from('services').select(SERVICE_COLUMNS).eq('is_active', true).limit(LIST_CAP).then(must),
      loadControls(),
      buildCatalog(),
      liveRanker(),
    ]);
    const ctx = { ...controls, places: browsePlaces(catalog, ranker) };
    const listings = (rows || []).map((r) => toListing(r, ctx))
      .sort((a, b) => (a.place || Infinity) - (b.place || Infinity) || (b.score || 0) - (a.score || 0));
    res.json({ listings });
  } catch (error) { safeError(res, error); }
};

// GET /admin/search/listings/:id — every point, and who changed what.
const getListing = async (req, res) => {
  try {
    const { id } = req.params;
    if (!UUID.test(id)) return bad(res, 'Invalid listing');
    const row = must(await supabaseAdmin.from('services').select(SERVICE_COLUMNS).eq('id', id).maybeSingle());
    if (!row) return res.status(404).json({ message: 'Listing not found' });
    const [controls, catalog, ranker, history] = await Promise.all([
      loadControls(),
      buildCatalog(),
      liveRanker(),
      supabaseAdmin.from('admin_audit_logs').select('id, action, admin_email, after, created_at')
        .like('action', 'search.%').in('resource_id', [id, row.host_id])
        .order('created_at', { ascending: false }).limit(20).then(must),
    ]);
    const score = (Array.isArray(row.service_scores) ? row.service_scores[0] : row.service_scores) || null;
    const trust = catalog.find((e) => e.card.id === id)?.trust || null;
    res.json({
      listing: toListing(row, { ...controls, places: browsePlaces(catalog, ranker) }),
      score: score && {
        quality: Number(score.quality_score) || 0,
        effective: Number(score.effective_score) || 0,
        computed_at: score.computed_at,
        ...breakdown(score.score_components),
      },
      // Points in the new ranking. Null when guests cannot find the listing at all.
      trust: trust && { points: trust.points, max: MAX_TRUST, live: ranker === 'v2', items: trustItems(trust) },
      history: history || [],
    });
  } catch (error) { safeError(res, error); }
};

// One search in one ranking, with words like "free" read as filters exactly as for a guest.
function orderFor(ranker, lists, options) {
  const catalog = lists.services;
  const everything = everythingIn(lists);
  const { controls: { category, service, price, q } } =
    resolve(lists, { ...options, type: 'services', ranker }, OPEN_TYPES);
  return { ...explain(catalog, { ...options, q, category, service, price, ranker, everything }), price, category };
}

// GET /admin/search/try?q=&city=&mode=&price=&ranker=old|new — the order a guest would
// get, explained, next to the place each listing has in the other ranking. Without
// `ranker`: the one guests get now. Never logged as a guest search.
const trySearch = async (req, res) => {
  try {
    const text = (v, max) => String(v || '').trim().slice(0, max);
    const options = { q: text(req.query.q, 80), city: text(req.query.city, 60), mode: text(req.query.mode, 10), price: text(req.query.price, 12) };
    // Words are judged on every page, as for a guest. Services are read fresh, so a
    // change made here shows at once.
    const [services, { lists: cached }, live] = await Promise.all([buildCatalog(), loadLists(), liveRanker()]);
    const lists = { ...cached, services };
    const shown = { old: '', new: 'v2' }[req.query.ranker] ?? live;
    const other = shown ? '' : 'v2';
    const found = orderFor(shown, lists, options);
    const places = new Map(orderFor(other, lists, options).rows.map((r, i) => [r.card.id, i + 1]));
    res.json({
      ranker: shown ? 'new' : 'old', live: live ? 'new' : 'old',
      match: found.match, corrected: found.corrected, parsed: found.parsed,
      applied: { ...found.applied, price: found.price || '', category: found.category || '' }, total: found.rows.length,
      results: found.rows.slice(0, 24).map((r, i) => ({
        place: i + 1, otherPlace: places.get(r.card.id) || null,
        id: r.card.id, title: r.card.title, hostName: r.card.hostName, url: r.card.url,
        hits: r.hits, matchStrength: r.mult, score: r.eff, total: r.final, pinned: r.pinned,
      })),
    });
  } catch (error) { safeError(res, error); }
};

// GET /admin/search/hidden
const listHidden = async (req, res) => {
  try {
    const { hiddenRows } = await loadControls();
    const idsOf = (type) => hiddenRows.filter((r) => r.item_type === type).map((r) => r.item_id);
    const [services, hosts] = await Promise.all([
      idsOf('service').length ? supabaseAdmin.from('services').select('id, title').in('id', idsOf('service')).then(must) : [],
      idsOf('host').length ? supabaseAdmin.from('profiles').select('id, name, username').in('id', idsOf('host')).then(must) : [],
    ]);
    const names = new Map([
      ...(services || []).map((x) => [`service:${x.id}`, x.title]),
      ...(hosts || []).map((x) => [`host:${x.id}`, x.name || x.username]),
    ]);
    res.json({ hidden: hiddenRows.map((r) => ({ ...r, name: names.get(`${r.item_type}:${r.item_id}`) || 'Deleted item' })) });
  } catch (error) { safeError(res, error); }
};

// POST /admin/search/hidden { item_type, item_id, reason }
const hide = async (req, res) => {
  try {
    const { item_type, item_id } = req.body || {};
    const reason = String(req.body?.reason || '').trim();
    if (!['service', 'host'].includes(item_type)) return bad(res, 'Choose a listing or a host');
    if (!UUID.test(item_id || '')) return bad(res, 'Invalid item');
    if (reason.length < 3 || reason.length > 300) return bad(res, 'Give a reason of 3 to 300 characters');

    const table = item_type === 'service' ? 'services' : 'profiles';
    const exists = must(await supabaseAdmin.from(table).select('id').eq('id', item_id).maybeSingle());
    if (!exists) return res.status(404).json({ message: 'That item no longer exists' });

    const { data, error } = await supabaseAdmin.from('search_hidden')
      .insert({ item_type, item_id, reason, created_by_email: req.admin?.email || null }).select().single();
    if (error?.code === '23505') return res.status(409).json({ message: 'Already hidden from search' });
    if (error) throw error;
    await bustCatalog();
    await audit(req, { action: 'search.hide', resource_type: item_type, resource_id: item_id, after: { reason } });
    res.status(201).json({ hidden: data });
  } catch (error) { safeError(res, error); }
};

// DELETE /admin/search/hidden/:id
const unhide = async (req, res) => {
  try {
    if (!UUID.test(req.params.id)) return bad(res, 'Invalid item');
    const row = must(await supabaseAdmin.from('search_hidden').delete().eq('id', req.params.id).select().maybeSingle());
    if (!row) return res.status(404).json({ message: 'Already back in search' });
    await bustCatalog();
    await audit(req, { action: 'search.unhide', resource_type: row.item_type, resource_id: row.item_id, before: { reason: row.reason } });
    res.json({ ok: true });
  } catch (error) { safeError(res, error); }
};

// GET /admin/search/pins — running and scheduled.
const listPins = async (req, res) => {
  try {
    const { pins } = await loadControls();
    const ids = [...new Set(pins.map((p) => p.service_id))];
    const services = ids.length ? must(await supabaseAdmin.from('services').select('id, title').in('id', ids)) : [];
    const titles = new Map((services || []).map((s) => [s.id, s.title]));
    res.json({ pins: pins.map((p) => ({ ...p, title: titles.get(p.service_id) || '' })) });
  } catch (error) { safeError(res, error); }
};

// POST /admin/search/pins { service_id, query, position, days }
const createPin = async (req, res) => {
  try {
    const { service_id } = req.body || {};
    const typed = String(req.body?.query || '').trim().slice(0, 80);
    const position = Number(req.body?.position);
    const days = Number(req.body?.days ?? 30);
    if (!UUID.test(service_id || '')) return bad(res, 'Invalid listing');
    if (![1, 2, 3].includes(position)) return bad(res, 'Choose place 1, 2 or 3');
    if (!Number.isInteger(days) || days < 1 || days > MAX_PIN_DAYS) return bad(res, `Choose 1 to ${MAX_PIN_DAYS} days`);
    const query = pinKey(typed);
    if (typed && !query) return bad(res, 'Pin a topic, such as "resume". A city or a filler word alone cannot be pinned.');

    // A pin on a listing guests cannot find would silently do nothing.
    const [catalog, owner, team] = await Promise.all([
      buildCatalog(),
      supabaseAdmin.from('services').select('host_id').eq('id', service_id).maybeSingle().then(must),
      loadTeamHosts(), // throws when it cannot tell: no pick is better than one of our own
    ]);
    if (!catalog.some((e) => e.card.id === service_id)) {
      return res.status(409).json({ message: 'Guests cannot find this listing in search, so it cannot be pinned' });
    }
    if (!owner || team.has(owner.host_id)) {
      return res.status(409).json({ message: 'This listing belongs to our own team, so it cannot be a team pick' });
    }

    const now = Date.now();
    const { data, error } = await supabaseAdmin.from('search_pins').insert({
      service_id, query, position,
      starts_at: new Date(now).toISOString(), ends_at: new Date(now + days * DAY).toISOString(),
      created_by_email: req.admin?.email || null,
    }).select().single();
    if (error?.code === '23P01') {
      const message = /one_per_service/.test(`${error.message} ${error.details || ''}`)
        ? 'This listing is already pinned for that search'
        : `Place ${position} is already taken for that search`;
      return res.status(409).json({ message });
    }
    if (error) throw error;
    await bustCatalog();
    await audit(req, { action: 'search.pin', resource_type: 'service', resource_id: service_id, after: { query, position, ends_at: data.ends_at } });
    res.status(201).json({ pin: data });
  } catch (error) { safeError(res, error); }
};

// DELETE /admin/search/pins/:id
const deletePin = async (req, res) => {
  try {
    if (!UUID.test(req.params.id)) return bad(res, 'Invalid pin');
    const row = must(await supabaseAdmin.from('search_pins').delete().eq('id', req.params.id).select().maybeSingle());
    if (!row) return res.status(404).json({ message: 'Pin already removed' });
    await bustCatalog();
    await audit(req, { action: 'search.unpin', resource_type: 'service', resource_id: row.service_id, before: { query: row.query, position: row.position } });
    res.json({ ok: true });
  } catch (error) { safeError(res, error); }
};

module.exports = { listListings, getListing, trySearch, listHidden, hide, unhide, listPins, createPin, deletePin };
