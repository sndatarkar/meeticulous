/**
 * tests/unit/adminController.test.js
 * Tests for getStats, getUsers, updateUser, deleteUser,
 * getAllBookings, getAllServices, cleanupUsers.
 */
jest.mock('../../config/supabase', () => {
  const fluent = (resolved) => ({
    select:  jest.fn().mockReturnThis(),
    update:  jest.fn().mockReturnThis(),
    delete:  jest.fn().mockReturnThis(),
    eq:      jest.fn().mockReturnThis(),
    neq:     jest.fn().mockReturnThis(),
    order:   jest.fn().mockReturnThis(),
    range:   jest.fn().mockReturnThis(),
    ilike:   jest.fn().mockReturnThis(),
    or:      jest.fn().mockReturnThis(),
    single:  jest.fn().mockResolvedValue(resolved ?? { data: null, error: null }),
    then:    undefined,
    // Allow .select(...) to resolve as a query result too
  });

  return {
    supabaseAdmin: {
      from: jest.fn().mockImplementation(() => fluent()),
      auth: {
        admin: {
          listUsers:  jest.fn(),
          deleteUser: jest.fn(),
        },
      },
    },
  };
});

// audit() has its own dedicated test; stub it here so the per-test from() mocks
// (which don't stub .insert) don't emit benign "[audit] failed" console noise.
jest.mock('../../services/auditService', () => ({ audit: jest.fn() }));

jest.mock('../../services/notificationEngine', () => ({ send: jest.fn().mockResolvedValue({}) }));

const notifications = require('../../services/notificationEngine');
const { supabaseAdmin } = require('../../config/supabase');
const { audit } = require('../../services/auditService');
const {
  getStats, getUsers, getUserById, updateUser, deleteUser,
  getAllBookings, getAllServices, updateBooking, updateSettings, deleteBooking,
} = require('../../controllers/adminController');

const req = (params = {}, body = {}, query = {}) => ({ params, body, query });
const res = () => {
  const r = {};
  r.status = jest.fn().mockReturnValue(r);
  r.json   = jest.fn().mockReturnValue(r);
  return r;
};

// ── getStats ──────────────────────────────────────────────────────────────────

describe('getStats', () => {
  test('returns platform-level statistics object', async () => {
    // Build thenable fluent mocks: each supports .select().eq() chain AND is directly awaitable
    const makeThen = (val) => (res, rej) => Promise.resolve(val).then(res, rej);
    const countMock = (count, extra = {}) => ({
      select: jest.fn().mockReturnThis(),
      eq:     jest.fn().mockReturnThis(),
      neq:    jest.fn().mockReturnThis(),
      order:  jest.fn().mockReturnThis(),
      range:  () => Promise.resolve({ count, data: null, error: null, ...extra }), // fetchAll
      then:   makeThen({ count, data: null, error: null, ...extra }),
    });
    supabaseAdmin.from
      .mockReturnValueOnce(countMock(0, { data: [], count: 0 }))       // bookings (queried first)
      .mockReturnValueOnce(countMock(10))                               // users (guests)
      .mockReturnValueOnce(countMock(5))                                // vendors (hosts)
      .mockReturnValueOnce(countMock(12))                               // services
      .mockReturnValueOnce(countMock(0, { data: [] }));                 // subscription_payments

    const r = res();
    await getStats(req(), r);
    const payload = r.json.mock.calls[0][0];
    expect(payload).toHaveProperty('users');
    expect(payload).toHaveProperty('vendors');
    expect(payload).toHaveProperty('bookings');
    expect(payload).toHaveProperty('revenue');
  });
});

// ── getUsers ──────────────────────────────────────────────────────────────────

describe('getUsers', () => {
  test('returns array of users', async () => {
    supabaseAdmin.from.mockReturnValue({
      select: jest.fn().mockReturnThis(),
      order:  jest.fn().mockReturnThis(),
      range:  jest.fn().mockResolvedValue({ data: [{ id: 'u1', name: 'Bob', role: 'guest' }], count: 1, error: null }),
      ilike:  jest.fn().mockReturnThis(),
      eq:     jest.fn().mockReturnThis(),
    });
    const r = res();
    await getUsers(req(), r);
    const payload = r.json.mock.calls[0][0];
    expect(Array.isArray(payload.users ?? payload)).toBe(true);
  });
});

