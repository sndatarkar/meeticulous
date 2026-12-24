'use strict';
// The four lifecycle jobs end to end over a small in-memory DB. Like PostgREST, a select
// that names a column the table lacks returns an error and no rows: that is how
// `profiles.is_internal` silently stopped every one of these jobs.
const mockT = {};
const mockProfileCols = ['id', 'name', 'email', 'phone', 'plan', 'profession', 'is_banned'];
let mockProfilesDown = false;
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {
    from: (table) => {
      let rows = [...(mockT[table] || [])]; let error = null; let one = false;
      const keep = (f) => { rows = rows.filter(f); return q; };
      const q = {
        select: (cols) => {
          if (table !== 'profiles') return q;
          const bad = cols.split(',').map((c) => c.trim()).find((c) => !mockProfileCols.includes(c));
          if (bad) error = { message: `column profiles.${bad} does not exist` };
          if (mockProfilesDown) error = { message: 'profiles down' };
          return q;
        },
        order: () => q, limit: () => q,
        eq: (c, v) => keep((r) => r[c] === v), in: (c, v) => keep((r) => v.includes(r[c])),
        gte: (c, v) => keep((r) => r[c] >= v), lt: (c, v) => keep((r) => r[c] < v),
        not: (c) => keep((r) => r[c] != null),
        maybeSingle: () => { one = true; return q; },
        then: (ok, no) => Promise.resolve(error ? { data: null, error } : { data: one ? rows[0] || null : rows, error: null }).then(ok, no),
      };
      return q;
    },
  },
}));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: async () => true }));
jest.mock('../../services/notificationEngine', () => ({ send: jest.fn(async () => ({})) }));
jest.mock('../../utils/notificationDedupe', () => ({ alreadyNotified: async () => false }));

const { send } = require('../../services/notificationEngine');
const { runDormancyNudges } = require('../../services/dormancyNudges');
const { runEmpathyScans } = require('../../services/empathyScans');
const { runFestivalGreetings } = require('../../services/festivalGreetings');
const { runHumanMoments } = require('../../services/humanMoments');

const JOBS = { runDormancyNudges, runEmpathyScans, runFestivalGreetings, runHumanMoments };
const IDS = ['real', 'team', 'banned'];
const sentTo = () => [...new Set(send.mock.calls.map(([m]) => m.data.email))];

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-25T06:00:00Z'), doNotFake: ['nextTick', 'setImmediate'] });   // 11:30 IST
  send.mockClear(); mockProfilesDown = false;
  const p = (id, over) => ({ id, name: id, email: `${id}@example.test`, plan: 'free', is_banned: false, ...over });
  mockT.profiles = [p('real'), p('team', { plan: 'supreme' }), p('banned', { is_banned: true })];
  mockT.vendor_metrics = IDS.map((vendor_id) => ({ vendor_id, inactive_days: 35, completed_bookings: 2 }));
  mockT.reviews = IDS.flatMap((host_id) => [1, 2, 3].map((n) => ({ host_id, rating: 2, reviewer_id: 'x', created_at: `2026-12-0${n}` })));
  mockT.bookings = [];
  mockT.calendar_events = [{ date: '2026-12-25', enabled: true, event_key: 'GREETING_CHRISTMAS', audience_filter: 'all' }];
});
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

test.each(Object.keys(JOBS))('%s reaches a real person, never our team or a banned account', async (job) => {
  await JOBS[job]();
  expect(sentTo()).toEqual(['real@example.test']);
});

test.each(Object.keys(JOBS))('%s logs a failed profile read instead of looking idle', async (job) => {
  mockProfilesDown = true;
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  await JOBS[job]();
  expect(send).not.toHaveBeenCalled();
  expect(log.mock.calls.flat().join(' ')).toContain('profiles down');
});
