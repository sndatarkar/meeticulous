// Unit tests for supportChatService — thread/message engine for support chat.
// supabaseAdmin + the broadcast fetch + sendEmail are mocked; nothing leaves the process.
// adminAlert is deliberately REAL: a mock of it once hid a wrong import shape, so
// escalate() threw in production while these tests passed.

process.env.SUPABASE_URL = 'http://sb.test';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key';
process.env.SUPPORT_EMAIL = 'support@example.test';

jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../utils/sendEmail', () => jest.fn(() => Promise.resolve()));
jest.mock('../../utils/supportHours', () => ({ isOpen: jest.fn(() => true), LABEL: 'Mon–Fri, 10am–6pm IST' }));

const { supabaseAdmin } = require('../../config/supabase');
const sendEmail = require('../../utils/sendEmail');
const { adminAlert } = require('../../utils/adminAlert');
const supportHours = require('../../utils/supportHours');
const { supportThreadTopic, supportStationTopic } = require('../../utils/notifChannel');
const chat = require('../../services/supportChatService');

// Chainable builder whose terminals (single/maybeSingle) and await (.then) resolve `result`.
const makeChain = (result) => {
  const chain = {};
  for (const m of ['select', 'insert', 'update', 'eq', 'neq', 'in', 'order', 'limit', 'is', 'gte']) chain[m] = jest.fn(() => chain);
  chain.single = jest.fn(() => Promise.resolve(result));
  chain.maybeSingle = jest.fn(() => Promise.resolve(result));
  chain.then = (resolve) => resolve(result);
  return chain;
};

beforeEach(() => {
  jest.clearAllMocks();
  adminAlert._resetThrottle();
  global.fetch = jest.fn(() => Promise.resolve({ ok: true }));
});

test('refFrom derives a SUP- reference from a uuid', () => {
  expect(chat.refFrom('8f92abcd-1234-5678-9abc-def012345678')).toBe('SUP-8F92AB');
});

test('postMessage inserts, accrues unread to the other side, and broadcasts', async () => {
  const msg = { id: 'm1', thread_id: 't1', sender: 'user', created_at: '2026-08-25T00:00:00Z' };
  const insertChain = makeChain({ data: msg });
  const threadChain = makeChain({ data: { id: 't1', admin_unread: 0, user_unread: 0 } });
  const updateChain = makeChain({ data: {} });
  supabaseAdmin.from
    .mockReturnValueOnce(insertChain)   // insert message
    .mockReturnValueOnce(threadChain)   // getThread
    .mockReturnValueOnce(updateChain);  // update thread counters

  const out = await chat.postMessage({ threadId: 't1', sender: 'user', body: 'hello' });

  expect(out.id).toBe('m1');
  // a user message accrues unread to the admin side
  expect(updateChain.update).toHaveBeenCalledWith(expect.objectContaining({ admin_unread: 1 }));
  // broadcast fired to the thread channel
  expect(global.fetch).toHaveBeenCalledTimes(1);
  const body = JSON.parse(global.fetch.mock.calls[0][1].body);
  expect(body.messages[0].topic).toBe(supportThreadTopic('t1'));
  expect(body.messages[0].event).toBe('message');
});

test('an admin message accrues unread to the user side', async () => {
  const upd = makeChain({ data: {} });
  supabaseAdmin.from
    .mockReturnValueOnce(makeChain({ data: { id: 'm2', sender: 'admin', created_at: 'x' } })) // insert
    .mockReturnValueOnce(makeChain({ data: { id: 't1', admin_unread: 0, user_unread: 3 } }))   // getThread
    .mockReturnValueOnce(upd);                                                                 // update

  await chat.postMessage({ threadId: 't1', sender: 'admin', body: 'on it' });
  expect(upd.update).toHaveBeenCalledWith(expect.objectContaining({ user_unread: 4 }));
});

test('escalate sets status waiting and broadcasts a status event', async () => {
  const upd = makeChain({ data: { id: 't1', status: 'waiting' } });
  supabaseAdmin.from.mockReturnValueOnce(upd);

  const out = await chat.escalate('t1', 'payout question');

  expect(upd.update).toHaveBeenCalledWith(expect.objectContaining({ status: 'waiting', ai_summary: 'payout question' }));
  expect(out.status).toBe('waiting');
  const body = JSON.parse(global.fetch.mock.calls[0][1].body);
  expect(body.messages[0].event).toBe('status');
  // Rings every admin console over the station channel…
  const adminMsg = global.fetch.mock.calls
    .map((c) => JSON.parse(c[1].body).messages[0])
    .find((m) => m.topic === supportStationTopic());
  expect(adminMsg.event).toBe('escalation');
  // …and emails the support inbox.
  expect(sendEmail).toHaveBeenCalledTimes(1);
  expect(sendEmail.mock.calls[0][0].to).toBe('support@example.test');
});

