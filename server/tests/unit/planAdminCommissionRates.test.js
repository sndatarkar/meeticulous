'use strict';
// The plan editor used to write only the commission_percentage scalar, while every
// checkout reads commission_rates first (planService.getRate). An admin edit changed
// the number on the plan cards and not the number charged. These keep the two in step.
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../utils/httpError', () => ({ safeError: (res, e) => res.status(500).json({ message: e.message }) }));
jest.mock('../../services/auditService', () => ({ audit: jest.fn() }));
jest.mock('../../services/razorpaySubscriptions', () => ({ PLAN_ID_COLUMN: { monthly: 'razorpay_plan_id_monthly', annual: 'razorpay_plan_id_annual' }, ensureRazorpayPlan: jest.fn() }));
jest.mock('../../services/planGiftService', () => ({ getActiveGift: jest.fn() }));

const { supabaseAdmin } = require('../../config/supabase');
const planService = require('../../services/planService');
const ctrl = require('../../controllers/planAdminController');

const RATES = { appointments: 9, products: 12, courses: 12, memberships: 12, appointment_band_inr: null, appointment_rate_above_band: null };
const mockRes = () => { const r = {}; r.status = jest.fn(() => r); r.json = jest.fn(() => r); r.set = jest.fn(() => r); r.setHeader = jest.fn(() => r); return r; };

/** One-table fake: records the written row; reads return `current`. */
const db = (current) => {
  const written = {};
  const c = {};
  for (const m of ['select', 'eq', 'neq', 'order', 'limit']) c[m] = jest.fn(() => c);
  c.update = jest.fn((row) => { Object.assign(written, row); return c; });
  c.insert = jest.fn((row) => { Object.assign(written, row); return c; });
  c.maybeSingle = jest.fn(() => Promise.resolve({ data: written.slug ? { sort_order: 3 } : current, error: null }));
  c.single = jest.fn(() => Promise.resolve({ data: { ...current, ...written }, error: null }));
  supabaseAdmin.from.mockReturnValue(c);
  return written;
};
const update = async (current, body) => {
  const written = db(current);
  const res = mockRes();
  await ctrl.updatePlan({ params: { id: 'p1' }, body }, res);
  return { written, res };
};

beforeEach(() => jest.clearAllMocks());

test('the four rates are saved, and the scalar follows appointments', async () => {
  const { written } = await update({ commission_rates: RATES }, { commission_rates: { appointments: 8, products: 11, courses: 11, memberships: 10 } });
  expect(written.commission_rates).toEqual({ ...RATES, appointments: 8, products: 11, courses: 11, memberships: 10 });
  expect(written.commission_percentage).toBe(8);
});

test('a scalar-only edit also moves the appointments rate that checkout charges', async () => {
  const { written } = await update({ commission_rates: RATES }, { commission_percentage: 7 });
  expect(written.commission_rates).toEqual({ ...RATES, appointments: 7 });
  expect(written.commission_percentage).toBe(7);
});

test('an edit that names no rate leaves both columns alone', async () => {
  const { written } = await update({ commission_rates: RATES }, { name: 'Starter' });
  expect(written).not.toHaveProperty('commission_rates');
  expect(written).not.toHaveProperty('commission_percentage');
});

test('a row without a map keeps pricing from its scalar', async () => {
  const { written } = await update({ commission_rates: null }, { commission_percentage: 0 });
  expect(written.commission_percentage).toBe(0);
  expect(written).not.toHaveProperty('commission_rates');
});

test.each([[-1], [101], ['abc'], [null], ['']])('rate %p is refused and nothing is written', async (bad) => {
  const { written, res } = await update({ commission_rates: RATES }, { commission_rates: { products: bad } });
  expect(res.status).toHaveBeenCalledWith(400);
  expect(written).toEqual({});
});

test('a rate key we do not charge on is ignored', async () => {
  const { written } = await update({ commission_rates: RATES }, { commission_rates: { appointments: 9, tips: 50 } });
  expect(written.commission_rates).toEqual(RATES);
});

test('a cloned plan keeps the goods rates', async () => {
  const src = { name: 'Pro', commission_percentage: 0, commission_rates: { ...RATES, appointments: 0, products: 6 } };
  const written = db(src);
  supabaseAdmin.from().maybeSingle.mockResolvedValue({ data: null, error: null });
  await ctrl.clonePlan({ params: { id: 'p1' } }, mockRes());
  expect(written.commission_rates).toEqual(src.commission_rates);
});

