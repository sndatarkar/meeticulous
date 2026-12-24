'use strict';
// Release 2 server wiring: what the page is told, what may be bought, what is remembered
// about terms, and what a member (and nobody else) can read back.
const mockHolder = {}; let mockFlag = true; let mockReady = true;
jest.mock('../../../config/supabase', () => ({ supabaseAdmin: { from: (t) => mockHolder.db.from(t), rpc: async () => ({}) } }));
jest.mock('../../../services/community/store', () => ({ listAuthorPosts: jest.fn(async () => []), hydrateItems: jest.fn(async (r) => r) }));
jest.mock('../../../services/payoutEligibility', () => ({ ...jest.requireActual('../../../services/payoutEligibility'), sellerReadiness: async () => ({ ready: mockReady }) }));
jest.mock('../../../services/planService', () => ({ resolveVendorPlan: () => 'supreme', getPlan: async () => ({ limits: { membership_tiers: 4 } }), isCompedSlug: () => true }));
jest.mock('../../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn(async () => mockFlag) }));
jest.mock('../../../services/razorpayConfig', () => ({ getKeyId: async () => 'k' }));
jest.mock('../../../services/membershipBillingService', () => ({ startPaidSubscription: jest.fn(async () => ({ id: 'sub_n' })) }));
jest.mock('../../../services/membershipPlanChange', () => ({ startPlanChange: jest.fn(async () => ({ subscription: { id: 'sub_c' }, change: { kind: 'upgrade', dueNowInr: 5 } })) }));
jest.mock('../../../services/community/membershipNotify', () => ({ newMember: jest.fn(), welcome: jest.fn(), confirmed: jest.fn(), planChanged: jest.fn(), cancelled: jest.fn(), ended: jest.fn(), renewalReminder: jest.fn() }));
jest.mock('../../../utils/logger', () => ({ auditLog: jest.fn(), securityLog: jest.fn() }));

const fakeDb = require('../../helpers/fakeDb');
const store = require('../../../services/community/store');
const billing = require('../../../services/membershipBillingService');
const change = require('../../../services/membershipPlanChange');
const notify = require('../../../services/community/membershipNotify');
const { MEMBERSHIP_TERMS_VERSION } = require('../../../config/membershipTerms');
const ctl = require('../../../controllers/membershipController');

const end = new Date(Date.now() + 9e8).toISOString();
const act = (text, o) => ({ text, status: 'active', ...o });
const soon = (text) => ({ text, status: 'coming' });
const P = { id: 'p1', host_id: 'h1', status: 'live', name: 'The Collective', tagline: 'A community for curious minds.', faqs: [{ question: 'Q?', answer: 'A.' }] };
const T = (id, price, benefits, o) => ({ id, program_id: 'p1', program: P, name: id, type: price ? 'paid' : 'free', price_inr: price || null, price_inr_yearly: price ? price * 10 : null, status: 'live', perks: [], benefits, position: price, ...o });
const setup = (o = {}) => {
  const tiers = o.tiers || [T('explorer', 0, [act('Public posts')]), T('insider', 99, [act('Articles'), soon('Library')]), T('pro', 499, [soon('Workshop')])];
  mockHolder.db = fakeDb({
    profiles: [{ id: 'h1', username: 'snd', name: 'S', profile_image: null }, { id: 'm1', name: 'M' }],
    community_membership_programs: [{ ...P, tiers }], community_membership_tiers: tiers,
    community_membership_subscriptions: o.subs || [], community_membership_numbers: [], membership_charges: o.charges || [],
  });
};
const run = async (fn, { user = { id: 'm1' }, body = {}, params = {} } = {}) => { const r = { code: 200, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } }; await fn({ user, body, params, headers: {}, ip: '1' }, r); return r; };
const terms = { terms_version: MEMBERSHIP_TERMS_VERSION };
beforeEach(() => { jest.clearAllMocks(); mockFlag = true; mockReady = true; setup(); });

