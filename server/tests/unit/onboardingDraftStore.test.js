'use strict';
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() }, signInWithPassword: jest.fn() }));
jest.mock('../../utils/notify', () => ({ sendWhatsAppOtp: jest.fn() }));
jest.mock('../../services/email/communicationEngine', () => ({ send: jest.fn(() => Promise.resolve()) }));
jest.mock('../../services/usernameService', () => ({
  usernameExists: jest.fn(), usernameOwner: jest.fn(), setOnboardingUsername: jest.fn(),
}));
jest.mock('../../utils/trackServer', () => ({ trackServer: jest.fn() }));

const { supabaseAdmin } = require('../../config/supabase');
const { storeOnboardingDraft, saveGoal, getOnboardingStatus } = require('../../controllers/vendorOnboardingController');

const draft = { profession: 'life-coach', goal: 'first_clients', service: { title: 'Free discovery call', duration: 30, price: 0 }, target: 3 };

// One fake table: reads return `row`, updates are recorded.
const wire = (row, { updateError = null, selectError = null } = {}) => {
  const updates = [];
  supabaseAdmin.from.mockImplementation(() => ({
    select: (cols) => ({ eq: () => ({ maybeSingle: () => Promise.resolve(
      selectError && /onboarding_draft/.test(cols) ? { data: null, error: selectError } : { data: row, error: null }) }) }),
    update: (p) => { updates.push(p); return { eq: () => Promise.resolve({ error: updateError }) }; },
  }));
  return updates;
};

beforeEach(() => jest.clearAllMocks());

describe('storeOnboardingDraft', () => {
  it('stores the draft, goal and target for a host still onboarding', async () => {
    const updates = wire({ onboarding_completed: false });
    const r = await storeOnboardingDraft('v1', draft);
    expect(r.stored).toBe(true);
    expect(updates[0]).toMatchObject({ onboarding_draft: draft, onboarding_goal: 'first_clients', monthly_client_target: 3 });
  });

  it('never touches a host whose page is already live', async () => {
    const updates = wire({ onboarding_completed: true });
    const r = await storeOnboardingDraft('v1', draft);
    expect(r).toEqual({ stored: false, reason: 'complete' });
    expect(updates).toHaveLength(0);
  });

  it('ignores an invalid draft', async () => {
    const updates = wire({ onboarding_completed: false });
    expect((await storeOnboardingDraft('v1', { profession: '' })).stored).toBe(false);
    expect(updates).toHaveLength(0);
  });

  it('is a no-op (not a crash) before v3.269 is applied', async () => {
    wire({ onboarding_completed: false }, { updateError: { message: 'Could not find the onboarding_draft column' } });
    expect(await storeOnboardingDraft('v1', draft)).toEqual({ stored: false, reason: 'schema' });
  });
});

describe('saveGoal', () => {
  it('saves a valid goal and target and can clear the draft', async () => {
    const updates = wire({});
    await saveGoal('v1', { goal: 'paid_upfront', target: 12, clearDraft: true });
    expect(updates[0]).toMatchObject({ onboarding_goal: 'paid_upfront', monthly_client_target: 12, onboarding_draft: null });
  });

  it('rejects an unknown goal and an out-of-range target', async () => {
    wire({});
    await expect(saveGoal('v1', { goal: 'nope' })).rejects.toThrow(/goal/);
    await expect(saveGoal('v1', { target: 31 })).rejects.toThrow(/target/);
  });
});

describe('getOnboardingStatus with the new fields', () => {
  it('returns draft, goal and target', async () => {
    wire({ onboarding_step_completed: 1, onboarding_draft: draft, onboarding_goal: 'first_clients', monthly_client_target: 3 });
    const s = await getOnboardingStatus('v1');
    expect(s).toMatchObject({ draft, goal: 'first_clients', monthlyTarget: 3 });
  });

  it('still works before v3.269 is applied', async () => {
    wire({ onboarding_step_completed: 1 }, { selectError: { message: 'column profiles.onboarding_draft does not exist' } });
    const s = await getOnboardingStatus('v1');
    expect(s).toMatchObject({ stepCompleted: 1, draft: null, goal: null, monthlyTarget: null });
  });
});
