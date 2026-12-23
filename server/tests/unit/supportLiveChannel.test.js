// The support channels are public Realtime topics: anyone who knows a name can listen and
// write. So a name must not be derivable from an id, and a ping must carry nothing private.
process.env.SUPABASE_URL = 'http://sb.test';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key';

jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../utils/adminAlert', () => ({ adminAlert: jest.fn().mockResolvedValue({}) }));
jest.mock('../../utils/supportHours', () => ({ isOpen: () => true, LABEL: 'x' }));

const { supabaseAdmin } = require('../../config/supabase');
const { notifChannelTopic, supportThreadTopic, supportStationTopic } = require('../../utils/notifChannel');
const chat = require('../../services/supportChatService');

const TID = '3f2b8c1a-1111-4222-8333-444455556666';
const row = {
  id: 'm1', thread_id: TID, sender: 'admin', sender_name: 'Durga', body: 'Your bank details are fine',
  attachment_url: null, created_at: 'x', status: 'waiting', reference: 'SUP-3F2B8C', participant_type: 'host',
  user_id: 'u1', guest_phone: '+919876543210',
};
const chain = (table) => {
  const c = {};
  const data = table === 'support_threads' ? { ...row, id: TID } : row;
  for (const m of ['select', 'insert', 'update', 'eq', 'neq', 'in', 'is', 'order', 'limit']) c[m] = jest.fn(() => c);
  c.single = async () => ({ data, error: null });
  c.maybeSingle = async () => ({ data, error: null });
  c.then = (ok) => ok({ data: [data], error: null });
  return c;
};
const sent = () => global.fetch.mock.calls.map(([, o]) => JSON.parse(o.body).messages[0]);

beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = jest.fn(() => Promise.resolve({ ok: true }));
  supabaseAdmin.from.mockImplementation(chain);
});

test('topics are stable, differ per thread, and never contain the thread id', () => {
  expect(supportThreadTopic(TID)).toBe(supportThreadTopic(TID));
  expect(supportThreadTopic(TID)).toMatch(/^support:[0-9a-f]{32}$/);
  expect(supportThreadTopic(TID)).not.toBe(supportThreadTopic('other'));
  expect(supportStationTopic()).toMatch(/^support:[0-9a-f]{32}$/);
});

test('a person cannot turn their own bell topic into a support topic', () => {
  const bell = (id) => notifChannelTopic(id).split(':')[1];
  expect(bell(TID)).not.toBe(supportThreadTopic(TID).split(':')[1]);
});

test('a new message sends an empty ping', async () => {
  await chat.postMessage({ threadId: TID, sender: 'admin', body: row.body });
  expect(sent()).toEqual([{ topic: supportThreadTopic(TID), event: 'message', payload: {} }]);
});

test('a status change sends an empty ping', async () => {
  await chat.setStatus(TID, 'waiting', { ai_summary: 'My payout failed' });
  expect(sent()).toEqual([{ topic: supportThreadTopic(TID), event: 'status', payload: {} }]);
});

test.each([
  ['escalate', () => chat.escalate(TID, 'My payout failed')],
  ['alertReopen', () => chat.alertReopen({ ...row, id: TID }, 'm9')],
])('%s rings the staff topic without the thread id or the problem', async (_n, act) => {
  await act();
  const ring = sent().filter((m) => m.event === 'escalation');
  expect(ring).toHaveLength(1);
  expect(ring[0].topic).toBe(supportStationTopic());
  expect(ring[0].payload).toEqual({ reference: 'SUP-3F2B8C', participant_type: 'host' });
  expect(JSON.stringify(sent())).not.toMatch(new RegExp(`${TID}|payout`));
});

describe('who gets a topic', () => {
  const res = () => { const r = {}; r.status = jest.fn(() => r); r.json = jest.fn(() => r); return r; };
  const host = require('../../controllers/supportController');
  const staff = require('../../controllers/supportAdminController');

  test('the owner of a thread, with the thread', async () => {
    const r = res();
    await host.getMessages({ params: { id: TID }, user: { id: 'u1' } }, r);
    expect(r.json.mock.calls[0][0].thread.channel).toBe(supportThreadTopic(TID));
  });

  test('nobody else', async () => {
    const r = res();
    await host.getMessages({ params: { id: TID }, user: { id: 'u2' } }, r);
    expect(r.status).toHaveBeenCalledWith(404);
    expect(JSON.stringify(r.json.mock.calls)).not.toContain(supportThreadTopic(TID));
  });

  test('the badge gets the topic of the thread it follows', async () => {
    const r = res();
    await host.unread({ user: { id: 'u1' } }, r);
    expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ thread_id: TID, channel: supportThreadTopic(TID) }));
  });

  test('staff, with the thread, and the station topic from its own endpoint', async () => {
    const r = res();
    await staff.getThread({ params: { id: TID } }, r);
    expect(r.json.mock.calls[0][0].thread.channel).toBe(supportThreadTopic(TID));
    const r2 = res();
    staff.channel({}, r2);
    expect(r2.json).toHaveBeenCalledWith({ topic: supportStationTopic() });
  });

  test('a look from a hidden staff tab leaves the thread unread', async () => {
    const update = jest.fn();
    supabaseAdmin.from.mockImplementation((table) => { const c = chain(table); c.update = jest.fn((p) => { update(p); return c; }); return c; });
    await staff.getThread({ params: { id: TID }, query: { peek: '1' } }, res());
    expect(update).not.toHaveBeenCalled();
    await staff.getThread({ params: { id: TID }, query: {} }, res());
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ admin_unread: 0 }));
  });

  test('the station endpoint needs the support permission', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '../../routes/adminRoutes.js'), 'utf8');
    expect(src).toMatch(/router\.get\('\/support\/channel',\s*requireAdmin\('support\.view'\),\s*supportAdmin\.channel\)/);
  });
});