describe('the public page', () => {
  test('carries benefits, what may be bought, and the page text', async () => {
    const { body } = await run(ctl.getPublicSpace, { user: null, params: { username: 'snd' } });
    const by = Object.fromEntries(body.tiers.map((t) => [t.name, t]));
    expect(by.insider).toMatchObject({ opening_soon: false, benefits: [act('Articles'), soon('Library')] });
    expect(by.pro.opening_soon).toBe(true);
    expect(body.storefront_v2).toBe(true);
    expect(body.program).toMatchObject({ tagline: P.tagline, faqs: P.faqs });
  });
  test('a host who cannot take payments yet: paid tiers are opening soon, as checkout would refuse them; free ones stay open', async () => {
    mockReady = false;
    const { body } = await run(ctl.getPublicSpace, { user: null, params: { username: 'snd' } });
    expect(Object.fromEntries(body.tiers.map((t) => [t.name, t.opening_soon]))).toEqual({ explorer: false, insider: true, pro: true });
    expect((await run(ctl.createPaidSubscription, { body: { tier_id: 'insider', ...terms } })).body.code).toBe('seller_not_ready');
  });
  test('older surfaces that only know perks get the active benefits, never the coming ones', async () => {
    const { body } = await run(ctl.getPublicSpace, { user: null, params: { username: 'snd' } });
    expect(body.tiers.find((t) => t.name === 'insider').perks).toEqual(['Articles']);
  });
  test('a host with plain perks is unchanged', async () => {
    setup({ tiers: [T('gold', 299, undefined, { perks: ['A call'] })] });
    const { body } = await run(ctl.getPublicSpace, { user: null, params: { username: 'snd' } });
    expect(body.tiers[0]).toMatchObject({ perks: ['A call'], benefits: [], opening_soon: false });
  });
});

describe('buying', () => {
  test('a tier that is opening soon cannot be bought by typing its address', async () => {
    const r = await run(ctl.createPaidSubscription, { body: { tier_id: 'pro', ...terms } });
    expect(r.code).toBe(409); expect(r.body.code).toBe('opening_soon');
    expect(billing.startPaidSubscription).not.toHaveBeenCalled();
  });
  test('nor moved up to', async () => {
    setup({ subs: [{ id: 's', member_id: 'm1', host_id: 'h1', tier_id: 'insider', status: 'active', razorpay_subscription_id: 'x', current_period_end: end, tier: { price_inr: 99 } }] });
    expect((await run(ctl.createPaidSubscription, { body: { tier_id: 'pro', ...terms } })).code).toBe(409);
    expect(change.startPlanChange).not.toHaveBeenCalled();
  });
  test('needs the current terms, and carries the acceptance to the webhook', async () => {
    for (const bad of [{}, { terms_version: 'old' }]) {
      const r = await run(ctl.createPaidSubscription, { body: { tier_id: 'insider', ...bad } });
      expect(r.code).toBe(400); expect(r.body.code).toBe('terms_required');
    }
    expect((await run(ctl.createPaidSubscription, { body: { tier_id: 'insider', ...terms } })).code).toBe(201);
    expect(billing.startPaidSubscription).toHaveBeenCalledWith(expect.objectContaining({ termsVersion: MEMBERSHIP_TERMS_VERSION }));
  });
  test('until the new page is switched on, nobody is asked for terms they cannot see', async () => {
    mockFlag = false;
    expect((await run(ctl.createPaidSubscription, { body: { tier_id: 'insider' } })).code).toBe(201);
  });
  test('a free join is welcomed once', async () => {
    expect((await run(ctl.joinFree, { body: { tier_id: 'explorer' } })).code).toBe(201);
    expect(notify.welcome).toHaveBeenCalledTimes(1);
  });
});