test('re-escalating the same thread emails once (throttled per-thread)', async () => {
  const row = { data: { id: 't1', status: 'waiting', reference: 'SUP-1' } };
  // per escalate: setStatus update, then the first_waiting_at lifecycle stamp
  supabaseAdmin.from.mockReturnValueOnce(makeChain(row)).mockReturnValueOnce(makeChain({})).mockReturnValueOnce(makeChain(row)).mockReturnValueOnce(makeChain({}));
  await chat.escalate('t1', 'first');
  await chat.escalate('t1', 'again');
  expect(sendEmail).toHaveBeenCalledTimes(1);
});

test('escalate outside support hours neither rings nor emails — it waits for the digest', async () => {
  supportHours.isOpen.mockReturnValueOnce(false);
  supabaseAdmin.from.mockReturnValueOnce(makeChain({ data: { id: 't1', status: 'waiting', reference: 'SUP-1' } }));
  const out = await chat.escalate('t1', 'after hours');
  const rang = global.fetch.mock.calls.some((c) => JSON.parse(c[1].body).messages[0].topic === supportStationTopic());
  expect(rang).toBe(false);
  expect(sendEmail).not.toHaveBeenCalled();
  expect(out.status).toBe('waiting'); // still in the queue the digest reads
});

test('sendWaitingDigest emails the support inbox one list of waiting threads', async () => {
  const queue = makeChain({ data: [
    { id: 't1', reference: 'SUP-AAA111', participant_type: 'host', ai_summary: 'Payout\nmissing' },
    { id: 't2', reference: 'SUP-BBB222', participant_type: 'guest', guest_phone: '+919800000000', ai_summary: null },
  ] });
  supabaseAdmin.from
    .mockReturnValueOnce(queue)
    .mockReturnValueOnce(makeChain({ data: [{ thread_id: 't2', body: 'Where is my invoice?' }] }));

  const out = await chat.sendWaitingDigest();

  expect(queue.eq).toHaveBeenCalledWith('status', 'waiting');
  expect(out).toMatchObject({ sent: true, count: 2 });
  expect(sendEmail).toHaveBeenCalledTimes(1);
  const mail = sendEmail.mock.calls[0][0];
  expect(mail.to).toBe('support@example.test');
  expect(mail.subject).toContain('2 support threads');
  expect(mail.text).toContain('SUP-AAA111: Host · Payout missing');
  expect(mail.text).toContain('SUP-BBB222: Guest · +919800000000 · Where is my invoice?');
});

test('sendWaitingDigest lists open escalations with CHAT- refs and counts them', async () => {
  supabaseAdmin.from
    .mockReturnValueOnce(makeChain({ data: [{ id: 't1', reference: 'SUP-AAA111', participant_type: 'host', ai_summary: 'Payout' }] }))
    .mockReturnValueOnce(makeChain({ data: [] })) // listQueue's last-message lookup
    .mockReturnValueOnce(makeChain({ data: [{ id: 'e1', reference: 'CHAT-EEE111', is_host: true, summary: 'Invoice\nwrong', reason: null }] }));
  const out = await chat.sendWaitingDigest();
  expect(out).toMatchObject({ sent: true, count: 2 });
  const mail = sendEmail.mock.calls[0][0];
  expect(mail.subject).toContain('2 support');
  expect(mail.text).toContain('CHAT-EEE111: Host (Tithi widget) · Invoice wrong');
});

test('sendWaitingDigest sends nothing when no thread is waiting', async () => {
  supabaseAdmin.from.mockReturnValueOnce(makeChain({ data: [] }));
  expect(await chat.sendWaitingDigest()).toMatchObject({ sent: false, count: 0 });
  expect(sendEmail).not.toHaveBeenCalled();
});

test('markRead zeroes the correct counter', async () => {
  const upd = makeChain({ data: {} });
  supabaseAdmin.from.mockReturnValueOnce(upd);
  await chat.markRead('t1', 'admin');
  expect(upd.update).toHaveBeenCalledWith({ admin_unread: 0 });
});

test('getOrCreateOpenThread returns an existing open thread without inserting', async () => {
  supabaseAdmin.from.mockReturnValueOnce(makeChain({ data: [{ id: 't9', status: 'assigned' }] }));
  const t = await chat.getOrCreateOpenThread({ participantType: 'host', userId: 'u1' });
  expect(t.id).toBe('t9');
  expect(supabaseAdmin.from).toHaveBeenCalledTimes(1); // no insert
});

