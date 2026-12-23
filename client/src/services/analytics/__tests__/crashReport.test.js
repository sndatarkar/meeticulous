import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { reportCrash } from '../crashReport';

beforeEach(() => { vi.stubEnv('VITE_ANALYTICS_DEBUG', 'true'); localStorage.clear(); global.fetch = vi.fn(async () => ({})); });
afterEach(() => { vi.unstubAllEnvs(); window.history.replaceState(null, '', '/'); });

it('sends the error and page pattern to our own server, whatever the cookie choice, with no cookies', () => {
  window.history.replaceState(null, '', '/dr-asha/pcos-consult?u=SECRET');
  reportCrash(new Error(`Boom at ${window.location.origin}/dr-asha/pcos-consult for a@b.com`), '\n at Page\n at App');
  const [url, opts] = fetch.mock.calls[0];
  expect(url).toBe('/api/analytics/crash');
  expect(opts.credentials).toBe('omit');
  expect(JSON.parse(opts.body)).toEqual({
    message: `Boom at ${window.location.origin}/:username/:slug for [email]`, stack: 'at Page | at App', path: '/:username/:slug', chunk: false,
  });
});
it('flags a failed chunk and keeps its file name', () => {
  reportCrash(new Error('Failed to fetch dynamically imported module: https://meeticulous.com/assets/Foo-abc.js?x=1'));
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({ chunk: true, message: expect.stringContaining('/assets/Foo-abc.js') });
});
it('never throws, and is silent off the live site', () => {
  global.fetch = vi.fn(() => { throw new Error('x'); });
  expect(() => reportCrash(null)).not.toThrow();
  vi.stubEnv('VITE_ANALYTICS_DEBUG', ''); global.fetch = vi.fn();
  reportCrash(new Error('x'));
  expect(fetch).not.toHaveBeenCalled();
});