test('the public plan list carries the rates checkout uses', async () => {
  jest.spyOn(planService, 'loadPlans').mockResolvedValue(new Map([['free', { slug: 'free', active: true, commission_percentage: 9, commission_rates: RATES }]]));
  const res = mockRes();
  await ctrl.publicPlans({}, res);
  expect(res.json.mock.calls[0][0][0].commission_rates).toEqual(RATES);
});

describe('appointments_all_in (the commission covers the payment charge and tax)', () => {
  const ALL_IN = { ...RATES, appointments_all_in: true };

  test('editing a rate or the name never drops the switch', async () => {
    expect((await update({ commission_rates: ALL_IN }, { commission_percentage: 8 })).written.commission_rates)
      .toEqual({ ...ALL_IN, appointments: 8 });
    expect((await update({ commission_rates: ALL_IN }, { name: 'Starter' })).written).not.toHaveProperty('commission_rates');
  });

  test('the switch is saved on and off, as a boolean', async () => {
    expect((await update({ commission_rates: RATES }, { commission_rates: { appointments_all_in: true } })).written.commission_rates).toEqual(ALL_IN);
    expect((await update({ commission_rates: ALL_IN }, { commission_rates: { appointments_all_in: false } })).written.commission_rates)
      .toEqual({ ...RATES, appointments_all_in: false });
  });

  test('anything but true or false is refused', async () => {
    const { written, res } = await update({ commission_rates: RATES }, { commission_rates: { appointments_all_in: 'yes' } });
    expect(res.status).toHaveBeenCalledWith(400);
    expect(written).toEqual({});
  });

  test.each([
    ['turned on for a 0% plan', { ...RATES, appointments: 0 }, { commission_rates: { appointments_all_in: true } }],
    ['the rate lowered to 0 while it is on', ALL_IN, { commission_rates: { appointments: 0 } }],
    ['the same through the scalar', ALL_IN, { commission_percentage: 0 }],
    ['both sent together', RATES, { commission_rates: { appointments: 0, appointments_all_in: true } }],
  ])('refused, nothing written: %s', async (_n, current, body) => {
    const { written, res } = await update({ commission_rates: current, commission_percentage: current.appointments }, body);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json.mock.calls[0][0].message).toMatch(/0% commission cannot cover/i);
    expect(written).toEqual({});
  });

  test('a row with no appointments rate in its map is judged by its scalar', async () => {
    const { res } = await update({ commission_rates: null, commission_percentage: 0 }, { commission_rates: { appointments_all_in: true } });
    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('a 0% plan may turn it off, or go to 0% and off in one save', async () => {
    expect((await update({ commission_rates: ALL_IN }, { commission_rates: { appointments: 0, appointments_all_in: false } })).written.commission_rates)
      .toEqual({ ...ALL_IN, appointments: 0, appointments_all_in: false });
  });

  test('a new plan at 0% cannot have it on', async () => {
    const written = db(null);
    const res = mockRes();
    await ctrl.createPlan({ body: { name: 'X', active: false, commission_rates: { appointments_all_in: true } } }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(written).toEqual({});
  });

  test('cannot be turned on while bookings.all_in does not exist, but other edits still save', async () => {
    const noColumn = async (current, body) => {
      const written = db(current);
      const plans = supabaseAdmin.from();
      const bookings = { select: () => bookings, limit: async () => ({ data: null, error: { code: '42703', message: 'column bookings.all_in does not exist' } }) };
      supabaseAdmin.from.mockImplementation((t) => (t === 'bookings' ? bookings : plans));
      const res = mockRes();
      await ctrl.updatePlan({ params: { id: 'p1' }, body }, res);
      return { written, res };
    };
    const on = await noColumn({ commission_rates: RATES }, { commission_rates: { appointments_all_in: true } });
    expect(on.res.status).toHaveBeenCalledWith(409);
    expect(on.res.json.mock.calls[0][0].message).toMatch(/v3\.282/);
    expect(on.written).toEqual({});
    const off = await noColumn({ commission_rates: ALL_IN }, { commission_rates: { appointments_all_in: false } });
    expect(off.written.commission_rates.appointments_all_in).toBe(false);
  });

  test('on a row with no rate map, the scalar still sets every rate', async () => {
    const { written } = await update({ commission_rates: null, commission_percentage: 9 }, { commission_rates: { appointments_all_in: true } });
    expect(written).toEqual(expect.objectContaining({ commission_rates: { appointments_all_in: true } }));
    expect(written).not.toHaveProperty('commission_percentage');
  });
});
