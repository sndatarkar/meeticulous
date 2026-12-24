// GET /api/admin/kyc/:id signs stored document keys: only plain file paths, never "..".
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn(), storage: { from: jest.fn() } } }));
const { supabaseAdmin } = require('../../config/supabase');
const { getKyc } = require('../../controllers/kycAdminController');

test('signs a plain key and leaves out one with parent-folder steps', async () => {
  const row = { id: 'k1', user_id: 'u1', status: 'pending', selfie_url: 'u1/selfie_1.jpg', pan_doc_url: 'u1/../u2/pan_1.jpg' };
  const c = { select: () => c, eq: () => c, maybeSingle: async () => ({ data: row, error: null }) };
  supabaseAdmin.from.mockReturnValue(c);
  const createSignedUrl = jest.fn(async (key) => ({ data: { signedUrl: `https://signed/${key}` } }));
  supabaseAdmin.storage.from.mockReturnValue({ createSignedUrl });
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() };
  await getKyc({ params: { id: 'k1' }, admin: {} }, res);
  expect(createSignedUrl.mock.calls.map(([key]) => key)).toEqual(['u1/selfie_1.jpg']);
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ selfie_url: 'https://signed/u1/selfie_1.jpg', pan_doc_url: null }));
});
