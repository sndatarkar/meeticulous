// Resolved-chat search (audit M5) + proof the live filters are untouched.
process.env.SUPABASE_URL = 'http://sb.test';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key';

jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../utils/sendEmail', () => jest.fn(() => Promise.resolve()));
jest.mock('../../utils/supportHours', () => ({ isOpen: jest.fn(() => false), LABEL: 'x' }));

const { supabaseAdmin } = require('../../config/supabase');
const chat = require('../../services/supportChatService');

const makeChain = (result) => {
  const chain = {};
  for (const m of ['select', 'eq', 'neq', 'in', 'order', 'limit', 'range', 'or', 'ilike']) chain[m] = jest.fn(() => chain);
  chain.then = (resolve) => resolve(result);
  return chain;
};
let chains;
const route = (byTable) => {
  chains = {};
  supabaseAdmin.from.mockImplementation((t) => {
    const c = byTable[t] || makeChain({ data: [], error: null });
    (chains[t] = chains[t] || []).push(c);
    return c;
  });
};

beforeEach(() => jest.clearAllMocks());

test('resolved filter returns only resolved, newest resolved first', async () => {
  route({ support_threads: makeChain({ data: [{ id: 't1' }], error: null }) });
  await chat.listQueue({ filter: 'resolved', page: 2 });
  const c = chains.support_threads[0];
  expect(c.eq).toHaveBeenCalledWith('status', 'resolved');
  expect(c.order).toHaveBeenNthCalledWith(1, 'resolved_at', { ascending: false, nullsFirst: false });
  expect(c.order).toHaveBeenNthCalledWith(2, 'updated_at', { ascending: false });
  expect(c.range).toHaveBeenCalledWith(100, 149);
  expect(chains.support_messages[0].neq).toHaveBeenCalledWith('sender', 'note');
});

test('search escapes wildcard and comma characters', async () => {
  route({});
  await chat.listQueue({ filter: 'resolved', q: '50%_a\\b,c(d)*e' });
  const filter = chains.support_threads[0].or.mock.calls[0][0];
  expect(filter).toContain('reference.ilike.%50\\%\\_a\\\\bcde%');
  expect(filter).toContain('subject.ilike.%50\\%\\_a\\\\bcde%');
  expect(filter.split(',').length).toBe(2); // only the grammar separator survives
  expect(chains.profiles[0].ilike).toHaveBeenCalledWith('name', '%50\\%\\_a\\\\bcde%');
});

test('search matches a profile name', async () => {
  route({ profiles: makeChain({ data: [{ id: 'u1' }, { id: 'u2' }], error: null }) });
  await chat.listQueue({ filter: 'resolved', q: 'riya' });
  expect(chains.support_threads[0].or.mock.calls[0][0]).toContain('user_id.in.(u1,u2)');
});

test('existing waiting/mine/all filters unchanged', async () => {
  for (const [filter, expectEq] of [['waiting', ['status', 'waiting']], ['mine', ['assigned_admin', 'a1']], ['all', null]]) {
    route({});
    await chat.listQueue({ filter, adminId: 'a1', q: 'ignored', page: 3 });
    const c = chains.support_threads[0];
    if (expectEq) expect(c.eq).toHaveBeenCalledWith(...expectEq); else expect(c.neq).toHaveBeenCalledWith('status', 'resolved');
    expect(c.order).toHaveBeenCalledWith('last_message_at', { ascending: false, nullsFirst: false });
    expect(c.limit).toHaveBeenCalledWith(100);
    expect(c.range).not.toHaveBeenCalled();
    expect(c.or).not.toHaveBeenCalled();
    expect(chains.profiles).toBeUndefined();
  }
});
