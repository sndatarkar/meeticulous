'use strict';
// nextAvailable: the first day a host can be booked, for Explore's host cards. Uses the
// same slot rules guests book with (availabilityService.computeSlots), host calendar included.
//
// It may ask Google, so it is worked out only when a card needs it, a few hosts at a time,
// and kept for a while. A day we could not check against the host's own calendar is not
// promised: the card then simply says nothing.
const { supabaseAdmin } = require('../config/supabase');
const availabilityService = require('./availabilityService');
const profileSecrets = require('../utils/profileSecrets');
const responseCache = require('./responseCache');

const KEEP_MS = 15 * 60 * 1000;
const DAYS_AHEAD = 21;
const DAY_MS = 864e5;
const dayIn = (tz, at) => new Date(at).toLocaleDateString('en-CA', { timeZone: tz }); // YYYY-MM-DD

// → { date: 'YYYY-MM-DD', timezone } or { date: null }
async function findNext(hostId, now = Date.now()) {
  const [services, host, availability] = await Promise.all([
    supabaseAdmin.from('services').select('id, duration, grace_period_minutes').eq('host_id', hostId).eq('is_active', true),
    supabaseAdmin.from('profiles').select('id, google_calendar_connected').eq('id', hostId).single(),
    supabaseAdmin.from('availability').select('*').eq('host_id', hostId).maybeSingle(),
  ]);
  if (services.error || host.error || !host.data || !services.data?.length) return { date: null };
  await profileSecrets.attachGoogleTokens(host.data);
  // The shortest session has the most places it can go: if it does not fit, none does.
  const service = [...services.data].sort((a, b) => (a.duration || 30) - (b.duration || 30))[0];
  const timezone = availability.data?.timezone || 'Asia/Kolkata';
  for (let i = 0; i < DAYS_AHEAD; i++) {
    const date = dayIn(timezone, now + i * DAY_MS);
    const day = await availabilityService.computeSlots({ host: host.data, service, availability: availability.data, dateStr: date, now: new Date(now) });
    if (day.calendarUnverified) return { date: null };
    if (day.slots.length) return { date, timezone };
  }
  return { date: null };
}

// Never throws: a card without a day is still a card.
async function nextFor(hostId) {
  try {
    return await responseCache.getOrSet(`explore:next:${hostId}`, KEEP_MS, () => findNext(hostId));
  } catch (err) {
    console.error('[nextAvailable]', err.message);
    return { date: null };
  }
}

module.exports = { findNext, nextFor };
