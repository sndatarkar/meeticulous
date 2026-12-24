/**
 * tests/unit/withholdingReport.test.js — TDS(194-O)/TCS(§52) reporting (v4).
 * Pure aggregation + CSV. DB path (buildWithholdingReport) is exercised via the
 * controllers; here we lock the money math and the filing CSV shape.
 */
'use strict';

const { aggregateWithholding, toCsv } = require('../../services/withholdingReportService');

describe('aggregateWithholding', () => {
  const rows = [
    { host_id: 'h1', tds_amount: 10, tcs_amount: 10 },   // base 1000
    { host_id: 'h1', tds_amount: 5, tcs_amount: 5 },     // base 500
    { host_id: 'h2', tds_amount: 20, tcs_amount: 20 },   // base 2000
    { host_id: 'h3', tds_amount: 0, tcs_amount: 0 },     // free booking — skipped
  ];

  test('groups by host, sums TDS/TCS, derives gross from the withholding base', () => {
    const out = aggregateWithholding(rows);
    expect(out).toHaveLength(2); // h3 skipped (no withholding)
    const h1 = out.find((r) => r.host_id === 'h1');
    expect(h1.tds).toBe(15);
    expect(h1.tcs).toBe(15);
    expect(h1.grossSales).toBe(1500); // (10+5)/0.01
    expect(h1.bookings).toBe(2);
  });

  test('sorts by TDS descending (largest deductee first)', () => {
    const out = aggregateWithholding(rows);
    expect(out[0].host_id).toBe('h2'); // 20 > 15
    expect(out[1].host_id).toBe('h1');
  });

  test('empty input → empty report', () => {
    expect(aggregateWithholding([])).toEqual([]);
  });

  test('F-07: uses snapshotted service_price and tds_rate under tds_tcs_v2 (0.1% PAN & 5% no-PAN)', () => {
    const out = aggregateWithholding([
      { host_id: 'h_pan', tds_amount: 1, tcs_amount: 5, service_price: 1000, tds_rate: 0.001 },
      { host_id: 'h_nopan', tds_amount: 50, tcs_amount: 0, tds_rate: 0.05 },
    ]);
    const hPan = out.find((r) => r.host_id === 'h_pan');
    const hNoPan = out.find((r) => r.host_id === 'h_nopan');
    expect(hPan.grossSales).toBe(1000);
    expect(hPan.tds).toBe(1);
    expect(hNoPan.grossSales).toBe(1000);
    expect(hNoPan.tds).toBe(50);
  });
});

