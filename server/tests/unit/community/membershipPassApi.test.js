'use strict';
// What the pass UIs read (v3.251): the public space carries pass family,
// colourway, badge and seat state per tier plus the viewer's member no. / Pass ID;
// /my-subscriptions carries everything the guest wallet pass + Details need.

const S = {};
jest.mock('../../../config/supabase', () => {
  const builder = (table) => {
    const q = { _head: false };
    q.select = (c, o) => { if (o && o.head) q._head = true; return q; };
    q.eq = () => q; q.in = () => q; q.order = () => q;
    q.maybeSingle = async () => ({ data: (S.maybe[table] || []).shift() ?? null, error: null });
    q.then = (res, rej) => Promise.resolve(
      q._head ? { count: S.count[table] ?? 0, error: null } : { data: S.rows[table] ?? [], error: null },
    ).then(res, rej);
    return q;
  };
  return { supabaseAdmin: { from: (t) => builder(t) } };
});
jest.mock('../../../services/community/store', () => ({ listAuthorPosts: async () => [], hydrateItems: async () => [] }));

const ctl = require('../../../controllers/membershipController');
const mkRes = () => { const r = {}; r.status = (c) => { r.statusCode = c; return r; }; r.json = (b) => { r.body = b; return r; }; return r; };

const patron = {
  id: 'tp', name: 'Patron', type: 'paid', status: 'live', position: 1, price_inr: 1499, price_inr_yearly: 14390,
  perks: ['1:1 call'], badge: 'Limited', max_members: 50, pass_colourway: 'vip', description: 'VIP',
};
const friends = { id: 'tf', name: 'Friends', type: 'free', status: 'live', position: 0, price_inr: null, perks: [], max_members: null };

beforeEach(() => {
  Object.assign(S, { maybe: {}, rows: {}, count: {} });
});

describe('GET /space/:username', () => {
  const setup = (viewerSub) => {
    S.maybe.profiles = [{ id: 'h1', username: 'sndatarkar', name: 'Shubham', profile_image: null }];
    S.maybe.community_membership_programs = [{ name: 'Vault', pass_family: 'stamp', tiers: [patron, friends] }];
    S.maybe.community_membership_subscriptions = viewerSub ? [viewerSub] : [];
    S.maybe.community_membership_numbers = [{ member_no: 42 }];
    S.rows.community_membership_subscriptions = [...Array(41)].map(() => ({ tier_id: 'tp' })).concat([{ tier_id: 'tf' }]);
    S.count.community_membership_subscriptions = 42;
  };

  test('tiers carry pass style, badge and seat state; program carries the family', async () => {
    setup(null);
    const res = mkRes();
    await ctl.getPublicSpace({ params: { username: 'sndatarkar' } }, res);
    expect(res.body.program.pass_family).toBe('stamp');
    const p = res.body.tiers.find((t) => t.id === 'tp');
    expect(p).toMatchObject({ badge: 'Limited', pass_colourway: 'vip', max_members: 50, member_count: 41 });
    expect(p.seats).toEqual({ capped: true, left: 9, full: false, showLeft: true });
    expect(res.body.tiers.find((t) => t.id === 'tf').seats.capped).toBe(false);
  });

  test("the viewer's pass carries member no., Pass ID, seat and cancel flag", async () => {
    setup({ tier_id: 'tp', status: 'active', seat_no: 7, cancel_at_period_end: true, razorpay_subscription_id: 'sub_1', current_period_end: '2027-01-11T00:00:00Z' });
    const res = mkRes();
    await ctl.getPublicSpace({ user: { id: 'm1' }, params: { username: 'sndatarkar' } }, res);
    expect(res.body.viewer_membership).toMatchObject({
      member_no: '0042', pass_id: 'SNDA-PA-0042', seat_no: 7, cancel_at_period_end: true,
    });
  });
});

describe('GET /my-subscriptions', () => {
  test('each pass carries tier, program style, cadence, numbers and host', async () => {
    S.rows.community_membership_subscriptions = [{
      id: 's1', host_id: 'h1', tier_id: 'tp', status: 'active', current_period_end: '2027-01-11T00:00:00Z',
      started_at: '2026-11-02T00:00:00Z', razorpay_subscription_id: 'sub_1', billing_cadence: 'annual',
      cancel_at_period_end: false, seat_no: 7, tier: patron,
    }];
    S.rows.profiles = [{ id: 'h1', name: 'Shubham', username: 'sndatarkar', profile_image: 'a.png' }];
    S.rows.community_membership_programs = [{ host_id: 'h1', name: 'Vault', pass_family: 'stamp' }];
    S.rows.community_membership_numbers = [{ host_id: 'h1', member_no: 42 }];
    const res = mkRes();
    await ctl.getMySubscriptions({ user: { id: 'm1' } }, res);
    const s = res.body.subscriptions[0];
    expect(s).toMatchObject({
      billing_cadence: 'annual', cancel_at_period_end: false, seat_no: 7,
      member_no: '0042', pass_id: 'SNDA-PA-0042',
      program: { name: 'Vault', pass_family: 'stamp' },
      host: { name: 'Shubham', username: 'sndatarkar', avatar_url: 'a.png' },
    });
    expect(s.tier).toMatchObject({
      name: 'Patron', price_inr_yearly: 14390, perks: ['1:1 call'], badge: 'Limited', pass_colourway: 'vip', position: 1,
    });
  });

  test('a row from before v3.247/v3.251 still reads as monthly with no numbers', async () => {
    S.rows.community_membership_subscriptions = [{ id: 's1', host_id: 'h1', status: 'active', tier: friends }];
    const res = mkRes();
    await ctl.getMySubscriptions({ user: { id: 'm1' } }, res);
    expect(res.body.subscriptions[0]).toMatchObject({ billing_cadence: 'monthly', cancel_at_period_end: false, member_no: null, pass_id: null });
  });
});
