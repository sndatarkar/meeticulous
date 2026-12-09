// server/tests/unit/gscSyncOnce.test.js — the local one-off sync / credential check.
jest.mock('../../services/seo/gscSync', () => ({ run: jest.fn() }));

const { check, main } = require('../../scripts/gscSyncOnce');
const gscSync = require('../../services/seo/gscSync');

const ORIGINAL_ENV = { ...process.env };
const KEY = { client_email: 'gsc-reader@proj.iam.gserviceaccount.com', private_key: 'x' };

const client = (over = {}) => ({
  isConfigured: () => true,
  siteUrl: () => 'sc-domain:meeticulous.com',
  getClient: () => ({ searchanalytics: { query: jest.fn().mockResolvedValue({ data: { rows: [{ keys: ['https://meeticulous.com/'] }] } }) } }),
  ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  process.env = { ...ORIGINAL_ENV, GSC_SA_KEY: Buffer.from(JSON.stringify(KEY)).toString('base64'), GSC_PROPERTY: 'sc-domain:meeticulous.com' };
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());
afterAll(() => { process.env = ORIGINAL_ENV; });

test('check(): reports the SA email (from a base64 key) and property access', async () => {
  const r = await check(client());
  expect(r).toEqual({ ok: true, property: 'sc-domain:meeticulous.com', serviceAccount: KEY.client_email, rows: 1 });
});

test('check(): unconfigured → not ok, no API call', async () => {
  const r = await check(client({ isConfigured: () => false, getClient: () => { throw new Error('should not be called'); } }));
  expect(r.ok).toBe(false);
  expect(r.error).toMatch(/not set/);
});

test('check(): bad property format is caught before the API call', async () => {
  const r = await check(client({ siteUrl: () => 'meeticulous.com' }));
  expect(r.ok).toBe(false);
  expect(r.error).toMatch(/sc-domain:meeticulous\.com/);
});

test('check(): a 403 explains the missing Search Console user', async () => {
  const sc = { searchanalytics: { query: jest.fn().mockRejectedValue(new Error('User does not have sufficient permission for site')) } };
  const r = await check(client({ getClient: () => sc }));
  expect(r.ok).toBe(false);
  expect(r.error).toMatch(/add the service account email/);
});

test('main --check never runs the sync; main without it does', async () => {
  // main() uses the real gscClient (env set above); stub only the API client.
  const gscClient = require('../../services/seo/gscClient');
  jest.spyOn(gscClient, 'getClient').mockReturnValue(client().getClient());
  expect(await main(['--check'])).toBe(0);
  expect(gscSync.run).not.toHaveBeenCalled();
  gscSync.run.mockResolvedValue({ analyticsUpserted: 3 });
  expect(await main([])).toBe(0);
  expect(gscSync.run).toHaveBeenCalledTimes(1);
});
