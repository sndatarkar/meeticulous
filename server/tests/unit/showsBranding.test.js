// "Powered by Meeticulous" in the website widget: hidden only while the host is
// on a paid plan right now. An expired Pro must show it again.
jest.mock('../../config/supabase', () => ({ supabaseAdmin: {} }));
const { showsBranding } = require('../../services/planService');

const future = new Date(Date.now() + 86400000).toISOString();
const past = new Date(Date.now() - 86400000).toISOString();

describe('showsBranding', () => {
  it.each([
    ['free', null, true],
    ['starter', null, true],
    ['explorer', null, true],
    ['premium', null, false],
    ['premium', future, false],
    ['premium_founding', null, false],
    ['premium', past, true], // expired Pro → badge is back
    [undefined, null, true],
  ])('plan %s, expires %s → %s', (plan, plan_expires_at, expected) => {
    expect(showsBranding({ plan, plan_expires_at })).toBe(expected);
  });

  it('treats a missing profile as free', () => {
    expect(showsBranding(null)).toBe(true);
  });
});
