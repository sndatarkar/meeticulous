/**
 * claimProvenEmail: the first time a person proves the email of an account, a
 * password that was set before (by whoever) and every open session stop working.
 */
const mockAdmin = { getUserById: jest.fn(), updateUserById: jest.fn() };
const mockUpdate = jest.fn();
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {
    auth: { admin: { getUserById: (...a) => mockAdmin.getUserById(...a), updateUserById: (...a) => mockAdmin.updateUserById(...a) } },
    from: jest.fn(() => ({ update: (p) => ({ eq: (k, v) => mockUpdate(p, k, v) }) })),
  },
}));
const { claimProvenEmail } = require('../../utils/provenEmail');

const user = (over = {}) => ({ data: { user: { id: 'u1', email: 'A@b.com', app_metadata: { provider: 'email' }, identities: [{ provider: 'email' }], ...over } }, error: null });

beforeEach(() => {
  jest.clearAllMocks();
  mockAdmin.getUserById.mockResolvedValue(user());
  mockAdmin.updateUserById.mockResolvedValue({ error: null });
  mockUpdate.mockResolvedValue({ error: null });
});

test('first proof: new unknown password, all sessions ended, account marked', async () => {
  const before = Date.now();
  expect(await claimProvenEmail('u1')).toBe(true);
  const [id, patch] = mockAdmin.updateUserById.mock.calls[0];
  expect(id).toBe('u1');
  expect(patch.password.length).toBeGreaterThan(30);
  expect(patch.app_metadata).toEqual({ email_proven: 'a@b.com' });
  const [row, key, value] = mockUpdate.mock.calls[0];
  expect([key, value]).toEqual(['id', 'u1']);
  expect(row.password_set).toBe(false);
  // A little in the past, so the session made right after this one stays valid.
  const cut = new Date(row.sessions_valid_after).getTime();
  expect(cut).toBeLessThan(before - 1000);
  expect(cut).toBeGreaterThan(before - 60 * 1000);
});

test('two accounts never get the same password', async () => {
  await claimProvenEmail('u1');
  await claimProvenEmail('u1');
  expect(mockAdmin.updateUserById.mock.calls[0][1].password).not.toBe(mockAdmin.updateUserById.mock.calls[1][1].password);
});

test('already proven: nothing changes', async () => {
  mockAdmin.getUserById.mockResolvedValue(user({ app_metadata: { email_proven: 'a@b.com' } }));
  expect(await claimProvenEmail('u1')).toBe(false);
  expect(mockAdmin.updateUserById).not.toHaveBeenCalled();
  expect(mockUpdate).not.toHaveBeenCalled();
});

test('proof of an old address does not count for a new one', async () => {
  mockAdmin.getUserById.mockResolvedValue(user({ email: 'new@b.com', app_metadata: { email_proven: 'a@b.com' } }));
  expect(await claimProvenEmail('u1')).toBe(true);
  expect(mockAdmin.updateUserById.mock.calls[0][1].app_metadata).toEqual({ email_proven: 'new@b.com' });
});

test('an account without a password login is only marked, its session stays', async () => {
  mockAdmin.getUserById.mockResolvedValue(user({ identities: [{ provider: 'linkedin_oidc' }] }));
  expect(await claimProvenEmail('u1')).toBe(false);
  expect(mockAdmin.updateUserById).toHaveBeenCalledWith('u1', { app_metadata: { email_proven: 'a@b.com' } });
  expect(mockUpdate).not.toHaveBeenCalled();
});

test.each([
  ['the account cannot be read', () => mockAdmin.getUserById.mockResolvedValue({ data: { user: null }, error: { message: 'down' } })],
  ['the password cannot be changed', () => mockAdmin.updateUserById.mockResolvedValue({ error: { message: 'down' } })],
  ['the sessions cannot be ended', () => mockUpdate.mockResolvedValue({ error: { message: 'down' } })],
])('throws when %s, so no caller signs anyone in', async (_n, arrange) => {
  arrange();
  await expect(claimProvenEmail('u1')).rejects.toBeTruthy();
});
