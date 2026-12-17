/**
 * searchViewController.js — what guests see and open on the Explore results pages
 * (v3.264), and the numbers the search console shows from it.
 */
'use strict';

const { supabaseAdmin } = require('../config/supabase');
const { safeError } = require('../utils/httpError');
const { cleanView, isBot } = require('../lib/searchView');

// Before the migration: no function to call. Tracking is dropped, the console says so.
const NOT_READY = new Set(['42883', '42P01', 'PGRST202', 'PGRST205']);
const PERIODS = [7, 30, 90];

// POST /api/explore/view — sendBeacon target. Always 204: the guest never waits for it,
// and a caller learns nothing about what was kept.
const logView = async (req, res) => {
  res.status(204).end();
  try {
    if (isBot(req.headers['user-agent'])) return;
    const view = cleanView(req.body);
    if (!view) return;
    const { error } = await supabaseAdmin.rpc('log_search_view', { v: view });
    if (error && !NOT_READY.has(error.code)) console.warn('[explore.view]', error.message);
  } catch (err) { console.warn('[explore.view]', err?.message || err); }
};

const NAMES = {
  services: ['services', 'title', 'id'], products: ['products', 'title', 'id'],
  courses: ['courses', 'title', 'id'], hosts: ['profiles', 'name', 'username'],
};

// GET /api/admin/search/report?days=7|30|90
const getReport = async (req, res) => {
  try {
    const days = PERIODS.includes(Number(req.query.days)) ? Number(req.query.days) : 30;
    const { data, error } = await supabaseAdmin.rpc('search_report', { p_days: days });
    if (error && NOT_READY.has(error.code)) return res.json({ period: days, ready: false });
    if (error) throw error;

    // Names for the 50 most seen items. An ID that matches nothing was made up or deleted.
    const top = [...(data.items || [])].sort((a, b) => b.seen - a.seen).slice(0, 50);
    const names = new Map();
    await Promise.all(Object.entries(NAMES).map(async ([type, [table, label, key]]) => {
      const ids = top.filter((i) => i.type === type).map((i) => i.id)
        .filter((id) => key !== 'id' || /^[0-9a-f-]{36}$/i.test(id));
      if (!ids.length) return;
      const found = await supabaseAdmin.from(table).select(`${key}, ${label}`).in(key, ids);
      if (found.error) throw found.error;
      for (const row of found.data || []) names.set(`${type}:${row[key]}`, row[label]);
    }));
    const { items: _all, ...rest } = data; // eslint-disable-line no-unused-vars
    return res.json({
      period: days, ready: true, ...rest, // rest.days is the day-by-day list
      items: top.filter((i) => names.has(`${i.type}:${i.id}`)).map((i) => ({ ...i, name: names.get(`${i.type}:${i.id}`) })),
    });
  } catch (error) { return safeError(res, error); }
};

module.exports = { logView, getReport };
