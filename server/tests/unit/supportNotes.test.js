// Internal notes (audit M3): agent-only annotations on a support thread. A note must
// never reach the host (broadcast, GETs), never move the thread, never count as a reply.

process.env.SUPABASE_URL = 'http://sb.test';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key';

jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../utils/sendEmail', () => jest.fn(() => Promise.resolve()));
jest.mock('../../utils/supportHours', () => ({ isOpen: jest.fn(() => false), LABEL: 'x' }));

const { supabaseAdmin } = require('../../config/supabase');
const chat = require('../../services/supportChatService');

const makeChain = (result) => {
  const chain = {};
  for (const m of ['select', 'insert', 'update', 'eq', 'neq', 'in', 'order', 'limit', 'is', 'gte']) chain[m] = jest.fn(() => chain);
  chain.single = jest.fn(() => Promise.resolve(result));
  chain.maybeSingle = jest.fn(() => Promise.resolve(result));
  chain.then = (resolve) => resolve(result);
  return chain;
};
let chains;
const route = (byTable) => {
  chains = {};
  supabaseAdmin.from.mockImplementation((t) => {
    const c = byTable[t] || makeChain({ data: {}, error: null });
    (chains[t] = chains[t] || []).push(c);
    return c;
  });
};

beforeEach(() => { jest.clearAllMocks(); global.fetch = jest.fn(() => Promise.resolve({ ok: true })); });

test('a note is inserted with no thread patch, broadcast or unread bump', async () => {
  const msg = { id: 'n1', thread_id: 't1', sender: 'note', body: 'call them back', created_at: '2026-12-09T00:00:00Z' };
  route({ support_messages: makeChain({ data: msg, error: null }) });
  const out = await chat.postMessage({ threadId: 't1', sender: 'note', senderId: 'a1', senderName: 'Durga', body: 'call them back' });
  expect(out).toMatchObject({ id: 'n1', sender: 'note' });
  expect(supabaseAdmin.from).toHaveBeenCalledTimes(1);
  expect(supabaseAdmin.from).toHaveBeenCalledWith('support_messages');
  expect(global.fetch).not.toHaveBeenCalled();
});

test('a note never stamps first_human_response_at', async () => {
  route({ support_messages: makeChain({ data: { id: 'n1', created_at: 'x' }, error: null }) });
  await chat.postMessage({ threadId: 't1', sender: 'note', body: 'private' });
  expect(chains.support_threads).toBeUndefined();
});

test('listMessages hides notes by default and includes them with includeNotes', async () => {
  const hidden = makeChain({ data: [], error: null });
  route({ support_messages: hidden });
  await chat.listMessages('t1');
  expect(hidden.neq).toHaveBeenCalledWith('sender', 'note');

  const all = makeChain({ data: [], error: null });
  route({ support_messages: all });
  await chat.listMessages('t1', { includeNotes: true });
  expect(all.neq).not.toHaveBeenCalled();
});

describe('controllers', () => {
  jest.resetModules();
  const mkRes = () => { const r = {}; r.json = jest.fn(() => r); r.status = jest.fn(() => r); return r; };

  const load = () => {
    jest.resetModules();
    jest.doMock('../../services/supportChatService', () => ({
      getThread: jest.fn(), markRead: jest.fn(), listMessages: jest.fn().mockResolvedValue([]), postMessage: jest.fn(),
    }));
    jest.doMock('../../services/botService', () => ({}));
    jest.doMock('../../services/supportActions', () => ({}));
    jest.doMock('../../services/supportContextService', () => ({}));
    jest.doMock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn() }));
    jest.doMock('../../services/supportNotify', () => ({}));
    jest.doMock('../../services/supportInsightsService', () => ({}));
    return {
      chatMock: require('../../services/supportChatService'),
      host: require('../../controllers/supportController'),
      admin: require('../../controllers/supportAdminController'),
    };
  };

  test('host getMessages never returns a note', async () => {
    const { chatMock, host } = load();
    chatMock.getThread.mockResolvedValue({ id: 't1', user_id: 'u1' });
    await host.getMessages({ params: { id: 't1' }, user: { id: 'u1' } }, mkRes());
    expect(chatMock.listMessages).toHaveBeenCalledWith('t1'); // no includeNotes opt-in
  });

  test('admin getThread includes notes', async () => {
    const { chatMock, admin } = load();
    chatMock.getThread.mockResolvedValue({ id: 't1' });
    await admin.getThread({ params: { id: 't1' } }, mkRes());
    expect(chatMock.listMessages).toHaveBeenCalledWith('t1', { includeNotes: true });
  });

  test('note handler posts a note and returns { message }', async () => {
    const { chatMock, admin } = load();
    chatMock.getThread.mockResolvedValue({ id: 't1' });
    chatMock.postMessage.mockResolvedValue({ id: 'n1', sender: 'note' });
    const res = mkRes();
    await admin.note({ params: { id: 't1' }, body: { body: '  hi  ' }, admin: { id: 'a1', email: 'x@y.z' } }, res);
    expect(chatMock.postMessage).toHaveBeenCalledWith(expect.objectContaining({ sender: 'note', body: 'hi', senderId: 'a1' }));
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ message: { id: 'n1', sender: 'note' } });
  });

  test('note handler rejects empty and over-long bodies', async () => {
    const { chatMock, admin } = load();
    chatMock.getThread.mockResolvedValue({ id: 't1' });
    for (const b of ['  ', 'x'.repeat(4001)]) {
      const res = mkRes();
      await admin.note({ params: { id: 't1' }, body: { body: b }, admin: { id: 'a1' } }, res);
      expect(res.status).toHaveBeenCalledWith(400);
    }
    expect(chatMock.postMessage).not.toHaveBeenCalled();
  });

  test('note handler 409s with the migration message on 23514', async () => {
    const { chatMock, admin } = load();
    chatMock.getThread.mockResolvedValue({ id: 't1' });
    chatMock.postMessage.mockRejectedValue({ code: '23514', message: 'violates check' });
    const res = mkRes();
    await admin.note({ params: { id: 't1' }, body: { body: 'hi' }, admin: { id: 'a1' } }, res);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({ message: 'Internal notes need migration v3.241.' });
  });
});

test('listQueue preview query excludes notes', async () => {
  const threads = makeChain({ data: [{ id: 't1' }], error: null });
  const msgs = makeChain({ data: [{ thread_id: 't1', body: 'real message', created_at: 'x' }], error: null });
  route({ support_threads: threads, support_messages: msgs });
  const out = await chat.listQueue({ filter: 'waiting' });
  expect(msgs.neq).toHaveBeenCalledWith('sender', 'note');
  expect(out[0].last_message).toBe('real message');
});
