// Host URLs of two segments (/:username/:slug and the tabs) and item pages of three are baked
// at build time: the edge asks the username resolver so a page that has gone since is not served from the bake.
import { describe, it, expect, vi, afterEach } from 'vitest';
import middleware from '../../middleware.js';

const SHELL = '<!doctype html><html><head><title>M</title></head><body><div id="root"></div></body></html>';
const AGENTS = {
  person: 'Mozilla/5.0 Chrome/130',
  'social bot': 'facebookexternalhit/1.1',
  Googlebot: 'Mozilla/5.0 (compatible; Googlebot/2.1)',
  'AI bot': 'GPTBot/1.0',
};
const req = (path, who = 'person') => new Request(`https://meeticulous.com${path}`, { headers: { 'user-agent': AGENTS[who] } });
const stub = (resolve) => {
  const mock = vi.fn(async (u) => {
    const url = String(u);
    if (url.includes('/api/username/resolve/')) return resolve();
    if (url.endsWith('/spa-shell.html')) return new Response(SHELL, { status: 200 });
    return new Response('<html>page</html>', { status: 200 });
  });
  vi.stubGlobal('fetch', mock);
  return mock;
};
const closedHost = () => new Response('', { status: 404 });
const openHost = () => new Response(JSON.stringify({ found: true, current: 'jane' }), { status: 200 });
const resolved = (mock) => mock.mock.calls.filter(([u]) => String(u).includes('/resolve/'));

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

const MARKED = SHELL.replace('<head>', '<head><meta name="mt-host-gone" content="jane">');

describe('URLs of a closed host', () => {
  it.each(Object.keys(AGENTS))('answers %s with a real 404 + noindex', async (who) => {
    for (const path of ['/jane/call', '/jane/products', '/jane/courses', '/jane/membership']) {
      stub(closedHost);
      const res = await middleware(req(path, who));
      expect(res.status).toBe(404);
      expect(res.headers.get('x-robots-tag')).toBe('noindex');
      expect(await res.text()).toBe(MARKED);
    }
  });

  // The shell still boots the app, so a buyer's link opens; only the baked page is not served.
  it.each(['/jane', '/jane/products/kit', '/jane/products/kit?dl=tok', '/jane/courses/ux', '/jane/membership/gold'])('%s: a person gets the shell, not the baked page', async (path) => {
    stub(closedHost);
    const res = await middleware(req(path));
    expect(res.status).toBe(404);
    expect(await res.text()).toBe(MARKED);
  });

  it('a name that is not plain never reaches the page', async () => {
    stub(closedHost);
    const res = await middleware(req('/%22%3E%3Cscript%3E'));
    expect(await res.text()).toBe(SHELL);
  });
});

describe('everything else is served as before', () => {
  it.each(['person', 'Googlebot'])('open host: %s continues to the page', async (who) => {
    stub(openHost);
    expect(await middleware(req('/jane/call', who))).toBeUndefined();
  });

  it('a resolver error serves the page', async () => {
    stub(() => new Response('', { status: 500 }));
    expect(await middleware(req('/jane/call'))).toBeUndefined();
    stub(() => { throw new Error('network'); });
    expect(await middleware(req('/jane/call'))).toBeUndefined();
  });

  it('a slow resolver is dropped after a second and the page is served', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn((u, o) => new Promise((_, reject) => {
      o.signal.addEventListener('abort', () => reject(new Error('aborted')));
    })));
    const pending = middleware(req('/jane/call'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(await pending).toBeUndefined();
  });

  it.each(['/blog/a-post', '/for/yoga', '/tools/gst', '/user/courses'])('reserved %s makes no resolver call', async (path) => {
    const mock = stub(closedHost);
    await middleware(req(path));
    expect(resolved(mock)).toHaveLength(0);
  });

  it.each(['/jane/courses/ux/enrolled', '/jane/products/kit/checkout', '/jane/booking/call'])('%s is not baked: no resolver call', async (path) => {
    const mock = stub(closedHost);
    expect(await middleware(req(path))).toBeUndefined();
    expect(resolved(mock)).toHaveLength(0);
  });
});
