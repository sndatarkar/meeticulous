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

function setup(threads, messages, { schemaError = null, claim = { data: [{ id: 't1' }], error: null }, threadsError = null, msgError = null, late = null } = {}) {
  let msgCalls = 0; // 1st support_messages query = the scan; later ones = the per-thread recheck (`late` = messages arriving in between)
  const claimQ = { then: (r) => r(claim) };
  for (const m of ['eq', 'is', 'select']) claimQ[m] = jest.fn(() => claimQ);
  const update = jest.fn(() => claimQ);
  const probes = [].concat(schemaError);
  const q = (result) => { const o = { then: (r) => r(result) }; for (const m of ['select', 'eq', 'in', 'order', 'limit', 'gte']) o[m] = jest.fn(() => o); return o; };
  supabaseAdmin.from.mockImplementation((table) => {
    if (table === 'support_messages') { msgCalls++; return q({ data: msgError ? null : (msgCalls > 1 && late ? late : messages), error: msgError }); }
    const list = q({ data: threadsError ? null : threads, error: threadsError });
    return { update, select: jest.fn(() => ({ ...list, limit: () => q({ data: [], error: probes.length > 1 ? probes.shift() : probes[0] }) })) };
  });
  update.claim = claimQ;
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
  expect(update.claim.is).toHaveBeenCalledWith('nudged_at', null);
  expect(update.claim.eq).toHaveBeenCalledWith('status', 'assigned');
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
  expect(chat.setStatus).toHaveBeenCalledWith('t1', 'resolved', {
    resolved_at: CLOSE_NOW.toISOString(), auto_closed_at: CLOSE_NOW.toISOString(), reason_code: 'auto_closed',
  }, ['assigned']);
  expect(chat.postMessage).toHaveBeenCalledWith(expect.objectContaining({
    sender: 'system', body: 'Closed after 5 business days without a reply — send a message any time to reopen.',
  }));
  expect(notify.notifyHostResolved).toHaveBeenCalled();
});

test('close lost to a concurrent change (setStatus returns null) posts nothing', async () => {
  chat.setStatus.mockResolvedValue(null);
  setup([thread()], [msg('admin', AGENT_AT)]);
  expect(await job.run({ now: CLOSE_NOW })).toEqual({ nudged: 0, closed: 0 });
  expect(chat.postMessage).not.toHaveBeenCalled();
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
  expect(await job.run({ now: CLOSE_NOW })).toEqual({ skipped: 'holidays_not_loaded' });
  expect(chat.setStatus).not.toHaveBeenCalled();
});

