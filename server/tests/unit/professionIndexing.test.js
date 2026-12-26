/**
 * Which hosts keep a profession page out of Google: test accounts only. Our own team accounts
 * are "internal" in the admin counts since v3.291, and that must not change this list.
 */
let mockAsked;
let mockHasColumn;
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {
    from: () => ({
      select: () => ({
        eq: async (col) => {
          mockAsked.push(col);
          if (col === 'is_test_account' && !mockHasColumn) return { data: null, error: { code: '42703', message: 'column host_activation.is_test_account does not exist' } };
          return { data: [{ host_id: 'test-host' }], error: null };
        },
      }),
    }),
  },
}));
jest.mock('../../services/hostPage', () => ({ closedHosts: async () => ({ ids: new Set() }) }));

const { fetchInternalHostIds } = require('../../lib/professionIndexing');

beforeEach(() => { mockAsked = []; mockHasColumn = true; });

test('reads the test-account flag, not the wider internal one', async () => {
  expect([...(await fetchInternalHostIds())]).toEqual(['test-host']);
  expect(mockAsked).toEqual(['is_test_account']);
});

test('on a database without v3.291 the internal flag is still the test-account rule', async () => {
  mockHasColumn = false;
  expect([...(await fetchInternalHostIds())]).toEqual(['test-host']);
  expect(mockAsked).toEqual(['is_test_account', 'is_internal']);
});
