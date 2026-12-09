/**
 * Badges v2 — business email verified by a 6-character code (v3.240).
 * Controller handlers with a mocked DB, OTP store, mailer and DNS.
 */

const state = { owner: null, updates: [], updateError: null, award: { assigned_at: '2026-12-09T10:00:00Z' } };

jest.mock('../../config/supabase', () => {
  const builder = (table) => {
    const b = {
      _update: null,
      select() { return b; },
      eq() { return b; },
      neq() { return b; },
      not() { return b; },
      is() { return b; },
      in() { return b; },
      update(row) { b._update = row; return b; },
      maybeSingle() {
        if (table === 'profiles') return Promise.resolve({ data: state.owner, error: null });
        if (table === 'badges') return Promise.resolve({ data: { id: 'badge-1' }, error: null });
        if (table === 'vendor_badges') return Promise.resolve({ data: state.award, error: null });
        return Promise.resolve({ data: null, error: null });
      },
      then(resolve) {
        if (b._update) { state.updates.push(b._update); return resolve({ error: state.updateError }); }
        return resolve({ data: [], error: null });
      },
    };
    return b;
  };
  return { supabaseAdmin: { from: builder } };
});

const mockOtp = { set: jest.fn(), verify: jest.fn() };
jest.mock('../../utils/otpStore', () => ({
  ...jest.requireActual('../../utils/otpStore'),
  set: (...a) => mockOtp.set(...a),
  verify: (...a) => mockOtp.verify(...a),
}));
const mockSend = jest.fn();
jest.mock('../../services/email/communicationEngine', () => ({ send: (...a) => mockSend(...a) }));
const mockEvaluate = jest.fn();
jest.mock('../../services/badgeEngine', () => ({
  ...jest.requireActual('../../services/badgeEngine'),
  evaluate: (...a) => mockEvaluate(...a),
}));
const mockMx = jest.fn();
jest.mock('dns', () => ({ promises: { resolveMx: (...a) => mockMx(...a) } }));

const ctrl = require('../../controllers/badgeHostController');
const otpStore = jest.requireActual('../../utils/otpStore');
const { hasCustomDomainEmail } = jest.requireActual('../../services/badgeEngine');

const run = async (handler, body) => {
  const res = { statusCode: 200, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
  await handler({ user: { id: 'host-1' }, body }, res);
  return res;
};

beforeEach(() => {
  state.owner = null; state.updates = []; state.updateError = null;
  state.award = { assigned_at: '2026-12-09T10:00:00Z' };
  mockOtp.set.mockReset().mockResolvedValue({ ok: true });
  mockOtp.verify.mockReset().mockResolvedValue({ valid: true });
  mockSend.mockReset().mockResolvedValue({ ok: true });
  mockEvaluate.mockReset().mockResolvedValue({});
  mockMx.mockReset().mockResolvedValue([{ exchange: 'mx.ashaphysio.in', priority: 10 }]);
});

describe('alphanumeric code', () => {
  test('6 characters from the 31 unambiguous symbols', () => {
    for (let i = 0; i < 200; i++) {
      const c = otpStore.generateAlnum();
      expect(c).toMatch(/^[A-Z0-9]{6}$/);
      expect(c).not.toMatch(/[01OIL]/);
    }
    expect(otpStore.ALNUM).toHaveLength(31);
  });
});

describe('engine: has_custom_domain_email', () => {
  test('own-domain login email counts', () => {
    expect(hasCustomDomainEmail({ email: 'asha@ashaphysio.in' })).toBe(true);
  });
  test('gmail login + VERIFIED business email counts', () => {
    expect(hasCustomDomainEmail({ email: 'asha@gmail.com', business_email: 'asha@ashaphysio.in', business_email_verified_at: '2026-12-09' })).toBe(true);
  });
  test('unverified business email does not count', () => {
    expect(hasCustomDomainEmail({ email: 'asha@gmail.com', business_email: 'asha@ashaphysio.in', business_email_verified_at: null })).toBe(false);
  });
  test('verified but free-mail business email does not count', () => {
    expect(hasCustomDomainEmail({ email: 'a@gmail.com', business_email: 'b@yahoo.com', business_email_verified_at: 'x' })).toBe(false);
  });
});

describe('POST /badges/business-email/send', () => {
  test('refuses a free-mail address without sending', async () => {
    const res = await run(ctrl.sendBusinessEmailCode, { email: 'Asha@Gmail.com' });
    expect(res.statusCode).toBe(400);
    expect(res.body.code).toBe('free_domain');
    expect(mockOtp.set).not.toHaveBeenCalled();
    expect(mockSend).not.toHaveBeenCalled();
  });

  test('refuses a domain that cannot receive mail', async () => {
    mockMx.mockRejectedValue(Object.assign(new Error('nope'), { code: 'ENOTFOUND' }));
    const res = await run(ctrl.sendBusinessEmailCode, { email: 'asha@no-such-clinic.in' });
    expect(res.statusCode).toBe(400);
    expect(res.body.code).toBe('no_mx');
  });

  test('a DNS outage on our side does not block the host', async () => {
    mockMx.mockRejectedValue(Object.assign(new Error('timeout'), { code: 'ETIMEOUT' }));
    const res = await run(ctrl.sendBusinessEmailCode, { email: 'asha@ashaphysio.in' });
    expect(res.statusCode).toBe(200);
  });

  test('refuses an address another host already verified', async () => {
    state.owner = { id: 'host-2' };
    const res = await run(ctrl.sendBusinessEmailCode, { email: 'asha@ashaphysio.in' });
    expect(res.statusCode).toBe(409);
    expect(res.body.code).toBe('taken');
  });

  test('stores an alphanumeric code under its own OTP type and emails it', async () => {
    const res = await run(ctrl.sendBusinessEmailCode, { email: ' Asha@AshaPhysio.in ' });
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ sent: true, resend_in: 30 });
    const [email, code, type] = mockOtp.set.mock.calls[0];
    expect(email).toBe('asha@ashaphysio.in');
    expect(code).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
    expect(type).toBe('business_email');
    expect(mockSend.mock.calls[0][0].to).toBe('asha@ashaphysio.in');
    expect(mockSend.mock.calls[0][0]).toMatchObject({ event: 'BOOKING_OTP', immediate: true });
    expect(mockSend.mock.calls[0][0].data.otp.replace(/ /g, '')).toBe(code);
  });

  test('send cap from otpStore → 429', async () => {
    mockOtp.set.mockResolvedValue({ ok: false, reason: 'Too many OTP requests.' });
    const res = await run(ctrl.sendBusinessEmailCode, { email: 'asha@ashaphysio.in' });
    expect(res.statusCode).toBe(429);
    expect(mockSend).not.toHaveBeenCalled();
  });

  test('mail provider failure → 502, not a fake success', async () => {
    mockSend.mockRejectedValue(new Error('resend down'));
    const res = await run(ctrl.sendBusinessEmailCode, { email: 'asha@ashaphysio.in' });
    expect(res.statusCode).toBe(502);
  });
});

