/**
 * tests/unit/whatsappRemindersGrace.test.js
 *
 * WhatsApp booking reminders + reschedule alerts are Pro perks. Free (Starter)
 * hosts get them for a 60-day "Pro taste" counted from their FIRST confirmed
 * booking (services/proTaste.js). Paid plans always keep them.
 */
const mockBookings = { rows: [] };
const mockProfile = { row: null };
jest.mock('../../config/supabase', () => {
  const chain = (table) => {
    const q = {
      select: () => q, eq: () => q, in: () => q, neq: () => q, order: () => q,
      limit: async () => ({ data: table === 'bookings' ? mockBookings.rows : [] }),
      maybeSingle: async () => ({ data: mockProfile.row }),
    };
    return q;
  };
  return { supabaseAdmin: { from: jest.fn((t) => chain(t)) } };
});
jest.mock('../../services/notificationEngine', () => ({ send: jest.fn() }));
jest.mock('../../utils/inAppNotify', () => ({ inAppNotify: jest.fn() }));

const proTaste = require('../../services/proTaste');
const { whatsappRemindersAllowed, rescheduleAlertsAllowed } = require('../../controllers/bookingController');

const NOW = Date.parse('2027-03-01T00:00:00+05:30');
let nowSpy;
beforeEach(() => {
  nowSpy = jest.spyOn(Date, 'now').mockReturnValue(NOW);
  proTaste.clearCache();
  mockBookings.rows = [];
  mockProfile.row = null;
});
afterEach(() => nowSpy.mockRestore());

describe('proTaste pure helpers', () => {
  test('first booking before the 21 Dec 2026 IST cutover → 60-day taste (grandfathered)', () => {
    expect(proTaste.tasteDaysFor('2026-12-20T18:29:59Z')).toBe(60);
    expect(proTaste.tasteEndsAt('2026-12-01T00:00:00Z').toISOString()).toBe('2027-01-30T00:00:00.000Z');
    expect(proTaste.tasteEndsAt(null)).toBeNull();
  });
  test('first booking on/after the cutover → 14-day taste', () => {
    expect(proTaste.tasteDaysFor('2026-12-20T18:30:00Z')).toBe(14);
    expect(proTaste.TASTE_DAYS).toBe(14);
    expect(proTaste.tasteEndsAt('2027-01-01T00:00:00Z').toISOString()).toBe('2027-01-15T00:00:00.000Z');
  });
  test('daysLeft counts down per host length and floors at 0', () => {
    const old = '2026-12-01T00:00:00Z';
    expect(proTaste.daysLeft(old, Date.parse(old) + 55 * 86400000)).toBe(5);
    expect(proTaste.daysLeft(old, Date.parse(old) + 90 * 86400000)).toBe(0);
    const fresh = '2027-02-01T00:00:00Z';
    expect(proTaste.daysLeft(fresh, Date.parse(fresh) + 4 * 86400000)).toBe(10);
    expect(proTaste.daysLeft(fresh, Date.parse(fresh) + 20 * 86400000)).toBe(0);
    expect(proTaste.daysLeft(null, NOW)).toBeNull();
  });
});

describe('whatsappRemindersAllowed (Pro taste from first booking)', () => {
  test('paid plan → always WhatsApp', async () => {
    mockBookings.rows = [{ created_at: '2020-01-01' }];
    expect(await whatsappRemindersAllowed({ plan: 'premium' }, 'h1')).toBe(true);
    expect(await whatsappRemindersAllowed({ plan: 'creator' }, 'h1')).toBe(true);
  });

  test('free host with no booking yet → taste not started → WhatsApp', async () => {
    expect(await whatsappRemindersAllowed({ plan: 'free' }, 'h1')).toBe(true);
  });

  test('free host inside 14 days of a post-cutover first booking → WhatsApp', async () => {
    mockBookings.rows = [{ created_at: '2027-02-20T00:00:00+05:30' }];
    expect(await whatsappRemindersAllowed({ plan: 'free' }, 'h1')).toBe(true);
  });

  test('free host past 14 days of a post-cutover first booking → email fallback', async () => {
    mockBookings.rows = [{ created_at: '2027-02-10T00:00:00+05:30' }];
    expect(await whatsappRemindersAllowed({ plan: 'free' }, 'h1')).toBe(false);
  });

  test('grandfathered host: the same age that ended a new host\'s taste is still inside 60 days', () => {
    const at = '2026-12-20T00:00:00+05:30'; // 71 days before NOW: past 60, so over
    expect(proTaste.tasteActiveSync({ plan: 'free' }, at, Date.parse('2027-02-10T00:00:00+05:30'))).toBe(true); // day 52
    expect(proTaste.tasteActiveSync({ plan: 'free' }, at, NOW)).toBe(false); // day 71
  });

  test('host row without plan column → plan is loaded, Pro keeps WhatsApp', async () => {
    mockBookings.rows = [{ created_at: '2026-11-01T00:00:00+05:30' }];
    mockProfile.row = { plan: 'premium', plan_expires_at: null };
    expect(await whatsappRemindersAllowed({ name: 'x' }, 'h1')).toBe(true);
  });
});

// Pricing v2 §4 item 8: reschedule alerts are strictly paid — the 60-day taste
// covers WhatsApp reminders only.
describe('rescheduleAlertsAllowed', () => {
  test('free host → no alerts, inside or past the taste', async () => {
    mockBookings.rows = [{ created_at: '2026-11-01T00:00:00+05:30' }];
    expect(await rescheduleAlertsAllowed({ plan: 'free' }, 'h1')).toBe(false);
    proTaste.clearCache();
    mockBookings.rows = [{ created_at: '2027-02-20T00:00:00+05:30' }];
    expect(await rescheduleAlertsAllowed({ plan: 'free' }, 'h1')).toBe(false);
  });
  test('Pro host → alerts', async () => {
    expect(await rescheduleAlertsAllowed({ plan: 'premium' }, 'h1')).toBe(true);
  });
});
