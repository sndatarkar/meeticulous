const { isPlainKey, namesOtherOwner, inOwnFolder, isKycKey } = require('../../utils/storageKey');

const ME = '11111111-2222-3333-4444-555555555555';
const OTHER = '99999999-8888-7777-6666-555555555555';

describe('isPlainKey', () => {
  test.each([
    `products/${ME}/1700000000000_ab12cd.pdf`, `${ME}/guide.pdf`, 'demo/guide.pdf', 'h1/a..b.pdf',
  ])('accepts %s', (key) => expect(isPlainKey(key)).toBe(true));

  test.each([
    '../kyc/x.pdf', 'products/../../kyc/x.pdf', `products/${ME}/..`, './x.pdf', '/x.pdf', 'a//b.pdf', 'a/b/',
    '%2e%2e/kyc/x.pdf', 'a%2F..%2Fb.pdf', 'a\\..\\b.pdf', 'x.pdf?download=1', 'x.pdf#a', 'a b.pdf', 'x.pdf\n', '', null, undefined, {},
  ])('refuses %j', (key) => expect(isPlainKey(key)).toBe(false));
});

test('namesOtherOwner spots an id that is not the owner, in any letter case', () => {
  expect(namesOtherOwner(`products/${OTHER}/a.pdf`, ME)).toBe(true);
  expect(namesOtherOwner(`products/${ME}/${OTHER}.pdf`, ME)).toBe(true);
  expect(namesOtherOwner(`products/${ME.toUpperCase()}/a.pdf`, ME)).toBe(false);
  expect(namesOtherOwner('demo/guide.pdf', ME)).toBe(false);
});

test('inOwnFolder takes both folder forms the platform has used, and nothing else', () => {
  expect(inOwnFolder(`products/${ME}/a.pdf`, ME)).toBe(true);
  expect(inOwnFolder(`${ME}/a.pdf`, ME)).toBe(true);
  expect(inOwnFolder(`products/${OTHER}/a.pdf`, ME)).toBe(false);
  expect(inOwnFolder('demo/guide.pdf', ME)).toBe(false);
  expect(inOwnFolder(`products/${ME}/../${OTHER}/a.pdf`, ME)).toBe(false);
  expect(inOwnFolder('undefined/a.pdf', undefined)).toBe(false);
});

test('isKycKey takes only what the KYC upload writes for that person', () => {
  expect(isKycKey(`${ME}/pan_1700000000000_ab12cd.pdf`, ME)).toBe(true);
  expect(isKycKey(`${ME}/selfie_1700000000000_ab12cd.jpg`, ME)).toBe(true);
  expect(isKycKey(`${ME}/../${OTHER}/pan_1700000000000_ab12cd.pdf`, ME)).toBe(false);
  expect(isKycKey(`${OTHER}/pan_1700000000000_ab12cd.pdf`, ME)).toBe(false);
  expect(isKycKey(`${ME}/notes.pdf`, ME)).toBe(false);
});
