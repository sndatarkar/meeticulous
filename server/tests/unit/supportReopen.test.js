// sendMessage reopens a resolved thread so the message isn't posted into a thread
// the admin queue hides. botService + supportChatService are mocked.

jest.mock('../../services/botService', () => ({ askBot: jest.fn(() => Promise.resolve({ answer: '', escalate: false })) }));
jest.mock('../../services/supportActions', () => ({ detectAction: jest.fn(() => null), runAction: jest.fn() }));
jest.mock('../../services/supportContextService', () => ({ getSupportContext: jest.fn() }));
jest.mock('../../services/supportBrief', () => ({ refreshBrief: jest.fn(() => Promise.resolve(null)) }));
jest.mock('../../services/supportChatService', () => ({
  getThread: jest.fn(),
  setStatus: jest.fn(() => Promise.resolve({})),
  postMessage: jest.fn(() => Promise.resolve({ id: 'm1', body: 'hi', sender: 'user' })),
  escalate: jest.fn(),
  hasHumanReply: jest.fn(() => Promise.resolve(false)),
  alertReopen: jest.fn(() => Promise.resolve()),
  setSubjectIfEmpty: jest.fn(() => Promise.resolve()),
}));

const chat = require('../../services/supportChatService');
const { sendMessage } = require('../../controllers/supportController');

const mockRes = () => {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
};

beforeEach(() => jest.clearAllMocks());

test('reopens a resolved thread to the bot phase on a user message', async () => {
  chat.getThread.mockResolvedValue({ id: 't1', user_id: 'u1', status: 'resolved' });
  const req = { params: { id: 't1' }, user: { id: 'u1' }, body: { body: 'hi again' } };
  const res = mockRes();

  await sendMessage(req, res);

  expect(chat.setStatus).toHaveBeenCalledWith('t1', 'bot');
  expect(res.status).toHaveBeenCalledWith(201);
});

test('does not reopen an already-open (bot) thread', async () => {
  chat.getThread.mockResolvedValue({ id: 't1', user_id: 'u1', status: 'bot' });
  const req = { params: { id: 't1' }, user: { id: 'u1' }, body: { body: 'hi' } };
  await sendMessage(req, mockRes());
  expect(chat.setStatus).not.toHaveBeenCalled();
});

test('a resolved topic a person handled reopens to waiting, keeps the agent, and alerts the team', async () => {
  const t = { id: 't1', user_id: 'u1', status: 'resolved', assigned_admin: 'adm-1', agent_name: 'Durga' };
  chat.getThread.mockResolvedValue(t);
  chat.hasHumanReply.mockResolvedValue(true);
  await sendMessage({ params: { id: 't1' }, user: { id: 'u1' }, body: { body: 'it broke again' } }, mockRes());
  expect(chat.setStatus).toHaveBeenCalledWith('t1', 'waiting', expect.objectContaining({ sla_waiting_since: expect.any(String) }));
  expect(chat.setStatus.mock.calls[0][2]).not.toHaveProperty('assigned_admin');
  expect(chat.alertReopen).toHaveBeenCalledWith(expect.objectContaining({ id: 't1', agent_name: 'Durga' }), 'm1');
  const bot = require('../../services/botService');
  expect(bot.askBot).not.toHaveBeenCalled(); // a person owns it — Tithi stays silent
});

test('a bot-only resolved topic still reopens to bot with no alert', async () => {
  chat.getThread.mockResolvedValue({ id: 't1', user_id: 'u1', status: 'resolved' });
  chat.hasHumanReply.mockResolvedValue(false);
  await sendMessage({ params: { id: 't1' }, user: { id: 'u1' }, body: { body: 'hi' } }, mockRes());
  expect(chat.setStatus).toHaveBeenCalledWith('t1', 'bot');
  expect(chat.alertReopen).not.toHaveBeenCalled();
});

describe('AI brief on reopen (P1b)', () => {
  const brief = require('../../services/supportBrief');
  const flush = () => new Promise((r) => setImmediate(r));
  test('a resolved topic reopened to the team refreshes the brief', async () => {
    chat.getThread.mockResolvedValue({ id: 't1', user_id: 'u1', status: 'resolved' });
    chat.hasHumanReply.mockResolvedValue(true);
    await sendMessage({ params: { id: 't1' }, user: { id: 'u1' }, body: { body: 'still broken' } }, mockRes());
    await flush();
    expect(brief.refreshBrief).toHaveBeenCalledWith(expect.objectContaining({ id: 't1', status: 'waiting' }));
  });
  test('a bot-only reopen does not brief', async () => {
    chat.getThread.mockResolvedValue({ id: 't1', user_id: 'u1', status: 'resolved' });
    chat.hasHumanReply.mockResolvedValue(false);
    await sendMessage({ params: { id: 't1' }, user: { id: 'u1' }, body: { body: 'hi' } }, mockRes());
    await flush();
    expect(brief.refreshBrief).not.toHaveBeenCalled();
  });
});