// Founder-CA ruling, 2026-12-24: after a late guest cancellation, TDS and TCS apply to the
// amount kept when the refund comes before the tax is deposited. Amounts are not statutory.
describe('late guest cancellation: tax follows the amount kept', () => {
  const booking = {
    host_id: 'h1', service_price: 1000, vendor_amount: 868, tds_rate: 0.002, tds_amount: 2, tcs_amount: 20,
    commission_taxable: 76.27, commission_gst: 13.73, paid_at: '2026-11-10T06:00:00Z',
    status: 'cancelled', settlement_status: 'eligible_for_settlement',
    cancelled_at: '2026-11-20T06:00:00Z', scheduled_at: '2026-11-20T16:00:00Z', // 10 h ahead: 50%
  };
  const report = (over) => aggregateWithholding([{ ...booking, ...over }])[0];

  test('half refunded in the month it was paid: half the sale, half the tax', () => {
    expect(report()).toMatchObject({ grossSales: 500, tds: 1, tcs: 10, bookings: 1 });
  });

  test('nothing refunded: the whole sale', () => {
    expect(report({ scheduled_at: '2026-11-20T08:00:00Z' })).toMatchObject({ grossSales: 1000, tds: 2, tcs: 20 });
  });

  test('cancelled in a later month: the paid month stays as it was, tax may be deposited already', () => {
    const late = { cancelled_at: '2026-12-01T06:00:00Z', scheduled_at: '2026-12-01T16:00:00Z' };
    expect(report(late)).toMatchObject({ grossSales: 1000, tds: 2, tcs: 20 });
  });

  test('months are Indian months: 30 Nov 20:00 UTC is already December', () => {
    const late = { cancelled_at: '2026-11-30T20:00:00Z', scheduled_at: '2026-12-01T06:00:00Z' };
    expect(report(late)).toMatchObject({ grossSales: 1000, tds: 2, tcs: 20 });
  });

  // Guest cancelled 24 h or more ahead: the price goes back, only the platform fee stays,
  // so the row keeps payment_status 'paid'. Nothing was kept, so nothing is withheld.
  const priceBack = { settlement_status: 'not_eligible', refunded_amount: 1000 };

  test('whole price refunded in the month it was paid: not in the report', () => {
    expect(report(priceBack)).toBeUndefined();
  });

  test('whole price refunded in a later month: the paid month stays as it was', () => {
    expect(report({ ...priceBack, cancelled_at: '2026-12-01T06:00:00Z' })).toMatchObject({ grossSales: 1000, tds: 2, tcs: 20 });
  });

  test('cancelled but the refund has not gone out: still reported', () => {
    expect(report({ ...priceBack, refunded_amount: null })).toMatchObject({ grossSales: 1000, tds: 2, tcs: 20 });
  });

  // Everything refunded, platform fee included (payment_status 'refunded').
  describe('full refund', () => {
    const full = { settlement_status: 'cancelled', payment_status: 'refunded', refunded_amount: 1010, refunded_at: '2026-11-20T06:00:01Z' };

    test('in the month it was paid: not in the report', () => {
      expect(report(full)).toBeUndefined();
    });

    test('in a later month: the paid month stays as filed (founder-CA, 2026-12-24)', () => {
      expect(report({ ...full, cancelled_at: '2026-12-01T06:00:00Z', refunded_at: '2026-12-01T06:00:01Z' }))
        .toMatchObject({ grossSales: 1000, tds: 2, tcs: 20 });
    });

    test('refunded without a cancellation: the refund date decides', () => {
      const done = { ...full, status: 'completed', cancelled_at: null };
      expect(report(done)).toBeUndefined();
      expect(report({ ...done, refunded_at: '2026-12-05T06:00:00Z' })).toMatchObject({ grossSales: 1000, tds: 2 });
    });

    test('refund date never recorded: left out, as before', () => {
      expect(report({ ...full, refunded_at: null })).toBeUndefined();
    });

    test('the report reads refunded bookings too; without refund columns, only paid ones', async () => {
      const row = { ...booking, ...full, refunded_at: '2026-12-01T06:00:01Z' };
      const run = async (hasRefundCols) => {
        jest.resetModules();
        jest.doMock('../../config/supabase', () => ({ supabaseAdmin: { from: (table) => {
          let rows = table === 'bookings' ? [row] : [];
          let error = null;
          const q = {
            select: (cols) => { if (!hasRefundCols && /refunded_at/.test(cols)) error = { message: 'column bookings.refunded_at does not exist' }; return q; },
            in: (c, v) => { if (table === 'bookings') rows = rows.filter((r) => v.includes(r[c])); return q; },
            eq: (c, v) => { rows = rows.filter((r) => r[c] === v); return q; },
            not: () => q, gte: () => q, lte: () => q,
            then: (ok) => ok({ data: error ? null : rows, error }),
          };
          return q;
        } } }));
        return require('../../services/withholdingReportService').buildWithholdingReport({});
      };
      expect(await run(true)).toEqual([expect.objectContaining({ host_id: 'h1', tds: 2, tcs: 20 })]);
      expect(await run(false)).toEqual([]);
    });
  });

  test('any other booking is untouched', () => {
    expect(report({ status: 'completed' })).toMatchObject({ grossSales: 1000, tds: 2, tcs: 20 });
  });
});

describe('toCsv', () => {
  const rows = [
    { host_id: 'h1', name: 'Atish Host', pan: 'ABCDE1234F', grossSales: 1500, tds: 15, tcs: 15, bookings: 2 },
    { host_id: 'h2', name: 'No, Comma Ltd', pan: null, grossSales: 2000, tds: 20, tcs: 20, bookings: 1 },
  ];

  test('26Q (TDS) header + rows; no-PAN and comma-name handled', () => {
    const csv = toCsv(rows, 'tds');
    const lines = csv.split('\n');
    expect(lines[0]).toBe('PAN,Deductee/Host,Gross Sales,TDS,Bookings');
    expect(lines[1]).toBe('ABCDE1234F,Atish Host,1500,15,2');
    expect(lines[2]).toBe('NO-PAN,"No, Comma Ltd",2000,20,1'); // comma-quoted
  });

  test('GSTR-8 (TCS) uses the TCS column', () => {
    const csv = toCsv(rows, 'tcs');
    expect(csv.split('\n')[0]).toBe('PAN,Deductee/Host,Gross Sales,TCS,Bookings');
    expect(csv.split('\n')[1]).toBe('ABCDE1234F,Atish Host,1500,15,2');
  });
});
