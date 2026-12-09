import { describe, test, expect } from 'vitest';
import { errorMessage } from '../toastError';
import { BY_CODE, BY_STATUS, NETWORK_MESSAGE, GENERIC_MESSAGE } from '../../config/messageCatalog';

const res = (status, data = {}) => ({ isAxiosError: true, response: { status, data } });

describe('errorMessage', () => {
  test('no response → connection message', () => {
    expect(errorMessage({ isAxiosError: true, request: {} }, 'x')).toBe(NETWORK_MESSAGE);
    expect(errorMessage({ message: 'Network Error' }, 'x')).toBe(NETWORK_MESSAGE);
  });

  test('known code beats the server message', () => {
    expect(errorMessage(res(400, { code: 'BILLING_STATE_REQUIRED', message: 'billing_state missing' }), 'x'))
      .toBe(BY_CODE.BILLING_STATE_REQUIRED);
  });

  test('4xx shows the server message', () => {
    expect(errorMessage(res(409, { message: 'That slot was just taken' }), 'x')).toBe('That slot was just taken');
  });

  test('5xx never shows server text; uses the screen fallback', () => {
    expect(errorMessage(res(500, { message: 'relation "x" does not exist' }), 'Could not save')).toBe('Could not save');
    expect(errorMessage(res(503), undefined)).toBe(GENERIC_MESSAGE);
  });

  test('4xx without a message → status wording', () => {
    expect(errorMessage(res(429), 'x')).toBe(BY_STATUS[429]);
    expect(errorMessage(res(418), 'Could not save')).toBe('Could not save');
  });

  test('non-API errors fall back', () => {
    expect(errorMessage(undefined, 'Could not copy')).toBe('Could not copy');
    expect(errorMessage(new Error('boom'))).toBe(GENERIC_MESSAGE);
  });
});
