import { describe, it, expect } from 'vitest';
import { balanceBuckets, payoutState, splitPayouts, byMonth, feeLines, commissionLine, listedPrice, taxNote } from '../pages/money/moneyModel';

const NOW = Date.parse('2026-11-26T10:00:00Z');
const tx = (o) => ({ vendor_amount: 100, scheduled_at: '2026-11-20T10:00:00Z', transfer_status: null, ...o });

describe('balanceBuckets', () => {
  it('folds the server balance into waiting / ready / in transit', () => {
    const b = balanceBuckets({ pendingCompletion: 100, available: 0, heldForKyc: 50, clearing: 20, inflight: 5, paidOut: 900 });
    expect(b).toEqual({ waiting: 100, ready: 50, inTransit: 25, held: 50, total: 175, paidOut: 900 });
  });
  it('is null while the balance has not loaded', () => expect(balanceBuckets(null)).toBeNull());
});

describe('payoutState', () => {
  const s = (o, opts) => payoutState(tx(o), { now: NOW, ...opts })?.key;
  it('nothing owed has no state', () => expect(payoutState(tx({ vendor_amount: 0 }))).toBeNull());
  it('reads the Route transfer + settlement columns', () => {
    expect(s({ transfer_status: 'processed', transfer_settlement_status: 'settled' })).toBe('deposited');
    expect(s({ transfer_status: 'processed', transfer_settled_at: '2026-11-21T00:00:00Z' })).toBe('deposited');
    expect(s({ transfer_status: 'processed' })).toBe('sent');
    expect(s({ transfer_status: 'pending' })).toBe('clearing');
    expect(s({ transfer_status: 'creating' })).toBe('clearing');
    expect(s({ transfer_status: 'reversed' })).toBe('reversed');
    expect(s({ transfer_status: 'failed' })).toBe('failed');
  });
  it('an untransferred payment waits for the session, then for KYC', () => {
    expect(s({ scheduled_at: '2026-12-01T10:00:00Z' })).toBe('waiting');
    expect(s({}, { verified: true })).toBe('ready');
    expect(s({}, { verified: false })).toBe('held');
  });
  it('every state carries a word', () => {
    for (const o of [{}, { transfer_status: 'failed' }, { transfer_status: 'processed' }]) {
      expect(payoutState(tx(o), { now: NOW }).word).toMatch(/\w/);
    }
  });
});

describe('splitPayouts', () => {
  it('groups deposited payments by bank deposit, newest first, and sets problems apart', () => {
    const dep = (id, at, amt) => tx({ transfer_status: 'processed', transfer_settlement_status: 'settled', recipient_settlement_id: id, transfer_settled_at: at, vendor_amount: amt });
    const { onTheWay, deposits, problems } = splitPayouts([
      dep('setl_A', '2026-11-01T09:00:00Z', 100.1), dep('setl_B', '2026-11-20T09:00:00Z', 50), dep('setl_A', '2026-11-01T09:00:00Z', 200.2),
      tx({ transfer_status: 'failed' }), tx({ vendor_amount: 0 }), tx({ transfer_status: 'pending' }),
    ], { now: NOW });
    expect(deposits.map((d) => [d.id, d.total, d.rows.length])).toEqual([['setl_B', 50, 1], ['setl_A', 300.3, 2]]);
    expect(problems).toHaveLength(1);
    expect(onTheWay).toHaveLength(1);
  });
});

describe('byMonth', () => {
  it('starts a new group when the month changes', () => {
    const g = byMonth([{ d: '2026-11-20' }, { d: '2026-11-02' }, { d: '2026-10-30' }], (x) => x.d);
    expect(g.map((x) => x.items.length)).toEqual([2, 1]);
  });
});

describe('feeLines', () => {
  it('drops ₹0 lines and never states a rate', () => {
    const lines = feeLines({ services: { price: 1000 }, commission_applied: 50, razorpay_fee_actual: 0, tds_amount: 1, tcs_amount: 0 });
    expect(lines.map((l) => l.label)).toEqual(['Guest paid', 'Meeticulous commission', 'TDS (section 194-O)']);
    expect(lines.some((l) => /%/.test(l.label))).toBe(false);
  });
  it('shows the refund when the guest cancelled late, so the lines add up to the kept share', () => {
    const b = { status: 'cancelled', settlement_status: 'eligible_for_settlement', refunded_amount: 500, vendor_amount: 433.8,
      services: { price: 1000 }, commission_applied: 45, razorpay_fee_actual: 20.2, tds_amount: 1, tcs_amount: 0 };
    const lines = feeLines(b);
    expect(lines[1]).toEqual({ label: 'Refunded to guest', value: -500 });
    expect(lines.reduce((s, l) => s + l.value, 0)).toBeCloseTo(b.vendor_amount, 2);
    // Any other refund takes the payout away: its breakdown stays as it was.
    expect(feeLines({ ...b, settlement_status: 'not_eligible' }).some((l) => l.label === 'Refunded to guest')).toBe(false);
  });
});

