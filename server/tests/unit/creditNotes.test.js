'use strict';
/**
 * Which refunds get a GST credit note, for how much, and until when. The serial, the cap and
 * the one-per-refund rule are SQL: tests/integration/creditNotesSql.test.js.
 */
const mockInvoices = [];
const mockRpc = jest.fn();
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {
    rpc: (...a) => mockRpc(...a),
    from: () => {
      const f = {};
      const q = { select: () => q, eq: (c, v) => { f[c] = v; return q; },
        maybeSingle: async () => ({ data: mockInvoices.find((i) => Object.keys(f).every((k) => i[k] === f[k])) || null, error: null }) };
      return q;
    },
  },
}));
jest.mock('../../utils/adminAlert', () => ({ adminAlert: jest.fn() }));
const { adminAlert } = require('../../utils/adminAlert');
const { issueCreditNotes, creditNoteDeadline } = require('../../services/creditNotes');

const COM = { id: 'inv-com', source_type: 'commission', source_id: 'b1', invoice_number: 'BAS-COM/26/00001', issued_at: '2026-12-20T06:00:00Z' };
const BKG = { id: 'inv-bkg', source_type: 'booking', source_id: 'b1', invoice_number: 'BAS-BKG/26/00001', issued_at: '2026-12-20T06:00:00Z' };
const booking = { id: 'b1', host_id: 'h1', guest_id: 'g1' };
const issue = (reversed, over = {}) => issueCreditNotes({ booking, refundId: 'rfnd_1', reversed, at: new Date('2026-12-24T06:00:00Z'), ...over });
const minted = () => mockRpc.mock.calls.map(([fn, p]) => [fn, p.p_invoice_id, p.p_recipient_id, p.p_taxable, p.p_gst, p.p_refund_id]);

beforeEach(() => {
  jest.clearAllMocks();
  mockInvoices.splice(0, mockInvoices.length, COM, BKG);
  mockRpc.mockResolvedValue({ data: { id: 'cn1' }, error: null });
});

test('commission reversed: one note to the host, for the reversed amount', async () => {
  await issue({ commission_taxable: 38.14, commission_gst: 6.86 });
  expect(minted()).toEqual([['create_credit_note', 'inv-com', 'h1', 38.14, 6.86, 'rfnd_1']]);
});

test('platform fee refunded too: a second note, to the guest', async () => {
  await issue({ commission_taxable: 76.27, commission_gst: 13.73, platform_fee_amount: 10, platform_fee_gst: 1.8 });
  expect(minted()).toEqual([
    ['create_credit_note', 'inv-com', 'h1', 76.27, 13.73, 'rfnd_1'],
    ['create_credit_note', 'inv-bkg', 'g1', 10, 1.8, 'rfnd_1'],
  ]);
});

test('nothing of ours reversed: no note', async () => {
  await issue({});
  expect(mockRpc).not.toHaveBeenCalled();
});

test('a sale that was never invoiced gets no note', async () => {
  mockInvoices.length = 0;
  await issue({ commission_taxable: 38.14, commission_gst: 6.86 });
  expect(mockRpc).not.toHaveBeenCalled();
});

describe('30 November after the financial year of the invoice (IST)', () => {
  test.each([
    ['2026-12-20T06:00:00Z', '2027-11-30T18:30:00.000Z'],
    ['2027-03-31T18:00:00Z', '2027-11-30T18:30:00.000Z'], // 31 March 23:30 IST
    ['2027-03-31T18:30:00Z', '2028-11-30T18:30:00.000Z'], // 1 April 00:00 IST
  ])('invoice of %s: last moment before %s', (issued, end) => {
    expect(creditNoteDeadline(issued).toISOString()).toBe(end);
  });

  test('on the last day: a note', async () => {
    await issue({ commission_taxable: 38.14, commission_gst: 6.86 }, { at: new Date('2027-11-30T18:00:00Z') });
    expect(mockRpc).toHaveBeenCalledTimes(1);
    expect(adminAlert).not.toHaveBeenCalled();
  });

  test('after it: no note, an admin is told', async () => {
    await issue({ commission_taxable: 38.14, commission_gst: 6.86 }, { at: new Date('2027-11-30T18:30:00Z') });
    expect(mockRpc).not.toHaveBeenCalled();
    expect(adminAlert.mock.calls[0][0].lines.join(' ')).toMatch(/BAS-COM\/26\/00001/);
  });
});

test('a minting failure never throws, does not stop the other note, and tells an admin', async () => {
  mockRpc.mockResolvedValueOnce({ data: null, error: { message: 'boom' } });
  await expect(issue({ commission_taxable: 1, commission_gst: 0.18, platform_fee_amount: 10, platform_fee_gst: 1.8 })).resolves.toBeUndefined();
  expect(mockRpc).toHaveBeenCalledTimes(2);
  expect(adminAlert).toHaveBeenCalledTimes(1);
});
