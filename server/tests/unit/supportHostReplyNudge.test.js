// A host message re-arms the auto-nudge: nudged_at is cleared.
jest.mock('../../services/botService', () => ({ askBot: jest.fn(() => Promise.resolve({ answer: '', escalate: false })) }));
jest.mock('../../services/supportActions', () => ({ detectAction: jest.fn(() => null), runAction: jest.fn() }));
jest.mock('../../services/supportContextService', () => ({ getSupportContext: jest.fn() }));
jest.mock('../../services/supportBrief', () => ({ refreshBrief: jest.fn(() => Promise.resolve(null)) }));
jest.mock('../../services/supportChatService', () => ({
  getThread: jest.fn(), setStatus: jest.fn(), stampThread: jest.fn(() => Promise.resolve()),
  postMessage: jest.fn(() => Promise.resolve({ id: 'm1', body: 'hi' })),
  setSubjectIfEmpty: jest.fn(() => Promise.resolve()),
}));
const chat = require('../../services/supportChatService');
const { sendMessage } = require('../../controllers/supportController');
const res = () => { const r = {}; r.status = jest.fn(() => r); r.json = jest.fn(() => r); return r; };

test('host reply clears nudged_at', async () => {
  chat.getThread.mockResolvedValue({ id: 't1', user_id: 'u1', status: 'assigned', nudged_at: '2026-08-26T05:00:00Z' });
  await sendMessage({ params: { id: 't1' }, user: { id: 'u1' }, body: { body: 'hi' } }, res());
  await new Promise((r) => setImmediate(r));
  expect(chat.stampThread).toHaveBeenCalledWith('t1', { nudged_at: null });
});

test('no nudged_at: no clear write', async () => {
  chat.stampThread.mockClear();
  chat.getThread.mockResolvedValue({ id: 't1', user_id: 'u1', status: 'assigned', nudged_at: null });
  await sendMessage({ params: { id: 't1' }, user: { id: 'u1' }, body: { body: 'hi' } }, res());
  await new Promise((r) => setImmediate(r));
  expect(chat.stampThread).not.toHaveBeenCalled();
});