describe('host writes', () => {
  const host = { id: 'h1' };
  test('benefits are validated and saved', async () => {
    expect((await run(ctl.updateTier, { user: host, params: { id: 'pro' }, body: { benefits: [{ text: 'X', status: 'nope' }] } })).code).toBe(400);
    await run(ctl.updateTier, { user: host, params: { id: 'pro' }, body: { benefits: [act('Workshop', { key: 'monthly_workshop' })] } });
    expect(mockHolder.db.tables.community_membership_tiers.find((t) => t.id === 'pro').benefits).toEqual([act('Workshop', { key: 'monthly_workshop' })]);
  });
  test('before v3.273: nothing is saved, so the tier keeps its perks', async () => {
    const real = mockHolder.db.from; const writes = [];
    mockHolder.db.from = (t) => {
      const q = real(t); const update = q.update;
      q.update = (p) => { writes.push(p); if ('benefits' in p) { const no = { select: () => no, eq: () => no, single: async () => ({ data: null, error: { message: "Could not find the 'benefits' column of 'community_membership_tiers' in the schema cache" } }) }; return no; } return update(p); };
      return q;
    };
    const r = await run(ctl.updateTier, { user: { id: 'h1' }, params: { id: 'pro' }, body: { perks: [], benefits: [act('X')] } });
    expect(r.code).toBe(503);
    expect(writes).toHaveLength(1);
  });
  test('the editor is told which entitlements exist', async () => {
    expect((await run(ctl.getMyMembership, { user: host })).body.entitlements.monthly_workshop).toBeTruthy();
  });
});

describe('one membership, for its member', () => {
  const sub = { id: 's', member_id: 'm1', host_id: 'h1', tier_id: 'insider', status: 'active', razorpay_subscription_id: 'x', current_period_end: end, started_at: '2026-12-23', billing_cadence: 'monthly' };
  const charge = (id, o) => ({ id, member_id: 'm1', host_id: 'h1', tier_id: 'insider', kind: 'subscription', customer_total: '99.00', commission_applied: 6, vendor_amount: 93, payment_status: 'paid', paid_at: '2026-12-23T00:00:00Z', razorpay_payment_id: 'pay_1', collected_by: 'Seller Co', ...o });
  beforeEach(() => setup({ subs: [{ ...sub, tier: { name: 'insider', type: 'paid', price_inr: 99 } }], charges: [charge('c1'), charge('c2', { member_id: 'other' }), charge('c3', { host_id: 'h2' })] }));

  test('benefits include the tiers below, each with its status', async () => {
    const { body } = await run(ctl.getMyMembershipWith, { params: { username: 'snd' } });
    expect(body.subscription).toMatchObject({ status: 'active', paid: true });
    expect(body.benefits).toEqual([act('Articles', { tier: 'insider' }), { ...soon('Library'), tier: 'insider' }, act('Public posts', { tier: 'explorer' })]);
  });
  test('only posts that are for members and open to them', async () => {
    store.hydrateItems.mockResolvedValueOnce([{ id: 1, audience: 'public' }, { id: 2, audience: 'tier', title: 'Mine', url: '/x' }, { id: 3, audience: 'tier', locked: true }]);
    expect((await run(ctl.getMyMembershipWith, { params: { username: 'snd' } })).body.posts.map((p) => p.id)).toEqual([2]);
  });
  test('receipts are theirs, with this host, and show nothing about the host’s earnings', async () => {
    const { body } = await run(ctl.getMyMembershipWith, { params: { username: 'snd' } });
    expect(body.receipts.map((r) => r.id)).toEqual(['c1']);
    expect(JSON.stringify(body)).not.toMatch(/commission|vendor_amount/);
  });
  test('a receipt opens only for the person who paid', async () => {
    const r = await run(ctl.getReceipt, { params: { id: 'c1' } });
    expect(r.body.receipt).toMatchObject({ number: 'MR-C1', amount: 99, tier_name: 'insider', payment_id: 'pay_1', collected_by: 'Seller Co', host: { name: 'S' } });
    expect((await run(ctl.getReceipt, { params: { id: 'c2' } })).code).toBe(404);
  });
  test('never a member of this host: 404', async () => {
    setup(); expect((await run(ctl.getMyMembershipWith, { params: { username: 'snd' } })).code).toBe(404);
  });
});
