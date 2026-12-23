'use strict';
// A tier people are on can be closed, never erased; and MRR counts a yearly member as a twelfth.
const mockHolder = {};
jest.mock('../../../config/supabase', () => ({ supabaseAdmin: { from: (t) => mockHolder.db.from(t) } }));
jest.mock('../../../services/community/store', () => ({}));
jest.mock('../../../services/planService', () => ({ resolveVendorPlan: () => 'supreme', getPlan: async () => ({ limits: { membership_tiers: 4 } }), isCompedSlug: () => true }));

const fakeDb = require('../../helpers/fakeDb');
const ctl = require('../../../controllers/membershipController');
const program = { host_id: 'h1' };
const tier = (o) => ({ id: 't1', program_id: 'p1', name: 'Pro', type: 'paid', status: 'live', price_inr: 499, program, ...o });
const setup = (o = {}) => { mockHolder.db = fakeDb({ community_membership_programs: [{ id: 'p1', host_id: 'h1' }], community_membership_tiers: [tier()], ...o }); };
const run = async (fn, r) => { const res = { status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } }; await fn({ user: { id: 'h1' }, params: { id: 't1' }, body: {}, ...r }, res); return res; };
const tiers = () => mockHolder.db.tables.community_membership_tiers;

test.each([
  ['a member, even a past one', { community_membership_subscriptions: [{ id: 's', tier_id: 't1', status: 'canceled' }] }],
  ['someone moving to it at period end', { community_membership_subscriptions: [{ id: 's', tier_id: 't9', status: 'active', pending_tier_id: 't1' }] }],
  ['a post', { community_posts: [{ id: 'x', audience_tier_id: 't1' }] }],
])('a tier with %s cannot be deleted', async (_n, extra) => {
  setup(extra);
  const res = await run(ctl.deleteTier);
  expect(res.code).toBe(409);
  expect(res.body.archive).toBe(true);
  expect(tiers()).toHaveLength(1);
});
test('an unused tier can', async () => { setup(); await run(ctl.deleteTier); expect(tiers()).toHaveLength(0); });
test('another host cannot delete it', async () => {
  setup({ community_membership_tiers: [tier({ program: { host_id: 'h2' } })] });
  expect((await run(ctl.deleteTier)).code).toBe(404);
  expect(tiers()).toHaveLength(1);
});
test('archiving is a status', async () => { setup(); await run(ctl.updateTier, { body: { status: 'archived' } }); expect(tiers()[0].status).toBe('archived'); });
test('archived tiers do not use up the limit', async () => {
  setup({ community_membership_tiers: [1, 2, 3, 4].map((n) => tier({ id: `t${n}`, status: n > 1 ? 'archived' : 'live' })) });
  expect((await run(ctl.addTier, { body: { name: 'New', type: 'paid', price_inr: 99 } })).code).toBe(201);
});
test('bringing one back respects the limit', async () => {
  setup({ community_membership_tiers: [1, 2, 3, 4, 5].map((n) => tier({ id: `t${n}`, type: n === 5 ? 'free' : 'paid', status: n === 1 ? 'archived' : 'live' })) });
  expect((await run(ctl.updateTier, { body: { status: 'live' } })).code).toBe(400);
});
test('MRR: yearly is a twelfth, and people who are leaving are counted apart', async () => {
  const end = new Date(Date.now() + 9e8).toISOString();
  const s = (id, o) => ({ id, member_id: id, host_id: 'h1', status: 'active', current_period_end: end, started_at: id, tier: tier({ price_inr: 499, price_inr_yearly: 4990 }), billing_cadence: 'monthly', ...o });
  setup({ profiles: [], community_membership_subscriptions: [s('a'), s('b', { billing_cadence: 'annual' }), s('c', { cancel_at_period_end: true })] });
  const res = await run(ctl.getHostMembers);
  expect(res.body).toMatchObject({ mrr: 915, ending_mrr: 499 }); // 499 + 4990/12, whole rupees
});