// ── getUserById ───────────────────────────────────────────────────────────────

describe('getUserById', () => {
  test('returns 404 when user not found', async () => {
    supabaseAdmin.from.mockReturnValue({
      select: jest.fn().mockReturnThis(),
      eq:     jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({ data: null, error: { message: 'not found' } }),
    });
    const r = res();
    await getUserById(req({ id: '00000000-0000-0000-0000-000000000000' }), r);
    expect(r.status).toHaveBeenCalledWith(404);
  });
});

// ── updateUser ────────────────────────────────────────────────────────────────

describe('updateUser', () => {
  test('updates user fields and returns updated profile', async () => {
    const UPDATED = { id: 'u1', name: 'New Name', role: 'guest', is_verified: true };
    supabaseAdmin.from.mockReturnValue({
      update: jest.fn().mockReturnThis(),
      eq:     jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({ data: UPDATED, error: null }),
    });
    const r = res();
    await updateUser(req({ id: 'u1' }, { name: 'New Name', is_verified: true }), r);
    expect(r.json.mock.calls[0][0]).toMatchObject({ name: 'New Name' });
  });

  test('returns 500 on DB error', async () => {
    supabaseAdmin.from.mockReturnValue({
      update: jest.fn().mockReturnThis(),
      eq:     jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({ data: null, error: { message: 'DB err' } }),
    });
    const r = res();
    await updateUser(req({ id: 'u1' }, {}), r);
    expect(r.status).toHaveBeenCalledWith(500);
  });
});

