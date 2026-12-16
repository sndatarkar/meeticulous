/**
 * googleCalendarHealth — a dead host calendar must be loud, never silent.
 * (2026-12-10: 7/10 hosts "connected" with no usable token; zero log lines.)
 */
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../utils/cryptoTokens', () => ({ decrypt: (v) => (v && v.startsWith('enc:') ? v.slice(4) : '') }));
jest.mock('../../utils/adminAlert', () => ({ adminAlert: jest.fn(() => Promise.resolve({ sent: true })) }));
jest.mock('../../services/availabilityService', () => ({ flagGoogleDisconnected: jest.fn(() => Promise.resolve()) }));

const { supabaseAdmin } = require('../../config/supabase');
const { adminAlert } = require('../../utils/adminAlert');
const { flagGoogleDisconnected } = require('../../services/availabilityService');
const { whyNoCalendar, isAuthError, reportMissingMeetLink, checkHostTokens } = require('../../services/googleCalendarHealth');

beforeEach(() => jest.clearAllMocks());

test('whyNoCalendar names every way a host cannot get a Meet link', () => {
  expect(whyNoCalendar({ google_calendar_connected: false })).toBe('not_connected');
  expect(whyNoCalendar({ google_calendar_connected: true })).toBe('no_refresh_token');
  expect(whyNoCalendar({ google_calendar_connected: true, google_refresh_token: 'other-key-blob' })).toBe('token_unreadable');
  expect(whyNoCalendar({ google_calendar_connected: true, google_refresh_token: 'enc:rt' })).toBeNull();
});

test('isAuthError: dead grant yes, transient no', () => {
  expect(isAuthError({ response: { data: { error: 'invalid_grant' } } })).toBe(true);
  expect(isAuthError({ code: 401 })).toBe(true);
  expect(isAuthError({ code: 503, message: 'backend error' })).toBe(false);
});

test('reportMissingMeetLink: token reason → host flagged + admin alerted', async () => {
  const host = { id: 'h1', username: 'aastha' };
  await reportMissingMeetLink({ bookingId: 'b1', host, reason: 'no_refresh_token' });
  expect(flagGoogleDisconnected).toHaveBeenCalledWith(host);
  expect(adminAlert).toHaveBeenCalledWith(expect.objectContaining({ key: 'meet_missing:b1' }));
  // The connect button is on Availability; Profile opens Account, which has none.
  expect(adminAlert.mock.calls[0][0].lines.join(' ')).toContain('Dashboard → Availability');
});

test('reportMissingMeetLink: transient Google error → alert only, host stays connected', async () => {
  await reportMissingMeetLink({ bookingId: 'b2', host: { id: 'h1' }, reason: 'google_error: 503' });
  expect(flagGoogleDisconnected).not.toHaveBeenCalled();
  expect(adminAlert).toHaveBeenCalled();
});

const mockTables = ({ hosts, secrets }) => supabaseAdmin.from.mockImplementation((table) => {
  const rows = table === 'profiles' ? hosts : secrets;
  const chain = { select: () => chain, eq: () => Promise.resolve({ data: rows, error: null }), in: () => Promise.resolve({ data: rows, error: null }) };
  return chain;
});

test('checkHostTokens flags missing, unreadable and rejected tokens; skips transient errors', async () => {
  mockTables({
    hosts: [{ id: 'ok' }, { id: 'none' }, { id: 'badkey' }, { id: 'revoked' }, { id: 'flaky' }],
    secrets: [
      { user_id: 'ok', google_refresh_token: 'enc:good' },
      { user_id: 'badkey', google_refresh_token: 'blob-from-local-key' },
      { user_id: 'revoked', google_refresh_token: 'enc:revoked' },
      { user_id: 'flaky', google_refresh_token: 'enc:flaky' },
    ],
  });
  const refresh = jest.fn(async (rt) => {
    if (rt === 'revoked') throw Object.assign(new Error('invalid_grant'), { response: { data: { error: 'invalid_grant' } } });
    if (rt === 'flaky') throw Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' });
  });
  const r = await checkHostTokens({ refresh });
  expect(r).toEqual({ checked: 5, broken: 3 });
  expect(flagGoogleDisconnected.mock.calls.map((c) => c[0].id).sort()).toEqual(['badkey', 'none', 'revoked']);
  expect(adminAlert).toHaveBeenCalledTimes(1);
});

test('checkHostTokens: all healthy → no alert', async () => {
  mockTables({ hosts: [{ id: 'ok' }], secrets: [{ user_id: 'ok', google_refresh_token: 'enc:good' }] });
  const r = await checkHostTokens({ refresh: async () => {} });
  expect(r).toEqual({ checked: 1, broken: 0 });
  expect(adminAlert).not.toHaveBeenCalled();
});
