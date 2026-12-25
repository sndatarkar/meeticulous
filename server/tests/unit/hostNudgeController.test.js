'use strict';
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../services/planService', () => ({ getRate: jest.fn(async () => 9), resolveVendorPlan: () => 'pro', isFreeSlug: () => false }));
jest.mock('../../services/proTaste', () => ({}));

const { supabaseAdmin } = require('../../config/supabase');
const { DISMISSIBLE, getHostNudges } = require('../../controllers/hostNudgeController');

describe('host nudge dismissal', () => {
  it('allows the calendar nudge to be dismissed', () => {
    expect(DISMISSIBLE.has('calendar')).toBe(true);
  });
  it('never allows kyc', () => {
    expect(DISMISSIBLE.has('kyc')).toBe(false);
  });
});

it('returns the real Pro saving beside the commission paid', async () => {
  supabaseAdmin.from.mockImplementation((t) => {
    const c = {};
    for (const m of ['select', 'eq', 'gt']) c[m] = () => c;
    c.maybeSingle = async () => ({ data: {} });
    c.then = (ok) => ok({ data: t === 'bookings' ? [{ commission_applied: 90 }, { commission_applied: 90 }] : [], error: null });
    return c;
  });
  const res = { json: jest.fn() };
  await getHostNudges({ user: { id: 'h1' } }, res);
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
    commissionPaid: 180, proSaving: require('../../lib/proSaving').proSavingFromCommission(180, 9),
  }));
});

it('a host with a GSTIN gets the smaller saving', async () => {
  supabaseAdmin.from.mockImplementation((t) => {
    const c = {};
    for (const m of ['select', 'eq', 'gt']) c[m] = () => c;
    c.maybeSingle = async () => ({ data: { billing_details: { gstin: 'x' } } });
    c.then = (ok) => ok({ data: t === 'bookings' ? [{ commission_applied: 180 }] : [], error: null });
    return c;
  });
  const res = { json: jest.fn() };
  await getHostNudges({ user: { id: 'h1' } }, res);
  expect(res.json.mock.calls[0][0].proSaving).toBe(require('../../lib/proSaving').proSavingFromCommission(180, 9, { hasGstin: true }));
});
