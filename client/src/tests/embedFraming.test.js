// Website widget framing guard. Only /embed/* may be framed by other sites; every
// other page stays same-origin. Two headers decide it and BOTH must agree:
// X-Frame-Options and CSP frame-ancestors (a missed `frame-ancestors 'self'` once
// shipped and kept the widget blocked even after X-Frame-Options was lifted).
import fs from 'fs';
import path from 'path';

const vercel = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../vercel.json'), 'utf8'));

// The header sources used here are plain regex-style patterns (no :params).
const headersFor = (url) =>
  vercel.headers
    .filter((h) => !h.source.includes(':') && new RegExp(`^${h.source}$`).test(url))
    .flatMap((h) => h.headers);

const get = (url, key) => headersFor(url).filter((h) => h.key === key).map((h) => h.value);

describe('vercel.json framing headers', () => {
  it.each(['/embed/tithi', '/embed/tithi/creator-strategy-session'])('%s can be framed by any site', (url) => {
    expect(get(url, 'X-Frame-Options')).toEqual([]);
    const csp = get(url, 'Content-Security-Policy');
    expect(csp).toHaveLength(1);
    expect(csp[0]).toMatch(/frame-ancestors \*/);
  });

  it.each(['/', '/pricing', '/tithi', '/dashboard', '/embedded-thing'])('%s stays same-origin', (url) => {
    expect(get(url, 'X-Frame-Options')).toEqual(['SAMEORIGIN']);
    const csp = get(url, 'Content-Security-Policy');
    expect(csp).toHaveLength(1);
    expect(csp[0]).toMatch(/frame-ancestors 'self'/);
  });

  // Grow > Your page shows the host's real page in an iframe (/<username>?preview=1).
  // frame-ancestors says who may frame us; frame-src says what we may frame, so
  // without 'self' there the browser blocks our own live preview.
  it('the dashboard may frame our own pages (live preview)', () => {
    const [csp] = get('/dashboard/grow/page', 'Content-Security-Policy');
    expect(csp).toMatch(/frame-src 'self' /);
  });

  it('the embed CSP is the site CSP with only frame-ancestors changed', () => {
    const [site] = get('/pricing', 'Content-Security-Policy');
    const [embed] = get('/embed/tithi', 'Content-Security-Policy');
    expect(embed).toBe(site.replace("frame-ancestors 'self'", 'frame-ancestors *'));
  });
});

// Product files upload from the browser straight to R2.
test('every policy that lets the page reach Supabase also lets it reach R2', () => {
  const policies = vercel.headers.flatMap((h) => h.headers)
    .filter((h) => h.key === 'Content-Security-Policy')
    .map((h) => h.value.match(/connect-src [^;]*/)?.[0])
    .filter((src) => src?.includes('https://*.supabase.co'));
  expect(policies.length).toBeGreaterThan(0);
  for (const src of policies) expect(src).toContain('https://*.r2.cloudflarestorage.com');
});
