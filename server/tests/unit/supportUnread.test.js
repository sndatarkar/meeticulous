// Audit B10: the Help badge sums user_unread across EVERY topic, not just the newest.
process.env.SUPABASE_URL = 'http://sb.test';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key';

jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../utils/sendEmail', () => jest.fn(() => Promise.resolve()));

const { supabaseAdmin } = require('../../config/supabase');
const chat = require('../../services/supportChatService');

const makeChain = (result) => {
  const chain = {};
  for (const m of ['select', 'eq', 'order']) chain[m] = jest.fn(() => chain);
  chain.then = (resolve) => resolve(result);
  return chain;
};

beforeEach(() => jest.clearAllMocks());

test('badge sums unread across two open topics', async () => {
  supabaseAdmin.from.mockReturnValue(makeChain({ data: [
    { id: 'a', user_unread: 2, last_message_at: '2026-12-01T00:00:00Z' },
    { id: 'b', user_unread: 3, last_message_at: '2026-12-02T00:00:00Z' },
  ] }));
  const r = await chat.unreadSummary({ userId: 'u1' });
  expect(r.count).toBe(5);
});

test('thread_id is the newest topic with unread', async () => {
  supabaseAdmin.from.mockReturnValue(makeChain({ data: [
    { id: 'old', user_unread: 1, last_message_at: '2026-12-01T00:00:00Z' },
    { id: 'newest-read', user_unread: 0, last_message_at: '2026-12-05T00:00:00Z' },
    { id: 'new-unread', user_unread: 4, last_message_at: '2026-12-03T00:00:00Z' },
  ] }));
  expect(await chat.unreadSummary({ userId: 'u1' })).toEqual({ count: 5, thread_id: 'new-unread' });
});

test('falls back to the newest thread, else null', async () => {
  supabaseAdmin.from.mockReturnValue(makeChain({ data: [
    { id: 'x', user_unread: 0, last_message_at: '2026-12-01T00:00:00Z' },
    { id: 'y', user_unread: 0, last_message_at: '2026-12-02T00:00:00Z' },
  ] }));
  expect(await chat.unreadSummary({ userId: 'u1' })).toEqual({ count: 0, thread_id: 'y' });
  supabaseAdmin.from.mockReturnValue(makeChain({ data: [] }));
  expect(await chat.unreadSummary({ userId: 'u1' })).toEqual({ count: 0, thread_id: null });
});

test('guest by phone is summed too', async () => {
  const chain = makeChain({ data: [
    { id: 'g1', user_unread: 1, last_message_at: '2026-12-01T00:00:00Z' },
    { id: 'g2', user_unread: 2, last_message_at: '2026-12-02T00:00:00Z' },
  ] });
  supabaseAdmin.from.mockReturnValue(chain);
  const r = await chat.unreadSummary({ guestPhone: '+919999999999' });
  expect(r.count).toBe(3);
  expect(chain.eq).toHaveBeenCalledWith('guest_phone', '+919999999999');
});