describe('updateUser — sign-in email', () => {
  const NOW = { id: 'u1', name: 'Asha', role: 'host', is_verified: true, is_banned: false, email: 'Asha@old.com' };
  let writes; let authUpdate; let profileError;
  const SUPER = { permissions: ['*'] };
  const OPS = { permissions: require('../../lib/adminPermissions').ROLES.operations.permissions };
  const put = async (admin, body) => {
    const r = res();
    await updateUser({ ...req({ id: 'u1' }, body), admin }, r);
    await new Promise((ok) => { setImmediate(ok); });
    return r;
  };
  beforeEach(() => {
    jest.clearAllMocks();
    writes = []; profileError = null;
    authUpdate = jest.fn().mockResolvedValue({ error: null });
    supabaseAdmin.auth.admin.updateUserById = authUpdate;
    supabaseAdmin.from.mockImplementation(() => {
      let patch = null;
      const c = { select: jest.fn(() => c), eq: jest.fn(() => c), update: jest.fn((p) => { patch = p; writes.push(p); return c; }) };
      c.single = async () => (patch ? { data: profileError ? null : { ...NOW, ...patch }, error: profileError } : { data: NOW, error: null });
      return c;
    });
  });

  test('operations staff cannot change it, and nothing else in the request is saved', async () => {
    const r = await put(OPS, { name: 'New', email: 'me@mine.com' });
    expect(r.status).toHaveBeenCalledWith(403);
    expect(authUpdate).not.toHaveBeenCalled();
    expect(writes).toEqual([]);
  });

  test('operations staff can still edit the name: the form sends the same email back', async () => {
    const r = await put(OPS, { name: 'New', email: ' asha@OLD.com ' });
    expect(r.status).not.toHaveBeenCalled();
    expect(authUpdate).not.toHaveBeenCalled();
    expect(writes).toHaveLength(1);
    expect(writes[0]).toMatchObject({ name: 'New' });
    expect(writes[0]).not.toHaveProperty('email');
    expect(writes[0]).not.toHaveProperty('sessions_valid_after');
    expect(notifications.send).not.toHaveBeenCalled();
  });

  test('super admin changes it: sessions end, the old address is told, the audit log has both', async () => {
    const r = await put(SUPER, { email: 'New@Host.com' });
    expect(r.status).not.toHaveBeenCalled();
    // Supabase ends every session when the password changes, so the old holder is really out.
    expect(authUpdate).toHaveBeenCalledWith('u1', { email: 'new@host.com', password: expect.stringMatching(/^.{30,}$/) });
    expect(writes[0]).toMatchObject({ email: 'new@host.com', password_set: false, sessions_valid_after: expect.any(String) });
    expect(notifications.send).toHaveBeenCalledTimes(1);
    expect(notifications.send).toHaveBeenCalledWith(expect.objectContaining({
      event: 'SECURITY_EMAIL_CHANGED', data: expect.objectContaining({ email: 'Asha@old.com' }),
    }));
    expect(JSON.stringify(notifications.send.mock.calls)).not.toContain('new@host.com');
    expect(audit).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      before: expect.objectContaining({ email: 'Asha@old.com' }), after: expect.objectContaining({ email: 'new@host.com' }),
    }));
  });

  test.each(['', 'not-an-address', 'a@b'])('refuses %j', async (email) => {
    const r = await put(SUPER, { email });
    expect(r.status).toHaveBeenCalledWith(400);
    expect(authUpdate).not.toHaveBeenCalled();
    expect(writes).toEqual([]);
  });

  test('a refused sign-in change leaves the profile alone and tells nobody', async () => {
    authUpdate.mockResolvedValue({ error: { message: 'already registered' } });
    const r = await put(SUPER, { email: 'taken@host.com' });
    expect(r.status).toHaveBeenCalledWith(409);
    expect(writes).toEqual([]);
    expect(notifications.send).not.toHaveBeenCalled();
    expect(audit).not.toHaveBeenCalled();
  });

  test('when the profile cannot be saved, the sign-in email goes back', async () => {
    profileError = { message: 'down' };
    const r = await put(SUPER, { email: 'new@host.com' });
    expect(r.status).toHaveBeenCalledWith(500);
    expect(authUpdate).toHaveBeenLastCalledWith('u1', { email: 'Asha@old.com' });
    expect(notifications.send).not.toHaveBeenCalled();
  });

  test('a phone account has no mailbox to tell', async () => {
    NOW.email = 'p919876543210@users.meeticulous.app';
    await put(SUPER, { email: 'new@host.com' });
    NOW.email = 'Asha@old.com';
    expect(notifications.send).not.toHaveBeenCalled();
  });

  test('the audit log also keeps the earlier role and status', async () => {
    await put(OPS, { is_verified: false });
    expect(audit).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      before: expect.objectContaining({ role: 'host', is_verified: true, is_banned: false }),
    }));
  });
});

// ── deleteUser ────────────────────────────────────────────────────────────────

