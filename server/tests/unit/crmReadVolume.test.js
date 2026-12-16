'use strict';
// Guards what the CRM jobs READ. Supabase's free plan allows 5 GB of egress a month;
// before this the hourly lead sync, the 15-min lifecycle tick and the sales report
// re-downloaded the whole ~11k-row leads table each time.

const mockDb = { calls: [], tables: {}, fail: null };

function mockFrom(table) {
  const q = { table, op: 'select', filters: [], from: 0, to: Infinity };
  mockDb.calls.push(q);
  const b = {
    select(cols) { q.cols = cols; return b; },
    order() { return b; }, is(c, v) { q.filters.push((r) => (r[c] ?? null) === v); return b; },
    eq(c, v) { q.filters.push((r) => r[c] === v); return b; },
    neq(c, v) { q.filters.push((r) => r[c] !== v); return b; },
    gte(c, v) { q.gte = [c, v]; q.filters.push((r) => r[c] >= v); return b; },
    in(c, v) { q.in = [c, v]; q.filters.push((r) => v.includes(r[c])); return b; },
    not(c, op, v) { if (op === 'is') q.filters.push((r) => (r[c] ?? null) !== v); return b; },
    or(expr) { q.or = expr; return b; },
    limit(n) { q.limit = n; return b; },
    range(f, t) { q.from = f; q.to = t; return b; },
    update(p) { q.op = 'update'; q.patch = p; return b; },
    upsert(rows) { q.op = 'upsert'; q.rows = rows; return b; },
    then(res, rej) {
      const err = mockDb.fail && mockDb.fail(q);
      let data = null;
      if (!err && q.op === 'select') data = (mockDb.tables[table] || []).filter((r) => q.filters.every((f) => f(r))).slice(q.from, q.to + 1);
      if (!err && q.op === 'upsert') data = q.rows.map((r) => ({ id: r.id, email: r.email }));
      return Promise.resolve({ data, error: err || null }).then(res, rej);
    },
  };
  return b;
}

jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: (t) => mockFrom(t) } }));

const reads = (t) => mockDb.calls.filter((c) => c.table === t && c.op === 'select');
const upserted = () => mockDb.calls.filter((c) => c.table === 'contacts' && c.op === 'upsert').flatMap((c) => c.rows);

beforeEach(() => { jest.resetModules(); mockDb.calls = []; mockDb.tables = {}; mockDb.fail = null; });

describe('attribution: link leads to accounts', () => {
  const load = () => require('../../services/crm/attribution');

  test('asks only for leads matching an account, never for every unlinked lead', async () => {
    mockDb.tables.profiles = [{ id: 'p1', phone: '+919876543210', email: 'a@x.com' }];
    mockDb.tables.leads = [{ id: 'l1', phone: '919876543210', email: null, profile_id: null }];
    await expect(load().linkLeadsToProfiles()).resolves.toBe(1);
    for (const r of reads('leads')) {
      expect(r.or).toContain('phone.ilike.*9876543210*');
      expect(r.or).toContain('email.in.("a@x.com")');
    }
  });

  test('quotes emails so a crafted address cannot alter the filter', async () => {
    mockDb.tables.profiles = [{ id: 'p1', phone: null, email: 'a"),id.not.is.null,(\\@x.com' }];
    await load().linkLeadsToProfiles();
    expect(reads('leads')[0].or).toBe('email.in.("a\\"),id.not.is.null,(\\\\@x.com")');
  });

  test('links every match even when linking shrinks the unlinked set', async () => {
    mockDb.tables.profiles = [{ id: 'p1', phone: null, email: 'a@x.com' }];
    mockDb.tables.leads = Array.from({ length: 450 }, (_, i) => ({ id: `l${i}`, phone: null, email: 'a@x.com', profile_id: null }));
    await expect(load().linkLeadsToProfiles()).resolves.toBe(450);
  });

  test('a failed lead read throws instead of passing as "nothing to link"', async () => {
    mockDb.tables.profiles = [{ id: 'p1', phone: null, email: 'a@x.com' }];
    mockDb.fail = (q) => q.table === 'leads' && { message: 'boom' };
    await expect(load().linkLeadsToProfiles()).rejects.toThrow('boom');
  });
});

