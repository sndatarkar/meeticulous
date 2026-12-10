// Marketing push channel: audience, quiet hours, frequency cap, consent re-check,
// and what each send records (services/push/pushCampaign.js).
let mockTables = {};
const mockUpdates = [];
const mockFlags = { marketing_push: true, web_push: true };

jest.mock('../../config/supabase', () => {
  const make = (table) => {
    let filters = [];
    let patch = null;
    const q = {
      select: () => q,
      update: (v) => { patch = v; return q; },
      eq: (c, v) => { filters.push([c, v]); return q; },
      in: () => q, gte: () => q, limit: () => q,
      then: (res, rej) => {
        if (patch) { mockUpdates.push({ table, patch, filters }); return Promise.resolve({ data: null, error: null }).then(res, rej); }
        return Promise.resolve({ data: mockTables[table] || [], error: null }).then(res, rej);
      },
    };
    return q;
  };
  return { supabaseAdmin: { from: (t) => make(t) } };
});
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn(async (k) => mockFlags[k]) }));
const mockSend = jest.fn();
jest.mock('../../services/push/webPush', () => ({
  sendToUser: (...a) => mockSend(...a),
  safeLink: (l) => (typeof l === 'string' && l.startsWith('/') && !l.startsWith('//') ? l : '/'),
}));

const pc = require('../../services/push/pushCampaign');

// 2026-12-10 12:00 IST = 06:30 UTC
const NOON_IST = new Date('2026-12-10T06:30:00Z');
const NIGHT_IST = new Date('2026-12-10T16:30:00Z'); // 22:00 IST
const campaign = { id: 'c1', channel: 'push', push_title: 'Offer', push_body: 'Body', push_link: '/pricing', push_actions: [{ title: 'See plans', link: '/pricing' }] };

beforeEach(() => {
  mockUpdates.length = 0; mockSend.mockReset();
  mockFlags.marketing_push = true; mockFlags.web_push = true;
  mockTables = {
    campaign_recipients: [{ id: 'r1', user_id: 'u1' }],
    profiles: [{ id: 'u1' }],
  };
});
const patchFor = (id) => mockUpdates.find((u) => u.table === 'campaign_recipients' && u.filters.some(([c, v]) => c === 'id' && v === id))?.patch;

describe('rules', () => {
  test('send window is 09:00–21:00 IST', () => {
    expect(pc.inSendWindow(new Date('2026-12-10T03:29:00Z'))).toBe(false); // 08:59
    expect(pc.inSendWindow(new Date('2026-12-10T03:30:00Z'))).toBe(true);  // 09:00
    expect(pc.inSendWindow(new Date('2026-12-10T15:29:00Z'))).toBe(true);  // 20:59
    expect(pc.inSendWindow(new Date('2026-12-10T15:30:00Z'))).toBe(false); // 21:00
  });

  test('cap: 1 per IST day, 3 per rolling week', () => {
    expect(pc.capReason([], NOON_IST)).toBeNull();
    expect(pc.capReason(['2026-12-10T04:00:00Z'], NOON_IST)).toBe('frequency_cap_day');           // earlier today IST
    expect(pc.capReason(['2026-12-09T17:00:00Z'], NOON_IST)).toBeNull();                         // 22:30 IST, 9 Dec = yesterday
    expect(pc.capReason(['2026-12-09T19:00:00Z'], NOON_IST)).toBe('frequency_cap_day');           // 00:30 IST, 10 Dec = today
    expect(pc.capReason(['2026-12-08T06:00:00Z', '2026-12-07T06:00:00Z'], NOON_IST)).toBeNull();
    expect(pc.capReason(['2026-12-08T06:00:00Z', '2026-12-07T06:00:00Z', '2026-12-05T06:00:00Z'], NOON_IST)).toBe('frequency_cap_week');
    expect(pc.capReason(['2026-12-01T06:00:00Z', '2026-12-02T06:00:00Z', '2026-12-03T06:00:00Z'], NOON_IST)).toBeNull(); // older than 7 days
  });

  test('tracked link keeps our path and adds UTM + recipient id', () => {
    expect(pc.trackedLink('/pricing', 'c1', 'r1')).toBe('/pricing?utm_source=push&utm_medium=push&utm_campaign=c1&r=r1');
    expect(pc.trackedLink('/x?a=1', 'c1', 'r1')).toBe('/x?a=1&utm_source=push&utm_medium=push&utm_campaign=c1&r=r1');
    expect(pc.trackedLink('https://evil.example', 'c1', 'r1').startsWith('/?utm_source=push')).toBe(true);
  });

  test('"Turn off offers" is always the last button; campaign keeps at most one', () => {
    expect(pc.campaignButtons([{ title: 'A', link: '/a' }, { title: 'B', link: '/b' }]))
      .toEqual([{ title: 'A', link: '/a' }, { title: 'Turn off offers', optout: true }]);
    expect(pc.campaignButtons(null)).toEqual([{ title: 'Turn off offers', optout: true }]);
  });

  test('audience: hosts with an account only', () => {
    expect(pc.pushEligible({ contact_type: 'vendor', user_id: 'u1' })).toBe(true);
    expect(pc.pushEligible({ contact_type: 'guest', user_id: 'u1' })).toBe(false);
    expect(pc.pushEligible({ contact_type: 'vendor', user_id: null })).toBe(false);
  });
});

