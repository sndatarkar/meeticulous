// Transfer / unassign / agent list (audit M4). chat service + supabase mocked.
const mockAdmins = [
  { id: 'a1', email: 'durga@meeticulous.com', name: 'Durga Patil', is_active: true },
  { id: 'a2', email: 'sndatarkar@gmail.com', name: 'Shubham D', is_active: true },
  { id: 'a3', email: 'old@meeticulous.com', name: 'Old', is_active: false },
];
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: { from: jest.fn(() => {
    let id = null; let active = false;
    const c = {
      select: () => c,
      eq: (col, v) => { if (col === 'id') id = v; if (col === 'is_active') active = v; return c; },
      maybeSingle: () => Promise.resolve({ data: mockAdmins.find((a) => a.id === id && (!active || a.is_active)) || null }),
      then: (ok) => Promise.resolve({ data: mockAdmins.filter((a) => a.is_active) }).then(ok),
    };
    return c;
  }) },
}));
jest.mock('../../services/supportChatService', () => ({
  getThread: jest.fn(), assign: jest.fn(), setAgentName: jest.fn(), setStatus: jest.fn(),
  postMessage: jest.fn(), hasAdminMessage: jest.fn(),
}));
jest.mock('../../services/supportContextService', () => ({ getSupportContext: jest.fn() }));
jest.mock('../../services/supportBrief', () => ({ refreshBrief: jest.fn(() => Promise.resolve('b')) }));

const chat = require('../../services/supportChatService');
const { transfer, unassign, agents } = require('../../controllers/supportAdminController');

const mkRes = () => { const r = {}; r.json = jest.fn(() => r); r.status = jest.fn(() => r); return r; };
const req = (body = {}) => ({ admin: { id: 'a1', email: 'durga@meeticulous.com', name: 'Durga Patil' }, params: { id: 't1' }, body });
const thread = { id: 't1', status: 'assigned', assigned_admin: 'a1', agent_name: 'Durga' };

beforeEach(() => {
  jest.clearAllMocks();
  chat.getThread.mockResolvedValue(thread);
  chat.assign.mockResolvedValue({ ...thread, assigned_admin: 'a2', status: 'assigned' });
  chat.setStatus.mockResolvedValue({ ...thread, status: 'waiting', assigned_admin: null });
});

test('transfer moves assignment, renames agent, posts a note, no intro', async () => {
  const res = mkRes();
  await transfer(req({ adminId: 'a2' }), res);
  expect(chat.assign).toHaveBeenCalledWith('t1', 'a2', ['waiting', 'assigned']);
  expect(chat.setAgentName).toHaveBeenCalledWith('t1', 'Shubham');
  expect(chat.postMessage).toHaveBeenCalledTimes(1);
  const m = chat.postMessage.mock.calls[0][0];
  expect(m.sender).toBe('note');
  expect(m.body).toBe('Transferred from Durga to Shubham.');
  expect(res.json).toHaveBeenCalledWith({ thread: expect.objectContaining({ assigned_admin: 'a2' }) });
});

test('transfer still succeeds when the note fails (migration not applied)', async () => {
  chat.postMessage.mockRejectedValue(Object.assign(new Error('chk'), { code: '23514' }));
  const res = mkRes();
  await transfer(req({ adminId: 'a2' }), res);
  expect(res.status).not.toHaveBeenCalled();
  expect(res.json).toHaveBeenCalled();
});

test('transfer refuses same agent / unknown admin / resolved', async () => {
  let res = mkRes();
  await transfer(req({ adminId: 'a1' }), res);
  expect(res.status).toHaveBeenCalledWith(400);
  res = mkRes();
  await transfer(req({ adminId: 'nope' }), res);
  expect(res.status).toHaveBeenCalledWith(400);
  res = mkRes();
  chat.getThread.mockResolvedValue({ ...thread, status: 'resolved' });
  await transfer(req({ adminId: 'a2' }), res);
  expect(res.status).toHaveBeenCalledWith(409);
  chat.getThread.mockResolvedValue(null);
  res = mkRes();
  await transfer(req({ adminId: 'a2' }), res);
  expect(res.status).toHaveBeenCalledWith(404);
  expect(chat.assign).not.toHaveBeenCalled();
  expect(chat.postMessage).not.toHaveBeenCalled();
});

test('unassign returns to waiting and restarts sla_waiting_since', async () => {
  const res = mkRes();
  await unassign(req(), res);
  const [id, status, extra] = chat.setStatus.mock.calls[0];
  expect([id, status]).toEqual(['t1', 'waiting']);
  expect(extra.assigned_admin).toBeNull();
  expect(Date.now() - new Date(extra.sla_waiting_since).getTime()).toBeLessThan(5000);
  expect(chat.postMessage.mock.calls[0][0]).toMatchObject({ sender: 'note', body: 'Unassigned by Durga — back in the queue.' });
  expect(res.json).toHaveBeenCalledWith({ thread: expect.any(Object) });
});

test('unassign refuses an unassigned thread', async () => {
  chat.getThread.mockResolvedValue({ ...thread, status: 'waiting' });
  const res = mkRes();
  await unassign(req(), res);
  expect(res.status).toHaveBeenCalledWith(409);
  expect(chat.setStatus).not.toHaveBeenCalled();
});

test('agents lists admin_users with persona names', async () => {
  const res = mkRes();
  await agents(req(), res);
  expect(res.json).toHaveBeenCalledWith({ agents: [
    { id: 'a1', email: 'durga@meeticulous.com', name: 'Durga', label: 'Durga Patil · durga@meeticulous.com' },
    { id: 'a2', email: 'sndatarkar@gmail.com', name: 'Shubham', label: 'Shubham D · sndatarkar@gmail.com' },
  ] });
});

test('agents: two admins sharing a fallback persona still get distinct labels', async () => {
  const res = mkRes();
  await agents(req(), res);
  const labels = res.json.mock.calls[0][0].agents.map((a) => a.label);
  expect(new Set(labels).size).toBe(labels.length);
});

test('transfer refuses a deactivated admin', async () => {
  const res = mkRes();
  await transfer(req({ adminId: 'a3' }), res);
  expect(res.status).toHaveBeenCalledWith(400);
  expect(chat.assign).not.toHaveBeenCalled();
});

test('transfer: thread resolved between read and write -> 409, no note', async () => {
  chat.assign.mockResolvedValue(null);
  const res = mkRes();
  await transfer(req({ adminId: 'a2' }), res);
  expect(res.status).toHaveBeenCalledWith(409);
  expect(chat.setAgentName).not.toHaveBeenCalled();
  expect(chat.postMessage).not.toHaveBeenCalled();
});

test('unassign: thread resolved between read and write -> 409, no note', async () => {
  chat.setStatus.mockResolvedValue(null);
  const res = mkRes();
  await unassign(req(), res);
  expect(res.status).toHaveBeenCalledWith(409);
  expect(chat.setStatus.mock.calls[0][3]).toEqual(['assigned']);
  expect(chat.postMessage).not.toHaveBeenCalled();
});
