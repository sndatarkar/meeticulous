'use strict';
// F18 (host plans audit 2026-12-18): admin plan assignment had two gaps.
//  1. Any admin with plans.manage could assign a hidden (inactive) tier such as
//     Supreme, the "sees every guest phone" god tier. Only a super admin may.
//  2. Moving a host to Starter left their live Razorpay mandate charging, and the
//     next charge silently re-granted Pro.
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
const { checkPlanAssignment } = require('../../services/planAssignGuard');

const SUPER = { permissions: ['*'] };
const OPS = { permissions: ['plans.manage'] };
const SUPREME = { slug: 'supreme', name: 'Supreme', active: false };
const PRO = { slug: 'premium', name: 'Pro', active: true };
const STARTER = { slug: 'free', name: 'Starter', active: true };
const LIVE = { subscription_status: 'active', razorpay_subscription_id: 'sub_1' };

test('a hidden tier needs a super admin', () => {
  expect(checkPlanAssignment({ admin: OPS, plan: SUPREME, profile: {} }))
    .toEqual({ ok: false, status: 403, message: 'Only a super admin can assign Supreme.' });
  expect(checkPlanAssignment({ admin: SUPER, plan: SUPREME, profile: {} })).toEqual({ ok: true });
});

test('Starter over a live mandate is refused', () => {
  expect(checkPlanAssignment({ admin: SUPER, plan: STARTER, profile: LIVE })).toEqual({
    ok: false, status: 409,
    message: 'This host has a live Pro mandate. Cancel it first, or it will re-grant Pro at the next charge.',
  });
});

test('an active tier by a non-super admin is fine', () => {
  expect(checkPlanAssignment({ admin: OPS, plan: PRO, profile: LIVE })).toEqual({ ok: true });
  expect(checkPlanAssignment({ admin: OPS, plan: STARTER, profile: { subscription_status: 'cancelled', razorpay_subscription_id: 'sub_1' } })).toEqual({ ok: true });
});

test('an inactive FREE row (e.g. starter_legacy) is not treated as a hidden paid tier', () => {
  expect(checkPlanAssignment({ admin: OPS, plan: { slug: 'starter_legacy', name: 'Starter (legacy)', active: false }, profile: {} })).toEqual({ ok: true });
});

// Review fix: a renewal in retry ('pending') or a switch waiting for its first
// charge ('authenticated') is still a live mandate that will re-grant Pro.
test.each(['pending', 'authenticated'])('Starter over a %s mandate is refused too', (status) => {
  const r = checkPlanAssignment({ admin: SUPER, plan: STARTER, profile: { subscription_status: status, razorpay_subscription_id: 'sub_1' } });
  expect(r).toMatchObject({ ok: false, status: 409 });
});

// Founder 2026-12-18: Founding Pro is a live offer until the first 100 hosts, not
// a hidden tier — its row is archived only so it never shows as self-serve.
test('Founding Pro is not a hidden tier: any plans.manage admin may assign it', () => {
  expect(checkPlanAssignment({ admin: OPS, plan: { slug: 'premium_founding', name: 'Pro (Founding)', active: false }, profile: {} }))
    .toEqual({ ok: true });
});
