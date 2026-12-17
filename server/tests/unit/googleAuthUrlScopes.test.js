/**
 * Legacy Google scope retirement (unverified-app screen fix).
 *
 * The consent URL must never carry include_granted_scopes=true — that is what
 * re-attaches the removed full `auth/calendar` scope and triggers Google's
 * "This app isn't verified" screen.
 */
process.env.GOOGLE_CLIENT_ID = 'cid';
process.env.GOOGLE_CLIENT_SECRET = 'secret';
process.env.GOOGLE_REDIRECT_URI = 'https://example.test/cb';

const { getAuthUrl } = require('../../config/google');

describe('getAuthUrl — scopes actually requested', () => {
  const url = new URL(getAuthUrl('state-token'));
  const scopes = (url.searchParams.get('scope') || '').split(' ');

  it('does not enable incremental authorization', () => {
    // Absent or "false" both work; "true" is the bug.
    expect(url.searchParams.get('include_granted_scopes')).not.toBe('true');
  });

  it('never requests the removed full calendar scope', () => {
    expect(scopes).not.toContain('https://www.googleapis.com/auth/calendar');
  });

  it('still requests the three granular calendar scopes', () => {
    expect(scopes).toContain('https://www.googleapis.com/auth/calendar.events.owned');
    expect(scopes).not.toContain('https://www.googleapis.com/auth/calendar.events'); // all calendars: wider than we use
    expect(scopes).toContain('https://www.googleapis.com/auth/calendar.freebusy');
    expect(scopes).toContain('https://www.googleapis.com/auth/calendar.settings.readonly');
  });

  it('omits prompt by default (returning-host login skips the consent screen)', () => {
    expect(url.searchParams.get('prompt')).toBeNull();
  });

  it('forces consent when requested (signup / calendar reconnect → fresh refresh token)', () => {
    const consentUrl = new URL(getAuthUrl('state-token', { prompt: 'consent' }));
    expect(consentUrl.searchParams.get('prompt')).toBe('consent');
  });
});