describe('deleteUser', () => {
  test('deletes user and returns success message', async () => {
    // deleteUser now (1) pre-reads the profile's image URLs, then (2) deletes
    // the row. Same fluent object serves both: select→eq→maybeSingle and
    // delete→eq. Storage purge runs after; stub the storage client so the
    // best-effort sweep is a no-op here.
    supabaseAdmin.from.mockReturnValue({
      select:      jest.fn().mockReturnThis(),
      delete:      jest.fn().mockReturnThis(),
      eq:          jest.fn().mockReturnThis(),
      in:          jest.fn().mockReturnThis(),
      not:         jest.fn().mockReturnThis(),
      maybeSingle: jest.fn().mockResolvedValue({ data: null, error: null }),
      then:        (resolve) => resolve({ count: 0, error: null }), // no sales
    });
    supabaseAdmin.storage = {
      from: jest.fn().mockReturnValue({
        list:   jest.fn().mockResolvedValue({ data: [], error: null }),
        remove: jest.fn().mockResolvedValue({ data: [], error: null }),
      }),
    };
    const r = res();
    await deleteUser(req({ id: 'u1' }), r);
    expect(r.json.mock.calls[0][0].message).toMatch(/deleted/i);
  });

  // Deleting the profile cascades to products, courses and their purchases, so a host
  // with sales is never deleted.
  const withSales = (purchases, coursePurchases = { count: 0, error: null }, members = { count: 0, error: null }) => {
    const deleted = [];
    supabaseAdmin.from.mockImplementation((table) => {
      const q = {
        select: () => q, eq: () => q, in: () => q, not: () => q,
        delete: () => { deleted.push(table); return q; },
        maybeSingle: () => Promise.resolve({ data: null, error: null }),
        then: (ok) => Promise.resolve(table === 'products' ? { data: [{ id: 'p1' }], error: null }
          : table === 'product_purchases' ? purchases
            : table === 'course_purchases' ? coursePurchases
            : table === 'community_membership_subscriptions' ? members : { data: [], error: null }).then(ok),
      };
      return q;
    });
    supabaseAdmin.storage = { from: jest.fn() };
    return deleted;
  };

  test('refuses with 409 and deletes nothing when products were sold', async () => {
    const deleted = withSales({ count: 1, error: null });
    const r = res();
    await deleteUser(req({ id: 'u1' }), r);
    expect(r.status).toHaveBeenCalledWith(409);
    expect(r.json).toHaveBeenCalledWith({
      message: 'People have bought products from this host. Close the host\'s public page instead, so buyers keep their downloads.',
    });
    expect(deleted).toEqual([]);
    expect(supabaseAdmin.storage.from).not.toHaveBeenCalled();
    expect(audit).not.toHaveBeenCalled();
  });

  test('refuses with 409 and deletes nothing when courses were sold', async () => {
    const deleted = withSales({ count: 0, error: null }, { count: 1, error: null });
    const r = res();
    await deleteUser(req({ id: 'u1' }), r);
    expect(r.status).toHaveBeenCalledWith(409);
    expect(r.json).toHaveBeenCalledWith({
      message: 'People have bought courses from this host. Close the host\'s public page instead, so buyers keep their access.',
    });
    expect(deleted).toEqual([]);
    expect(supabaseAdmin.storage.from).not.toHaveBeenCalled();
    expect(audit).not.toHaveBeenCalled();
  });

  test('refuses with 409 and deletes nothing when the host has active paid members', async () => {
    const none = { count: 0, error: null };
    const deleted = withSales(none, none, { count: 1, error: null });
    const r = res();
    await deleteUser(req({ id: 'u1' }), r);
    expect(r.status).toHaveBeenCalledWith(409);
    expect(r.json).toHaveBeenCalledWith({ message: 'This host has active paid members. Close the host\'s public page instead, so members keep their access.' });
    expect(deleted).toEqual([]);
    expect(supabaseAdmin.storage.from).not.toHaveBeenCalled();
    expect(audit).not.toHaveBeenCalled();
  });

  const down = { count: null, error: { message: 'down' } };
  test.each([
    ['product', [down]],
    ['course', [{ count: 0, error: null }, down]],
    ['membership', [{ count: 0, error: null }, { count: 0, error: null }, down]],
  ])('deletes nothing when the %s lookup fails', async (_kind, sales) => {
    const deleted = withSales(...sales);
    const quiet = jest.spyOn(console, 'error').mockImplementation(() => {});
    const r = res();
    await deleteUser(req({ id: 'u1' }), r);
    quiet.mockRestore();
    expect(r.status).toHaveBeenCalledWith(500);
    expect(deleted).toEqual([]);
    expect(supabaseAdmin.storage.from).not.toHaveBeenCalled();
  });
});

// ── getAllBookings ────────────────────────────────────────────────────────────

describe('getAllBookings', () => {
  test('returns bookings array', async () => {
    supabaseAdmin.from.mockReturnValue({
      select: jest.fn().mockReturnThis(),
      order:  jest.fn().mockReturnThis(),
      range:  jest.fn().mockResolvedValue({ data: [], count: 0, error: null }),
      eq:     jest.fn().mockReturnThis(),
    });
    const r = res();
    await getAllBookings(req(), r);
    const payload = r.json.mock.calls[0][0];
    expect(Array.isArray(payload.bookings ?? payload)).toBe(true);
  });
});

