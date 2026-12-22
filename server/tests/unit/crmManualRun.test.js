'use strict';
// "Run now" buttons must never lead to an email: the lifecycle engine runs quiet,
// and an unknown job key is refused.

jest.mock('../../config/supabase', () => ({ supabaseAdmin: {} }));
jest.mock('../../utils/jobLock', () => ({ runLocked: (name, fn) => fn() }));
const mockStamp = jest.fn(async () => {});
jest.mock('../../utils/jobRunner', () => ({ stampRun: (...a) => mockStamp(...a) }));
const mockLifecycle = jest.fn(async () => ({ scanned: 0 }));
jest.mock('../../services/crm/lifecycleEngine', () => ({ run: (...a) => mockLifecycle(...a) }));

const { runNow } = require('../../services/crm/manualRun');

test('lifecycle runs in quiet mode and stamps job_runs under the timer name', async () => {
  const r = await runNow('lifecycle');
  expect(r.ran).toBe(true);
  expect(mockLifecycle).toHaveBeenCalledWith({ quiet: true });
  expect(mockStamp).toHaveBeenCalledWith('crm-lifecycle-engine', 'ok', null);
});

test('unknown job is a 400', async () => {
  await expect(runNow('crm-send-worker')).rejects.toMatchObject({ status: 400 });
});
