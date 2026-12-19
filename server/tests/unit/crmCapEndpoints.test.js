/**
 * tests/unit/crmCapEndpoints.test.js
 *
 * Audit B / F3: the Starter CRM cap (limits.crm) holds on EVERY endpoint, not just
 * the list. A client outside the N most-recent is unreachable by detail, notes or
 * resolve, and a Starter host cannot resolve a raw 'p:' / 'e:' key.
 */
let mockTables;
const mockMatch = (row, filters) => filters.every(([k, v, op]) =>
  op === 'in' ? v.includes(row[k]) : row[k] === v);
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {
    from: (table) => {
      const filters = [];
      let insertRow = null;
      const rows = () => (mockTables[table] || []).filter((r) => mockMatch(r, filters));
      const b = {
        select: () => b, order: () => b, limit: () => b,
        eq: (k, v) => { filters.push([k, v]); return b; },
        in: (k, v) => { filters.push([k, v, 'in']); return b; },
        insert: (row) => { insertRow = { id: `00000000-0000-4000-8000-${String(Date.now() % 1e12).padStart(12, '0')}`, attributes: {}, ...row }; (mockTables[table] ||= []).push(insertRow); return b; },
        update: () => b, delete: () => b,
        maybeSingle: async () => ({ data: insertRow || rows()[0] || null, error: null }),
        single: async () => ({ data: insertRow || rows()[0] || null, error: null }),
        then: (res) => res({ data: insertRow ? [insertRow] : rows(), error: null }),
      };
      return b;
    },
  },
}));

const c = require('../../controllers/crmController');
const { publicKey } = require('../../services/crmService');

const OLD_GUEST = '11111111-1111-4111-8111-111111111111';
const NEW_GUEST = '22222222-2222-4222-8222-222222222222';
const HOST = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const daysAgo = (d) => new Date(Date.now() - d * 86400000).toISOString();
const bk = (id, guest, name, phone, d) => ({ id, host_id: HOST, guest_id: guest, guest_name: name, guest_phone: phone,
  customer_total: 500, status: 'completed', payment_status: 'paid', scheduled_at: daysAgo(d), created_at: daysAgo(d) });

const starter = (extra = {}) => ({ user: { id: HOST }, vendorPlan: 'starter', vendorPlanData: { limits: { crm: 1 } }, ...extra });
const pro = (extra = {}) => ({ user: { id: HOST }, vendorPlan: 'pro', vendorPlanData: { limits: { crm: -1 } }, ...extra });
const res = () => { const r = {}; r.status = jest.fn(() => r); r.json = jest.fn(() => r); r.end = jest.fn(() => r); return r; };
const code = (r) => (r.status.mock.calls.length ? r.status.mock.calls[0][0] : 200);

beforeEach(() => {
  mockTables = {
    bookings: [bk('b1', OLD_GUEST, 'Old', '9000000001', 90), bk('b2', NEW_GUEST, 'New', '9000000002', 1)],
    crm_customers: [], crm_notes: [],
  };
});

describe('CRM endpoints honour the Starter cap', () => {
  test('detail of a client beyond the cap → 404', async () => {
    const r = res();
    await c.getCustomer(starter({ params: { id: OLD_GUEST } }), r);
    expect(code(r)).toBe(404);
  });

  test('detail of a client inside the cap → 200, key is opaque', async () => {
    const r = res();
    await c.getCustomer(starter({ params: { id: NEW_GUEST } }), r);
    expect(code(r)).toBe(200);
    expect(r.json.mock.calls[0][0].customer.customer_key).toMatch(/^h:/);
  });

  test('adding a note to a client beyond the cap → 404', async () => {
    const r = res();
    await c.addNote(starter({ params: { id: OLD_GUEST }, body: { body: 'hi' } }), r);
    expect(code(r)).toBe(404);
  });

  test('listing notes of a client beyond the cap → 404', async () => {
    const r = res();
    await c.listNotes(starter({ params: { id: OLD_GUEST } }), r);
    expect(code(r)).toBe(404);
  });

  test('resolve with a raw phone key → 404 on Starter, 200 on Pro', async () => {
    const r1 = res();
    await c.resolveCustomer(starter({ body: { customer_key: 'p:9000000002' } }), r1);
    expect(code(r1)).toBe(404);
    const r2 = res();
    await c.resolveCustomer(pro({ body: { customer_key: 'p:9000000001' } }), r2);
    expect(code(r2)).toBe(200);
  });

  test('resolve with the h: key of the visible client → 200; of a hidden client → 404', async () => {
    const r1 = res();
    await c.resolveCustomer(starter({ body: { customer_key: publicKey(HOST, 'p:9000000002') } }), r1);
    expect(code(r1)).toBe(200);
    expect(r1.json.mock.calls[0][0].id).toBeTruthy();
    const r2 = res();
    await c.resolveCustomer(starter({ body: { customer_key: publicKey(HOST, 'p:9000000001') } }), r2);
    expect(code(r2)).toBe(404);
  });

  test('Pro reaches every client', async () => {
    const r = res();
    await c.getCustomer(pro({ params: { id: OLD_GUEST } }), r);
    expect(code(r)).toBe(200);
  });
});
