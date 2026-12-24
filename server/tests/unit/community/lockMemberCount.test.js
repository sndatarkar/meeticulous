'use strict';
// The member count on a locked card: one read for the whole page, only people who still have
// access, and never a reason to unlock a post or break the feed.
jest.mock('../../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn(), storage: { from: jest.fn() } } }));

const { supabaseAdmin } = require('../../../config/supabase');
const fakeDb = require('../../helpers/fakeDb');
const store = require('../../../services/community/store');

const days = (n) => new Date(Date.now() + n * 864e5).toISOString();
const SUBS = 'community_membership_subscriptions';
const sub = (member_id, host_id, extra = {}) => ({ member_id, host_id, status: 'active', current_period_end: days(5), tier: { type: 'paid', price_inr: 499 }, ...extra });
const post = (id, host, extra = {}) => ({ id, audience: 'tier', audience_tier_id: 't1', author: { id: host }, body: 'SECRET', media: [{ url: 'SECRET' }], ...extra });

let db;
const lockOf = (items, id) => items.find((i) => i.id === id).lock;
beforeEach(() => {
  db = fakeDb({
    community_membership_tiers: [{ id: 't1', name: 'Pro', type: 'paid', price_inr: 499, status: 'live', program: { host_id: 'h1', status: 'live' } }],
    kyc_submissions: [{ user_id: 'h1', status: 'approved', pan_number: 'enc' }], profiles: [{ id: 'h1' }],
    [SUBS]: [
      sub('m1', 'h1'), sub('m2', 'h1', { status: 'past_due' }), sub('m3', 'h1', { current_period_end: null, tier: { type: 'free' } }),
      sub('gone', 'h1', { current_period_end: days(-30) }), sub('left', 'h1', { status: 'cancelled' }),
      sub('m4', 'h2'),
    ],
  });
  supabaseAdmin.from.mockReset().mockImplementation((t) => db.from(t));
});

test('counts each host\'s current members, with the tier price', async () => {
  const out = await store.gateItems([post('a', 'h1'), post('b', 'h2'), post('c', 'h3')], null);
  expect(lockOf(out, 'a')).toMatchObject({ member_count: 3, tier_price_inr: 499, media_count: 1 });
  expect(lockOf(out, 'b').member_count).toBe(1);
  expect(lockOf(out, 'c').member_count).toBe(0);
  expect(JSON.stringify(out)).not.toContain('SECRET');
});

test('one count read for a whole page, and none when nothing is gated', async () => {
  const page = Array.from({ length: 20 }, (_, i) => post(`p${i}`, i % 2 ? 'h1' : 'h2'));
  await store.gateItems(page, null);
  expect(supabaseAdmin.from.mock.calls.filter(([t]) => t === SUBS)).toHaveLength(1);
  supabaseAdmin.from.mockClear();
  await store.gateItems([post('open', 'h1', { audience: 'public' })], null);
  expect(supabaseAdmin.from).not.toHaveBeenCalled();
});

test('a failed count leaves the number out; members still get in and others stay locked', async () => {
  supabaseAdmin.from.mockImplementation((t) => {
    const q = db.from(t);
    if (t !== SUBS) return q;
    const { select } = q;
    // The viewer's own read embeds the tier; the count read does not.
    q.select = (cols, ...rest) => { if (!cols.includes('tier:')) throw new Error('count down'); return select(cols, ...rest); };
    return q;
  });
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const outsider = await store.gateItems([post('a', 'h1')], 'nobody');
  expect(outsider[0]).toMatchObject({ locked: true, body: '', media: [], lock: { member_count: null, tier_name: 'Pro' } });
  const member = await store.gateItems([post('a', 'h1')], 'm1');
  expect(member[0].locked).toBeUndefined();
  expect(member[0].body).toBe('SECRET');
});

test('a read cut off at the row limit gives no number, not a wrong one', async () => {
  db.tables[SUBS] = Array.from({ length: 1000 }, (_, i) => sub(`x${i}`, 'h1'));
  const out = await store.gateItems([post('a', 'h1')], null);
  expect(out[0].lock.member_count).toBeNull();
});
