import { describe, it, expect, vi, afterEach } from 'vitest';
import middleware from '../../middleware.js';

const SHELL = '<!doctype html><html><body><div id="root"></div></body></html>';
const human = (path) => new Request(`https://meeticulous.com${path}`, { headers: { 'user-agent': 'Mozilla/5.0 Chrome/130' } });

afterEach(() => vi.unstubAllGlobals());

describe('edge profile 404', () => {
  it('serves the SPA shell with a real 404 + noindex, so the app draws the branded error page', async () => {
    const fetchMock = vi.fn(async (u) => (String(u).endsWith('/spa-shell.html')
      ? new Response(SHELL, { status: 200 })
      : new Response('', { status: 404 })));
    vi.stubGlobal('fetch', fetchMock);
    const res = await middleware(human('/nobodyhere'));
    expect(res.status).toBe(404);
    expect(res.headers.get('x-robots-tag')).toBe('noindex');
    expect(await res.text()).toBe(SHELL);
    expect(String(fetchMock.mock.calls[1][0])).toBe('https://meeticulous.com/spa-shell.html');
  });

  it('fails open to the SPA when the shell cannot be fetched', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 404 })));
    const res = await middleware(human('/nobodyhere'));
    expect(res?.status).not.toBe(404);
  });
});

describe('edge username resolver origin', () => {
  it('fetches the resolver via the request origin, not the Render origin', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ found: true, current: 'jane' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await middleware(human('/jane'));
    expect(String(fetchMock.mock.calls[0][0])).toBe('https://meeticulous.com/api/username/resolve/jane');
  });
});
