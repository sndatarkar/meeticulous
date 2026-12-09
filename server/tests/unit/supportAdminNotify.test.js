// Admin reply / resolve fan out a host notification, fire-and-forget.
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../services/supportChatService', () => ({
  getThread: jest.fn(), assign: jest.fn(), setAgentName: jest.fn(), hasAdminMessage: jest.fn(),
  postMessage: jest.fn(), setReasonCode: jest.fn(), resolve: jest.fn(), listMessages: jest.fn(() => Promise.resolve([])),
}));
jest.mock('../../services/supportContextService', () => ({ getSupportContext: jest.fn() }));
jest.mock('../../services/supportNotify', () => ({ notifyHostOfReply: jest.fn(), notifyHostResolved: jest.fn() }));

const chat = require('../../services/supportChatService');
const context = require('../../services/supportContextService');
const notify = require('../../services/supportNotify');
const { reply, assign, resolve } = require('../../controllers/supportAdminController');

const thread = { id: 't1', reference: 'SUP-1', user_id: 'u1', participant_type: 'host', status: 'assigned' };
const mkRes = () => { const r = {}; r.json = jest.fn(() => r); r.status = jest.fn(() => r); return r; };
const req = (body = {}) => ({ admin: { id: 'adm', email: 'tithi@meeticulous.com' }, params: { id: 't1' }, body });

beforeEach(() => {
  jest.clearAllMocks();
  chat.getThread.mockResolvedValue(thread);
  chat.postMessage.mockResolvedValue({ id: 'm1', body: 'hi', sender: 'admin' });
  chat.resolve.mockResolvedValue({ ...thread, status: 'resolved' });
  context.getSupportContext.mockResolvedValue({ profile: { name: 'R' } });
});

test('reply calls notifyHostOfReply fire-and-forget and still returns 201 when it rejects', async () => {
  notify.notifyHostOfReply.mockRejectedValue(new Error('boom'));
  const res = mkRes();
  await reply(req({ body: 'hi' }), res);
  expect(res.status).toHaveBeenCalledWith(201);
  expect(notify.notifyHostOfReply).toHaveBeenCalledWith(thread, { id: 'm1', body: 'hi', sender: 'admin' });
});

test('assign intro does NOT notify', async () => {
  chat.hasAdminMessage.mockResolvedValue(false);
  await assign(req(), mkRes());
  expect(chat.postMessage).toHaveBeenCalledTimes(1);
  expect(notify.notifyHostOfReply).not.toHaveBeenCalled();
});

test('resolve calls notifyHostResolved', async () => {
  notify.notifyHostResolved.mockResolvedValue({ sent: true });
  const res = mkRes();
  await resolve(req({ reason_code: 'booking_status' }), res);
  expect(notify.notifyHostResolved).toHaveBeenCalledWith(thread);
});
