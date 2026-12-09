// Lifecycle timestamps (audit M2, v3.240): first_waiting_at, first_human_response_at,
// resolved_at, reopened_at/reopen_count, bot_escalations.first_reply_at/closed_at.
// Every write is best-effort — a failing one must never fail the user action.

process.env.SUPABASE_URL = 'http://sb.test';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key';

jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../utils/sendEmail', () => jest.fn(() => Promise.resolve()));
jest.mock('../../utils/supportHours', () => ({ isOpen: jest.fn(() => false), LABEL: 'x' }));

const { supabaseAdmin } = require('../../config/supabase');
const chat = require('../../services/supportChatService');
const { introMessage } = require('../../config/supportAgents');

const makeChain = (result) => {
  const chain = {};
  for (const m of ['select', 'insert', 'update', 'eq', 'neq', 'in', 'order', 'limit', 'is', 'gte']) chain[m] = jest.fn(() => chain);
  chain.single = jest.fn(() => Promise.resolve(result));
  chain.maybeSingle = jest.fn(() => Promise.resolve(result));
  chain.then = (resolve) => resolve(result);
  return chain;
};

// Route from() by table; record every chain per table.
let chains;
const route = (byTable) => {
  chains = {};
  supabaseAdmin.from.mockImplementation((t) => {
    const c = (byTable[t] || makeChain({ data: {}, error: null }));
    chains[t] = chains[t] || []; if (!chains[t].includes(c)) chains[t].push(c);
    return c;
  });
};
// One shared chain per table, so count the update CALLS that carry `key` (one chain entry each).
const updatesWith = (table, key) => (chains[table] || []).flatMap((c) => c.update.mock.calls.filter((a) => key in a[0]).map(() => c));

beforeEach(() => { jest.clearAllMocks(); global.fetch = jest.fn(() => Promise.resolve({ ok: true })); });

test('escalate stamps first_waiting_at only when null', async () => {
  route({ support_threads: makeChain({ data: { id: 't1' }, error: null }) });
  await chat.escalate('t1', null);
  const [c] = updatesWith('support_threads', 'first_waiting_at');
  expect(c).toBeDefined();
  expect(c.is).toHaveBeenCalledWith('first_waiting_at', null);
});

test('first admin reply stamps first_human_response_at once; intro does not', async () => {
  const msg = { id: 'm1', thread_id: 't1', created_at: '2026-12-09T00:00:00Z' };
  route({ support_messages: makeChain({ data: msg }), support_threads: makeChain({ data: { id: 't1' }, error: null }) });
  await chat.postMessage({ threadId: 't1', sender: 'admin', body: 'Looking into it now' });
  const [c] = updatesWith('support_threads', 'first_human_response_at');
  expect(c).toBeDefined();
  expect(c.is).toHaveBeenCalledWith('first_human_response_at', null);

  route({ support_messages: makeChain({ data: msg }), support_threads: makeChain({ data: { id: 't1' }, error: null }) });
  await chat.postMessage({ threadId: 't1', sender: 'admin', body: introMessage('Durga', 'Asha') });
  expect(updatesWith('support_threads', 'first_human_response_at')).toHaveLength(0);
});

test('resolve stamps resolved_at', async () => {
  route({ support_threads: makeChain({ data: { id: 't1', status: 'resolved' }, error: null }) });
  await chat.resolve('t1');
  expect(updatesWith('support_threads', 'resolved_at')).toHaveLength(1);
});

test('a failing lifecycle write never fails postMessage/resolve/escalate', async () => {
  const msg = { id: 'm1', thread_id: 't1', created_at: '2026-12-09T00:00:00Z' };
  // Lifecycle updates (the chains carrying the new keys) reject/throw; others succeed.
  const bad = (key) => {
    const ok = makeChain({ data: { id: 't1' }, error: null });
    const realUpdate = ok.update;
    ok.update = jest.fn((patch) => {
      if (key in patch) { const e = makeChain({ error: { code: '42703', message: 'no column' } }); e.then = (_r, rej) => rej(new Error('boom')); return e; }
      return realUpdate(patch);
    });
    return ok;
  };
  route({ support_messages: makeChain({ data: msg }), support_threads: bad('first_human_response_at') });
  await expect(chat.postMessage({ threadId: 't1', sender: 'admin', body: 'hello' })).resolves.toBeDefined();
  route({ support_threads: bad('resolved_at') });
  await expect(chat.resolve('t1')).resolves.toBeDefined();
  route({ support_threads: bad('first_waiting_at') });
  await expect(chat.escalate('t1', null)).resolves.toBeDefined();
});

