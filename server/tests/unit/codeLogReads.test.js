// The staff screens that show message logs: no code in a list, a detail, a timeline or a retry.
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../services/aisensyService', () => ({ sendCampaign: jest.fn(), testConnection: jest.fn(), normalizePhone: (p) => p }));

const { supabaseAdmin } = require('../../config/supabase');
const aisensy = require('../../services/aisensyService');
const email = require('../../controllers/emailAdminController');
const notif = require('../../controllers/notificationAdminController');
const { getTimeline } = require('../../services/crm/timeline');

const CODE = '482913';
const ROWS = {
  email_logs: [{ id: 'e1', event_key: 'BOOKING_OTP', recipient: 'a@x.test', subject: `Your code: ${CODE}`, html: `<p>${CODE}</p>`, status: 'failed', is_test: false, created_at: '2026-12-01T00:00:00Z' }],
  notification_logs: [{ id: 'n1', event_key: 'WHATSAPP_VERIFY_OTP', channel: 'whatsapp', destination: '919876543210', status: 'failed', payload: { campaignName: 'otp', templateParams: [CODE], buttonParams: [CODE] }, created_at: '2026-12-01T00:00:00Z' }],
  leads: [{ id: 'l1', email: 'a@x.test', phone: '9876543210' }],
};
let updates;
beforeEach(() => {
  jest.clearAllMocks();
  updates = [];
  supabaseAdmin.from.mockImplementation((table) => {
    const rows = ROWS[table] || [];
    const c = {};
    for (const m of ['select', 'eq', 'ilike', 'order', 'limit', 'in', 'is', 'or']) c[m] = jest.fn(() => c);
    c.update = jest.fn((p) => { updates.push([table, p]); return c; });
    c.single = async () => ({ data: rows[0] || null, error: null });
    c.maybeSingle = c.single;
    c.then = (ok) => ok({ data: rows, error: null });
    return c;
  });
});
const res = () => { const r = {}; r.status = jest.fn(() => r); r.json = jest.fn(() => r); return r; };
const shown = (r) => JSON.stringify(r.json.mock.calls);

test.each([
  ['email list', () => email.listLogs, { query: {} }],
  ['email detail', () => email.getLog, { params: { id: 'e1' } }],
  ['notification list', () => notif.getLogs, { query: {} }],
])('%s shows the row without the code', async (_n, handler, req) => {
  const r = res();
  await handler()(req, r);
  expect(shown(r)).toContain('OTP');
  expect(shown(r)).not.toContain(CODE);
});

test('the lead timeline shows no code', async () => {
  const items = JSON.stringify(await getTimeline('l1'));
  expect(items).toContain('BOOKING_OTP');
  expect(items).not.toContain(CODE);
});

test.each([
  ['email log', () => email.retryLog, 'e1'],
  ['notification log', () => notif.retryLog, 'n1'],
])('a code cannot be sent again from the %s', async (_n, handler, id) => {
  const r = res();
  await handler()({ params: { id } }, r);
  expect(r.status).toHaveBeenCalledWith(400);
  expect(shown(r)).toMatch(/new code/i);
  expect(updates).toEqual([]);
  expect(aisensy.sendCampaign).not.toHaveBeenCalled();
});
