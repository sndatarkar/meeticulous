'use strict';

// Live-support window: when a human is on chat. Outside it, escalation still works
// but becomes a logged ticket (no admin ring) with an honest "we'll reply when we're
// back" message — Bolt stays available 24/7 regardless.
//
// ponytail: constants (env-overridable), not a DB/admin-config table yet. If the
// team wants to edit hours from the admin console later, move OPEN_* into
// platform_settings and read them here — the callers won't change.

const START_HOUR = Number(process.env.SUPPORT_HOURS_START || 10); // 10am IST
const END_HOUR   = Number(process.env.SUPPORT_HOURS_END   || 18); // 6pm IST (exclusive)
const OPEN_DAYS  = (process.env.SUPPORT_HOURS_DAYS || '1,2,3,4,5') // Mon–Fri
  .split(',').map((s) => Number(s.trim())).filter((n) => !Number.isNaN(n));

const LABEL = process.env.SUPPORT_HOURS_LABEL || 'Mon–Fri, 10am–6pm IST';

// IST wall-clock = UTC + 5:30. Shift the instant by 330 min, then read UTC fields.
function istNow(now = new Date()) {
  return new Date(now.getTime() + 330 * 60000);
}

// Admin-editable holidays (support_holidays). In-memory set of IST 'YYYY-MM-DD' keys;
// empty until loaded, which is exactly the pre-holiday behaviour. Callers stay sync.
let holidays = new Set();
let loaded = false;
const dayKey = (t) => new Date(t).toISOString().slice(0, 10); // t is an IST-shifted ms value

function setHolidays(dates) { holidays = new Set(dates); }
function holidaysLoaded() { return loaded; }
function isHoliday(now = new Date()) { return holidays.has(dayKey(istNow(now))); }

async function refreshHolidays() {
  try {
    const { supabaseAdmin } = require('../config/supabase'); // lazy: tests load this file without env
    const { data, error } = await supabaseAdmin.from('support_holidays').select('date, label').order('date');
    if (error) throw error;
    setHolidays((data || []).map((r) => String(r.date).slice(0, 10)));
    loaded = true;
  } catch (e) {
    console.error('support holidays refresh failed:', e.code || e.message);
  }
}

function isOpen(now = new Date()) {
  const i = istNow(now);
  if (holidays.has(dayKey(i))) return false;
  return OPEN_DAYS.includes(i.getUTCDay()) && i.getUTCHours() >= START_HOUR && i.getUTCHours() < END_HOUR;
}

const HOUR_MS = 3600000;
const BUSINESS_DAY_MIN = (END_HOUR - START_HOUR) * 60;

// Minutes of the support window between two instants. Walks one IST day at a time,
// clipping each open day to START_HOUR..END_HOUR. Holidays add 0, same as isOpen.
function businessMinutesBetween(from, to) {
  const end = istNow(to).getTime();
  let t = istNow(from).getTime();
  let ms = 0;
  while (t < end) {
    const d = new Date(t);
    const dayStart = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    if (OPEN_DAYS.includes(d.getUTCDay()) && !holidays.has(dayKey(t))) {
      ms += Math.max(0, Math.min(end, dayStart + END_HOUR * HOUR_MS) - Math.max(t, dayStart + START_HOUR * HOUR_MS));
    }
    t = dayStart + 24 * HOUR_MS;
  }
  return ms / 60000;
}

// The next instant live support is open: `now` itself when open, else the next open
// day's START_HOUR (IST), skipping weekends and holidays.
function nextOpen(now = new Date()) {
  if (isOpen(now)) return new Date(now.getTime());
  const i = istNow(now);
  let day = Date.UTC(i.getUTCFullYear(), i.getUTCMonth(), i.getUTCDate());
  if (i.getUTCHours() >= START_HOUR) day += 24 * HOUR_MS; // today's window is over
  for (let n = 0; n < 31 && (!OPEN_DAYS.includes(new Date(day).getUTCDay()) || holidays.has(dayKey(day))); n++) day += 24 * HOUR_MS;
  return new Date(day + START_HOUR * HOUR_MS - 330 * 60000);
}

// START_HOUR (IST) on the nth working day after today: n = 3 from a Thursday is the
// Tuesday after, unless a holiday falls in between. Same days as the support window.
function workingDayAfter(n, now = new Date()) {
  const i = istNow(now);
  let day = Date.UTC(i.getUTCFullYear(), i.getUTCMonth(), i.getUTCDate());
  for (let left = n, guard = 0; left > 0 && guard < 400; guard++) {
    day += 24 * HOUR_MS;
    if (OPEN_DAYS.includes(new Date(day).getUTCDay()) && !holidays.has(dayKey(day))) left--;
  }
  return new Date(day + START_HOUR * HOUR_MS - 330 * 60000);
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// "Monday, 10am IST" — formatted in IST on the server and shown verbatim, so every
// host sees the same promise whatever their device timezone.
function nextOpenLabel(now = new Date()) {
  const i = istNow(nextOpen(now));
  const h = i.getUTCHours();
  const hr = `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`;
  return `${WEEKDAYS[i.getUTCDay()]}, ${hr} IST`;
}

// The first-reply promise shown to a waiting host. Keep in step with the P1 target
// in services/supportSlaNudge.js (LEVELS[1]) — the alarm and the promise must match.
const REPLY_TARGET_LABEL = '2 business hours';

module.exports = { setHolidays, refreshHolidays, holidaysLoaded, isHoliday, isOpen, LABEL, BUSINESS_DAY_MIN, businessMinutesBetween, nextOpen, nextOpenLabel, workingDayAfter, REPLY_TARGET_LABEL };
