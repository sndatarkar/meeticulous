// supportAutoClose — real supportHours + intro detection; DB, chat service and notify are mocked.
// Agent replied Mon 2026-08-24 10:30 IST (05:00Z). 2 business days = 960 min, 5 = 2400 min.
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../services/supportChatService', () => ({
  setStatus: jest.fn(), postMessage: jest.fn(), setReasonCode: jest.fn(), stampThread: jest.fn(),
}));
jest.mock('../../services/supportNotify', () => ({ notifyHostOfReply: jest.fn(), notifyHostResolved: jest.fn() }));

const { supabaseAdmin } = require('../../config/supabase');
const chat = require('../../services/supportChatService');
const notify = require('../../services/supportNotify');
const hours = require('../../utils/supportHours');
const { introMessage } = require('../../config/supportAgents');
const job = require('../../services/supportAutoClose');

const AGENT_AT = '2026-08-24T05:00:00Z';
const NUDGE_NOW = new Date('2026-08-26T06:30:00Z');  // Wed 12:00 IST, 1050 business min
const CLOSE_NOW = new Date('2026-08-31T06:30:00Z');  // Mon 12:00 IST, 2490 business min
const thread = (x = {}) => ({ id: 't1', reference: 'SUP-AAAAAA', user_id: 'u1', participant_type: 'host', agent_name: 'Mohini', nudged_at: null, ...x });
const msg = (sender, created_at, body = 'hello') => ({ thread_id: 't1', sender, created_at, body });

function setup(threads, messages, { schemaError = null } = {}) {
  const update = jest.fn(() => ({ eq: jest.fn(() => Promise.resolve({ error: null })) }));
  const q = (result) => { const o = { then: (r) => r(result) }; for (const m of ['select', 'eq', 'in', 'order', 'limit']) o[m] = jest.fn(() => o); return o; };
  supabaseAdmin.from.mockImplementation((table) => {
    if (table === 'support_messages') return q({ data: messages, error: null });
    // schema probe is select().limit(0); the threads list is select().eq()
    const probe = q({ data: [], error: schemaError });
    const list = q({ data: threads, error: null });
    const t = { update, select: jest.fn(() => ({ ...list, limit: () => probe })) };
    return t;
  });
  return update;
}

beforeEach(() => {
  jest.clearAllMocks();
  job._resetSchemaCache();
  hours.setHolidays([]);
  jest.spyOn(hours, 'holidaysLoaded').mockReturnValue(true); // setHolidays alone doesn't flip `loaded`
  chat.postMessage.mockResolvedValue({ id: 'm1', body: 'x' });
  chat.setStatus.mockResolvedValue({ id: 't1' });
});

test('nudges an assigned thread 2 business days after the agent last reply', async () => {
  const update = setup([thread()], [msg('admin', AGENT_AT)]);
  expect(await job.run({ now: NUDGE_NOW })).toEqual({ nudged: 1, closed: 0 });
  expect(chat.postMessage).toHaveBeenCalledWith(expect.objectContaining({
    threadId: 't1', sender: 'bot', body: "Still need help with this? Just reply here and we'll pick it up.",
  }));
  expect(update).toHaveBeenCalledWith({ nudged_at: NUDGE_NOW.toISOString() });
  expect(notify.notifyHostOfReply).toHaveBeenCalled();
  expect(chat.setStatus).not.toHaveBeenCalled();
});

test('does not nudge before 2 business days', async () => {
  setup([thread()], [msg('admin', '2026-08-25T05:00:00Z')]);
  expect(await job.run({ now: NUDGE_NOW })).toEqual({ nudged: 0, closed: 0 });
});

test('does not nudge twice (nudged_at set)', async () => {
  setup([thread({ nudged_at: '2026-08-26T05:00:00Z' })], [msg('admin', AGENT_AT)]);
  expect(await job.run({ now: NUDGE_NOW })).toEqual({ nudged: 0, closed: 0 });
  expect(chat.postMessage).not.toHaveBeenCalled();
});

test('does not nudge or close when the host replied after the agent', async () => {
  setup([thread()], [msg('user', '2026-08-25T05:00:00Z'), msg('admin', AGENT_AT)]);
  expect(await job.run({ now: CLOSE_NOW })).toEqual({ nudged: 0, closed: 0 });
  expect(chat.setStatus).not.toHaveBeenCalled();
  expect(chat.postMessage).not.toHaveBeenCalled();
});

