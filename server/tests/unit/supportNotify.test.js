// supportNotify — host bell + email when an agent replies / resolves. DB, bell and
// engine mocked; dedupe is the in_app_notifications row keyed per 10-min bucket.
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../utils/realtimeBroadcast', () => ({ broadcastTopic: jest.fn() }));
jest.mock('../../services/notificationEngine', () => ({ send: jest.fn() }));

const { supabaseAdmin } = require('../../config/supabase');

const engine = require('../../services/notificationEngine');
const { notifyHostOfReply, notifyHostResolved, replyDedupeKey } = require('../../services/supportNotify');

const NOW = new Date('2026-12-09T10:00:00Z');
const BUCKET = Math.floor(NOW.getTime() / 600000);
const thread = (extra = {}) => ({ id: 't1', reference: 'SUP-AAAAAA', user_id: 'u1', participant_type: 'host', ...extra });
const msg = (body = 'Hi! Your payout is on its way.', senderName = 'Shubham') => ({ body, sender: 'admin', sender_name: senderName });

// The bell row IS the claim: an awaited insert against the unique
// (user_id, dedupe_key) index. A 23505 means another reply already claimed it.
let claimed;
let bellRows;
const bell = () => bellRows[0];
function setup({ profile = { id: 'u1', email: 'h@x.com', name: 'Rahul Verma' }, existing = false } = {}) {
  claimed = new Set(existing ? [`u1|${replyDedupeKey('t1', NOW)}`] : []);
  bellRows = [];
  supabaseAdmin.from.mockImplementation((table) => {
    if (table === 'in_app_notifications') {
      return { insert: jest.fn(async (row) => {
        const k = `${row.user_id}|${row.dedupe_key}`;
        if (claimed.has(k)) return { error: { code: '23505', message: 'duplicate' } };
        claimed.add(k); bellRows.push(row); return { error: null };
      }) };
    }
    const q = {};
    for (const m of ['select', 'eq', 'limit']) q[m] = jest.fn(() => q);
    q.maybeSingle = jest.fn(() => Promise.resolve({ data: profile, error: null }));
    return q;
  });
}

beforeEach(() => { jest.clearAllMocks(); engine.send.mockResolvedValue({}); });

test('skips when thread.user_id is null', async () => {
  setup();
  const r = await notifyHostOfReply(thread({ user_id: null }), msg(), { now: NOW });
  expect(r).toEqual({ sent: false, reason: 'no_user' });
  expect(engine.send).not.toHaveBeenCalled();
  expect(bellRows).toHaveLength(0);
});

test('skips when an in_app_notifications row with the dedupe key exists', async () => {
  setup({ existing: true });
  const r = await notifyHostOfReply(thread(), msg(), { now: NOW });
  expect(r.reason).toBe('deduped');
  expect(engine.send).not.toHaveBeenCalled();
  expect(bellRows).toHaveLength(0);
});

test('sends bell + email with preview capped at 200 chars', async () => {
  setup();
  const long = 'x'.repeat(500);
  const r = await notifyHostOfReply(thread(), msg(long), { now: NOW });
  expect(r).toEqual({ sent: true });
  expect(replyDedupeKey('t1', NOW)).toBe(`support-reply:t1:${BUCKET}`);
  expect(bell()).toMatchObject({
    user_id: 'u1', role: 'host', type: 'SUPPORT_REPLY',
    link: '/dashboard/chat?thread=t1', dedupe_key: `support-reply:t1:${BUCKET}`,
  });
  const sent = engine.send.mock.calls[0][0];
  expect(sent.event).toBe('SUPPORT_REPLY');
  expect(sent.data.email).toBe('h@x.com');
  expect(sent.data.inApp).toBeUndefined();
  const ed = sent.data.emailData;
  expect(ed.preview.length).toBeLessThanOrEqual(201);
  expect(ed.preview.endsWith('…')).toBe(true);
  expect(ed.agent_name).toBe('Shubham');
  expect(ed.reference).toBe('SUP-AAAAAA');
  expect(ed.first_name).toBe('Rahul');
  expect(ed.chat_url).toMatch(/\/dashboard\/chat\?thread=t1$/);
});

test('guest thread links to the guest chat with role guest', async () => {
  setup();
  await notifyHostOfReply(thread({ participant_type: 'guest' }), msg(), { now: NOW });
  expect(bell()).toMatchObject({ role: 'guest', link: '/user/chat?thread=t1' });
});

test('no email when profile has no email', async () => {
  setup({ profile: { id: 'u1', email: null, name: 'R' } });
  const r = await notifyHostOfReply(thread(), msg(), { now: NOW });
  expect(bellRows).toHaveLength(1);
  expect(engine.send).not.toHaveBeenCalled();
  expect(r).toEqual({ sent: true, reason: 'no_email' });
});

test('never throws when the engine rejects', async () => {
  setup();
  engine.send.mockRejectedValue(new Error('smtp down'));
  await expect(notifyHostOfReply(thread(), msg(), { now: NOW })).resolves.toEqual({ sent: false, reason: 'error' });
});

test('notifyHostResolved uses SUPPORT_RESOLVED and the resolved key', async () => {
  setup();
  await notifyHostResolved(thread(), { now: NOW });
  expect(bell()).toMatchObject({ type: 'SUPPORT_RESOLVED', dedupe_key: `support-resolved:t1:${BUCKET}` });
  expect(engine.send.mock.calls[0][0].event).toBe('SUPPORT_RESOLVED');
});

test('a burst of concurrent replies sends exactly one email and one bell', async () => {
  setup();
  const out = await Promise.all([1, 2, 3, 4, 5].map(() => notifyHostOfReply(thread(), msg(), { now: NOW })));
  expect(engine.send).toHaveBeenCalledTimes(1);
  expect(bellRows).toHaveLength(1);
  expect(out.filter((r) => r.reason === 'deduped')).toHaveLength(4);
});
