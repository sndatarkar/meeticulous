// Widget handoffs into Help chat (audit A3/U4): a logged-in user's widget escalation
// becomes a support_threads topic instead of a bot_escalations row. Chat + bot mocked.

jest.mock('../../services/supportChatService', () => ({
  findActiveThread: jest.fn(), createThread: jest.fn(), importMessages: jest.fn(),
  postMessage: jest.fn(), escalate: jest.fn(),
}));
jest.mock('../../services/botService', () => ({ getRecentMessages: jest.fn() }));
const mockOwner = { session_ref: 'u1' };
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: mockOwner, error: null }) }) }) }) },
}));

const chat = require('../../services/supportChatService');
const bot = require('../../services/botService');
const { routeWidgetHandoff } = require('../../services/supportHandoff');

const host = { logged_in: true, user_id: 'u1', is_host: true, name: 'Rahul' };
const CONV = '11111111-2222-3333-4444-555555555555';

beforeEach(() => {
  jest.clearAllMocks();
  mockOwner.session_ref = 'u1';
  process.env.CLIENT_URL = 'https://meeticulous.test';
  chat.findActiveThread.mockResolvedValue(null);
  chat.createThread.mockResolvedValue({ id: 't9', reference: 'SUP-T9', status: 'bot' });
  chat.importMessages.mockResolvedValue();
  chat.postMessage.mockResolvedValue({ id: 'm1' });
  chat.escalate.mockResolvedValue({ id: 't9', status: 'waiting' });
  bot.getRecentMessages.mockResolvedValue([
    { role: 'user', content: 'where is my payout', created_at: '2026-12-09T10:00:00Z' },
    { role: 'assistant', content: 'Payouts settle T+2.', created_at: '2026-12-09T10:00:05Z' },
    { role: 'user', content: 'still not here, talk to a person', created_at: '2026-12-09T10:01:00Z' },
  ]);
});

test('new topic: creates, imports the widget transcript, notes the handover, escalates, returns the ack', async () => {
  const ack = await routeWidgetHandoff({ identity: host, conversationId: CONV, question: 'still not here, talk to a person' });
  expect(chat.createThread).toHaveBeenCalledWith({ participantType: 'host', userId: 'u1', guestPhone: null, subject: 'still not here, talk to a person' });
  expect(bot.getRecentMessages).toHaveBeenCalledWith(CONV, 12);
  expect(chat.importMessages).toHaveBeenCalledWith('t9', [
    { sender: 'user', sender_name: 'Rahul', body: 'where is my payout', created_at: '2026-12-09T10:00:00Z' },
    { sender: 'bot', sender_name: 'Tithi', body: 'Payouts settle T+2.', created_at: '2026-12-09T10:00:05Z' },
    { sender: 'user', sender_name: 'Rahul', body: 'still not here, talk to a person', created_at: '2026-12-09T10:01:00Z' },
  ]);
  expect(chat.postMessage).toHaveBeenCalledWith({ threadId: 't9', sender: 'system', body: 'Handed over from the website chat.' });
  expect(chat.escalate).toHaveBeenCalledWith('t9', 'still not here, talk to a person');
  expect(ack).toEqual({ reference: 'SUP-T9', escalationId: null, channel: 'chat', contact: null,
    chatUrl: 'https://meeticulous.test/dashboard/chat?thread=t9' });
});

test('a guest lands in /user/chat', async () => {
  const ack = await routeWidgetHandoff({ identity: { ...host, is_host: false }, conversationId: CONV, question: 'q' });
  expect(chat.createThread.mock.calls[0][0].participantType).toBe('guest');
  expect(ack.chatUrl).toBe('https://meeticulous.test/user/chat?thread=t9');
});

test('an active (waiting/assigned) topic gets the question as a host message — no new topic, no re-escalation', async () => {
  chat.findActiveThread.mockResolvedValue({ id: 't1', reference: 'SUP-T1', status: 'assigned' });
  const ack = await routeWidgetHandoff({ identity: host, conversationId: CONV, question: 'any update?' });
  expect(chat.findActiveThread).toHaveBeenCalledWith({ userId: 'u1' });
  expect(chat.createThread).not.toHaveBeenCalled();
  expect(chat.importMessages).not.toHaveBeenCalled();
  expect(chat.escalate).not.toHaveBeenCalled();
  expect(chat.postMessage).toHaveBeenCalledWith({ threadId: 't1', sender: 'user', senderId: 'u1', senderName: 'Rahul', body: 'any update?' });
  expect(ack.reference).toBe('SUP-T1');
});

test.each([
  ['anonymous', { logged_in: false }],
  ['no user id', { logged_in: true, is_host: true }],
  ['profile lookup failed (no is_host)', { logged_in: true, user_id: 'u1' }],
])('%s → null (old path)', async (_n, identity) => {
  expect(await routeWidgetHandoff({ identity, conversationId: CONV, question: 'q' })).toBeNull();
  expect(chat.createThread).not.toHaveBeenCalled();
});

test('createThread throws → null', async () => {
  chat.createThread.mockRejectedValue(new Error('db'));
  expect(await routeWidgetHandoff({ identity: host, conversationId: CONV, question: 'q' })).toBeNull();
});

test('escalate throws → null (the caller falls back; a duplicate beats a lost handoff)', async () => {
  chat.escalate.mockRejectedValue(new Error('db'));
  expect(await routeWidgetHandoff({ identity: host, conversationId: CONV, question: 'q' })).toBeNull();
});

test('a failed transcript import still hands over', async () => {
  chat.importMessages.mockRejectedValue(new Error('db'));
  const ack = await routeWidgetHandoff({ identity: host, conversationId: CONV, question: 'q' });
  expect(chat.escalate).toHaveBeenCalled();
  expect(ack.channel).toBe('chat');
});

// Review fixes (P1b final review).
test('escalate that did not reach waiting (silent status-write failure) → null, so the caller falls back', async () => {
  chat.escalate.mockResolvedValue({ id: 't9', status: 'bot' });
  expect(await routeWidgetHandoff({ identity: host, conversationId: CONV, question: 'q' })).toBeNull();
});

test("never copies a widget conversation that isn't the caller's", async () => {
  mockOwner.session_ref = 'someone-else';
  const ack = await routeWidgetHandoff({ identity: host, conversationId: CONV, question: 'q' });
  expect(bot.getRecentMessages).not.toHaveBeenCalled();
  expect(chat.importMessages).not.toHaveBeenCalled();
  expect(ack.channel).toBe('chat'); // the handoff itself still happens
});
