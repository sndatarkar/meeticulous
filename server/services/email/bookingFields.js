/**
 * bookingFields.js — the extra placeholders the new booking designs use, worked out from
 * what both booking paths already have (bookingController.bookingEmailData for free and
 * lifecycle mail, services/bookingConfirmation for paid). Additive: no existing key changes.
 *
 * A value that isn't known is '' so its row can be left out, never a guess.
 */
'use strict';

const firstWord = (s) => String(s || '').trim().split(/\s+/)[0] || '';

const durationLabel = (min) => {
  const n = Math.round(Number(min));
  if (!(n > 0)) return '';
  if (n < 60) return `${n} min`;
  const h = Math.floor(n / 60);
  return `${h} hr${n % 60 ? ` ${n % 60} min` : ''}`;
};

/**
 * @param {object} b { scheduledAt, tz, durationMin, hostName, guestName, online, meetLink, hostLocation }
 */
const bookingFields = ({ scheduledAt, tz = 'Asia/Kolkata', durationMin, hostName, guestName, online, meetLink, hostLocation }) => {
  const d = new Date(scheduledAt);
  const part = (opts) => (Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-IN', { timeZone: tz, ...opts }));
  return {
    host_name: hostName || 'Host',
    host_first_name: firstWord(hostName) || 'there',
    guest_name: guestName || 'Guest',
    guest_first_name: firstWord(guestName) || 'there',
    day_of_week: part({ weekday: 'short' }),
    day_number: part({ day: 'numeric' }),
    month_label: part({ month: 'short' }),
    duration: durationLabel(durationMin),
    // `location` keeps carrying the raw Meet link for today's templates; the new ones show
    // the venue in words and put the link behind a "Join" button.
    // Callers that pass no venue at all (cancel, complete, reschedule) get ''.
    venue: online ? (meetLink ? 'Google Meet' : 'Online') : (hostLocation || (online === false ? 'In person' : '')),
    meeting_url: online ? (meetLink || '') : '',
  };
};

module.exports = { bookingFields, durationLabel };