describe('leads → contacts: recurring sync', () => {
  const T0 = Date.parse('2027-01-01T00:00:00Z');
  const HOUR = 3600e3;
  const at = (ms) => new Date(ms).toISOString();
  const load = () => require('../../services/contactsService');
  const seed = () => {
    mockDb.tables.leads = [
      { id: '1', email: 'old@x.com', status: 'new', contact_id: 'c1', updated_at: at(T0 - 50 * HOUR) },
      { id: '2', email: 'dnc@x.com', status: 'new', contact_id: 'c2', updated_at: at(T0 - 50 * HOUR) },
    ];
    mockDb.tables.contacts = [
      { id: 'c1', email: 'old@x.com', email_opt_in: true, email_suppressed: false },
      { id: 'c2', email: 'dnc@x.com', email_opt_in: false, email_suppressed: false, contact_type: 'vendor' },
    ];
  };

  test('first run is full, the next reads and writes nothing when nothing changed', async () => {
    seed(); const s = load();
    await s.syncChangedLeads(T0);
    expect(upserted()).toHaveLength(2);
    mockDb.calls = [];
    await expect(s.syncChangedLeads(T0 + HOUR)).resolves.toEqual({ upserted: 0, linked: 0 });
    expect(upserted()).toHaveLength(0);
    expect(reads('contacts')).toHaveLength(0);
    expect(reads('leads').every((r) => r.gte?.[0] === 'updated_at')).toBe(true);
  });

  test('a lead marked Do Not Contact is suppressed on the next run, consent preserved', async () => {
    seed(); const s = load();
    await s.syncChangedLeads(T0);
    mockDb.calls = [];
    Object.assign(mockDb.tables.leads[1], { do_not_contact: true, updated_at: at(T0 + 1000) });
    await s.syncChangedLeads(T0 + HOUR);
    expect(upserted()).toEqual([expect.objectContaining({
      id: 'c2', email: 'dnc@x.com', email_suppressed: true, whatsapp_suppressed: true, email_opt_in: false, contact_type: 'vendor',
    })]);
  });

  test('runs a full pass again after 24 hours', async () => {
    seed(); const s = load();
    await s.syncChangedLeads(T0);
    mockDb.calls = [];
    await s.syncChangedLeads(T0 + 24 * HOUR);
    expect(upserted()).toHaveLength(2);
  });

  test('a failed run does not move the marker, so its changes are retried', async () => {
    seed(); const s = load();
    await s.syncChangedLeads(T0);
    Object.assign(mockDb.tables.leads[1], { do_not_contact: true, updated_at: at(T0 + 1000) });
    mockDb.fail = (q) => q.op === 'upsert' && { message: 'down' };
    await s.syncChangedLeads(T0 + HOUR);
    mockDb.fail = null; mockDb.calls = [];
    await s.syncChangedLeads(T0 + 2 * HOUR);
    expect(upserted().map((r) => r.email)).toEqual(['dnc@x.com']);
  });

  test('a failed contacts read throws: it must never be taken as "no consent on file"', async () => {
    seed(); const s = load();
    await s.syncChangedLeads(T0);
    mockDb.tables.leads[1].updated_at = at(T0 + 1000);
    mockDb.calls = [];
    mockDb.fail = (q) => q.table === 'contacts' && q.op === 'select' && { message: 'read failed' };
    await expect(s.syncChangedLeads(T0 + HOUR)).rejects.toMatchObject({ message: 'read failed' });
    expect(upserted()).toHaveLength(0);
  });
});

describe('lifecycle tick', () => {
  const load = () => require('../../services/crm/lifecycleEngine');

  test('reads named columns, and only leads that are linked, recently active or due', async () => {
    await load().loadOpenLeads(Date.parse('2027-01-02T00:00:00Z'));
    const [r] = reads('leads');
    expect(r.cols).not.toContain('*');
    expect(r.or.split(',')).toEqual([
      'profile_id.not.is.null', 'health_computed_at.is.null',
      'health_computed_at.lt.2027-01-01T00:00:00.000Z',
      'updated_at.gte.2027-01-01T23:00:00.000Z', 'last_activity_at.gte.2027-01-01T23:00:00.000Z',
    ]);
  });

  // A column the rules read but the query omits would silently change scoring.
  test('selects every lead field the engine and its rule modules use', () => {
    const fs = require('fs'); const path = require('path');
    const cols = new Set(load().LEAD_COLS.split(',').map((c) => c.trim()));
    const used = new Set();
    for (const f of ['lifecycleEngine', 'leadScore', 'relationshipHealth', 'relationshipTouch']) {
      const src = fs.readFileSync(path.join(__dirname, `../../services/crm/${f}.js`), 'utf8');
      for (const m of src.matchAll(/\blead\.([a-z_]+)/g)) used.add(m[1]);
    }
    expect([...used].filter((c) => !cols.has(c))).toEqual([]);
  });
});

describe('sales report', () => {
  const load = () => require('../../services/crm/reportService');

  test('reads only the columns it aggregates', async () => {
    mockDb.tables.leads = [{ status: 'paid', source: 'google', utm_source: 'ads', revenue_paise: 100 }];
    const r = await load().getReport();
    expect(r.totals).toMatchObject({ total: 1, paying: 1, revenue_paise: 100 });
    expect(r.has_utm).toBe(true);
    expect(reads('leads').every((c) => !c.cols.includes('*'))).toBe(true);
  });

  test('still works on a DB without the utm columns', async () => {
    mockDb.tables.leads = [{ status: 'new', source: 'google' }];
    mockDb.fail = (q) => /utm_/.test(q.cols || '') && { message: 'column leads.utm_source does not exist' };
    const r = await load().getReport();
    expect(r.totals.total).toBe(1);
    expect(r.has_utm).toBe(false);
  });
});