test('getOpenThread returns the open thread, never inserting', async () => {
  supabaseAdmin.from.mockReturnValueOnce(makeChain({ data: [{ id: 't5', user_unread: 3 }] }));
  const t = await chat.getOpenThread({ userId: 'u1' });
  expect(t).toMatchObject({ id: 't5', user_unread: 3 });
  expect(supabaseAdmin.from).toHaveBeenCalledTimes(1); // read only
});

test('getOpenThread returns null when there is no open thread', async () => {
  supabaseAdmin.from.mockReturnValueOnce(makeChain({ data: [] }));
  expect(await chat.getOpenThread({ userId: 'u1' })).toBeNull();
});

describe('subject / category / recent-resolved (P1a)', () => {
  test('setSubjectIfEmpty trims to 80 chars and only writes when subject is null', async () => {
    const c = makeChain({ data: null, error: null });
    supabaseAdmin.from.mockReturnValue(c);
    await chat.setSubjectIfEmpty('t1', '  ' + 'x'.repeat(100) + '  ');
    expect(c.update).toHaveBeenCalledWith({ subject: 'x'.repeat(80) });
    expect(c.is).toHaveBeenCalledWith('subject', null);
  });
  test('setSubjectIfEmpty ignores blank text', async () => {
    await chat.setSubjectIfEmpty('t1', '   ');
    expect(supabaseAdmin.from).not.toHaveBeenCalled();
  });
  test('setCategory writes only a known category', async () => {
    const c = makeChain({ data: null, error: null });
    supabaseAdmin.from.mockReturnValue(c);
    await chat.setCategory('t1', 'billing');
    expect(c.update).toHaveBeenCalledWith({ category: 'billing' });
    supabaseAdmin.from.mockClear();
    await chat.setCategory('t1', 'nope');
    expect(supabaseAdmin.from).not.toHaveBeenCalled();
  });
  test('getRecentUnratedResolved filters resolved, unrated, within the window', async () => {
    const row = { id: 'tr' };
    const c = makeChain({ data: [row], error: null });
    supabaseAdmin.from.mockReturnValue(c);
    expect(await chat.getRecentUnratedResolved({ userId: 'u1', days: 7 })).toBe(row);
    expect(c.eq).toHaveBeenCalledWith('status', 'resolved');
    expect(c.is).toHaveBeenCalledWith('rating', null);
    expect(c.eq).toHaveBeenCalledWith('user_id', 'u1');
    const since = c.gte.mock.calls[0];
    expect(since[0]).toBe('updated_at');
    expect(Date.now() - new Date(since[1]).getTime()).toBeGreaterThan(6.9 * 864e5);
  });
  test('getRecentUnratedResolved returns null on error (e.g. no rows)', async () => {
    supabaseAdmin.from.mockReturnValue(makeChain({ data: null, error: { message: 'x' } }));
    expect(await chat.getRecentUnratedResolved({ userId: 'u1', days: 7 })).toBeNull();
  });
});

describe('reopen helpers (P1a)', () => {
  test('hasHumanReply ignores the automatic assign intro', async () => {
    const { introMessage } = require('../../config/supportAgents');
    supabaseAdmin.from.mockReturnValue(makeChain({ data: [{ body: introMessage('Durga', 'Rahul') }], error: null }));
    expect(await chat.hasHumanReply('t1')).toBe(false);
    supabaseAdmin.from.mockReturnValue(makeChain({ data: [{ body: introMessage('Durga', 'Rahul') }, { body: 'Fixed your payout' }], error: null }));
    expect(await chat.hasHumanReply('t1')).toBe(true);
  });

  test('alertReopen rings the admin station and emails once per message', async () => {
    const t = { id: 't1', reference: 'SUP-1', participant_type: 'host', agent_name: 'Durga' };
    await chat.alertReopen(t, 'm9');
    await chat.alertReopen(t, 'm9');
    const ring = global.fetch.mock.calls.filter(([, o]) => String(o?.body || '').includes(supportStationTopic()));
    expect(ring.length).toBeGreaterThanOrEqual(1);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(sendEmail.mock.calls[0])).toMatch(/Durga/);
  });

  test('alertReopen stays quiet off-hours (the digest picks it up)', async () => {
    supportHours.isOpen.mockReturnValueOnce(false);
    await chat.alertReopen({ id: 't2', reference: 'SUP-2' }, 'm1');
    expect(sendEmail).not.toHaveBeenCalled();
  });
});

