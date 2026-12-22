/**
 * tests/unit/deleteSoldGoods.test.js
 * Deleting a course or digital product must never take sold rows with it.
 * course_purchases / product_purchases are ON DELETE CASCADE, so a plain
 * delete would wipe buyer access and the sale rows payouts, ledger and
 * withholding read. Sold (paid or refunded) → 409 "hide it instead";
 * unsold → deleted as before.
 */
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn(), rpc: jest.fn() } }));
jest.mock('../../services/planService', () => ({ isFreeSlug: jest.fn(), resolveVendorPlan: (p) => p.plan }));
jest.mock('../../services/platformConfig', () => ({ getConfig: jest.fn() }));
jest.mock('../../services/razorpayConfig', () => ({}));
jest.mock('../../utils/logger', () => ({ auditLog: jest.fn(), securityLog: jest.fn() }));

const { supabaseAdmin } = require('../../config/supabase');
const { deleteCourse } = require('../../controllers/courseController');
const { deleteProduct } = require('../../controllers/productController');

const res = () => {
  const r = {};
  r.status = jest.fn().mockReturnValue(r);
  r.json = jest.fn().mockReturnValue(r);
  return r;
};
const req = { params: { id: 'item-1' }, user: { id: 'host-1' } };

// Wires the purchases count + the item delete; records what was asked.
function wire({ itemTable, purchaseTable, fk, count, countError = null }) {
  const seen = { deleted: false, countFilter: null };
  supabaseAdmin.from.mockImplementation((table) => {
    if (table === purchaseTable) return {
      select: (_cols, opts) => ({
        eq: (col, val) => ({
          in: (scol, statuses) => {
            seen.countFilter = { head: opts?.head, col, val, scol, statuses };
            return Promise.resolve({ count, error: countError });
          },
        }),
      }),
    };
    if (table === itemTable) return {
      delete: () => ({ eq: () => ({ eq: () => { seen.deleted = true; return Promise.resolve({ error: null }); } }) }),
    };
    throw new Error(`unexpected table ${table}`);
  });
  seen.fk = fk;
  return seen;
}

const cases = [
  ['deleteCourse', deleteCourse, { itemTable: 'courses', purchaseTable: 'course_purchases', fk: 'course_id' }],
  ['deleteProduct', deleteProduct, { itemTable: 'products', purchaseTable: 'product_purchases', fk: 'product_id' }],
];

beforeEach(() => jest.clearAllMocks());

describe.each(cases)('%s — sold items are hidden, not deleted', (_name, handler, t) => {
  test('sold (paid or refunded) → 409, nothing deleted', async () => {
    const seen = wire({ ...t, count: 2 });
    const r = res();
    await handler(req, r);
    expect(r.status).toHaveBeenCalledWith(409);
    expect(r.json).toHaveBeenCalledWith(expect.objectContaining({
      message: 'People have bought this. Hide it instead so they keep access.',
    }));
    expect(seen.deleted).toBe(false);
    expect(seen.countFilter).toEqual({
      head: true, col: t.fk, val: 'item-1', scol: 'payment_status', statuses: ['paid', 'refunded'],
    });
  });

  test('unsold → deleted', async () => {
    const seen = wire({ ...t, count: 0 });
    const r = res();
    await handler(req, r);
    expect(seen.deleted).toBe(true);
    expect(r.status).not.toHaveBeenCalled();
    expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringMatching(/deleted/) }));
  });

  test('purchase check fails → nothing deleted (fail closed)', async () => {
    const seen = wire({ ...t, count: null, countError: { message: 'boom' } });
    const r = res();
    await handler(req, r);
    expect(seen.deleted).toBe(false);
    expect(r.status).toHaveBeenCalledWith(500);
  });
});