test("skips with 'schema' when nudged_at is missing", async () => {
  setup([thread()], [msg('admin', AGENT_AT)], { schemaError: { code: '42703', message: 'no column' } });
  expect(await job.run({ now: CLOSE_NOW })).toEqual({ skipped: 'schema' });
  expect(chat.setStatus).not.toHaveBeenCalled();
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

test('a failed schema probe is not cached: skipped now, runs next time', async () => {
  setup([thread()], [msg('admin', AGENT_AT)], { schemaError: [{ message: 'boom' }, null] });
  expect(await job.run({ now: NUDGE_NOW })).toEqual({ skipped: 'schema' });
  expect(await job.run({ now: NUDGE_NOW })).toEqual({ nudged: 1, closed: 0 });
});

test('nudge claim returns no row: nothing posted', async () => {
  setup([thread()], [msg('admin', AGENT_AT)], { claim: { data: [], error: null } });
  expect(await job.run({ now: NUDGE_NOW })).toEqual({ nudged: 0, closed: 0 });
  expect(chat.postMessage).not.toHaveBeenCalled();
  expect(notify.notifyHostOfReply).not.toHaveBeenCalled();
});

test('nudge claim error: nothing posted', async () => {
  setup([thread()], [msg('admin', AGENT_AT)], { claim: { data: null, error: { message: 'x' } } });
  expect(await job.run({ now: NUDGE_NOW })).toEqual({ nudged: 0, closed: 0 });
  expect(chat.postMessage).not.toHaveBeenCalled();
});

test('close note failure still leaves the guarded close written and notifies', async () => {
  chat.postMessage.mockRejectedValue(new Error('down'));
  setup([thread()], [msg('admin', AGENT_AT)]);
  expect(await job.run({ now: CLOSE_NOW })).toEqual({ nudged: 0, closed: 1 });
  expect(chat.setStatus).toHaveBeenCalledTimes(1);
  expect(notify.notifyHostResolved).toHaveBeenCalled();
});

test('query errors return skipped query_failed', async () => {
  setup([thread()], [], { threadsError: { message: 'x' } });
  expect(await job.run({ now: NUDGE_NOW })).toEqual({ skipped: 'query_failed' });
  job._resetSchemaCache();
  setup([thread()], [], { msgError: { message: 'x' } });
  expect(await job.run({ now: NUDGE_NOW })).toEqual({ skipped: 'query_failed' });
});

test('message query is bounded to 14 days, newest first', async () => {
  setup([thread()], [msg('admin', AGENT_AT)]);
  await job.run({ now: NUDGE_NOW });
  const q = supabaseAdmin.from.mock.results.map((r) => r.value).find((v) => v.gte);
  expect(q.gte).toHaveBeenCalledWith('created_at', new Date(NUDGE_NOW.getTime() - 14 * 86400000).toISOString());
  expect(q.order).toHaveBeenCalledWith('created_at', { ascending: false });
});

test('a tie between host and agent counts as host-last', async () => {
  setup([thread()], [msg('user', AGENT_AT), msg('admin', AGENT_AT)]);
  expect(await job.run({ now: CLOSE_NOW })).toEqual({ nudged: 0, closed: 0 });
});

test('coverage denominator excludes auto_closed', async () => {
  const { computeInsights } = require('../../services/supportInsightsService');
  const rows = [{ reason_code: 'auto_closed' }, { reason_code: 'booking_cant_book' }];
  supabaseAdmin.from.mockImplementation((table) => {
    const o = { then: (r) => r({ data: table === 'support_threads' ? rows : [], error: null }) };
    for (const m of ['select', 'eq', 'gte', 'in', 'order', 'limit', 'neq', 'not', 'is', 'lt', 'lte']) o[m] = jest.fn(() => o);
    return o;
  });
  expect((await computeInsights(30)).coverage_rate).toBe(1);
});

test('isManualReason rejects auto codes', () => {
  const { isManualReason } = require('../../config/supportReasons');
  expect(isManualReason('auto_closed')).toBe(false);
  expect(isManualReason('other')).toBe(true);
});

test('job entry returns the { skipped } shape jobRunner records', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../../server.js'), 'utf8');
  expect(src).toMatch(/support-auto-close[^\n]*if \(r\.skipped\) return r/);
});

test('a host reply landing after the scan stops the close (recheck before acting)', async () => {
  setup([thread()], [msg('admin', AGENT_AT)], { late: [msg('user', '2026-08-31T06:29:00Z')] });
  expect(await job.run({ now: CLOSE_NOW })).toEqual({ nudged: 0, closed: 0 });
  expect(chat.setStatus).not.toHaveBeenCalled();
});

test('a host reply landing after the scan stops the nudge', async () => {
  const update = setup([thread()], [msg('admin', AGENT_AT)], { late: [msg('user', '2026-08-26T06:29:00Z')] });
  expect(await job.run({ now: NUDGE_NOW })).toEqual({ nudged: 0, closed: 0 });
  expect(update).not.toHaveBeenCalled();
});

test('the nudge notification is credited to Support, not the human agent', async () => {
  setup([thread()], [msg('admin', AGENT_AT)]);
  await job.run({ now: NUDGE_NOW });
  await new Promise((r) => setImmediate(r));
  expect(notify.notifyHostOfReply).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ sender_name: 'Support' }));
});