describe('private attachments (P1b)', () => {
  const createSignedUrls = jest.fn();
  beforeEach(() => {
    createSignedUrls.mockReset();
    supabaseAdmin.storage = { from: jest.fn(() => ({ createSignedUrls, createSignedUrl: jest.fn() })) };
  });

  test('listMessages signs support:// urls in one batch and leaves https ones alone', async () => {
    supabaseAdmin.from.mockReturnValueOnce(makeChain({ data: [
      { id: 'a', attachment_url: 'support://t1/1_a.png' },
      { id: 'b', attachment_url: 'https://old.test/legacy.png' },
      { id: 'c', attachment_url: null, body: 'hi' },
      { id: 'd', attachment_url: 'support://t1/2_d.png' },
    ] }));
    createSignedUrls.mockResolvedValue({ data: [
      { path: 't1/1_a.png', signedUrl: 'https://s/a' }, { path: 't1/2_d.png', signedUrl: 'https://s/d' },
    ], error: null });
    const out = await chat.listMessages('t1');
    expect(supabaseAdmin.storage.from).toHaveBeenCalledWith('support');
    expect(createSignedUrls).toHaveBeenCalledTimes(1);
    expect(createSignedUrls).toHaveBeenCalledWith(['t1/1_a.png', 't1/2_d.png'], 3600);
    expect(out.map((m) => m.attachment_url)).toEqual(['https://s/a', 'https://old.test/legacy.png', null, 'https://s/d']);
  });

  test('listMessages without private attachments never calls storage', async () => {
    supabaseAdmin.from.mockReturnValueOnce(makeChain({ data: [{ id: 'c', body: 'hi' }] }));
    await chat.listMessages('t1');
    expect(createSignedUrls).not.toHaveBeenCalled();
  });

  test('a signing failure never leaks the raw support:// form', async () => {
    supabaseAdmin.from.mockReturnValueOnce(makeChain({ data: [{ id: 'a', attachment_url: 'support://t1/1_a.png' }] }));
    createSignedUrls.mockResolvedValue({ data: null, error: new Error('no bucket') });
    const out = await chat.listMessages('t1');
    expect(out[0].attachment_url).toBeNull();
  });

  test('postMessage stores the raw path, returns the signed url and broadcasts neither', async () => {
    const insertChain = makeChain({ data: { id: 'm9', thread_id: 't1', sender: 'user', attachment_url: 'support://t1/1_a.png', created_at: 'x' } });
    supabaseAdmin.from
      .mockReturnValueOnce(insertChain)
      .mockReturnValueOnce(makeChain({ data: { id: 't1', admin_unread: 0 } }))
      .mockReturnValueOnce(makeChain({ data: {} }));
    createSignedUrls.mockResolvedValue({ data: [{ path: 't1/1_a.png', signedUrl: 'https://s/a' }], error: null });
    const out = await chat.postMessage({ threadId: 't1', sender: 'user', attachmentUrl: 'support://t1/1_a.png' });
    expect(insertChain.insert).toHaveBeenCalledWith(expect.objectContaining({ attachment_url: 'support://t1/1_a.png' }));
    expect(out.attachment_url).toBe('https://s/a');
    expect(JSON.parse(global.fetch.mock.calls[0][1].body).messages[0].payload).toEqual({});
  });
});

describe('widget handoff helpers (P1b)', () => {
  test('importMessages bulk-inserts with original timestamps, no unread bump, no broadcast', async () => {
    const ins = makeChain({ error: null });
    supabaseAdmin.from.mockReturnValueOnce(ins);
    await chat.importMessages('t1', [{ sender: 'bot', sender_name: 'Tithi', body: 'hi', created_at: '2026-12-09T10:00:00Z' }]);
    expect(supabaseAdmin.from).toHaveBeenCalledTimes(1);
    expect(ins.insert).toHaveBeenCalledWith([{ thread_id: 't1', sender: 'bot', sender_name: 'Tithi', body: 'hi', created_at: '2026-12-09T10:00:00Z' }]);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('findActiveThread looks only at waiting/assigned topics of that user', async () => {
    const q = makeChain({ data: [{ id: 't1', status: 'assigned' }] });
    supabaseAdmin.from.mockReturnValueOnce(q);
    expect((await chat.findActiveThread({ userId: 'u1' })).id).toBe('t1');
    expect(q.eq).toHaveBeenCalledWith('user_id', 'u1');
    expect(q.in).toHaveBeenCalledWith('status', ['waiting', 'assigned']);
    expect(await chat.findActiveThread({})).toBeNull();
  });
});
