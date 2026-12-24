'use strict';
/**
 * Credit notes in the GST figures: they reduce the month they are dated in, the working
 * papers and the ledger agree, and only a refund with no note is an exception.
 */
const mockTables = {};
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {
    from: (table) => {
      const { data, error, inserted } = mockTables[table] || { data: [], error: null };
      const all = { data, error: error || null, count: data ? data.length : null };
      const one = async () => ({ data: inserted || (data || [])[0] || null, error: null });
      const q = { then: (ok, no) => Promise.resolve(all).then(ok, no), single: one, maybeSingle: one };
      for (const m of ['select', 'eq', 'gt', 'gte', 'lt', 'in', 'order', 'range', 'limit']) q[m] = () => q;
      return q;
    },
  },
}));
const engine = require('../../services/gst/gstEngine');
const { reconcile } = require('../../services/gst/gstReconcile');
const { buildIssues } = require('../../services/gst/gstExceptions');
const { buildFiles } = require('../../services/gst/gstExportService');
const gst = require('../../controllers/gstAdminController');
const { refundSourceId } = require('../../services/bookingCapture');

const COM = { id: 'i1', invoice_number: 'BAS-COM/26/00001', source_type: 'commission', source_id: 'b1', buyer_name: 'Asha', buyer_gstin: '27ABCDE1234F1Z5', place_of_supply: '27', taxable_value: 76.27, cgst: 0, sgst: 0, igst: 13.73, total: 90, gst_rate: 0.18, issued_at: '2026-12-10T06:00:00Z' };
const BKG = { ...COM, id: 'i2', invoice_number: 'BAS-BKG/26/00001', source_type: 'booking', buyer_name: 'Ravi', buyer_gstin: null, taxable_value: 8.47, igst: 1.53, total: 10 };
const NOTE = { ...COM, id: 'n1', invoice_number: 'BAS-CRN/26/00001', original_invoice_number: COM.invoice_number, original_issued_at: COM.issued_at, refund_id: 'rfnd_1', taxable_value: 38.14, igst: 6.86, total: 45, issued_at: '2026-12-24T06:00:00Z' };
const GUEST_NOTE = { ...BKG, id: 'n2', invoice_number: 'BAS-CRN/26/00002', original_invoice_number: BKG.invoice_number, refund_id: 'rfnd_1' };
const range = { from: '2026-11-30T18:30:00Z', to: '2026-12-31T18:30:00Z', label: 'Dec 2026', fiscalYear: '26', periodKey: 'M12' };
// What the refund took off our commission, as the ledger holds it.
const reversal = (refundId, code = '4100', debit = 38.14) => ({ debit, order_item_id: 'b1', chart_of_accounts: { code }, journal_entries: { source_type: 'REFUND', source_id: refundSourceId(refundId) } });

beforeEach(() => {
  Object.keys(mockTables).forEach((k) => delete mockTables[k]);
  mockTables.invoices = { data: [COM, BKG] };
  mockTables.credit_notes = { data: [NOTE] };
  mockTables.chart_of_accounts = { data: [{ id: 'gst' }] };
});

describe('working papers', () => {
  test('liability: invoices, less credit notes, is the net', () => {
    const l = engine.liability([COM, BKG], [NOTE]);
    expect(l.output.total).toBe(15.26);
    expect(l.creditNotes).toMatchObject({ igst: 6.86, total: 6.86 });
    expect(l.netLiability).toBe(8.4);
  });

  test('GSTR-3B: outward supplies and inter-state supplies are net of notes', () => {
    const g = engine.gstr3bWorking([COM, BKG], [NOTE]);
    expect(g.outwardTaxableSupplies).toEqual({ taxableValue: 46.6, igst: 8.4, cgst: 0, sgst: 0 });
    expect(g.interStateSupplies).toEqual([{ posStateCode: '27', taxable: 46.6, igst: 8.4 }]);
    expect(g.netTaxPayable.total).toBe(8.4);
  });

  test('GSTR-3B: a state with only a credit note this month still shows', () => {
    expect(engine.gstr3bWorking([], [NOTE]).interStateSupplies).toEqual([{ posStateCode: '27', taxable: -38.14, igst: -6.86 }]);
  });

  test('GSTR-1: a note to a registered buyer is listed, a note to anyone else reduces B2C', () => {
    const g = engine.gstr1Working([COM, BKG], [NOTE, GUEST_NOTE]);
    expect(g.b2b.summary).toMatchObject({ count: 1, taxable: 76.27, totalGst: 13.73 });
    expect(g.creditNotes.summary).toMatchObject({ count: 1, taxable: 38.14, totalGst: 6.86 });
    expect(g.b2c.summary).toMatchObject({ count: 1, taxable: 0, totalGst: 0 });
  });
});

