'use strict';
// The pass style can change until the first member joins, so a member's card never changes
// (founder 2026-12-23). The server enforces the lock and reports it to the host.
const mockHolder = {};
jest.mock('../../../config/supabase', () => ({ supabaseAdmin: { from: (t) => mockHolder.db.from(t) } }));
jest.mock('../../../services/community/store', () => ({}));
jest.mock('../../../services/planService', () => ({ resolveVendorPlan: () => 'supreme', getPlan: async () => ({ limits: { membership_tiers: 4 } }), isCompedSlug: () => true }));

const fakeDb = require('../../helpers/fakeDb');
const ctl = require('../../../controllers/membershipController');

const SUBS = 'community_membership_subscriptions';
const PROGRAMS = 'community_membership_programs';
const TIERS = 'community_membership_tiers';
const FAMILY_LOCKED = 'Your pass style is locked because someone has joined.';
const COLOUR_LOCKED = "This tier's colour is locked because someone has joined it.";
const COUNT_FAILED = "Couldn't check who has joined. Nothing was changed; please try again.";

const tier = (o) => ({ id: 't1', program_id: 'p1', name: 'Pro', type: 'paid', status: 'live', price_inr: 499, pass_colourway: 'vip', program: { host_id: 'h1' }, ...o });
const sub = (o) => ({ id: 's1', host_id: 'h1', tier_id: 't1', status: 'canceled', ...o });
let writes;
const setup = ({ family = 'stamp', subs = [], tiers = [tier()], programs } = {}) => {
  const db = fakeDb({
    [PROGRAMS]: programs || [{ id: 'p1', host_id: 'h1', name: 'Vault', pass_family: family }],
    [TIERS]: tiers,
    [SUBS]: subs,
  });
  writes = [];
  const from = db.from;
  db.from = (t) => {
    const q = from(t);
    ['insert', 'update'].forEach((op) => { const real = q[op]; q[op] = (row) => { writes.push({ t, row }); return real(row); }; });
    // fakeDb has no upsert: the program write is an update-or-insert on host_id.
    q.upsert = (row) => {
      writes.push({ t, row });
      const done = { select: () => done, single: async () => ({ data: { id: 'p1', ...row }, error: null }) };
      return done;
    };
    return q;
  };
  mockHolder.db = db;
};
// Every read of the subscriptions table that the predicate picks comes back as an error.
const failSubs = (message = 'timeout', pick = () => true) => {
  const from = mockHolder.db.from;
  mockHolder.db.from = (t) => {
    if (t !== SUBS) return from(t);
    const cols = [];
    const q = { select: () => q, in: () => q, eq: (k, v) => { cols.push(k); return q; }, then: (a, b) => (pick(cols)
      ? Promise.resolve({ data: null, count: null, error: { message } })
      : Promise.resolve({ data: [], count: 0, error: null })).then(a, b) };
    return q;
  };
};
const run = async (fn, body = {}) => {
  const res = { status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  await fn({ user: { id: 'h1' }, params: { id: 't1' }, body }, res);
  return res;
};
const saveProgram = (body) => run(ctl.upsertProgram, { name: 'Vault', ...body });

describe('pass family', () => {
  test('changes while nobody has joined', async () => {
    setup();
    expect((await saveProgram({ pass_family: 'mascot' })).code).toBe(201);
    expect(writes[0].row.pass_family).toBe('mascot');
  });
  test('is locked once anyone has joined, even if they left, and nothing is written', async () => {
    setup({ subs: [sub()] });
    const res = await saveProgram({ pass_family: 'mascot' });
    expect(res.code).toBe(409);
    expect(res.body).toEqual({ message: FAMILY_LOCKED, style_locked: true });
    expect(writes).toEqual([]);
  });
  test.each([['the stored family', { pass_family: 'stamp' }], ['no family', {}]])('a locked program still saves with %s', async (_n, body) => {
    setup({ subs: [sub()] });
    expect((await saveProgram(body)).code).toBe(201);
  });
  test('no stored family counts as groovy', async () => {
    setup({ family: null, subs: [sub()] });
    expect((await saveProgram({ pass_family: 'groovy' })).code).toBe(201);
    expect((await saveProgram({ pass_family: 'stamp' })).code).toBe(409);
  });
  test('a first program has nothing to lock', async () => {
    setup({ programs: [] });
    failSubs();
    expect((await saveProgram({ pass_family: 'mascot' })).code).toBe(201);
  });
  test('an unreadable count refuses the change', async () => {
    setup();
    failSubs();
    const res = await saveProgram({ pass_family: 'mascot' });
    expect(res.code).toBe(503);
    expect(res.body.message).toBe(COUNT_FAILED);
    expect(writes).toEqual([]);
  });
});

describe('tier colour', () => {
  test.each([
    ['someone has held', [sub()]],
    ['someone is moving to', [sub({ tier_id: 't9', status: 'active', pending_tier_id: 't1' })]],
  ])('a tier %s keeps its colour, and nothing else in the save is applied', async (_n, subs) => {
    setup({ subs });
    const res = await run(ctl.updateTier, { pass_colourway: 'cobalt', name: 'Renamed' });
    expect(res.code).toBe(409);
    expect(res.body).toEqual({ message: COLOUR_LOCKED, style_locked: true });
    expect(writes).toEqual([]);
  });
  test.each([
    ['the stored colour', { pass_colourway: 'vip', name: 'Renamed' }],
    ['no colour', { name: 'Renamed' }],
  ])('a locked tier still saves with %s', async (_n, body) => {
    setup({ subs: [sub()] });
    expect((await run(ctl.updateTier, body)).body.tier.name).toBe('Renamed');
  });
  test('a locked tier with no stored colour still saves an empty one', async () => {
    setup({ tiers: [tier({ pass_colourway: null })], subs: [sub()] });
    expect((await run(ctl.updateTier, { pass_colourway: null, name: 'Renamed' })).body.tier.name).toBe('Renamed');
  });
  test('a tier nobody has held changes colour while the family is locked', async () => {
    setup({ subs: [sub({ tier_id: 't9' })] });
    expect((await run(ctl.updateTier, { pass_colourway: 'cobalt' })).body.tier.pass_colourway).toBe('cobalt');
  });
  test('a new tier takes a colour while the family is locked', async () => {
    setup({ subs: [sub()] });
    const res = await run(ctl.addTier, { name: 'New', type: 'paid', price_inr: 99, pass_colourway: 'cobalt' });
    expect(res.code).toBe(201);
    expect(res.body.tier.pass_colourway).toBe('cobalt');
  });
  test.each([['held', 'tier_id'], ['moving', 'pending_tier_id']])('an unreadable %s count refuses the change', async (_n, col) => {
    setup();
    failSubs('timeout', (cols) => cols.includes(col));
    const res = await run(ctl.updateTier, { pass_colourway: 'cobalt' });
    expect(res.code).toBe(503);
    expect(res.body.message).toBe(COUNT_FAILED);
    expect(writes).toEqual([]);
  });
  test('before v3.272 there is no pending column, so nobody can be moving here', async () => {
    setup();
    failSubs(`column ${SUBS}.pending_tier_id does not exist`, (cols) => cols.includes('pending_tier_id'));
    expect((await run(ctl.updateTier, { pass_colourway: 'cobalt' })).body.tier.pass_colourway).toBe('cobalt');
  });
});

describe('GET /mine', () => {
  const tiers = () => [tier(), tier({ id: 't2' }), tier({ id: 't3' })];
  const withTiers = (o) => setup({ ...o, programs: [{ id: 'p1', host_id: 'h1', tiers: tiers() }] });
  test('reports what is locked', async () => {
    withTiers({ subs: [sub(), sub({ id: 's2', tier_id: 't1', pending_tier_id: 't3' })] });
    expect((await run(ctl.getMyMembership)).body.style_lock).toEqual({ family: true, tiers: ['t1', 't3'] });
  });
  test('nothing is locked before anyone joins', async () => {
    withTiers({});
    expect((await run(ctl.getMyMembership)).body.style_lock).toEqual({ family: false, tiers: [] });
  });
  test('a failed count gives null and leaves the rest of the response alone', async () => {
    withTiers({});
    failSubs();
    const { body } = await run(ctl.getMyMembership);
    expect(body.style_lock).toBeNull();
    expect(body.program.tiers).toHaveLength(3);
    expect(body).toMatchObject({ max_tiers: 4, max_paid_tiers: 3 });
  });
});
