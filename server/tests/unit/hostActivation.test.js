'use strict';
// host_first_booking — the tail of the activation funnel, keyed to the host.

jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../utils/trackServer', () => ({ trackServer: jest.fn() }));
jest.mock('../../utils/posthog', () => ({ capture: jest.fn() }));

const { supabaseAdmin } = require('../../config/supabase');
const { trackServer } = require('../../utils/trackServer');
const { capture } = require('../../utils/posthog');
const { maybeTrackFirstBooking, trackFirstBookingOfAnyKind } = require('../../services/hostActivation');

const HOST = { id: 'h1' };
const PAID = { id: 'b1', vendor_amount: 500 };

// bookings count query → { count }
function wireCount(count) {
  supabaseAdmin.from.mockImplementation(() => {
    const c = {};
    c.select = jest.fn(() => c);
    c.eq = jest.fn(() => c);
    // head:true count query resolves as a thenable returning { count }
    c.then = (resolve) => resolve({ count });
    return c;
  });
}

beforeEach(() => jest.clearAllMocks());

test('fires host_first_booking on the first paid booking (count === 1)', async () => {
  wireCount(1);
  const r = await maybeTrackFirstBooking({ host: HOST, booking: PAID });
  expect(r).toEqual({ tracked: true });
  expect(trackServer).toHaveBeenCalledWith('h1', 'host_first_booking',
    expect.objectContaining({ booking_id: 'b1', amount: 500 }),
    expect.objectContaining({ value: 500, currency: 'INR' })); // conversion → GA4 + Meta custom
});

test('does NOT fire on a later booking (count > 1)', async () => {
  wireCount(3);
  const r = await maybeTrackFirstBooking({ host: HOST, booking: PAID });
  expect(r).toEqual({ tracked: false });
  expect(trackServer).not.toHaveBeenCalled();
});

test('skips a free (₹0) booking', async () => {
  wireCount(1);
  const r = await maybeTrackFirstBooking({ host: HOST, booking: { id: 'b0', vendor_amount: 0 } });
  expect(r).toEqual({ tracked: false });
  expect(trackServer).not.toHaveBeenCalled();
});

// host_first_booking_any: a fake table, so the filters themselves are what is tested.
describe('trackFirstBookingOfAnyKind', () => {
  const row = (over) => ({ id: 'b1', host_id: 'h1', payment_status: 'paid', status: 'confirmed', notes: null, customer_total: 0, ...over });
  const run = async (booking, others = []) => {
    supabaseAdmin.from.mockImplementation(() => {
      let hit = [booking, ...others];
      const c = { select: () => c };
      c.eq = (k, v) => { hit = hit.filter((r) => r[k] === v); return c; };
      c.in = (k, v) => { hit = hit.filter((r) => v.includes(r[k])); return c; };
      c.or = (f) => {
        expect(f).toBe('notes.is.null,notes.neq.demo-seed');
        hit = hit.filter((r) => r.notes === null || r.notes !== 'demo-seed'); return c;
      };
      c.then = (resolve) => resolve({ count: hit.length });
      return c;
    });
    await trackFirstBookingOfAnyKind(booking);
    expect(trackServer).not.toHaveBeenCalled(); // PostHog only
    return capture.mock.calls;
  };

  test.each([['free', 0, false], ['paid', 500, true]])('first booking, %s', async (_n, customer_total, is_paid) => {
    expect(await run(row({ customer_total }))).toEqual([['h1', 'host_first_booking_any', { booking_id: 'b1', is_paid }]]);
  });

  test.each([
    ['an earlier booking', { payment_status: 'paid' }],
    ['one that was cancelled', { payment_status: 'paid', status: 'cancelled' }],
    ['one that was refunded', { payment_status: 'refunded', status: 'cancelled' }],
  ])('does not fire after %s', async (_n, other) => {
    expect(await run(row(), [row({ id: 'b0', ...other })])).toEqual([]);
  });

  test.each([
    ['an abandoned unpaid hold', { payment_status: 'unpaid', status: 'pending' }],
    ['a demo row', { notes: 'demo-seed' }],
    ["another host's booking", { host_id: 'h2' }],
  ])('still first when the only other row is %s', async (_n, other) => {
    expect(await run(row({ notes: 'See you' }), [row({ id: 'b0', ...other })])).toHaveLength(1);
  });

  test.each([['demo row', { notes: 'demo-seed' }], ['unpaid hold', { payment_status: 'unpaid' }]])('a %s never fires it', async (_n, over) => {
    expect(await run(row(over), [row({ id: 'b0' })])).toEqual([]);
  });

  test('a database failure is swallowed', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    supabaseAdmin.from.mockImplementation(() => { throw new Error('down'); });
    await expect(trackFirstBookingOfAnyKind(row())).resolves.toBeUndefined();
    log.mockRestore();
  });
});
