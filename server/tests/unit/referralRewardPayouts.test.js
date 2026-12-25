'use strict';
/**
 * Referral rewards reach the admin payout queue by themselves, once, and only for a host
 * whose bank details are verified. A read that fails must never look like "nothing paid yet".
 */
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../utils/adminAlert', () => ({ adminAlert: jest.fn() }));

const { supabaseAdmin } = require('../../config/supabase');
const { adminAlert } = require('../../utils/adminAlert');
const { queueRewardPayouts, getActiveRule, REWARD_PAYOUT_NOTE } = require('../../services/referralService');

let db, errors, inserted, filters;
beforeEach(() => {
  jest.clearAllMocks();
  db = { referrals: [], payout_requests: [], kyc_submissions: [], referral_reward_rules: [] };
  errors = {}; inserted = []; filters = [];
  supabaseAdmin.from.mockImplementation((table) => {
    let rows = db[table].slice();
    const c = {};
    c.select = () => c; c.order = () => c;
    c.eq = (k, v) => { filters.push([table, k, v]); rows = rows.filter((r) => r[k] === v); return c; };
    c.in = (k, vs) => { rows = rows.filter((r) => vs.includes(r[k])); return c; };
    c.range = (a, b) => Promise.resolve(errors[table] ? { data: null, error: errors[table] } : { data: rows.slice(a, b + 1), error: null });
    c.maybeSingle = () => Promise.resolve({ data: rows[0] || null, error: null });
    c.insert = (row) => { const error = errors[`${table}:insert`] || null; if (!error) { inserted.push(row); db[table].push(row); } return Promise.resolve({ error }); };
    c.then = (ok) => ok(errors[table] ? { data: null, error: errors[table] } : { data: rows, error: null });
    return c;
  });
});

const reward = (referrer_id, reward_value, o = {}) => ({ referrer_id, reward_value, status: 'rewarded', reward_type: 'cash_inr', ...o });
const kyc = (user_id, status = 'approved') => ({ user_id, status });

test('queues what a verified host is owed, as one pending payout, and tells the admin', async () => {
  db.referrals = [reward('A', 150), reward('A', 50), reward('A', 500, { status: 'qualified' }), reward('A', 70, { reward_type: 'account_credit' })];
  db.kyc_submissions = [kyc('A')];
  expect(await queueRewardPayouts()).toEqual({ queued: 1 });
  expect(inserted).toEqual([expect.objectContaining({ host_id: 'A', amount: 200, status: 'pending', notes: REWARD_PAYOUT_NOTE })]);
  expect(adminAlert).toHaveBeenCalledTimes(1);
});

test('running again queues nothing more', async () => {
  db.referrals = [reward('A', 150)];
  db.kyc_submissions = [kyc('A')];
  await queueRewardPayouts();
  expect(await queueRewardPayouts()).toEqual({ queued: 0 });
  expect(inserted).toHaveLength(1);
});

test('only the new part is queued after an earlier reward was paid or refused', async () => {
  db.referrals = [reward('A', 150), reward('A', 50), reward('B', 150)];
  db.payout_requests = [
    { host_id: 'A', amount: 150, status: 'paid', notes: REWARD_PAYOUT_NOTE },
    { host_id: 'B', amount: 150, status: 'rejected', notes: REWARD_PAYOUT_NOTE },
    { host_id: 'A', amount: 900, status: 'paid', notes: '' }, // not a reward: ignored
  ];
  db.kyc_submissions = [kyc('A'), kyc('B')];
  await queueRewardPayouts();
  expect(inserted.map((r) => [r.host_id, r.amount])).toEqual([['A', 50]]);
});

test('a host without approved KYC waits', async () => {
  db.referrals = [reward('A', 150), reward('B', 150)];
  db.kyc_submissions = [kyc('A', 'pending')];
  expect(await queueRewardPayouts()).toEqual({ queued: 0 });
});

test.each(['referrals', 'payout_requests', 'kyc_submissions'])('a failed read of %s queues nothing', async (table) => {
  db.referrals = [reward('A', 150)];
  db.kyc_submissions = [kyc('A')];
  errors[table] = { message: 'boom' };
  await expect(queueRewardPayouts()).rejects.toThrow(/boom/);
  expect(inserted).toEqual([]);
});

test('an open payout for the host is not an error: it waits for the next run', async () => {
  db.referrals = [reward('A', 150)];
  db.kyc_submissions = [kyc('A')];
  errors['payout_requests:insert'] = { code: '23505', message: 'duplicate key' };
  expect(await queueRewardPayouts()).toEqual({ queued: 0 });
  expect(adminAlert).not.toHaveBeenCalled();
});

test('a founding Pro purchase uses the Pro rule', async () => {
  db.referral_reward_rules = [{ referred_plan: 'premium', cadence: 'annual', active: true, reward_value: 150 }];
  expect(await getActiveRule('premium_founding', 'annual')).toMatchObject({ reward_value: 150 });
});