describe('feeLines on an all-in booking', () => {
  // ₹1,000 at 9%. Withholding is deliberately non-statutory: 7 of it is ours, the rest is extra.
  const allIn = { all_in: true, service_price: 1000, services: { price: 1200 }, commission_applied: 90, commission_percentage: 9,
    razorpay_fee_actual: 20.2, razorpay_tax_actual: 3.64, tds_amount: 7, tcs_amount: 13, vendor_amount: 910 };
  const total = (tx) => feeLines(tx).reduce((s, l) => s + l.value, 0);

  it('names what we paid instead of taking it off', () => {
    expect(feeLines(allIn).map((l) => [l.label, l.note || l.value])).toEqual([
      ['Your price', 1000],
      ['Meeticulous 9%', -90],
      ['Payment charge', 'Paid by us'],
      ['TDS (section 194-O)', 'Paid by us'],
      ['TCS (GST section 52)', 'Paid by us'],
    ]);
    expect(total(allIn)).toBe(910);
  });
  it('no TCS row when none was collected', () => {
    expect(feeLines({ ...allIn, tcs_amount: 0 }).some((l) => /TCS/.test(l.label))).toBe(false);
  });
  it('without a PAN, one more line: the extra TDS, with the way to stop it', () => {
    const noPan = { ...allIn, tds_amount: 57, vendor_amount: 860, extra_tds: 50 };
    expect(feeLines(noPan).at(-1)).toMatchObject({ label: 'Extra TDS until you add your PAN', value: -50, to: '/dashboard/kyc' });
    expect(total(noPan)).toBe(860);
  });
  it('late cancel: the refund is a line and the rest still adds up', () => {
    const cut = { ...allIn, status: 'cancelled', settlement_status: 'eligible_for_settlement', refunded_amount: 500,
      commission_applied: 45, tds_amount: 3.5, tcs_amount: 6.5, vendor_amount: 455 };
    expect(total(cut)).toBe(455);
    expect(feeLines(cut).some((l) => l.to)).toBe(false);
  });
  // The rows the server sends right after a 50% late cancel, before the refund is recorded.
  const lateCancel = { ...allIn, status: 'cancelled', settlement_status: 'eligible_for_settlement', refunded_amount: null, refund_due: 500,
    commission_applied: 45, tds_amount: 3.5, tcs_amount: 0, vendor_amount: 455 };
  it('late cancel with a PAN, refund not recorded yet: the refund is named, never called extra TDS', () => {
    const lines = feeLines(lateCancel);
    expect(lines[1]).toEqual({ label: 'Refund to guest', value: -500 });
    expect(lines.some((l) => l.to)).toBe(false);
    expect(taxNote(lines)).not.toMatch(/no PAN/i);
    expect(total(lateCancel)).toBe(455);
  });
  it('late cancel without a PAN, refund not recorded yet: the refund and the extra TDS are separate lines', () => {
    const noPan = { ...lateCancel, tds_amount: 28.5, vendor_amount: 430, extra_tds: 25 };
    expect(feeLines(noPan).filter((l) => l.value < 0).map((l) => l.value)).toEqual([-500, -45, -25]);
    expect(feeLines(noPan).at(-1).to).toBe('/dashboard/kyc');
    expect(total(noPan)).toBe(430);
  });
  it('a payout that is short for any other reason is never blamed on a missing PAN', () => {
    expect(feeLines({ ...allIn, vendor_amount: 400 }).some((l) => l.to)).toBe(false);
  });
  it('totals and the statement use the price after a coupon on all-in bookings only', () => {
    const b = { service_price: 800, services: { price: 1000 } };
    expect(listedPrice({ ...b, all_in: true })).toBe(800);
    expect(listedPrice(b)).toBe(1000);
    expect(listedPrice({})).toBe(null);
  });
  it('the upgrade line never says the whole commission is what Pro saves', () => {
    expect(commissionLine(allIn)).toBe('went to our 9%. The payment charge and tax are included in the 9%. Pro takes 0% commission on appointments, and the payment charge and tax then come off your payout.');
    expect(commissionLine({ commission_percentage: 9 })).toBe('went to platform commission (9%). Pro charges 0% Meeticulous platform commission on appointments.');
  });
  it('without a PAN, the upgrade line does not say all the tax was included', () => {
    const line = commissionLine({ ...allIn, extra_tds: 50 });
    expect(line).toContain('The payment charge and the standard tax are included in the 9%.');
    expect(line).toContain('Extra TDS came off separately, as there was no PAN on file.');
  });
  it('older and Pro bookings keep their lines, and a coupon booking starts from the price charged', () => {
    const old = { ...allIn, all_in: false, vendor_amount: 866.16 };
    expect(feeLines(old).map((l) => l.label)).toEqual(['Guest paid', 'Meeticulous commission', 'Payment gateway', 'TDS (section 194-O)', 'TCS (GST section 52)']);
    expect(total(old)).toBeCloseTo(866.16, 2);
  });
});
