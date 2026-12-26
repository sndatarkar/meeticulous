'use strict';
// Payouts are automatic (host agreement 7.3): a host cannot request one, whatever the body says.
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
const { supabaseAdmin } = require('../../config/supabase');
const ctrl = require('../../controllers/vendorController');

test.each([[{ amount: 500 }], [{ amount: 1, notes: 'upi' }], [undefined]])('refuses %j and touches no data', async (body) => {
  const res = {}; res.status = jest.fn(() => res); res.json = jest.fn(() => res);
  await ctrl.requestPayout({ user: { id: 'h1' }, body }, res);
  expect(res.status).toHaveBeenCalledWith(410);
  expect(res.json.mock.calls[0][0].message).toMatch(/automatic/i);
  expect(supabaseAdmin.from).not.toHaveBeenCalled();
});
