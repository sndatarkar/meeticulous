// Community slot drops store each slot as a UTC instant; the booking page lists times
// as "HH:MM" wall-clock in the HOST's timezone. These two helpers bridge the gap.

// UTC ISO -> { year, month (0-based), day, time: "HH:MM" } on the host's wall clock.
export function slotPartsInTz(iso, tz) {
  const d = new Date(iso || NaN);
  if (Number.isNaN(d.getTime())) return null;
  // "sv" formats as "YYYY-MM-DD HH:MM:SS" — the same trick wallClockToUTC uses.
  const [date, clock] = d.toLocaleString('sv', { timeZone: tz || 'Asia/Kolkata', hour12: false }).split(' ');
  const [year, month, day] = date.split('-').map(Number);
  return { year, month: month - 1, day, time: clock.slice(0, 5) };
}

// Booking link for one slot tile.
export function slotHref(bookingUrl, iso) {
  if (!bookingUrl) return '#';
  return `${bookingUrl}${bookingUrl.includes('?') ? '&' : '?'}slot=${encodeURIComponent(iso)}`;
}

// "YYYY-MM-DD" + "HH:MM" on the host's wall clock -> UTC ISO (inverse of slotPartsInTz),
// so a slot picked on the service page can deep-link into the booking flow (?slot=).
export function wallClockToIso(dateStr, hhmm, tz) {
  const [year, month, day] = String(dateStr || '').split('-').map(Number);
  const [hour, minute] = String(hhmm || '').split(':').map(Number);
  if (![year, month, day, hour, minute].every(Number.isFinite)) return null;
  const fakeUTC = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
  const inTz = new Date(`${fakeUTC.toLocaleString('sv', { timeZone: tz || 'Asia/Kolkata' }).replace(' ', 'T')}Z`);
  return new Date(fakeUTC.getTime() + (fakeUTC.getTime() - inTz.getTime())).toISOString();
}
