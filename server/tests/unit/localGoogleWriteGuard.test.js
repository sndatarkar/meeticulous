/**
 * A local server shares the live DB but holds a different GOOGLE_TOKEN_KEY, so
 * it must never mark a live host disconnected (2026-12-15: it could not read
 * prod-encrypted tokens and flagged healthy hosts).
 */
const mockUpdate = jest.fn();
let mockFlagged = [];
const mockInAppNotify = jest.fn();
jest.mock('../../utils/inAppNotify', () => ({ inAppNotify: (n) => mockInAppNotify(n) }));
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {
    from: jest.fn(() => {
      const chain = { update: (v) => { mockUpdate(v); return chain; }, eq: () => chain, select: () => Promise.resolve({ data: mockFlagged, error: null }) };
      return chain;
    }),
  },
}));
jest.mock('../../config/google', () => ({ getFreeBusy: jest.fn() }));

const { flagGoogleDisconnected } = require('../../services/availabilityService');

const ENV = { ...process.env };
beforeEach(() => {
  mockUpdate.mockClear();
  delete process.env.ALLOW_LOCAL_GOOGLE_WRITES;
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => { process.env = { ...ENV }; jest.restoreAllMocks(); });

test.each(['development', undefined])('NODE_ENV=%s leaves the host connected', async (env) => {
  if (env) process.env.NODE_ENV = env; else delete process.env.NODE_ENV;
  await flagGoogleDisconnected({ id: 'h1' });
  expect(mockUpdate).not.toHaveBeenCalled();
});

test('production still flags a dead connection', async () => {
  process.env.NODE_ENV = 'production';
  await flagGoogleDisconnected({ id: 'h1' });
  expect(mockUpdate).toHaveBeenCalledWith({ google_calendar_connected: false });
});

test('ALLOW_LOCAL_GOOGLE_WRITES=true opts a local server in', async () => {
  process.env.NODE_ENV = 'development';
  process.env.ALLOW_LOCAL_GOOGLE_WRITES = 'true';
  await flagGoogleDisconnected({ id: 'h1' });
  expect(mockUpdate).toHaveBeenCalledWith({ google_calendar_connected: false });
});

test('the reconnect nudge opens Availability, where the connect button is', async () => {
  process.env.NODE_ENV = 'production';
  mockFlagged = [{ id: 'h1' }];
  await flagGoogleDisconnected({ id: 'h1' });
  expect(mockInAppNotify).toHaveBeenCalledWith(expect.objectContaining({
    link: '/dashboard/availability', body: expect.stringContaining('Availability'),
  }));
});