test('does not nudge when the only admin message is the intro', async () => {
  setup([thread()], [msg('admin', AGENT_AT, introMessage('Mohini'))]);
  expect(await job.run({ now: CLOSE_NOW })).toEqual({ nudged: 0, closed: 0 });
});

test('closes after 5 business days with reason auto_closed, note, auto_closed_at and notification', async () => {
  setup([thread()], [msg('admin', AGENT_AT)]);
  expect(await job.run({ now: CLOSE_NOW })).toEqual({ nudged: 0, closed: 1 });
  expect(chat.setStatus).toHaveBeenCalledWith('t1', 'resolved', {}, ['assigned']);
  expect(chat.setReasonCode).toHaveBeenCalledWith('t1', 'auto_closed');
  expect(chat.postMessage).toHaveBeenCalledWith(expect.objectContaining({
    sender: 'system', body: 'Closed after 5 business days without a reply — send a message any time to reopen.',
  }));
  expect(chat.stampThread).toHaveBeenCalledWith('t1', expect.objectContaining({
    resolved_at: CLOSE_NOW.toISOString(), auto_closed_at: CLOSE_NOW.toISOString(),
  }));
  expect(notify.notifyHostResolved).toHaveBeenCalled();
});

test('close lost to a concurrent change (setStatus returns null) posts nothing', async () => {
  chat.setStatus.mockResolvedValue(null);
  setup([thread()], [msg('admin', AGENT_AT)]);
  expect(await job.run({ now: CLOSE_NOW })).toEqual({ nudged: 0, closed: 0 });
  expect(chat.postMessage).not.toHaveBeenCalled();
  expect(chat.setReasonCode).not.toHaveBeenCalled();
  expect(notify.notifyHostResolved).not.toHaveBeenCalled();
});

test('a holiday in the gap delays the nudge', async () => {
  hours.setHolidays(['2026-08-25']);
  setup([thread()], [msg('admin', AGENT_AT)]);
  expect(await job.run({ now: NUDGE_NOW })).toEqual({ nudged: 0, closed: 0 });
});

test('skips when holidays are not loaded', async () => {
  hours.holidaysLoaded.mockReturnValue(false);
  setup([thread()], [msg('admin', AGENT_AT)]);
  expect(await job.run({ now: CLOSE_NOW })).toBe('holidays_not_loaded');
  expect(chat.setStatus).not.toHaveBeenCalled();
});

test("skips with 'schema' when nudged_at is missing", async () => {
  setup([thread()], [msg('admin', AGENT_AT)], { schemaError: { code: '42703', message: 'no column' } });
  expect(await job.run({ now: CLOSE_NOW })).toBe('schema');
  expect(chat.setStatus).not.toHaveBeenCalled();
});

test('postHostMessage clears nudged_at', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../../controllers/supportController.js'), 'utf8');
  expect(src).toMatch(/if \(thread\.nudged_at\)[\s\S]{0,250}nudged_at: null/);
});

test('auto_closed is excluded from product-caused and coverage', async () => {
  const { REASONS, isProductCaused } = require('../../config/supportReasons');
  expect(REASONS.find((r) => r.code === 'auto_closed')).toMatchObject({ type: 'auto', category: 'other', label: 'Auto-closed (no reply)' });
  expect(isProductCaused('auto_closed')).toBe(false);
  const { computeInsights } = require('../../services/supportInsightsService');
  const rows = [{ reason_code: 'auto_closed', rating: null }, { reason_code: 'booking_cant_book', rating: null }];
  supabaseAdmin.from.mockImplementation((table) => {
    const o = { then: (r) => r({ data: table === 'support_threads' ? rows : [], error: null }) };
    for (const m of ['select', 'eq', 'gte', 'in', 'order', 'limit', 'neq', 'not', 'is', 'lt', 'lte']) o[m] = jest.fn(() => o);
    return o;
  });
  const out = await computeInsights(30);
  expect(out.tagged).toBe(1);
  expect(out.product_caused_rate).toBe(1);
});
