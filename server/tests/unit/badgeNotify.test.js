const mockInApp = jest.fn();
const mockResolve = jest.fn();
const mockSend = jest.fn().mockResolvedValue({});
jest.mock('../../utils/inAppNotify', () => ({ inAppNotify: (a) => mockInApp(a), resolveInApp: (a) => mockResolve(a) }));
jest.mock('../../services/notificationEngine', () => ({ send: (a) => mockSend(a) }));
jest.mock('../../config/supabase', () => {
  const q = { select: () => q, in: () => Promise.resolve({ data: [{ id: 'h1', name: 'Asha K', email: 'a@x.in' }], error: null }) };
  return { supabaseAdmin: { from: () => q } };
});

const { notifyBadgeChanges, WARNED, EARNED, CLEARED } = require('../../services/badgeNotify');
const NI = { id: 'n', slug: 'needs-improvement', name: 'Needs Improvement' };
const GOOD = { id: 'g', slug: 'hundred-bookings-club', name: '100 Bookings Club' };

beforeEach(() => { mockInApp.mockClear(); mockResolve.mockClear(); mockSend.mockClear(); });

test('earned badge → in-app only, no email', async () => {
  await notifyBadgeChanges({ awarded: [{ vendorId: 'h1', badge: GOOD }] });
  expect(mockInApp).toHaveBeenCalledWith(expect.objectContaining({ userId: 'h1', type: EARNED, role: 'host' }));
  expect(mockSend).not.toHaveBeenCalled();
});

test('Needs Improvement → in-app warning + email', async () => {
  await notifyBadgeChanges({ awarded: [{ vendorId: 'h1', badge: NI }] });
  expect(mockInApp).toHaveBeenCalledWith(expect.objectContaining({ type: WARNED }));
  expect(mockSend).toHaveBeenCalledWith(expect.objectContaining({ event: WARNED, data: expect.objectContaining({ email: 'a@x.in', recipientUserId: 'h1' }) }));
});

test('Needs Improvement cleared → resolve warning + cleared note; other losses silent', async () => {
  await notifyBadgeChanges({ revoked: [{ vendorId: 'h1', badge: NI }, { vendorId: 'h1', badge: GOOD }] });
  expect(mockResolve).toHaveBeenCalledWith({ userId: 'h1', type: WARNED });
  expect(mockInApp).toHaveBeenCalledTimes(1);
  expect(mockInApp).toHaveBeenCalledWith(expect.objectContaining({ type: CLEARED }));
});
