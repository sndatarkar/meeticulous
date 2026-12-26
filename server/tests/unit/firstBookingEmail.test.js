'use strict';

// One congratulation per host, matched to the first real booking: free or paid, never both.
let mockRows; let mockLogs; let mockFail;
jest.mock('../../config/supabase', () => {
  // A tiny table that really applies the filters, so a wrong filter fails the test.
  const query = (table) => {
    let rows = table === 'bookings' ? mockRows : mockLogs;
    const q = {
      select: () => q,
      eq: (k, v) => { rows = rows.filter((r) => r[k] === v); return q; },
      neq: (k, v) => { rows = rows.filter((r) => r[k] !== v); return q; },
      in: (k, vs) => { rows = rows.filter((r) => vs.includes(r[k])); return q; },
      or: (f) => {
        expect(f).toBe('notes.is.null,notes.neq.demo-seed');
        rows = rows.filter((r) => r.notes !== 'demo-seed'); return q;
      },
      limit: (n) => { rows = rows.slice(0, n); return q; },
      then: (ok, no) => Promise.resolve(mockFail === table ? { data: null, error: new Error('db down') } : { data: rows, error: null }).then(ok, no),
    };
    return q;
  };
  return { supabaseAdmin: { from: query }, supabase: {} };
});
jest.mock('../../services/notificationEngine', () => ({ send: jest.fn(async () => ({})) }));

const { send } = require('../../services/notificationEngine');
const { sendFirstBookingEmail, PAID, FREE } = require('../../services/firstBookingEmail');

const HOST = { id: 'h1', name: 'Asha Rao', email: 'asha@example.com', plan: 'explorer' };
const row = (id, over = {}) => ({
  id, host_id: 'h1', status: 'confirmed', payment_status: 'paid', notes: null,
  vendor_amount: 0, customer_total: 0, created_at: '2027-02-01T10:00:00Z', ...over,
});
const paidRow = (id, over) => row(id, { vendor_amount: 910, customer_total: 1010, ...over });
const run = (booking, host = HOST) => sendFirstBookingEmail({ host, booking, emailData: { service_name: 'Yoga' } });
// What the email engine does with a send: one email_logs row.
const book = async (booking, host) => { mockRows.push(booking); return run(booking, host); };
const sent = () => send.mock.calls.map(([a]) => a.event);

beforeEach(() => {
  mockRows = []; mockLogs = []; mockFail = null; jest.clearAllMocks();
  send.mockImplementation(async ({ event, data }) => { mockLogs.push({ id: 'l', event_key: event, recipient_user_id: data.recipientUserId, is_test: false }); });
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

test('free first: the first-booking email, and nothing when the first paid one comes', async () => {
  expect(await book(row('b1'))).toEqual({ sent: true, event: FREE });
  expect(await book(paidRow('b2'))).toEqual({ sent: false, reason: 'not_first' });
  expect(sent()).toEqual([FREE]);
});

test('paid first: the first-paid-booking email, and nothing for a later free one', async () => {
  expect(await book(paidRow('b1'))).toEqual({ sent: true, event: PAID });
  await book(row('b2'));
  expect(sent()).toEqual([PAID]);
});

test('a booking fee alone earns the host nothing, so it is not a paid booking', async () => {
  await book(row('b1', { customer_total: 10 }));
  expect(sent()).toEqual([FREE]);
});

test.each([
  ['an unpaid hold', { payment_status: 'unpaid' }],
  ['a demo row', { notes: 'demo-seed' }],
  ['a cancelled booking', { status: 'cancelled' }],
])('%s sends nothing and does not use up the email', async (_, over) => {
  expect((await book(row('b0', over))).sent).toBe(false);
  expect((await book(paidRow('b1'))).event).toBe(PAID);
  expect(sent()).toEqual([PAID]);
});

test('a resent confirmation, or a first booking cancelled after its email, never sends a second', async () => {
  const first = row('b1');
  await book(first);
  expect((await run(first)).reason).toBe('already_sent');
  first.status = 'cancelled';
  expect((await book(paidRow('b2'))).reason).toBe('already_sent');
  expect(sent()).toEqual([FREE]);
});

test('two first bookings saved at the same moment never send two emails', async () => {
  const [a, b] = [row('b1'), row('b2')];
  mockRows.push(a, b);
  await Promise.all([run(a), run(b)]);
  expect(sent().length).toBeLessThanOrEqual(1);
});

test('a host whose first booking is in the past gets nothing', async () => {
  mockRows.push(row('old', { status: 'completed', created_at: '2026-12-09T10:00:00Z' }));
  await book(paidRow('b1'));
  expect(send).not.toHaveBeenCalled();
});

describe('WhatsApp reminder days are named only when they start with this booking', () => {
  const days = () => send.mock.calls[0][0].data.emailData.reminder_days;
  test('free plan: 14 days', async () => { await book(row('b1')); expect(days()).toBe('14'); });
  test('first booking before 1 January 2027: 60 days', async () => {
    await book(row('b1', { created_at: '2026-12-28T10:00:00Z' })); expect(days()).toBe('60');
  });
  test('Pro host: not mentioned', async () => {
    await book(row('b1'), { ...HOST, plan: 'premium', plan_expires_at: '2099-01-01T00:00:00Z' }); expect(days()).toBe('');
  });
  test('an earlier cancelled booking already started them: not mentioned', async () => {
    mockRows.push(row('b0', { status: 'cancelled' })); await book(row('b1')); expect(days()).toBe('');
  });
});

test.each(['bookings', 'email_logs'])('when %s cannot be read, nothing is sent and nothing throws', async (table) => {
  mockFail = table;
  expect(await book(row('b1'))).toEqual({ sent: false, reason: 'error' });
  expect(send).not.toHaveBeenCalled();
});