describe('fetching', () => {
  test('before the migration there are no notes, and nothing breaks', async () => {
    mockTables.credit_notes = { data: null, error: { message: "Could not find the table 'public.credit_notes' in the schema cache" } };
    expect(await engine.fetchCreditNoteRows({})).toEqual([]);
    expect(await engine.fetchRegister({}, {}, 'credit_notes')).toMatchObject({ rows: [], total: 0 });
  });

  test('any other database error is not hidden', async () => {
    mockTables.credit_notes = { data: null, error: { message: 'timeout' } };
    await expect(engine.fetchCreditNoteRows({})).rejects.toMatchObject({ message: 'timeout' });
  });
});

test('reconciliation: invoices less notes equals the ledger after a refund', async () => {
  mockTables.ledger_entries = { data: [{ credit: 13.73, debit: 0 }, { credit: 1.53, debit: 0 }, { credit: 0, debit: 6.86 }] };
  const r = await reconcile(range);
  expect(r).toMatchObject({ status: 'matched', difference: 0, ours: { gst: 8.4, invoices: 2, creditNotes: 1, creditNoteGst: 6.86 } });
});

describe('exceptions: only a refund that took back our income and has no note', () => {
  const missing = async () => (await buildIssues(range)).issues.filter((i) => i.type === 'REFUND_NO_CREDIT_NOTE');

  test('note issued: clear', async () => {
    mockTables.ledger_entries = { data: [reversal('rfnd_1')] };
    expect(await missing()).toEqual([]);
  });

  test('no note for this refund: one item per booking, for the amount reversed', async () => {
    mockTables.ledger_entries = { data: [reversal('rfnd_2'), reversal('rfnd_2', '4000', 8.47)] };
    expect(await missing()).toEqual([expect.objectContaining({ sourceType: 'booking', sourceId: 'b1', amount: 46.61 })]);
  });

  test('the commission note does not stand in for a missing guest fee note', async () => {
    mockTables.ledger_entries = { data: [reversal('rfnd_1'), reversal('rfnd_1', '4000', 8.47)] };
    expect(await missing()).toEqual([expect.objectContaining({ amount: 8.47 })]);
  });

  test('a refund recorded without a refund id is matched by booking', async () => {
    mockTables.credit_notes = { data: [{ ...NOTE, refund_id: 'b1' }] };
    mockTables.ledger_entries = { data: [{ ...reversal('x'), journal_entries: { source_type: 'REFUND', source_id: 'b1' } }] };
    expect(await missing()).toEqual([]);
  });

  test('a refund that touched none of our income needs no note', async () => {
    mockTables.ledger_entries = { data: [] };
    mockTables.bookings = { data: [{ id: 'b1', refunded_amount: 500 }] };
    expect(await missing()).toEqual([]);
  });
});

test('export pack: the register lists the note, and the summary and README agree with it', async () => {
  mockTables.ledger_entries = { data: [{ credit: 8.4, debit: 0, order_item_id: null }] };
  const { files } = await buildFiles({ range, packType: 'monthly' });
  const text = (n) => files.find((f) => f.name === n).content;
  const [head, ...rows] = text('05_Credit_Notes.csv').split('\n');
  expect(head).toBe('Credit note,Date,Against invoice,Invoice date,Source,Buyer,GSTIN,POS,Taxable,CGST,SGST,IGST,Total,SAC,Refund');
  expect(rows).toEqual([expect.stringMatching(/^BAS-CRN\/26\/00001,.*,BAS-COM\/26\/00001,.*,38.14,0,0,6.86,45,.*,rfnd_1$/)]);
  expect(text('14_GST_Reconciliation.csv')).toMatch(/Credit notes GST,6.86/);
  expect(text('00_README.txt')).toMatch(/Credit notes: 1 · GST 6.86 · net output GST 8.4/);
  expect(text('00_README.txt')).not.toMatch(/pending CA/);
});

describe('admin API', () => {
  const call = async (fn, req) => {
    const res = { status: jest.fn(() => res), json: jest.fn(() => res), send: jest.fn(() => res), set: jest.fn(() => res), setHeader: jest.fn() };
    await fn({ query: {}, params: {}, ...req }, res);
    return res;
  };
  const json = async (fn, req) => (await call(fn, req)).json.mock.calls[0][0];

  test('credit notes tab lists them', async () => {
    const body = await json(gst.listInvoices, { query: { tab: 'credit' } });
    expect(body).toMatchObject({ total: 1, rows: [{ invoice_number: 'BAS-CRN/26/00001' }] });
    expect(body.empty).toBeFalsy();
  });

  test('credit note report, as JSON and CSV', async () => {
    expect((await json(gst.getReport, { params: { type: 'credit-notes' } })).rows).toHaveLength(1);
    const res = await call(gst.getReport, { params: { type: 'credit-notes' }, query: { format: 'csv' } });
    expect(res.send.mock.calls[0][0]).toMatch(/^Credit note,.*\nBAS-CRN\/26\/00001/);
  });

  test('overview: what we owe is net of credit notes', async () => {
    const body = await json(gst.getOverview, {});
    expect(body.kpis).toMatchObject({ gstCollected: 15.26, netLiability: 8.4 });
    expect(body.liability.creditNotes.total).toBe(6.86);
  });
});
