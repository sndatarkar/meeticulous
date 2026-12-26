/**
 * proTasteNudges — stage selection + one-send-per-stage behaviour.
 */
const mockState = { hosts: [], firstAt: null, sentKeys: new Set(), inserts: [] };
jest.mock('../../config/supabase', () => {
  const from = (table) => {
    const filters = {};
    const q = {
      select: () => q, in: () => q, gte: () => q, not: () => q,
      eq: (k, v) => { filters[k] = v; return q; },
      limit: async () => {
        if (table === 'profiles') return { data: mockState.hosts };
        if (table === 'in_app_notifications') return { data: mockState.sentKeys.has(filters.dedupe_key) ? [{ id: 1 }] : [] };
        return { data: [] };
      },
      insert: async (row) => { mockState.inserts.push(row); mockState.sentKeys.add(row.dedupe_key); return { error: null }; },
      then: (r) => r({ count: 3 }),
    };
    return q;
  };
  return { supabaseAdmin: { from: jest.fn(from) } };
});
jest.mock('../../services/notificationEngine', () => ({ send: jest.fn(async () => ({})) }));
jest.mock('../../services/proTaste', () => ({
  ...jest.requireActual('../../services/proTaste'),
  firstBookingAt: jest.fn(async () => mockState.firstAt),
}));
jest.mock('../../services/foundingSpots', () => ({ getFoundingStatus: jest.fn(async () => ({ open: true, left: 27 })) }));

const NotificationEngine = require('../../services/notificationEngine');
const { processProTasteNudges, stageFor } = require('../../services/proTasteNudges');

const DAY = 86400000;
// Hosts here first booked before the 1 Jan 2027 cutover (60-day taste); a 14-day host has its own test.
const NOW = Date.parse('2026-12-01T06:00:00Z') + 60 * DAY;

beforeEach(() => {
  mockState.hosts = [{ id: 'h1', name: 'Asha Rao', email: 'a@x.in', phone: '9', plan: 'free' }];
  mockState.sentKeys = new Set();
  mockState.inserts = [];
  NotificationEngine.send.mockClear();
});

const key = (d, len) => { const st = stageFor(d, len); return st && st[0]; };

test('stageFor, 60-day taste: windows unchanged (every boundary)', () => {
  const want = { 0: 'started', 44: 'started', 45: 'day45', 54: 'day45', 55: 'ending', 59: 'ending', 60: 'ended', 74: 'ended', 75: null };
  for (const [d, k] of Object.entries(want)) expect(key(Number(d), 60)).toBe(k);
  expect(key(0)).toBe('started'); // default length = 60
  expect(stageFor(57)[3]).toBe('PRO_TASTE_ENDING');
});

test('stageFor, 14-day taste: started 0-6, day45 7-10, ending 11-13, ended 14-28', () => {
  const want = { 0: 'started', 6: 'started', 7: 'day45', 10: 'day45', 11: 'ending', 13: 'ending', 14: 'ended', 28: 'ended', 29: null };
  for (const [d, k] of Object.entries(want)) expect(key(Number(d), 14)).toBe(k);
});

test('bellFor states the host\'s real length', () => {
  const { bellFor } = require('../../services/proTasteNudges');
  expect(bellFor('started', { endsOn: '1 Feb', tasteDays: 14 }).title).toBe('WhatsApp reminders are on for 14 days');
  expect(bellFor('started', { endsOn: '1 Feb', tasteDays: 60 }).title).toBe('WhatsApp reminders are on for 60 days');
  // Reschedule alerts are Pro-only (planService.rescheduleNotifyForPlan): never part of the free days.
  expect(bellFor('started', { endsOn: '1 Feb', tasteDays: 14 }).body).toBe("Your guests get WhatsApp reminders until 1 Feb. That's Pro, on us.");
});

test('ending stage: bell + email/WhatsApp once, then deduped', async () => {
  mockState.firstAt = new Date(NOW - 56 * DAY).toISOString(); // pre-cutover → 60-day host
  await processProTasteNudges({ now: NOW });
  expect(mockState.inserts).toHaveLength(1);
  expect(mockState.inserts[0].dedupe_key).toBe('pro_taste:ending');
  expect(NotificationEngine.send).toHaveBeenCalledTimes(1);
  const { event, data } = NotificationEngine.send.mock.calls[0][0];
  expect(event).toBe('PRO_TASTE_ENDING');
  expect(data.phone).toBe('9');
  expect(data.emailData.spots_line).toContain('27 of 100');

  await processProTasteNudges({ now: NOW });
  expect(NotificationEngine.send).toHaveBeenCalledTimes(1);
});

test('day45 stage is bell-only; paid and not-yet-booked hosts get nothing', async () => {
  mockState.firstAt = new Date(NOW - 46 * DAY).toISOString();
  await processProTasteNudges({ now: NOW });
  expect(mockState.inserts).toHaveLength(1);
  expect(NotificationEngine.send).not.toHaveBeenCalled();

  mockState.inserts = [];
  mockState.hosts = [{ id: 'h2', plan: 'premium', email: 'p@x.in' }];
  await processProTasteNudges({ now: NOW });
  mockState.hosts = [{ id: 'h3', plan: 'free', email: 'f@x.in' }];
  mockState.firstAt = null;
  await processProTasteNudges({ now: NOW });
  expect(mockState.inserts).toHaveLength(0);
});

test('14-day host: ending stage fires on day 12 with a real-length bell + email', async () => {
  const first = Date.parse('2027-02-01T06:00:00Z');
  mockState.firstAt = new Date(first).toISOString();
  await processProTasteNudges({ now: first + 12 * DAY });
  expect(mockState.inserts[0].dedupe_key).toBe('pro_taste:ending');
  expect(NotificationEngine.send.mock.calls[0][0].data.emailData.days_left).toBe('2');
});
