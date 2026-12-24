'use strict';
// getDesk end to end over a small in-memory DB: who may appear on the Sales Desk.
const T = {};
const past = '2025-01-01T00:00:00Z';
jest.mock('../../config/supabase', () => {
  const from = (table) => {
    let rows = [...(mockTables()[table] || [])];
    const keep = (f) => { rows = rows.filter(f); return q; };
    const q = {
      select: () => q, order: () => q,
      eq: (c, v) => keep((r) => r[c] === v),
      in: (c, v) => keep((r) => v.includes(r[c])),
      is: (c, v) => keep((r) => (r[c] ?? null) === v),
      gt: (c, v) => keep((r) => r[c] > v),
      lt: (c, v) => keep((r) => r[c] != null && r[c] < v),
      lte: (c, v) => keep((r) => r[c] != null && r[c] <= v),
      not: (c, op, v) => keep((r) => (op === 'is' ? r[c] != null : !v.slice(1, -1).split(',').includes(r[c]))),
      limit: (n) => { rows = rows.slice(0, n); return q; },
      then: (ok, no) => Promise.resolve({ data: rows, error: null }).then(ok, no),
    };
    return q;
  };
  return { supabaseAdmin: { from }, supabase: {} };
});
function mockTables() { return T; }

const { getDesk } = require('../../services/crm/deskService');
const lead = (id, over = {}) => ({ id, name: id, status: 'new', intent: 'low', created_at: past, ...over });
const host = (id, over = {}) => ({ id, plan: 'free', onboarding_completed: true, first_shared_at: null, ...over });
const ids = (q) => q.leads.map((l) => l.id);

beforeEach(() => { for (const k of Object.keys(T)) delete T[k]; });

test('a lead the automation plans to enrol is not a follow-up anyone owes', async () => {
  T.leads = [
    lead('auto', { next_action: 'Enroll: New Lead nurture', next_action_at: past }),
    lead('person', { next_action: 'Human contact', next_action_at: past }),
  ];
  const d = await getDesk();
  expect(ids(d.needs_attention)).toEqual(['person']);
  expect(ids(d.followups)).toEqual(['person']);
  expect(d.needs_attention.leads[0].reasons).toEqual(['Needs a person']);
});

test('a follow-up someone set still shows, whatever the automation plans', async () => {
  T.leads = [lead('task', { next_action: 'Enroll: New Lead nurture', next_action_at: past })];
  T.lead_follow_ups = [{ lead_id: 'task', status: 'open', due_at: past, title: 'Call back' }];
  const d = await getDesk();
  expect(d.needs_attention.leads[0].reasons).toEqual(['Follow-up overdue']);
  expect(d.followups.leads[0].reasons).toEqual(['Follow-up due: Call back']);
});

test('our own team accounts (Supreme plan) are in no queue and no count', async () => {
  T.profiles = [host('team', { plan: 'supreme' })];
  T.leads = [lead('us', { profile_id: 'team', intent: 'high', next_action: 'Human contact', next_action_at: past, last_reply_at: '2025-02-01T00:00:00Z', expected_value_paise: 100, last_activity_at: past })];
  for (const q of Object.values(await getDesk())) expect(q).toEqual({ count: 0, leads: [] });
});

test('signed-up hosts need attention, each with the next setup step', async () => {
  T.profiles = [host('a'), host('b'), host('c', { first_shared_at: past }), host('d', { onboarding_completed: false }), host('e'), host('f')];
  T.services = [
    { host_id: 'a', is_active: true, price: 0 },
    { host_id: 'b', is_active: true, price: 499 }, { host_id: 'c', is_active: true, price: 499 },
    { host_id: 'f', is_active: true, price: 0, price_on_request: true },
  ];
  T.bookings = [{ host_id: 'e', payment_status: 'paid' }];
  T.leads = ['a', 'b', 'c', 'd', 'e', 'f'].map((p) => lead(`L${p}`, { profile_id: p }));
  const d = await getDesk();
  const steps = Object.fromEntries(d.activation.leads.map((l) => [l.id, l.next_action]));
  expect(steps).toEqual({
    La: 'Help add a paid service',
    Lb: 'Ask them to share their booking link',
    Lc: 'Help get a first paid booking',
    Ld: 'Help finish sign-up',
    Lf: 'Ask them to share their booking link',
  });
  expect(ids(d.needs_attention)).toEqual(ids(d.activation));
});

test('replies come before setup help, which comes before quiet leads', async () => {
  T.profiles = [host('p')];
  T.leads = [
    lead('quiet', { expected_value_paise: 100, last_activity_at: past }),
    lead('setup', { profile_id: 'p' }),
    lead('reply', { last_reply_at: '2025-02-01T00:00:00Z' }),
  ];
  expect(ids((await getDesk()).needs_attention)).toEqual(['reply', 'setup', 'quiet']);
});

test('snoozing a host takes them off the desk until the follow-up is due', async () => {
  T.profiles = [host('p')];
  T.leads = [lead('setup', { profile_id: 'p' })];
  T.lead_follow_ups = [{ lead_id: 'setup', status: 'open', due_at: '2999-01-01T00:00:00Z', title: 'Follow up' }];
  let d = await getDesk();
  expect([d.needs_attention.count, d.activation.count]).toEqual([0, 0]);
  T.lead_follow_ups[0].due_at = past;
  d = await getDesk();
  expect(d.needs_attention.leads[0].reasons).toEqual(['Follow-up overdue', 'Live — no booking yet']);
});

test('a snoozed lead stays off every queue, and a newer reply brings it back', async () => {
  const later = { lead_id: 'x', status: 'open', due_at: '2999-01-01T00:00:00Z', created_at: '2025-03-01T00:00:00Z' };
  T.lead_follow_ups = [later];
  const x = { intent: 'high', next_action: 'Human contact', next_action_at: past, expected_value_paise: 100, last_activity_at: past };
  T.leads = [lead('x', { ...x, last_reply_at: '2025-02-01T00:00:00Z' })];
  for (const q of Object.values(await getDesk())) expect(q.count).toBe(0);
  T.leads = [lead('x', { ...x, last_reply_at: '2025-04-01T00:00:00Z' })];
  const d = await getDesk();
  expect([ids(d.replies), ids(d.needs_attention), d.high_intent.count]).toEqual([['x'], ['x'], 0]);
});

test('rows say how a lead can be reached, never the address or number', async () => {
  T.leads = [lead('x', { intent: 'high', email: 'x@example.test' })];
  const [row] = (await getDesk()).high_intent.leads;
  expect(row).toMatchObject({ has_email: true, has_phone: false });
  expect(JSON.stringify(row)).not.toContain('example.test');
});
