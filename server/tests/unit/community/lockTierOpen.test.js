'use strict';
// A locked card may show a price only while checkout would take the money: tier live, programme
// live, something to sell, and a host who can sell. Display only: it never decides who gets in.
jest.mock('../../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn(), storage: { from: jest.fn() } } }));

const { supabaseAdmin } = require('../../../config/supabase');
const fakeDb = require('../../helpers/fakeDb');
const store = require('../../../services/community/store');

const tier = (o = {}) => ({ id: 't1', name: 'Pro', type: 'paid', price_inr: 499, status: 'live', program: { host_id: 'h1', status: 'live' }, ...o });
const OPEN = { tiers: [tier()], kyc: [{ user_id: 'h1', status: 'approved', pan_number: 'enc' }] };
const post = { id: 'a', audience: 'tier', audience_tier_id: 't1', author: { id: 'h1' }, body: 'SECRET', media: [] };
let db;
const use = ({ tiers = OPEN.tiers, kyc = OPEN.kyc, subs = [] } = {}) => {
  db = fakeDb({ community_membership_tiers: tiers, kyc_submissions: kyc, profiles: [{ id: 'h1' }], community_membership_subscriptions: subs });
  supabaseAdmin.from.mockReset().mockImplementation((t) => db.from(t));
};
const lock = async (p = post) => (await store.gateItems([p], null))[0].lock;

test('a tier that can be bought: open, with its price', async () => {
  use();
  expect(await lock()).toMatchObject({ tier_open: true, tier_price_inr: 499 });
});

test.each([
  ['archived tier', { tiers: [tier({ status: 'archived' })] }],
  ['draft programme', { tiers: [tier({ program: { host_id: 'h1', status: 'draft' } })] }],
  ['every benefit still coming', { tiers: [tier({ benefits: [{ text: 'Library', status: 'coming' }] })] }],
  ['host without KYC', { kyc: [] }],
  ['host whose KYC is pending', { kyc: [{ user_id: 'h1', status: 'pending', pan_number: 'enc' }] }],
])('%s: closed, no price, still named', async (_name, world) => {
  use(world);
  expect(await lock()).toMatchObject({ tier_open: false, tier_price_inr: null, tier_name: 'Pro' });
});

test('a free tier needs no KYC', async () => {
  use({ tiers: [tier({ type: 'free', price_inr: null })], kyc: [] });
  expect(await lock()).toMatchObject({ tier_open: true, tier_price_inr: 0 });
});

test('a member of a closed tier still gets in', async () => {
  use({ tiers: [tier({ status: 'archived' })], kyc: [], subs: [{ member_id: 'm1', host_id: 'h1', status: 'active', current_period_end: null, tier: { type: 'paid', price_inr: 499 } }] });
  const [out] = await store.gateItems([post], 'm1');
  expect(out.locked).toBeUndefined();
  expect(out.body).toBe('SECRET');
});

test('if the check itself fails the card shows no price, and the post stays locked', async () => {
  use();
  supabaseAdmin.from.mockImplementation((t) => { if (t === 'kyc_submissions') throw new Error('down'); return db.from(t); });
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const [out] = await store.gateItems([post], null);
  expect(out).toMatchObject({ locked: true, body: '', lock: { tier_open: false, tier_price_inr: null } });
});
