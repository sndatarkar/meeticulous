'use strict';
// deleteTier must refuse a tier that still has members holding it (active or
// past_due, which includes a paid cancel still running to period end). Deleting
// it would cascade-delete their subscription rows while their Razorpay
// subscriptions kept charging, with no access left.

let mockState;

jest.mock('../../../config/supabase', () => {
  const from = (table) => {
    const q = {
      select: (cols, opts) => { q._head = !!(opts && opts.head); return q; },
      eq: () => q,
      in: () => q,
      maybeSingle: async () => ({ data: mockState.tier, error: null }),
      delete: () => { mockState.deleted.push(table); return q; },
      then: (resolve) => resolve(q._head
        ? { count: mockState.countError ? null : mockState.members, error: mockState.countError || null }
        : { data: null, error: null }),
    };
    return q;
  };
  return { supabaseAdmin: { from } };
});

const { deleteTier } = require('../../../controllers/membershipController');

const run = async () => {
  const res = { statusCode: 200 };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  await deleteTier({ user: { id: 'host-1' }, params: { id: 'tier-1' } }, res);
  return res;
};

beforeEach(() => {
  mockState = { tier: { id: 'tier-1', program: { host_id: 'host-1' } }, members: 0, deleted: [] };
});

test('refuses to delete a tier that still has members, and deletes nothing', async () => {
  mockState.members = 3;
  const res = await run();
  expect(res.statusCode).toBe(409);
  expect(res.body.message).toMatch(/3 members/);
  expect(res.body.message).toMatch(/Draft/);
  expect(mockState.deleted).toEqual([]);
});

test('one member reads in the singular', async () => {
  mockState.members = 1;
  const res = await run();
  expect(res.statusCode).toBe(409);
  expect(res.body.message).toMatch(/1 member\b/);
});

test('deletes a tier with no members', async () => {
  const res = await run();
  expect(res.statusCode).toBe(200);
  expect(res.body).toEqual({ ok: true });
  expect(mockState.deleted).toEqual(['community_membership_tiers']);
});

test('fails closed when the member count cannot be read', async () => {
  mockState.countError = { message: 'timeout' };
  const res = await run();
  expect(res.statusCode).toBe(503);
  expect(res.body.message).toMatch(/try again/i);
  expect(mockState.deleted).toEqual([]);
});

test('fails closed when the count comes back empty', async () => {
  mockState.members = null;
  const res = await run();
  expect(res.statusCode).toBe(503);
  expect(mockState.deleted).toEqual([]);
});

test('still 404s a tier the host does not own', async () => {
  mockState.tier = { id: 'tier-1', program: { host_id: 'someone-else' } };
  const res = await run();
  expect(res.statusCode).toBe(404);
  expect(mockState.deleted).toEqual([]);
});
