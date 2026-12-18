/**
 * tests/unit/vendorToggleFreeCap.test.js
 *
 * Audit B / F7: the free-service cap (limits.free_services) holds on EVERY path that
 * can make a ₹0 service active — including the vendor toggle route, which used to
 * check only the total active-service cap. And is_active must be a real boolean:
 * a string "true" slipped past the controller's `=== true` transition check.
 */
let mockService;
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {
    from: () => {
      const b = {
        select: () => b, eq: () => b, update: () => b,
        single: async () => ({ data: mockService, error: null }),
      };
      return b;
    },
  },
}));
jest.mock('../../middleware/planMiddleware', () => ({
  canActivateMore: jest.fn(async () => ({ ok: true })),
  canAddFreeService: jest.fn(async () => ({ ok: false, status: 403, message: 'You can list up to 2 free services.' })),
}));

const { toggleService } = require('../../controllers/vendorController');
const { canAddFreeService } = require('../../middleware/planMiddleware');
const { serviceWriteRules, validate } = require('../../middleware/validate');

const res = () => { const r = {}; r.status = jest.fn(() => r); r.json = jest.fn(() => r); return r; };

beforeEach(() => jest.clearAllMocks());

test('activating an inactive ₹0 service past the free cap → 403 upgrade_required', async () => {
  mockService = { id: 's1', host_id: 'h1', is_active: false, price: 0 };
  const r = res();
  await toggleService({ params: { id: 's1' }, user: { id: 'h1' } }, r);
  expect(canAddFreeService).toHaveBeenCalledWith('h1', { excludeId: 's1' });
  expect(r.status).toHaveBeenCalledWith(403);
  expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ upgrade_required: true }));
});

test('activating a paid service skips the free cap', async () => {
  mockService = { id: 's1', host_id: 'h1', is_active: false, price: 500 };
  const r = res();
  await toggleService({ params: { id: 's1' }, user: { id: 'h1' } }, r);
  expect(canAddFreeService).not.toHaveBeenCalled();
  expect(r.status).not.toHaveBeenCalledWith(403);
});

test('deactivating a ₹0 service skips the free cap', async () => {
  mockService = { id: 's1', host_id: 'h1', is_active: true, price: 0 };
  await toggleService({ params: { id: 's1' }, user: { id: 'h1' } }, res());
  expect(canAddFreeService).not.toHaveBeenCalled();
});

const runRules = async (body) => {
  const req = { body };
  for (const rule of serviceWriteRules) await rule.run(req);
  const r = res();
  const next = jest.fn();
  validate(req, r, next);
  return { r, next };
};

test('is_active as the string "true" → 422', async () => {
  const { r, next } = await runRules({ is_active: 'true' });
  expect(next).not.toHaveBeenCalled();
  expect(r.status).toHaveBeenCalledWith(422);
});

test('is_active as a boolean passes', async () => {
  const { next } = await runRules({ is_active: true });
  expect(next).toHaveBeenCalled();
});
