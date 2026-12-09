// GET /admin/support/thread/:id?after=<iso> — the inbox poll fetches only newer messages.
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../services/supportChatService', () => ({ getThread: jest.fn(), markRead: jest.fn(), listMessages: jest.fn() }));

const chat = require('../../services/supportChatService');
const { getThread } = require('../../controllers/supportAdminController');

const mkRes = () => { const r = {}; r.json = jest.fn(() => r); r.status = jest.fn(() => r); return r; };
const msgs = [
  { id: 'm1', created_at: '2026-12-09T10:00:00Z' },
  { id: 'm2', created_at: '2026-12-09T10:05:00Z' },
];

beforeEach(() => {
  jest.clearAllMocks();
  chat.getThread.mockResolvedValue({ id: 't1', status: 'assigned' });
  chat.listMessages.mockResolvedValue(msgs);
});

test('getThread without after returns all messages and marks read', async () => {
  const res = mkRes();
  await getThread({ params: { id: 't1' }, query: {} }, res);
  expect(res.json.mock.calls[0][0].messages).toHaveLength(2);
  expect(chat.markRead).toHaveBeenCalledWith('t1', 'admin');
});

test('getThread with after returns only newer messages', async () => {
  const res = mkRes();
  await getThread({ params: { id: 't1' }, query: { after: '2026-12-09T10:00:00Z' } }, res);
  expect(res.json.mock.calls[0][0].messages.map((m) => m.id)).toEqual(['m2']);
  expect(chat.markRead).toHaveBeenCalled();
});

test('getThread with after and no new messages skips markRead', async () => {
  const res = mkRes();
  await getThread({ params: { id: 't1' }, query: { after: '2026-12-09T10:05:00Z' } }, res);
  expect(res.json.mock.calls[0][0].messages).toEqual([]);
  expect(chat.markRead).not.toHaveBeenCalled();
});

test('an invalid after is ignored (full list)', async () => {
  const res = mkRes();
  await getThread({ params: { id: 't1' }, query: { after: 'nonsense' } }, res);
  expect(res.json.mock.calls[0][0].messages).toHaveLength(2);
});
