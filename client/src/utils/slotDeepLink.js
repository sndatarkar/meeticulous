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
