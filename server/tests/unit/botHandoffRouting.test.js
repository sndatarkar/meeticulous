// botController routes a logged-in widget escalation into Help chat and falls back
// to the old bot_escalations path when routing returns null.

jest.mock('../../services/botService', () => ({
  askBot: jest.fn(), askBotStream: jest.fn(), recordFeedback: jest.fn(),
}));
jest.mock('../../services/bot/escalationService', () => ({
  recordAndNotify: jest.fn(), recordPending: jest.fn(),
}));
jest.mock('../../services/supportHandoff', () => ({ routeWidgetHandoff: jest.fn() }));
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: { from: () => ({ select: () => ({ eq: () => ({ single: () => Promise.resolve({ data: { name: 'Rahul', email: 'r@x.test', phone: '+9199', is_host: true } }) }) }) }) },
}));

const { askBot } = require('../../services/botService');
const escalation = require('../../services/bot/escalationService');
const { routeWidgetHandoff } = require('../../services/supportHandoff');
const { ask, manualHandoff } = require('../../controllers/botController');

const mkRes = () => { const r = {}; r.json = jest.fn(() => r); r.status = jest.fn(() => r); return r; };
const req = () => ({ user: { id: 'u1' }, body: { question: 'talk to a person' }, get: () => 'ua', headers: {}, ip: '1.1.1.1', socket: {} });

beforeEach(() => {
  jest.clearAllMocks();
  askBot.mockResolvedValue({ answer: 'Connecting you', escalate: true, escalateReason: 'user_asked', conversationId: 'c1' });
  escalation.recordAndNotify.mockResolvedValue({ reference: 'CHAT-C1', escalationId: 'e1', channel: 'whatsapp', contact: '+9199' });
});

test('routed: returns the chat ack and never records a bot escalation', async () => {
  routeWidgetHandoff.mockResolvedValue({ reference: 'SUP-T9', escalationId: null, channel: 'chat', contact: null, chatUrl: 'https://x/dashboard/chat?thread=t9' });
  const res = mkRes();
  await ask(req(), res);
  expect(routeWidgetHandoff).toHaveBeenCalledWith(expect.objectContaining({
    identity: expect.objectContaining({ logged_in: true, user_id: 'u1', is_host: true }), conversationId: 'c1', question: 'talk to a person',
  }));
  expect(escalation.recordAndNotify).not.toHaveBeenCalled();
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ reference: 'SUP-T9', channel: 'chat', escalationId: null, chatUrl: 'https://x/dashboard/chat?thread=t9' }));
});

test('routing returns null → falls back to recordAndNotify', async () => {
  routeWidgetHandoff.mockResolvedValue(null);
  const res = mkRes();
  await ask(req(), res);
  expect(escalation.recordAndNotify).toHaveBeenCalled();
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ reference: 'CHAT-C1', channel: 'whatsapp', chatUrl: null }));
});

test('routing throws → falls back to recordAndNotify', async () => {
  routeWidgetHandoff.mockRejectedValue(new Error('boom'));
  const res = mkRes();
  await ask(req(), res);
  expect(escalation.recordAndNotify).toHaveBeenCalled();
});

describe('manual "talk to a person" (review fix)', () => {
  const C = '11111111-2222-3333-4444-555555555555';
  test('logged in → routed into Help chat', async () => {
    routeWidgetHandoff.mockResolvedValue({ reference: 'SUP-T9', escalationId: null, channel: 'chat', contact: null, chatUrl: 'u' });
    const res = mkRes();
    await manualHandoff({ ...req(), body: { question: 'help', conversationId: C } }, res);
    expect(routeWidgetHandoff).toHaveBeenCalledWith(expect.objectContaining({ conversationId: C, question: 'help' }));
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ reference: 'SUP-T9', channel: 'chat', needsContact: false }));
  });
  test('anonymous → asks for a contact, records nothing', async () => {
    const res = mkRes();
    await manualHandoff({ body: { question: 'help' }, get: () => 'ua' }, res);
    expect(routeWidgetHandoff).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ needsContact: true });
  });
  test('a bad conversation id is rejected', async () => {
    const res = mkRes();
    await manualHandoff({ ...req(), body: { question: 'help', conversationId: 'nope' } }, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});
