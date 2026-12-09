import { describe, test, expect } from 'vitest';
import { isNotFoundError, privateErrorCode } from '../fetchError';

// Only an HTTP 404 is a genuine "not found". Everything else is transient and
// must NOT be treated as gone (which would render the noindex ErrorPage over a
// live prerendered page).
describe('isNotFoundError', () => {
  test('true only for an HTTP 404', () => {
    expect(isNotFoundError({ response: { status: 404 } })).toBe(true);
  });

  test('false for transient / environmental failures', () => {
    expect(isNotFoundError({ response: { status: 500 } })).toBe(false); // server error
    expect(isNotFoundError({ response: { status: 429 } })).toBe(false); // edge rate-limit
    expect(isNotFoundError({ response: { status: 403 } })).toBe(false); // ip guard
    expect(isNotFoundError({ code: 'ECONNABORTED' })).toBe(false);      // timeout, no response
    expect(isNotFoundError({ message: 'Network Error' })).toBe(false);  // network, no response
  });

  test('false for null/undefined', () => {
    expect(isNotFoundError(null)).toBe(false);
    expect(isNotFoundError(undefined)).toBe(false);
  });
});

describe('privateErrorCode', () => {
  const err = (status, data = {}) => ({ response: { status, data } });

  test('404 and plain 403 map to their error pages', () => {
    expect(privateErrorCode(err(404))).toBe(404);
    expect(privateErrorCode(err(403))).toBe(403);
  });

  test('an upgrade-gated 403 is a plan prompt, not an error page', () => {
    expect(privateErrorCode(err(403, { upgrade_required: true }))).toBe(null);
  });

  test('transient failures keep the page retry state', () => {
    expect(privateErrorCode(err(500))).toBe(null);
    expect(privateErrorCode({ message: 'Network Error' })).toBe(null);
    expect(privateErrorCode(undefined)).toBe(null);
  });
});
