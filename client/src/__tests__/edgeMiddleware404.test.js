import { describe, it, expect, vi } from 'vitest';
import { renderProfile404Html } from '../../middleware.js';

describe('edge profile-404 HTML', () => {
  it('is branded, noindex, carries no external art + new copy', () => {
    const html = renderProfile404Html('coolhost');
    expect(html).toContain('name="robots"');
    expect(html).toContain('noindex');
    expect(html).not.toContain('<img');
    expect(html).toContain('No host at this address');
    expect(html).toContain('/coolhost');
    expect(html).toContain('/explore');
  });
  it('sanitizes the slug (no raw angle brackets injected)', () => {
    const html = renderProfile404Html('<script>x');
    expect(html).not.toContain('<script>x');
  });
});

describe('edge username resolver origin', () => {
  it('fetches the resolver via the request origin, not the Render origin', async () => {
    const { default: middleware } = await import('../../middleware.js');
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ found: true, current: 'jane' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await middleware(new Request('https://meeticulous.com/jane', { headers: { 'user-agent': 'Mozilla/5.0 Chrome/130' } }));
    vi.unstubAllGlobals();
    expect(String(fetchMock.mock.calls[0][0])).toBe('https://meeticulous.com/api/username/resolve/jane');
  });
});