describe('POST /badges/business-email/verify', () => {
  test('lower-case code with spaces is accepted (upper-cased before verify)', async () => {
    const res = await run(ctrl.verifyBusinessEmailCode, { email: 'asha@ashaphysio.in', code: 'k7 mp-4x' });
    expect(mockOtp.verify).toHaveBeenCalledWith('asha@ashaphysio.in', 'K7MP4X', 'business_email');
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({ verified: true, domain: 'ashaphysio.in', earned: true });
  });

  test('saves the address, then awards via a scoped engine pass', async () => {
    await run(ctrl.verifyBusinessEmailCode, { email: 'asha@ashaphysio.in', code: 'K7MP4X' });
    expect(state.updates[0]).toMatchObject({ business_email: 'asha@ashaphysio.in' });
    expect(state.updates[0].business_email_verified_at).toBeTruthy();
    expect(mockEvaluate).toHaveBeenCalledWith({ vendorIds: ['host-1'] });
  });

  test('wrong / locked code → 400 with the store reason, nothing saved', async () => {
    mockOtp.verify.mockResolvedValue({ valid: false, reason: 'Invalid OTP. 2 attempt(s) left.' });
    const res = await run(ctrl.verifyBusinessEmailCode, { email: 'asha@ashaphysio.in', code: 'ZZZZZZ' });
    expect(res.statusCode).toBe(400);
    expect(res.body).toMatchObject({ code: 'bad_code', message: 'Invalid OTP. 2 attempt(s) left.' });
    expect(state.updates).toHaveLength(0);
  });

  test('malformed code never reaches the store', async () => {
    const res = await run(ctrl.verifyBusinessEmailCode, { email: 'asha@ashaphysio.in', code: '12' });
    expect(res.statusCode).toBe(400);
    expect(mockOtp.verify).not.toHaveBeenCalled();
  });

  test('unique-index race → 409 taken', async () => {
    state.updateError = { code: '23505', message: 'duplicate key' };
    const res = await run(ctrl.verifyBusinessEmailCode, { email: 'asha@ashaphysio.in', code: 'K7MP4X' });
    expect(res.statusCode).toBe(409);
  });

  test('engine failure is non-fatal: still verified, earned reflects the award row', async () => {
    mockEvaluate.mockRejectedValue(new Error('boom'));
    state.award = null;
    const res = await run(ctrl.verifyBusinessEmailCode, { email: 'asha@ashaphysio.in', code: 'K7MP4X' });
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({ verified: true, earned: false });
  });
});
