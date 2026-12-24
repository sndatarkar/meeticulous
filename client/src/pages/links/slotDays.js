import { slotPartsInTz, wallClockToIso } from '../../utils/slotDeepLink';

export const TZ = 'Asia/Kolkata';
const MAX_CELLS = 6;

// Today and tomorrow on the host's calendar, whatever timezone the visitor is in.
export function twoDays(now = Date.now()) {
  return ['Today', 'Tomorrow'].map((label, i) => {
    const d = new Date(now + i * 864e5); // India has no daylight saving, so +24h is always the next day
    return {
      label,
      dateStr: d.toLocaleDateString('sv', { timeZone: TZ }),
      sub: d.toLocaleDateString('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric' }),
    };
  });
}

export const clock = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

// `open` = ["HH:MM"] from /bookings/available-slots, `booked` = rows from /bookings/slots.
// Six cells at most, starting near the first open time, so a full morning can't hide a free afternoon.
export function buildCells({ open = [], booked = [], dateStr, now = Date.now() }) {
  const byTime = new Map();
  booked.forEach((row) => {
    const time = slotPartsInTz(row?.scheduled_at, TZ)?.time;
    if (time && new Date(row.scheduled_at).getTime() > now) byTime.set(time, { time, open: false });
  });
  open.forEach((time) => byTime.set(time, { time, open: true, iso: wallClockToIso(dateStr, time, TZ) }));
  const all = [...byTime.values()].sort((a, b) => a.time.localeCompare(b.time));
  const firstOpen = all.findIndex((c) => c.open);
  const start = Math.max(0, Math.min(firstOpen - 1, all.length - MAX_CELLS));
  return { cells: all.slice(start, start + MAX_CELLS), openCount: open.length };
}
