'use strict';

/**
 * proTaste.js — the 14-day "Pro taste" for free (Starter) hosts (60 days for
 * hosts grandfathered in: first booking before GRANDFATHER_CUTOFF).
 *
 * A free host gets one Pro perk — WhatsApp booking reminders (pricing v2 §4 item
 * 8: reschedule alerts are strictly paid now) — for tasteDaysFor() days counted from their
 * FIRST CONFIRMED BOOKING (not signup:
 * most hosts take weeks to land a booking, and a taste spent with no guests is a
 * taste never felt). After that those perks are Pro-only; paid/comped plans always
 * have them. A host with no booking yet hasn't started their taste, so it reads as
 * active (there is nothing to remind about anyway).
 *
 * Fail-open: a DB error reads as "no first booking yet" → active, so a blip never
 * downgrades a host's reminders. No migration — the anchor is derived from bookings.
 */

const { supabaseAdmin } = require('../config/supabase');
const planService = require('./planService');

// Founder decision 2026-12-20: new hosts get 14 days (a short trial with a deadline
// converts better). A host whose first booking is BEFORE the cutover keeps the 60
// days they were promised — never shorten a trial already given. Cutover 1 Jan 2027 00:00 IST: the release reaches prod
// before then and the live DB is reset that day, so no promised 60-day trial is ever shortened.
const TASTE_DAYS = 14;
const GRANDFATHERED_TASTE_DAYS = 60;
const GRANDFATHER_CUTOFF = Date.parse('2027-01-01T00:00:00+05:30');
const DAY_MS = 86400000;

// First booking never changes once it exists, so a found anchor is cached for the
// process lifetime; "none yet" is re-checked after NONE_TTL_MS.
// ponytail: per-process Map, unbounded by host count — fine until ~100k hosts.
const NONE_TTL_MS = 10 * 60 * 1000;
const _cache = new Map(); // hostId -> { at, value: ISO string | null }

/** created_at of the host's first booking that got past an unpaid hold (not `pending`,
 *  and not an unpaid hold the stale-hold reaper cancelled), or null. A cancelled first booking still started the taste: cancelling it
 *  must not restart the trial (audit F23). */
async function firstBookingAt(hostId) {
  if (!hostId) return null;
  const hit = _cache.get(hostId);
  if (hit && (hit.value || Date.now() - hit.at < NONE_TTL_MS)) return hit.value;
  let value = null;
  try {
    const { data } = await supabaseAdmin
      .from('bookings').select('created_at')
      .eq('host_id', hostId).neq('status', 'pending').neq('payment_status', 'unpaid')
      .order('created_at', { ascending: true }).limit(1);
    value = data?.[0]?.created_at || null;
  } catch (_) { /* fail-open: treated as not started */ }
  _cache.set(hostId, { at: Date.now(), value });
  return value;
}

/** Pure: length of the taste for a host whose first booking was at firstAt. */
function tasteDaysFor(firstAt) {
  return firstAt && new Date(firstAt).getTime() < GRANDFATHER_CUTOFF ? GRANDFATHERED_TASTE_DAYS : TASTE_DAYS;
}

/** Pure: when the taste ends for a given first-booking time (null if not started). */
function tasteEndsAt(firstAt) {
  if (!firstAt) return null;
  return new Date(new Date(firstAt).getTime() + tasteDaysFor(firstAt) * DAY_MS);
}

/** Pure: does this host get the taste perks right now? */
function tasteActiveSync(host, firstAt, now = Date.now()) {
  if (!planService.isFreeSlug(planService.resolveVendorPlan(host))) return true; // paid / comped
  const ends = tasteEndsAt(firstAt);
  return !ends || now < ends.getTime();
}

/** Async: WhatsApp reminders allowed for this host? */
async function tasteActive(host, hostId = host?.id) {
  // Some booking joins select only contact columns. Without `plan` a Pro host
  // would read as free, so load it rather than guess. Error → keep perks (fail-open).
  if (host?.plan === undefined && hostId) {
    try {
      const { data } = await supabaseAdmin
        .from('profiles').select('plan, plan_expires_at').eq('id', hostId).maybeSingle();
      if (!data) return true;
      host = { ...host, ...data };
    } catch (_) { return true; }
  }
  if (!planService.isFreeSlug(planService.resolveVendorPlan(host))) return true;
  return tasteActiveSync(host, await firstBookingAt(hostId));
}

/** Days left in the taste (0 when over, null when not started). */
function daysLeft(firstAt, now = Date.now()) {
  const ends = tasteEndsAt(firstAt);
  if (!ends) return null;
  return Math.max(0, Math.ceil((ends.getTime() - now) / DAY_MS));
}

const clearCache = () => _cache.clear();

module.exports = { TASTE_DAYS, tasteDaysFor, firstBookingAt, tasteEndsAt, tasteActiveSync, tasteActive, daysLeft, clearCache };
