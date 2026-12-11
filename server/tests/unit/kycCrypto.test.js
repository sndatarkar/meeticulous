'use strict';
// Key rotation: setting a dedicated KYC_ENCRYPTION_KEY must not orphan rows
// written under the SUPER_ADMIN_JWT_SECRET fallback.
const load = (env) => {
  let mod;
  jest.isolateModules(() => {
    const saved = { ...process.env };
    delete process.env.KYC_ENCRYPTION_KEY;
    delete process.env.SUPER_ADMIN_JWT_SECRET;
    Object.assign(process.env, env);
    mod = require('../../utils/kycCrypto');
    process.env = saved;
  });
  return mod;
};

test('round-trips under the active key', () => {
  const k = load({ KYC_ENCRYPTION_KEY: 'dedicated-key', SUPER_ADMIN_JWT_SECRET: 'admin-secret' });
  expect(k.decrypt(k.encrypt('ABCDE1234F'))).toBe('ABCDE1234F');
});

test('reads a row written under the admin-secret fallback after a dedicated key is set', () => {
  const before = load({ SUPER_ADMIN_JWT_SECRET: 'admin-secret' });
  const blob = before.encrypt('ABCDE1234F');
  const after = load({ KYC_ENCRYPTION_KEY: 'dedicated-key', SUPER_ADMIN_JWT_SECRET: 'admin-secret' });
  expect(after.decrypt(blob)).toBe('ABCDE1234F');
  expect(after.maskPan(blob)).toBe('XXXXXX234F');
});

test('new writes use the dedicated key, not the fallback', () => {
  const after = load({ KYC_ENCRYPTION_KEY: 'dedicated-key', SUPER_ADMIN_JWT_SECRET: 'admin-secret' });
  const blob = after.encrypt('ABCDE1234F');
  const fallbackOnly = load({ SUPER_ADMIN_JWT_SECRET: 'admin-secret' });
  expect(fallbackOnly.decrypt(blob)).toBeNull();
});

test('a blob under an unknown key still reads as null', () => {
  const other = load({ KYC_ENCRYPTION_KEY: 'someone-else' });
  const k = load({ KYC_ENCRYPTION_KEY: 'dedicated-key', SUPER_ADMIN_JWT_SECRET: 'admin-secret' });
  expect(k.decrypt(other.encrypt('x'))).toBeNull();
  expect(k.decrypt('garbage')).toBeNull();
});
