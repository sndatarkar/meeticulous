'use strict';
// A goods sale with commission must carry a BAS-COM invoice to the host. Minting is
// best-effort at capture, so the GST exceptions scan is where a miss surfaces.
const mockTables = {};
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {
    from: (table) => {
      const q = { then: (res, rej) => Promise.resolve(mockTables[table] || { data: [], error: null }).then(res, rej) };
      for (const m of ['select', 'eq', 'gt', 'gte', 'lt']) q[m] = () => q;
      return q;
    },
  },
}));
jest.mock('../../services/gst/gstEngine', () => ({
  fetchInvoiceRows: async () => [
    { id: 'i1', source_type: 'commission_product', source_id: 'pp-invoiced', taxable_value: 50, cgst: 0, sgst: 0, igst: 9, total: 59, place_of_supply: '27', buyer_gstin: '27ABCDE1234F1Z5' },
  ],
}));
const { buildIssues } = require('../../services/gst/gstExceptions');

test('flags each paid goods sale with commission that has no commission invoice', async () => {
  mockTables.product_purchases = { data: [{ id: 'pp-invoiced' }, { id: 'pp-missing' }] };
  mockTables.course_purchases = { data: [{ id: 'cp-missing' }] };
  mockTables.membership_charges = { data: [{ id: 'mc-missing' }] };
  const { issues } = await buildIssues({ from: '2026-12-01', to: '2027-01-01' });
  const missing = issues.filter((i) => i.type === 'TXN_WITHOUT_INVOICE').map((i) => `${i.sourceType}:${i.sourceId}`).sort();
  expect(missing).toEqual(['commission_course:cp-missing', 'commission_membership:mc-missing', 'commission_product:pp-missing']);
});
