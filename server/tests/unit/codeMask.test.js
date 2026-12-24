// One-time codes must not be readable in any log that staff can open.
const { MASK, isCodeEvent, maskCodes, hideLoggedCode } = require('../../utils/codeMask');

test('knows the messages that carry a code', () => {
  for (const e of ['BOOKING_OTP', 'WHATSAPP_VERIFY_OTP', 'PASSWORD_RESET']) expect(isCodeEvent(e)).toBe(true);
  expect(isCodeEvent('BOOKING_CONFIRMED_CUSTOMER')).toBe(false);
  expect(isCodeEvent(undefined)).toBe(false);
});

test('maskCodes replaces the code anywhere in a value and keeps the rest', () => {
  expect(maskCodes({ a: ['482913', 'x'], b: { c: 'code 482913 sent' }, n: 7 }, ['482913']))
    .toEqual({ a: [MASK, 'x'], b: { c: `code ${MASK} sent` }, n: 7 });
  expect(maskCodes('failed for 482913', ['482913', '', null])).toBe(`failed for ${MASK}`);
  expect(maskCodes(null, ['482913'])).toBeNull();
  expect(maskCodes({ a: 'x' }, [])).toEqual({ a: 'x' });
});

describe('hideLoggedCode covers rows written before codes were masked', () => {
  // Business email codes hold letters too, and staff can move the code in the subject.
  test.each(['Your code: 482913', 'Your code: A7K 9Q2', '482913 is your code'])('email: %s', (subject) => {
    const row = hideLoggedCode({ id: 'e1', event_key: 'BOOKING_OTP', subject, html: '<p>482913</p>', status: 'sent' });
    expect(row).toEqual({ id: 'e1', event_key: 'BOOKING_OTP', subject: 'Code hidden', html: null, status: 'sent' });
  });

  test('a subject that was masked when it was written is shown', () => {
    expect(hideLoggedCode({ event_key: 'BOOKING_OTP', subject: `Your code: ${MASK}` }).subject).toBe(`Your code: ${MASK}`);
  });

  test('WhatsApp', () => {
    const row = hideLoggedCode({ event_key: 'WHATSAPP_VERIFY_OTP', payload: { campaignName: 'otp', templateParams: ['482913'], buttonParams: ['482913'] } });
    expect(row.payload).toEqual({ campaignName: 'otp', templateParams: [MASK], buttonParams: [MASK] });
  });

  test('other messages are left exactly as they are', () => {
    const row = { event_key: 'BOOKING_CONFIRMED_CUSTOMER', subject: 'Invoice 2026001', html: '<p>1</p>', payload: { templateParams: ['2026'] } };
    expect(hideLoggedCode(row)).toBe(row);
    expect(hideLoggedCode(null)).toBeNull();
  });
});
