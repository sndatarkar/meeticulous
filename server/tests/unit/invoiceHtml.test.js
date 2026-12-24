'use strict';
const { buildTaxInvoiceHTML } = require('../../services/invoiceHtml');

const base = {
  invoice_number: 'BAS-SUB/26/00001', issued_at: '2026-06-02T00:00:00Z',
  source_type: 'subscription', buyer_name: 'Mehta Wellness LLP',
  buyer_address: 'Mumbai', buyer_gstin: '27ABCDE1234F1Z5', buyer_state_code: '27',
  taxable_value: 1499, cgst: 0, sgst: 0, igst: 269.82, total: 1768.82,
  place_of_supply: '27', sac_code: '998314', payment_id: 'pay_1',
  seller_snapshot: { legalName: 'Timewheel Internet Private Limited', gstin: '21AAMCT8270C1ZF' },
};

describe('buildTaxInvoiceHTML', () => {
  test('renders number, seller + buyer GSTIN, IGST line, total', () => {
    const h = buildTaxInvoiceHTML(base);
    expect(h).toContain('BAS-SUB/26/00001');
    expect(h).toContain('21AAMCT8270C1ZF');       // seller
    expect(h).toContain('27ABCDE1234F1Z5');       // buyer
    expect(h).toContain('IGST');
    expect(h).toContain('1,768.82');
    expect(h).toContain('Poppins');
    expect(h).toMatch(/Tax Invoice/i);
  });
  test('intra-state invoice shows CGST + SGST, not IGST', () => {
    const h = buildTaxInvoiceHTML({ ...base, cgst: 0.9, sgst: 0.9, igst: 0, buyer_state_code: '21', place_of_supply: '21' });
    expect(h).toContain('CGST @');
    expect(h).toContain('SGST @');
    // The tax-summary column header "IGST" (with a ₹0.00 cell) is fine; there must
    // be no IGST *tax line* in the totals for an intra-state supply.
    expect(h).not.toContain('IGST @');
  });
  test('escapes buyer name (no HTML injection)', () => {
    const h = buildTaxInvoiceHTML({ ...base, buyer_name: '<script>x</script>' });
    expect(h).not.toContain('<script>x</script>');
    expect(h).toContain('&lt;script&gt;');
  });
  test('Loop & Slot design: brand fonts and embedded marks, nothing fetched but the fonts', () => {
    const h = buildTaxInvoiceHTML(base);
    expect(h).toContain('TAX INVOICE');
    expect(h).toContain('Bricolage Grotesque');
    expect(h).not.toContain('Baloo');
    expect(h).not.toMatch(/Rajmudra/i);           // the old company marks are gone
    const srcs = [...h.matchAll(/<img[^>]*\ssrc="([^"]*)"/g)].map((m) => m[1]);
    expect(srcs.length).toBeGreaterThanOrEqual(5);
    expect(srcs.every((u) => /^data:image\/(png|svg\+xml);base64,[A-Za-z0-9+/]{100}/.test(u))).toBe(true);
  });
  test('every seller field comes from the invoice snapshot', () => {
    const seller = {
      legalName: 'Snapshot Seller LLP', gstin: '27AAAAA0000A1Z5', pan: 'AAAAA0000A', llpin: 'ABC-1234',
      stateCode: '27', address: '1 Snapshot Road, Pune', email: 'bill@snap.test', phone: '+91 90000 00000',
      website: 'snap.test', bankName: 'Snap Bank', bankAccount: '123456', bankIfsc: 'SNAP0001', bankBranch: 'Pune Camp',
    };
    const h = buildTaxInvoiceHTML({ ...base, seller_snapshot: seller });
    for (const v of Object.values(seller)) expect(h).toContain(v);
    expect(h).not.toContain('Timewheel');
    expect(h).not.toContain('to be provided');
  });
  test('carries the statutory particulars', () => {
    const h = buildTaxInvoiceHTML(base);
    for (const t of ['Original for Recipient', 'Maharashtra (27)', 'FY 2026-27', 'Reverse Charge', '998314', 'pay_1',
      'Billed To', 'Supplied by', 'Rupees One Thousand Seven Hundred Sixty Eight and Eighty Two Paise Only',
      'Authorised Signatory', 'Certified that the particulars given above are true and correct', 'CGST Act, 2017']) {
      expect(h).toContain(t);
    }
  });
  test('shows the signature image and never claims a digital signature', () => {
    for (const source_type of ['subscription', 'commission', 'reschedule', 'booking', 'product']) {
      const h = buildTaxInvoiceHTML({ ...base, source_type });
      expect(h).toContain('alt="Authorised Signatory"');
      expect(h).not.toMatch(/digitally signed/i);
    }
  });
  test.each([
    ['subscription', 'Meeticulous — subscription plan', 'Charge ref', 'PAID'],
    ['commission', 'Meeticulous — platform commission', 'Booking ref', 'DEDUCTED'],
    ['reschedule', 'Booking reschedule fee', 'Reschedule ref', 'PAID'],
    ['booking', 'Booking convenience / platform fee', 'Booking ref', 'PAID'],
    ['product', 'Digital product platform fee', 'Order ref', 'PAID'],
  ])('%s invoice names its own supply, reference and status', (source_type, desc, ref, status) => {
    const h = buildTaxInvoiceHTML({ ...base, source_type, source_id: 'abcdef12-3456' });
    expect(h).toContain(desc);
    expect(h).toContain(ref);
    expect(h).toContain('abcdef12');
    expect(h).toContain(`>${status}<`);
  });
  test('a buyer without a GSTIN is marked unregistered and B2C', () => {
    const h = buildTaxInvoiceHTML({ ...base, buyer_gstin: null });
    expect(h).toContain('Unregistered (B2C)');
    expect(h).toContain('B2C ·');
    expect(buildTaxInvoiceHTML(base)).toContain('B2B ·');
  });
  test('bank details render a placeholder until configured', () => {
    const h = buildTaxInvoiceHTML(base);
    expect(h).toContain('Bank Details');
    expect(h).toContain('to be provided');
  });
});

describe('credit note', () => {
  const note = {
    ...base, invoice_number: undefined, credit_note_number: 'BAS-CRN/26/00001', fiscal_year: '26',
    original_invoice_number: 'BAS-COM/26/00007', original_issued_at: '2026-12-10T06:00:00Z',
    source_type: 'commission', taxable_value: 38.14, igst: 6.86, total: 45, gst_rate: 0.18, reason: 'Booking refund',
    issued_at: '2026-12-23T20:00:00Z', // 24 December, 1:30 am in India
  };
  const h = buildTaxInvoiceHTML(note);

  test('is titled and numbered as a credit note, and names the invoice it corrects', () => {
    expect(h).toContain('<title>Credit Note BAS-CRN/26/00001</title>');
    expect(h).toContain('CREDIT NOTE');
    expect(h).toContain('BAS-COM/26/00007');
    expect(h).toContain('10 Dec 2026');
    expect(h).not.toMatch(/tax invoice/i);
  });
  test('carries the reversed tax and total, and the Indian date and financial year', () => {
    expect(h).toContain('38.14');
    expect(h).toContain('IGST @ 18%');
    expect(h).toContain('45.00');
    expect(h).toContain('24 Dec 2026');
    expect(h).toContain('FY 2026-27');
  });
  test('never reads as a payment', () => {
    expect(h).not.toMatch(/>PAID<|>DEDUCTED<|Bank Details/);
  });
});