// ── getAllServices ─────────────────────────────────────────────────────────────

describe('getAllServices', () => {
  test('returns services array', async () => {
    supabaseAdmin.from.mockReturnValue({
      select: jest.fn().mockReturnThis(),
      order:  jest.fn().mockReturnThis(),
      limit:  jest.fn().mockResolvedValue({ data: [], error: null }),
    });
    const r = res();
    await getAllServices(req(), r);
    const payload = r.json.mock.calls[0][0];
    expect(Array.isArray(payload)).toBe(true);
  });
});

// ── updateBooking ─────────────────────────────────────────────────────────────

describe('updateBooking', () => {
  test('SECURITY: rejects payment_status="paid" with 400 and does NOT write to DB', async () => {
    // Set up a mock that lets us detect whether .update() was called
    const updateMock = jest.fn().mockReturnThis();
    supabaseAdmin.from.mockReturnValue({
      update: updateMock,
      eq:     jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({ data: {}, error: null }),
    });
    const r = res();
    await updateBooking(req({ id: 'b1' }, { payment_status: 'paid' }), r);
    expect(r.status).toHaveBeenCalledWith(400);
    expect(r.json.mock.calls[0][0].message).toMatch(/paid/i);
    // Supabase .update() must NOT have been called — no fabricated balance write
    expect(updateMock).not.toHaveBeenCalled();
  });

  test('allows status="completed" (no payment_status) and updates successfully', async () => {
    const UPDATED = { id: 'b1', status: 'completed', payment_status: 'pending' };
    supabaseAdmin.from.mockReturnValue({
      update: jest.fn().mockReturnThis(),
      eq:     jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({ data: UPDATED, error: null }),
    });
    const r = res();
    await updateBooking(req({ id: 'b1' }, { status: 'completed' }), r);
    expect(r.status).not.toHaveBeenCalled();
    expect(r.json.mock.calls[0][0]).toMatchObject({ status: 'completed' });
  });

  test('allows payment_status="refunded" (non-paid status) and updates successfully', async () => {
    const UPDATED = { id: 'b1', status: 'cancelled', payment_status: 'refunded' };
    supabaseAdmin.from.mockReturnValue({
      update: jest.fn().mockReturnThis(),
      eq:     jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({ data: UPDATED, error: null }),
    });
    const r = res();
    await updateBooking(req({ id: 'b1' }, { payment_status: 'refunded' }), r);
    expect(r.status).not.toHaveBeenCalled();
    expect(r.json.mock.calls[0][0]).toMatchObject({ payment_status: 'refunded' });
  });

  test('returns 500 on DB error', async () => {
    // F13: the status pre-read (confirmed) permits →completed; the UPDATE then errors.
    supabaseAdmin.from
      .mockReturnValueOnce({ select: jest.fn().mockReturnThis(), eq: jest.fn().mockReturnThis(), single: jest.fn().mockResolvedValue({ data: { status: 'confirmed' }, error: null }) })
      .mockReturnValueOnce({ update: jest.fn().mockReturnThis(), eq: jest.fn().mockReturnThis(), select: jest.fn().mockReturnThis(), single: jest.fn().mockResolvedValue({ data: null, error: { message: 'DB err' } }) });
    const r = res();
    await updateBooking(req({ id: 'b1' }, { status: 'completed' }), r);
    expect(r.status).toHaveBeenCalledWith(500);
  });

  // F13: illegal transitions are rejected, and a paid booking can't be hard-deleted.
  test('rejects an illegal status transition (cancelled → completed) with 409', async () => {
    supabaseAdmin.from.mockReturnValueOnce({
      select: jest.fn().mockReturnThis(), eq: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({ data: { status: 'cancelled' }, error: null }),
    });
    const r = res();
    await updateBooking(req({ id: 'b1' }, { status: 'completed' }), r);
    expect(r.status).toHaveBeenCalledWith(409);
    expect(r.json.mock.calls[0][0]).toMatchObject({ code: 'INVALID_TRANSITION' });
  });

  test('deleteBooking blocks a paid booking (financial record) with 409', async () => {
    supabaseAdmin.from.mockReturnValueOnce({
      select: jest.fn().mockReturnThis(), eq: jest.fn().mockReturnThis(),
      maybeSingle: jest.fn().mockResolvedValue({ data: { payment_status: 'paid' }, error: null }),
    });
    const r = res();
    await deleteBooking(req({ id: 'b1' }), r);
    expect(r.status).toHaveBeenCalledWith(409);
    expect(r.json.mock.calls[0][0]).toMatchObject({ code: 'PAID_BOOKING_DELETE_BLOCKED' });
  });

  test('deleteBooking allows an unpaid booking', async () => {
    supabaseAdmin.from
      .mockReturnValueOnce({ select: jest.fn().mockReturnThis(), eq: jest.fn().mockReturnThis(), maybeSingle: jest.fn().mockResolvedValue({ data: { payment_status: 'unpaid' }, error: null }) })
      .mockReturnValueOnce({ delete: jest.fn().mockReturnThis(), eq: jest.fn().mockResolvedValue({ error: null }) });
    const r = res();
    await deleteBooking(req({ id: 'b1' }), r);
    expect(r.json.mock.calls[0][0].message).toMatch(/deleted/i);
  });
});

