'use strict';
/** trackSale: one shape for every sale; ad tools only with the buyer's consent; never throws. */
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../utils/trackServer', () => ({ ...jest.requireActual('../../utils/trackServer'), trackServer: jest.fn() }));
const { supabaseAdmin } = require('../../config/supabase');
const { trackServer, CONVERSIONS } = require('../../utils/trackServer');
const { trackSale } = require('../../services/saleEvents');

const lookup = (result) => supabaseAdmin.from.mockReturnValue({ select: () => ({ eq: () => ({ maybeSingle: () => result }) }) });
const sale = (o) => trackSale({ userId: 'u1', event: 'membership_purchased', props: { tier_id: 't1' }, amount: 199, paymentId: 'pay_1', ...o });
beforeEach(() => { jest.clearAllMocks(); lookup(Promise.resolve({ data: { email: 'a@b.com', name: 'Asha' } })); });

test('reports what was charged, keyed on the payment', async () => {
  await sale({});
  expect(trackServer).toHaveBeenCalledWith('u1', 'membership_purchased',
    { tier_id: 't1', amount: 199, currency: 'INR', razorpay_payment_id: 'pay_1' },
    expect.objectContaining({ value: 199, currency: 'INR', eventId: 'pay_1' }));
});

test.each([[undefined], ['a0m0'], ['a1m0'], ['junk']])('consent %s → contact details are not even read', async (consent) => {
  await sale({ consent });
  expect(supabaseAdmin.from).not.toHaveBeenCalled();
  expect(trackServer.mock.calls[0][3].email).toBeUndefined();
});

test('marketing consent → match details travel with the sale', async () => {
  await sale({ consent: 'a1m1' });
  expect(trackServer.mock.calls[0][3]).toMatchObject({ consent: 'a1m1', email: 'a@b.com', name: 'Asha' });
});

test('a charge booked days late is counted for us but not reported to ad tools', async () => {
  await sale({ consent: 'a1m1', paidAt: new Date(Date.now() - 5 * 86400000).toISOString() });
  expect(trackServer.mock.calls[0][3].consent).toBe('a0m0');
});

test('a failed lookup still reports the sale; nothing ever throws', async () => {
  lookup(Promise.reject(new Error('db down')));
  await sale({ consent: 'a1m1' });
  expect(trackServer).toHaveBeenCalledTimes(1);
  trackServer.mockImplementationOnce(() => { throw new Error('x'); });
  await expect(sale({})).resolves.toBeUndefined();
});

test('demo money and missing payments are not sales', async () => {
  await sale({ paymentId: null });
  await sale({ amount: 0 });
  await sale({ paymentId: 'pay_demo_1' });
  expect(trackServer).not.toHaveBeenCalled();
});

test('every first sale has a GA4 and Meta name; membership renewals have none', () => {
  expect(CONVERSIONS.course_purchased).toEqual({ ga4: 'purchase', meta: 'Purchase' });
  expect(CONVERSIONS.membership_purchased).toEqual({ ga4: 'purchase', meta: 'Subscribe' });
  expect(CONVERSIONS.membership_upgraded).toEqual({ ga4: 'purchase', meta: 'Purchase' });
  expect(CONVERSIONS.membership_renewed).toBeUndefined();
});