test('reopen to team stamps reopened_at and increments reopen_count', async () => {
  route({ support_threads: makeChain({ data: {}, error: null }) });
  await chat.stampThread('t1', { reopened_at: 'x', reopen_count: 3 });
  const [c] = updatesWith('support_threads', 'reopen_count');
  expect(c.update).toHaveBeenCalledWith({ reopened_at: 'x', reopen_count: 3 });
});

describe('controller wiring', () => {
  test('postHostMessage reopen-to-team stamps reopened_at + reopen_count+1', async () => {
    jest.resetModules();
    jest.doMock('../../services/botService', () => ({ askBot: jest.fn() }));
    jest.doMock('../../services/supportActions', () => ({ detectAction: jest.fn(), runAction: jest.fn() }));
    jest.doMock('../../services/supportContextService', () => ({ getSupportContext: jest.fn() }));
    jest.doMock('../../services/supportBrief', () => ({ refreshBrief: jest.fn(() => Promise.resolve()) }));
    const mockChat = {
      getThread: jest.fn(() => Promise.resolve({ id: 't1', user_id: 'u1', status: 'resolved', reopen_count: 2 })),
      setStatus: jest.fn(() => Promise.resolve({})),
      postMessage: jest.fn(() => Promise.resolve({ id: 'm1', body: 'hi' })),
      hasHumanReply: jest.fn(() => Promise.resolve(true)),
      alertReopen: jest.fn(() => Promise.resolve()),
      setSubjectIfEmpty: jest.fn(() => Promise.resolve()),
      stampThread: jest.fn(() => Promise.resolve()),
    };
    jest.doMock('../../services/supportChatService', () => mockChat);
    const { sendMessage } = require('../../controllers/supportController');
    const res = { status: jest.fn(() => res), json: jest.fn(() => res) };
    await sendMessage({ params: { id: 't1' }, user: { id: 'u1' }, body: { body: 'again' } }, res);
    expect(mockChat.stampThread).toHaveBeenCalledWith('t1', expect.objectContaining({ reopened_at: expect.any(String), reopen_count: 3 }));
  });

  const mockRes = () => { const r = {}; r.status = jest.fn(() => r); r.json = jest.fn(() => r); return r; };
  const ESC = '11111111-1111-4111-8111-111111111111';

  test('replyEscalation stamps first_reply_at once', async () => {
    jest.resetModules();
    const { supabaseAdmin: sb } = require('../../config/supabase');
    route({
      bot_escalations: makeChain({ data: { id: ESC, reference: 'R', email: 'a@b.c' }, error: null }),
      bot_escalation_replies: makeChain({ data: { id: 'r1' }, error: null }),
    });
    sb.from.mockImplementation(supabaseAdmin.from.getMockImplementation());
    const { replyEscalation } = require('../../controllers/botAdminController');
    await replyEscalation({ params: { id: ESC }, body: { channel: 'whatsapp', body: 'hi' }, admin: { id: 'a' } }, mockRes());
    const [c] = updatesWith('bot_escalations', 'first_reply_at');
    expect(c).toBeDefined();
    expect(c.is).toHaveBeenCalledWith('first_reply_at', null);
  });

  test('a note reply does not stamp first_reply_at', async () => {
    jest.resetModules();
    const { supabaseAdmin: sb } = require('../../config/supabase');
    route({
      bot_escalations: makeChain({ data: { id: ESC, reference: 'R', email: 'a@b.c' }, error: null }),
      bot_escalation_replies: makeChain({ data: { id: 'r1' }, error: null }),
    });
    sb.from.mockImplementation(supabaseAdmin.from.getMockImplementation());
    const { replyEscalation } = require('../../controllers/botAdminController');
    await replyEscalation({ params: { id: ESC }, body: { channel: 'note', body: 'hi' }, admin: { id: 'a' } }, mockRes());
    expect(updatesWith('bot_escalations', 'first_reply_at')).toHaveLength(0);
  });

  test('closing an escalation stamps closed_at', async () => {
    jest.resetModules();
    const { supabaseAdmin: sb } = require('../../config/supabase');
    route({ bot_escalations: makeChain({ data: {}, error: null }) });
    sb.from.mockImplementation(supabaseAdmin.from.getMockImplementation());
    const { updateEscalation } = require('../../controllers/botAdminController');
    await updateEscalation({ params: { id: ESC }, body: { status: 'closed' } }, mockRes());
    expect(updatesWith('bot_escalations', 'closed_at')).toHaveLength(1);
  });
});
