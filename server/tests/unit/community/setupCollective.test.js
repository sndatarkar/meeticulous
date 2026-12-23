'use strict';
const fakeDb = require('../../helpers/fakeDb');
const { main, TIERS } = require('../../../scripts/setupCollective');
const { canSell, entitlementsOf } = require('../../../lib/membershipBenefits');
const T = (id, name, price, o) => ({ id, program_id: 'p', name, type: price ? 'paid' : 'free', price_inr: price || null, price_inr_yearly: price ? price * 10 : null, status: 'live', perks: ['old'], razorpay_plan_id_monthly: 'plan', benefits: [], ...o });
const make = ({ subs = [], tiers } = {}) => fakeDb({
  profiles: [{ id: 'h', username: 'sndatarkar' }], community_membership_programs: [{ id: 'p', host_id: 'h', name: 'Old', tagline: null }],
  community_membership_tiers: tiers || [T('1', 'Friends', 0), T('2', 'Premium', 499), T('3', 'Founding', 1499, { max_members: 25 }), T('4', 'Live payment test', 1)],
  community_membership_subscriptions: [{ id: 's', host_id: 'h', tier_id: '1', status: 'active' }, ...subs],
});
const run = (db, apply) => main({ db, apply, log: () => {} });
const byName = (db) => Object.fromEntries(db.tables.community_membership_tiers.map((t) => [t.name, t]));

test('a dry run changes nothing', async () => { const db = make(); const before = JSON.stringify(db.tables); await run(db, false); expect(JSON.stringify(db.tables)).toBe(before); });
test('tiers are edited in place, at the agreed prices', async () => {
  const db = make(); await run(db, true); const t = byName(db);
  expect(t.Explorer).toMatchObject({ id: '1', type: 'free', price_inr: null });
  expect(t.Insider).toMatchObject({ price_inr: 99, price_inr_yearly: 990, status: 'live' });
  expect(t.Pro).toMatchObject({ id: '2', price_inr: 499, price_inr_yearly: 4990, razorpay_plan_id_monthly: null });
  expect(t['Inner Circle']).toMatchObject({ id: '3', price_inr: 999, price_inr_yearly: 9990, max_members: null });
  expect(t['Live payment test'].status).toBe('archived');
  expect(db.tables.community_membership_subscriptions[0]).toMatchObject({ tier_id: '1', status: 'active' });
});
test('no paid tier can be bought until the host says something is ready', () => {
  expect(TIERS.map((t) => canSell({ ...t }))).toEqual([true, false, false, false]);
  expect(Object.values(entitlementsOf(TIERS.map((t, i) => ({ ...t, id: i, status: 'live' })), 3)).some(Boolean)).toBe(false);
});
test('running it again keeps what the host has edited', async () => {
  const db = make(); await run(db, true);
  Object.assign(byName(db).Pro, { benefits: [{ text: 'Mine', status: 'active' }], status: 'draft' }); await run(db, true);
  expect(byName(db).Pro).toMatchObject({ benefits: [{ text: 'Mine', status: 'active' }], status: 'draft' });
  expect(db.tables.community_membership_tiers).toHaveLength(5);
});
test('stops, having changed nothing, while the test membership still renews', async () => {
  const db = make({ subs: [{ id: 'x', host_id: 'h', tier_id: '4', status: 'active', razorpay_subscription_id: 'sub' }] }); const before = JSON.stringify(db.tables);
  await expect(run(db, true)).rejects.toThrow(/Cancel the Live payment test/); expect(JSON.stringify(db.tables)).toBe(before);
});
test('stops rather than reprice people who are paying', async () => {
  const db = make({ subs: [{ id: 'x', host_id: 'h', tier_id: '3', status: 'active', razorpay_subscription_id: 'sub' }] });
  await expect(run(db, true)).rejects.toThrow(/paying members/);
});
test('stops if a tier it should turn into another is not there', async () => {
  const db = make({ tiers: [T('1', 'Friends', 0), T('2', 'Premium plus', 499), T('3', 'Founding', 1499)] }); const before = JSON.stringify(db.tables);
  await expect(run(db, true)).rejects.toThrow(/no tier called Premium/); expect(JSON.stringify(db.tables)).toBe(before);
});
test('stops before the migration', async () => { const db = make(); delete db.tables.community_membership_programs[0].tagline; await expect(run(db, true)).rejects.toThrow(/v3.273/); });
