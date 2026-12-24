// Lazy topics (audit B5), subject from the first message + category at escalation
// (B3/U3), and resolved-unrated surfacing for CSAT (B4). supportChatService mocked.

jest.mock('../../services/supportChatService', () => ({
  createThread: jest.fn(), postMessage: jest.fn(), markRead: jest.fn(), listMessages: jest.fn(),
  getOpenThread: jest.fn(), getRecentUnratedResolved: jest.fn(), getOrCreateOpenThread: jest.fn(),
  setSubjectIfEmpty: jest.fn(), setCategory: jest.fn(), escalate: jest.fn(), getThread: jest.fn(),
  setStatus: jest.fn(), hasHumanReply: jest.fn(), alertReopen: jest.fn(),
}));
jest.mock('../../services/botService', () => ({ askBot: jest.fn().mockResolvedValue({ answer: 'hi there', escalate: false }) }));
jest.mock('../../services/supportActions', () => ({ detectAction: jest.fn(() => null), runAction: jest.fn() }));
jest.mock('../../services/supportContextService', () => ({ getSupportContext: jest.fn() }));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn().mockResolvedValue(false) }));
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: { is_host: true }, error: null }) }) }) }) },
}));

const chat = require('../../services/supportChatService');
const bot = require('../../services/botService');
const { getMyThread, startTopic, escalateThread } = require('../../controllers/supportController');

const mkRes = () => { const r = {}; r.json = jest.fn(() => r); r.status = jest.fn(() => r); return r; };
const req = (body) => ({ user: { id: 'u1', phone: '+9199', name: 'Rahul' }, body: body || {} });
const flush = () => new Promise((r) => setImmediate(r));

beforeEach(() => {
  jest.clearAllMocks();
  chat.listMessages.mockResolvedValue([]);
  chat.postMessage.mockImplementation(async (m) => ({ id: 'm1', ...m, body: m.body ?? null }));
});

describe('GET /support/thread', () => {
  test('no open topic → thread null, nothing created', async () => {
    chat.getOpenThread.mockResolvedValue(null);
    chat.getRecentUnratedResolved.mockResolvedValue(null);
    const res = mkRes();
    await getMyThread(req(), res);
    expect(res.json).toHaveBeenCalledWith({ thread: null, messages: [] });
    expect(chat.createThread).not.toHaveBeenCalled();
    expect(chat.getOrCreateOpenThread).not.toHaveBeenCalled();
    expect(chat.postMessage).not.toHaveBeenCalled();
  });

  test('no open topic but a resolved-unrated one from the last 7 days → that topic', async () => {
    const resolved = { id: 'tr', status: 'resolved', rating: null };
    chat.getOpenThread.mockResolvedValue(null);
    chat.getRecentUnratedResolved.mockResolvedValue(resolved);
    const res = mkRes();
    await getMyThread(req(), res);
    expect(chat.getRecentUnratedResolved).toHaveBeenCalledWith({ userId: 'u1', guestPhone: '+9199', days: 7 });
    expect(res.json.mock.calls[0][0].thread).toEqual({ ...resolved, channel: expect.any(String) });
  });

  test('an open topic beats a resolved one', async () => {
    const open = { id: 'to', status: 'bot' };
    chat.getOpenThread.mockResolvedValue(open);
    const res = mkRes();
    await getMyThread(req(), res);
    expect(chat.getRecentUnratedResolved).not.toHaveBeenCalled();
    expect(res.json.mock.calls[0][0].thread).toEqual({ ...open, channel: expect.any(String) });
    expect(chat.markRead).toHaveBeenCalledWith('to', 'user');
  });
});

describe('POST /support/thread/new', () => {
  test('with a body: creates the topic, posts the message, sets the subject, triggers Tithi', async () => {
    chat.createThread.mockResolvedValue({ id: 't-new', status: 'bot', reference: 'SUP-NEW', participant_type: 'host', user_id: 'u1' });
    const res = mkRes();
    await startTopic(req({ body: 'My payout has not arrived for the booking on Friday' }), res);
    expect(chat.createThread).toHaveBeenCalledTimes(1);
    expect(chat.postMessage).toHaveBeenCalledWith(expect.objectContaining({ threadId: 't-new', sender: 'user', body: 'My payout has not arrived for the booking on Friday' }));
    expect(chat.setSubjectIfEmpty).toHaveBeenCalledWith('t-new', 'My payout has not arrived for the booking on Friday');
    expect(res.status).toHaveBeenCalledWith(201);
    await flush(); await flush();
    expect(bot.askBot).toHaveBeenCalledWith(expect.objectContaining({ question: 'My payout has not arrived for the booking on Friday' }));
  });

  test('without a body: creates with no system greeting', async () => {
    chat.createThread.mockResolvedValue({ id: 't-new', status: 'bot' });
    const res = mkRes();
    await startTopic(req(), res);
    expect(chat.postMessage).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(201);
  });
});

describe('escalate with a category', () => {
  beforeEach(() => {
    chat.getThread.mockResolvedValue({ id: 't1', user_id: 'u1', reference: 'SUP-1', status: 'bot' });
    chat.escalate.mockResolvedValue({ id: 't1', status: 'waiting' });
  });
  test('a valid category is stored', async () => {
    await escalateThread({ ...req({ summary: 'payout late', category: 'payout' }), params: { id: 't1' } }, mkRes());
    expect(chat.setCategory).toHaveBeenCalledWith('t1', 'payout');
  });
  test('an invalid category is ignored', async () => {
    await escalateThread({ ...req({ summary: 'x', category: 'drop table' }), params: { id: 't1' } }, mkRes());
    expect(chat.setCategory).not.toHaveBeenCalled();
    expect(chat.escalate).toHaveBeenCalled();
  });
  test('a failing category write never fails the escalation', async () => {
    chat.setCategory.mockRejectedValue(new Error('column "category" does not exist'));
    const res = mkRes();
    await escalateThread({ ...req({ summary: 'x', category: 'kyc' }), params: { id: 't1' } }, res);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ thread: { id: 't1', status: 'waiting', channel: expect.any(String) } }));
  });
});

describe('the agent brief never reaches the host (P1b)', () => {
  test('GET /support/thread strips ai_brief', async () => {
    chat.getOpenThread.mockResolvedValue({ id: 'to', status: 'assigned', ai_brief: 'Issue: x', ai_brief_at: 'now' });
    const res = mkRes();
    await getMyThread(req(), res);
    const t = res.json.mock.calls[0][0].thread;
    expect(t.id).toBe('to');
    expect(t).not.toHaveProperty('ai_brief');
    expect(t).not.toHaveProperty('ai_brief_at');
  });
});

describe('a second escalate is a no-op', () => {
  test.each(['waiting', 'assigned'])('a %s thread posts no second note and does not re-escalate', async (status) => {
    chat.getThread.mockResolvedValue({ id: 't1', user_id: 'u1', reference: 'SUP-1', status });
    const res = mkRes();
    await escalateThread({ ...req({ summary: 'again' }), params: { id: 't1' } }, res);
    expect(chat.postMessage).not.toHaveBeenCalled();
    expect(chat.escalate).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ thread: { id: 't1', user_id: 'u1', reference: 'SUP-1', status, channel: expect.any(String) }, open: expect.any(Boolean) });
  });
});