describe('reachable', () => {
  test('keeps opted-in hosts with a device, one row per person', async () => {
    mockTables.profiles = [{ id: 'u1' }, { id: 'u3' }];
    mockTables.push_subscriptions = [{ user_id: 'u1' }, { user_id: 'u2' }];
    const out = await pc.reachable([
      { id: 'c1', contact_type: 'vendor', user_id: 'u1' },
      { id: 'c1b', contact_type: 'vendor', user_id: 'u1' }, // duplicate person
      { id: 'c2', contact_type: 'vendor', user_id: 'u2' },  // device, no opt-in
      { id: 'c3', contact_type: 'vendor', user_id: 'u3' },  // opt-in, no device
      { id: 'c4', contact_type: 'guest', user_id: 'u1' },   // guest
    ]);
    expect(out.map((c) => c.id)).toEqual(['c1']);
  });
});

describe('processCampaign', () => {
  test('kill switch off → nothing sent, recipients wait', async () => {
    mockFlags.marketing_push = false;
    expect(await pc.processCampaign(campaign, { now: NOON_IST })).toMatchObject({ waiting: 'flag_off' });
    expect(mockSend).not.toHaveBeenCalled(); expect(mockUpdates).toEqual([]);
  });

  test('22:00 IST → waits for the morning, nothing marked', async () => {
    expect(await pc.processCampaign(campaign, { now: NIGHT_IST })).toMatchObject({ waiting: 'quiet_hours' });
    expect(mockSend).not.toHaveBeenCalled(); expect(mockUpdates).toEqual([]);
  });

  test('sends with tracking and records devices + platforms', async () => {
    mockSend.mockResolvedValue({ sent: 2, platforms: ['android', 'desktop'] });
    expect(await pc.processCampaign(campaign, { now: NOON_IST })).toEqual({ sent: 1, failed: 0 });
    const [uid, msg] = mockSend.mock.calls[0];
    expect(uid).toBe('u1');
    expect(msg).toMatchObject({ title: 'Offer', body: 'Body', tag: 'mkt:c1', track: 'r1' });
    expect(msg.link).toContain('utm_campaign=c1&r=r1');
    expect(msg.actions.at(-1)).toEqual({ title: 'Turn off offers', optout: true });
    expect(patchFor('r1')).toMatchObject({ status: 'sent', devices: 2, platforms: ['android', 'desktop'] });
  });

  test('opted out since launch → skipped, not sent', async () => {
    mockTables.profiles = [];
    await pc.processCampaign(campaign, { now: NOON_IST });
    expect(mockSend).not.toHaveBeenCalled();
    expect(patchFor('r1')).toMatchObject({ status: 'skipped', error: 'opted_out' });
  });

  test('already had an offer today → skipped by the cap', async () => {
    mockTables.campaign_recipients = [{ id: 'r1', user_id: 'u1', sent_at: '2026-12-10T04:00:00Z' }];
    await pc.processCampaign(campaign, { now: NOON_IST });
    expect(mockSend).not.toHaveBeenCalled();
    expect(patchFor('r1')).toMatchObject({ status: 'skipped', error: 'frequency_cap_day' });
  });

  test('no devices left → skipped; push error → failed', async () => {
    mockSend.mockResolvedValue({ sent: 0, reason: 'no_devices' });
    await pc.processCampaign(campaign, { now: NOON_IST });
    expect(patchFor('r1')).toMatchObject({ status: 'skipped', error: 'no_devices' });
    mockUpdates.length = 0;
    mockSend.mockResolvedValue({ sent: 0 });
    expect(await pc.processCampaign(campaign, { now: NOON_IST })).toEqual({ sent: 0, failed: 1 });
    expect(patchFor('r1')).toMatchObject({ status: 'failed', error: 'push_failed' });
  });

  test('a claim lost to another worker is left alone', async () => {
    await pc.processCampaign(campaign, { now: NOON_IST, claim: async () => false });
    expect(mockSend).not.toHaveBeenCalled(); expect(mockUpdates).toEqual([]);
  });
});