// NOTE: cleanupUsers was removed in M0 (destructive mass-delete must not live on
// the admin API), so its tests were removed with it.

// ── getBookingPaymentEvents (F15) ───────────────────────────────────────────
const { getBookingPaymentEvents } = require('../../controllers/adminController');
describe('getBookingPaymentEvents', () => {
  test('maps a booking\'s webhook payment events (declined card is visible)', async () => {
    const row = {
      id: 'we1', event_type: 'payment.failed', received_at: '2026-09-02T10:00:00Z',
      payload: { payload: { payment: { entity: { id: 'pay_9', amount: 59000, method: 'card', status: 'failed', error_code: 'BAD_REQUEST_ERROR', error_description: 'card declined', notes: { booking_id: 'bk1' } } } } },
    };
    supabaseAdmin.from.mockReturnValueOnce({
      select: jest.fn().mockReturnThis(), eq: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(), limit: jest.fn().mockResolvedValue({ data: [row], error: null }),
    });
    const r = res();
    await getBookingPaymentEvents(req({ id: 'bk1' }), r);
    const out = r.json.mock.calls[0][0];
    expect(out[0]).toMatchObject({ event_type: 'payment.failed', payment_id: 'pay_9', amount: 590, error: 'card declined', status: 'failed' });
  });

  test('returns [] when the webhook_events table is absent (pre-v3.143)', async () => {
    supabaseAdmin.from.mockReturnValueOnce({
      select: jest.fn().mockReturnThis(), eq: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(), limit: jest.fn().mockResolvedValue({ data: null, error: { message: 'relation "webhook_events" does not exist' } }),
    });
    const r = res();
    await getBookingPaymentEvents(req({ id: 'bk1' }), r);
    expect(r.json).toHaveBeenCalledWith([]);
  });
});

// ── updateSettings (audit F12) ──────────────────────────────────────────────
describe('updateSettings', () => {
  test('records who changed which platform settings, with before → after', async () => {
    // Prior values for the keys being changed (from('platform_settings').select().in()).
    const priorChain = { select: jest.fn().mockReturnThis(), in: jest.fn().mockResolvedValue({ data: [{ key: 'platform_fee', value: '10' }], error: null }) };
    const upsertChain = { upsert: jest.fn().mockResolvedValue({ error: null }) };
    supabaseAdmin.from
      .mockImplementationOnce(() => priorChain)   // before-read
      .mockImplementationOnce(() => upsertChain);  // the write
    const r = res();
    await updateSettings(req({}, { platform_fee: 12 }), r);
    expect(upsertChain.upsert).toHaveBeenCalled();
    expect(audit).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      action: 'settings.update',
      before: { platform_fee: '10' },
      after: { platform_fee: 12 },
    }));
    expect(r.json).toHaveBeenCalledWith({ message: 'Settings updated' });
  });
});
