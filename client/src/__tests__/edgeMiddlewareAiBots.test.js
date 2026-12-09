import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import middleware, { AI_BOT_RE } from '../../middleware.js';

// Audit S-6: AI crawlers get the same baked page Googlebot gets; the meta-shell only
// when the route isn't baked. Social scrapers keep the shell.
const GPTBOT = 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.1; +https://openai.com/gptbot)';
const CLAUDEBOT = 'Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)';
const req = (path, ua) => new Request(`https://meeticulous.com${path}`, { headers: { 'user-agent': ua } });
const calls = (m, part) => m.mock.calls.map(([u]) => String(u)).filter((u) => u.includes(part));

let baked;
let fetchMock;
beforeEach(() => {
  baked = true;
  fetchMock = vi.fn(async (url) => {
    const u = String(url);
    if (u.includes('/prerender/')) return new Response('<html>shell</html>', { status: 200 });
    if (u.endsWith('/index.html')) {
      return new Response(baked ? '<div id="root"><main>baked</main></div>' : '<div id="root"></div>', { status: 200 });
    }
    const m = u.match(/\/api\/username\/resolve\/([^/?]+)/);
    if (m) return new Response(JSON.stringify({ found: true, current: decodeURIComponent(m[1]) }), { status: 200 });
    return new Response('{}', { status: 200 });
  });
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe('edge: AI crawlers on host/service URLs', () => {
  it('matches every agent in the robots.txt AI group (one list, two files)', () => {
    const robots = readFileSync(resolve(__dirname, '../../public/robots.txt'), 'utf8');
    const group = robots.split('# AI crawlers')[1];
    const agents = [...group.matchAll(/^User-agent:\s*(\S+)/gm)].map((m) => m[1]);
    expect(agents.length).toBeGreaterThan(5);
    for (const a of agents) expect(AI_BOT_RE.test(`Mozilla/5.0 (compatible; ${a}/1.0)`), a).toBe(true);
    expect(AI_BOT_RE.test('facebookexternalhit/1.1')).toBe(false);
    expect(AI_BOT_RE.test('Mozilla/5.0 (compatible; Googlebot/2.1)')).toBe(false);
  });

  it('GPTBot on a baked profile falls through to the baked page (no shell)', async () => {
    const res = await middleware(req('/sndatarkar', GPTBOT));
    expect(calls(fetchMock, '/prerender/')).toHaveLength(0);
    expect(calls(fetchMock, '/sndatarkar/index.html')).toHaveLength(1);
    expect(res).toBeUndefined();
  });

  it('ClaudeBot on a baked service page falls through too', async () => {
    const res = await middleware(req('/sndatarkar/seo-consultation', CLAUDEBOT));
    expect(calls(fetchMock, '/prerender/')).toHaveLength(0);
    expect(res).toBeUndefined();
  });

  it('an unbaked host still gets the server meta-shell', async () => {
    baked = false;
    const res = await middleware(req('/newhost', GPTBOT));
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('shell');
  });

  it('baked catalog item: AI bot gets the baked page, social bot keeps the shell', async () => {
    expect(await middleware(req('/jane/courses/ux-101', GPTBOT))).toBeUndefined();
    const social = await middleware(req('/jane/courses/ux-101', 'facebookexternalhit/1.1'));
    expect(await social.text()).toContain('shell');
  });

  it('social scrapers never probe for the baked file', async () => {
    await middleware(req('/sndatarkar', 'Twitterbot/1.0'));
    expect(calls(fetchMock, '/index.html')).toHaveLength(0);
    expect(calls(fetchMock, '/prerender/')).toHaveLength(1);
  });
});
