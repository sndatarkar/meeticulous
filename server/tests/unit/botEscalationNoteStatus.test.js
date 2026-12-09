// An internal note is not an answer: it must NOT flip an escalation to 'replied',
// or the SLA nudge + waiting digest (which read status='open') lose it.
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../utils/sendEmail', () => jest.fn(() => Promise.resolve()));

const { supabaseAdmin } = require('../../config/supabase');
const { replyEscalation } = require('../../controllers/botAdminController');

const ID = '11111111-1111-4111-8111-111111111111';
let statusUpdate;
beforeEach(() => {
  statusUpdate = jest.fn(() => ({ eq: jest.fn(() => Promise.resolve({ error: null })) }));
  supabaseAdmin.from.mockImplementation((table) => {
    const q = {};
    for (const m of ['select', 'eq', 'insert']) q[m] = jest.fn(() => q);
    q.single = jest.fn(() => Promise.resolve(table === 'bot_escalations'
      ? { data: { id: ID, reference: 'CHAT-1', email: 'v@x.com' }, error: null }
      : { data: { id: 'r1' }, error: null }));
    if (table === 'bot_escalations') q.update = statusUpdate;
    return q;
  });
});
const mkRes = () => { const r = {}; r.json = jest.fn(() => r); r.status = jest.fn(() => r); return r; };
const req = (channel) => ({ params: { id: ID }, body: { channel, body: 'checked the payout log' }, admin: { email: 'a@x.com' } });

test('a note does not mark the escalation replied', async () => {
  const res = mkRes();
  await replyEscalation(req('note'), res);
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ ok: true }));
  expect(statusUpdate).not.toHaveBeenCalled();
});

test('an email reply marks it replied', async () => {
  await replyEscalation(req('email'), mkRes());
  expect(statusUpdate).toHaveBeenCalledWith({ status: 'replied' });
});
