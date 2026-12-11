'use strict';
const { fetchAll } = require('../../lib/fetchAll');
const { isDemoPayment, isDemoRow, realRows } = require('../../lib/demoPayment');

const pagedQuery = (rows) => ({ range: (from, to) => Promise.resolve({ data: rows.slice(from, to + 1), error: null }) });

test('fetchAll reads every row past the 1,000-row cap', async () => {
  const rows = Array.from({ length: 2345 }, (_, i) => ({ id: i }));
  const { data, error } = await fetchAll(() => pagedQuery(rows));
  expect(error).toBeNull();
  expect(data).toHaveLength(2345);
});

test('fetchAll returns the error of a failed page, never partial data', async () => {
  const { data, error } = await fetchAll(() => ({ range: () => Promise.resolve({ data: null, error: { message: 'x' } }) }));
  expect(data).toBeNull();
  expect(error).toEqual({ message: 'x' });
});

test('demo rows are recognised by payment id or seed buyer domain', () => {
  expect(isDemoPayment('pay_demo123')).toBe(true);
  expect(isDemoPayment('pay_Abc')).toBe(false);
  expect(isDemoPayment(null)).toBe(false);
  expect(isDemoRow({ guest_email: 'X@Demo.Meeticulous.Test' })).toBe(true);
  expect(isDemoRow({ buyer_email: 'a@demo.meeticulous.test' })).toBe(true);
  expect(isDemoRow({ guest_email: 'real@gmail.com', razorpay_payment_id: 'pay_live' })).toBe(false);
  expect(realRows([{ razorpay_payment_id: 'pay_demo' }, { id: 1 }])).toEqual([{ id: 1 }]);
});
