jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
const { supabaseAdmin } = require('../../config/supabase');
const { createProductRules, updateProductRules, validate } = require('../../middleware/validate');
const validateProductDetails = require('../../middleware/productDetails');

const product = {
  title: 'Starter kit', type: 'pdf', price: 0, short_description: 'Quick guide',
  long_description: '<p>Starter guide</p>', included_items: ['PDF'], faqs: [{question: 'Format?', answer: 'PDF'}],
  file_url: 'https://example.com/guide.pdf',
};

async function check(body, edit = false) {
  const req = { body, user: { id: 'host' }, params: { id: 'item' } };
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  const next = jest.fn();
  for (const rule of edit ? updateProductRules : createProductRules) await rule.run(req);
  validate(req, res, next);
  if (edit && next.mock.calls.length) await validateProductDetails(req, res, jest.fn());
  if (!res.status.mock.calls.length) return [];
  expect(res.status).toHaveBeenCalledWith(422);
  return res.json.mock.calls[0][0].errors.map(e => e.field);
}

test.each(Object.keys(product))('create requires %s', async field => {
  const body = { ...product };
  delete body[field];
  expect(await check(body)).toContain(field);
});

test.each([
  ['title', '  '], ['type', 'invalid'], ['price', ''], ['price', -1], ['price', 1.555], ['price', 0.12], ['price', '0.99'],
  ['short_description', '  '], ['long_description', '<p>&nbsp;<br></p>'],
  ['long_description', '<script>hidden</script>'], ['included_items', []], ['faqs', []], ['faqs', [{question: 'Format?', answer: ' '}]],
  ['included_items', ['  ']], ['file_url', ''], ['file_url', 'ftp://example.com/file'],
])('create and edit reject invalid %s (%j)', async (field, value) => {
  for (const edit of [false, true]) {
    expect((await check({ ...product, [field]: value }, edit)).length).toBeGreaterThan(0);
  }
});

test('free and paid products work without optional fields', async () => {
  expect(await check({ ...product })).toEqual([]);
  expect(await check({ ...product, price: 399.5 }, true)).toEqual([]);
  expect(await check({ ...product, price: 1 })).toEqual([]);
});

test('publishing checks the saved product, hiding an incomplete listing still works', async () => {
  const query = { select: jest.fn().mockReturnThis(), eq: jest.fn().mockReturnThis(),
    maybeSingle: jest.fn().mockResolvedValueOnce({ data: { ...product, included_items: [] } })
      .mockResolvedValueOnce({ data: product }) };
  supabaseAdmin.from.mockReturnValue(query);
  expect(await check({ is_active: true }, true)).toContain('included_items');
  expect(query.eq).toHaveBeenCalledWith('host_id', 'host');
  expect(await check({ is_active: true }, true)).toEqual([]);
  expect(await check({ is_active: false }, true)).toEqual([]);
  expect(query.maybeSingle).toHaveBeenCalledTimes(2);
});
