'use strict';
// The one question later features ask: what can this person use with this host, right now?
const mockHolder = {};
jest.mock('../../../config/supabase', () => ({ supabaseAdmin: { from: (t) => mockHolder.db.from(t) } }));
const fakeDb = require('../../helpers/fakeDb');
const { entitlementsFor } = require('../../../services/membershipEntitlements');
const inDays = (n) => new Date(Date.now() + n * 864e5).toISOString();
const setup = (sub) => {
  mockHolder.db = fakeDb({
    community_membership_programs: [{ id: 'p1', host_id: 'h1' }],
    community_membership_tiers: [{ id: 'pro', program_id: 'p1', type: 'paid', price_inr: 499, status: 'live', benefits: [{ text: 'W', status: 'active', key: 'monthly_workshop' }] }],
    community_membership_subscriptions: sub ? [{ id: 's', member_id: 'm1', host_id: 'h1', tier_id: 'pro', status: 'active', current_period_end: inDays(5), ...sub }] : [],
  });
};
const has = async (viewerId = 'm1') => (await entitlementsFor({ hostId: 'h1', viewerId })).monthly_workshop;

test('a member', async () => { setup({}); expect(await has()).toBe(true); });
test('someone else, or a visitor', async () => { setup({}); expect(await has('m2')).toBe(false); expect(await has(null)).toBe(false); });
test('a failed renewal keeps it for the grace, then loses it', async () => {
  setup({ status: 'past_due', current_period_end: inDays(-2) }); expect(await has()).toBe(true);
  setup({ status: 'past_due', current_period_end: inDays(-4) }); expect(await has()).toBe(false);
});
test('cancelled: until the paid date and not a day longer', async () => {
  setup({ cancel_at_period_end: true }); expect(await has()).toBe(true);
  setup({ cancel_at_period_end: true, current_period_end: inDays(-0.1) }); expect(await has()).toBe(false);
});
test('ended', async () => { setup({ status: 'canceled' }); expect(await has()).toBe(false); });
test('the host has everything on their own programme', async () => { setup(null); expect(await has('h1')).toBe(true); });
test('the database cannot be read: nothing is granted', async () => {
  mockHolder.db = { from: () => { throw new Error('down'); } };
  expect(await has()).toBe(false);
});
