'use strict';
// Pro upgrade follow-ups: emails 2 (+3d) and 4 (+12d) after the commission nudge.

jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../services/notificationEngine', () => ({ send: jest.fn().mockResolvedValue({ ok: true }) }));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn() }));
jest.mock('../../services/planService', () => ({
  resolveVendorPlan: (o) => (o && o.plan) || 'free',
  isFreeSlug: (s) => ['free', 'starter'].includes(String(s || '').toLowerCase()),
}));

const { supabaseAdmin } = require('../../config/supabase');
const NotificationEngine = require('../../services/notificationEngine');
const { isFeatureEnabled } = require('../../services/featureFlags');
const { sendUpgradeFollowUps } = require('../../services/upgradeNudge');

const NOW = Date.parse('2026-12-20T06:00:00Z');
const daysAgo = (d) => new Date(NOW - d * 86400000).toISOString();

// email_logs is queried twice: first for nudges (has .eq('event_key', ...)), then per host.
function wire({ nudgedDaysAgo, plan = 'free', logs = [] }) {
  supabaseAdmin.from.mockImplementation((table) => {
    let perHost = false;
    const c = {};
    c.select = () => c; c.gte = () => c; c.in = () => c;
    c.eq = (col) => { if (col === 'recipient') perHost = true; return c; };
    c.then = (res, rej) => {
      const result =
        table === 'profiles' ? { data: [{ id: 'h1', name: 'Asha Rao', email: 'a@example.com', plan }] } :
        perHost ? { data: logs } :
        { data: [{ recipient: 'a@example.com', created_at: daysAgo(nudgedDaysAgo) }] };
      return Promise.resolve(result).then(res, rej);
    };
    return c;
  });
}

beforeEach(() => { jest.clearAllMocks(); isFeatureEnabled.mockResolvedValue(true); });

test('flag off → nothing sent', async () => {
  isFeatureEnabled.mockResolvedValue(false);
  wire({ nudgedDaysAgo: 4 });
  expect(await sendUpgradeFollowUps({ now: NOW })).toMatchObject({ sent: 0, skipped: 'flag_off' });
  expect(NotificationEngine.send).not.toHaveBeenCalled();
});

test('day 1 → nothing due', async () => {
  wire({ nudgedDaysAgo: 1 });
  await sendUpgradeFollowUps({ now: NOW });
  expect(NotificationEngine.send).not.toHaveBeenCalled();
});

test('day 4 → clients email', async () => {
  wire({ nudgedDaysAgo: 4 });
  expect(await sendUpgradeFollowUps({ now: NOW })).toEqual({ sent: 1 });
  expect(NotificationEngine.send.mock.calls[0][0].event).toBe('PRO_UPGRADE_CLIENTS');
});

test('day 13 → founder note only, not a late clients email', async () => {
  wire({ nudgedDaysAgo: 13 });
  await sendUpgradeFollowUps({ now: NOW });
  expect(NotificationEngine.send).toHaveBeenCalledTimes(1);
  expect(NotificationEngine.send.mock.calls[0][0].event).toBe('PRO_UPGRADE_FOUNDER');
});

test('already sent this cycle → deduped', async () => {
  wire({ nudgedDaysAgo: 4, logs: [{ event_key: 'PRO_UPGRADE_CLIENTS', created_at: daysAgo(1) }] });
  await sendUpgradeFollowUps({ now: NOW });
  expect(NotificationEngine.send).not.toHaveBeenCalled();
});

test('upgraded host → skipped', async () => {
  wire({ nudgedDaysAgo: 4, plan: 'premium' });
  await sendUpgradeFollowUps({ now: NOW });
  expect(NotificationEngine.send).not.toHaveBeenCalled();
});

test('Pro Taste ending email in the last week → held', async () => {
  wire({ nudgedDaysAgo: 4, logs: [{ event_key: 'PRO_TASTE_ENDING', created_at: daysAgo(2) }] });
  await sendUpgradeFollowUps({ now: NOW });
  expect(NotificationEngine.send).not.toHaveBeenCalled();
});
