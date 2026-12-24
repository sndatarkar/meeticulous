/**
 * GET /api/admin/memberships — view-only list of every host's membership and passes.
 */
process.env.SUPER_ADMIN_JWT_SECRET = process.env.SUPER_ADMIN_JWT_SECRET || 'test-secret-mem';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'sb_secret_dummy';

// In-memory tables. Like PostgREST, a read returns at most 1,000 rows.
const mockDb = { tables: {}, errors: {}, selects: [] };
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {
    from: (table) => {
      let rows = mockDb.tables[table] || [];
      let range = [0, 999];
      let ordered = null;
      const q = {
        select: (cols) => { mockDb.selects.push([table, cols]); return q; },
        order: (col) => { ordered = col; return q; },
        in: (col, vals) => { rows = rows.filter((r) => vals.includes(r[col])); return q; },
        range: (a, b) => {
          if (!ordered) throw new Error(`${table} paged without an order`);
          range = [a, b]; return q;
        },
        then: (ok, bad) => Promise.resolve(mockDb.errors[table]
          ? { data: null, error: mockDb.errors[table] }
          : { data: rows.slice(range[0], Math.min(range[1] + 1, range[0] + 1000)), error: null }).then(ok, bad),
      };
      return q;
    },
    auth: { getUser: jest.fn() },
  },
  supabase: {},
  signInWithPassword: jest.fn(),
  mintSessionForEmail: jest.fn(),
}));

const { getMemberships } = require('../../controllers/membershipAdminController');
const adminRoutes = require('../../routes/adminRoutes');
const { jwtSign } = require('../../services/adminAuthService');

const tier = (id, position, extra = {}) => ({
  id, name: `Tier ${id}`, type: 'paid', status: 'live', position, price_inr: 199,
  price_inr_yearly: null, pass_colourway: null, max_members: null, ...extra,
});
const subs = (tier_id, status, n) => Array.from({ length: n }, () => ({
  tier_id, status, member_id: 'member-secret', email: 'secret@example.com', phone: '0000000000',
}));

const run = async () => {
  const res = { statusCode: 200, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
  await getMemberships({}, res);
  return res;
};

beforeEach(() => {
  mockDb.errors = {};
  mockDb.selects = [];
  mockDb.tables = {
    community_membership_programs: [
      { id: 'p1', host_id: 'h1', name: 'Beta Club', status: 'live', pass_family: 'stamp', tiers: [tier('t2', 1), tier('t1', 0)] },
      { id: 'p2', host_id: 'h-gone', name: 'Alpha Club', status: 'draft', pass_family: null, tiers: [] },
      { id: 'p3', host_id: 'h3', name: 'Zed Club', status: 'live', pass_family: 'groovy', tiers: [tier('t3', 0)] },
    ],
    community_membership_subscriptions: [
      ...subs('t1', 'active', 1100), ...subs('t1', 'past_due', 2), ...subs('t1', 'canceled', 3),
      ...subs('t2', 'expired', 4), ...subs('t2', 'created', 5), ...subs('t2', 'active', 1),
    ],
    profiles: [
      { id: 'h1', name: 'Sample Host', username: 'sample', profile_image: 'https://example.com/a.png' },
      { id: 'h3', name: 'Other Host', username: 'other', profile_image: null },
    ],
  };
});

test('counts members per tier and per program, past every 1,000-row page', async () => {
  const { body } = await run();
  expect(body.programs.map((p) => p.name)).toEqual(['Beta Club', 'Alpha Club', 'Zed Club']); // members, then name
  const [beta, alpha] = body.programs;
  expect(beta.members).toBe(1103);
  expect(beta.host).toEqual({ id: 'h1', name: 'Sample Host', username: 'sample', avatar_url: 'https://example.com/a.png' });
  expect(beta.pass_family).toBe('stamp');
  expect(beta.tiers.map((t) => [t.id, t.members, t.past_members])).toEqual([['t1', 1102, 3], ['t2', 1, 4]]);
  expect(alpha).toMatchObject({ host: null, members: 0, tiers: [] });
});

test('sends no member id, email or phone, and reads only tier and status', async () => {
  const { body } = await run();
  expect(JSON.stringify(body)).not.toMatch(/member-secret|secret@example|0000000000|member_id|email|phone/);
  const read = mockDb.selects.filter(([t]) => t === 'community_membership_subscriptions');
  expect(read.length).toBeGreaterThan(1);
  read.forEach(([, cols]) => expect(cols).toBe('tier_id, status'));
});

test.each(['community_membership_programs', 'community_membership_subscriptions'])('%s missing gives no programs', async (table) => {
  mockDb.errors[table] = { message: `relation "${table}" does not exist` };
  const res = await run();
  expect(res.statusCode).toBe(200);
  expect(res.body).toEqual({ programs: [] });
});

test.each(['community_membership_programs', 'community_membership_subscriptions', 'profiles'])('a failed %s read is an error, not zeros', async (table) => {
  mockDb.errors[table] = { message: 'connection reset' };
  const res = await run();
  expect(res.statusCode).toBe(500);
  expect(res.body.programs).toBeUndefined();
});

test('the route needs professionals.view', async () => {
  const layer = adminRoutes.stack.find((l) => l.route && l.route.path === '/memberships' && l.route.methods.get);
  const guard = (perms) => new Promise((resolve) => {
    const req = { headers: { authorization: 'Bearer ' + jwtSign({ type: 'admin', sub: 'a1', permissions: perms }, 300) } };
    const res = { status: (code) => ({ json: () => resolve({ status: code }) }) };
    layer.route.stack[0].handle(req, res, () => resolve({ next: true }));
  });
  expect(await guard(['users.view'])).toEqual({ status: 403 });
  expect(await guard(['professionals.view'])).toEqual({ next: true });
});
