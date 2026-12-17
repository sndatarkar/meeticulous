import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { retryWhenBusy } from '../../scripts/lib/retryWhenBusy.mjs';

// Ship 2026-12-17: the API answered 429 during the page build, and four real
// product and course pages were saved for crawlers as "not found".
const res = (status, headers = {}) => ({ status, headers: new Headers(headers) });
const run = async (...answers) => {
  const call = vi.fn();
  answers.forEach((a) => (a instanceof Error ? call.mockRejectedValueOnce(a) : call.mockResolvedValueOnce(a)));
  const sleep = vi.fn(async () => {});
  const out = await retryWhenBusy(call, { sleep }).then((r) => r.status, (e) => e.message);
  return { out, calls: call.mock.calls.length, waits: sleep.mock.calls.map(([ms]) => ms) };
};

describe('retryWhenBusy', () => {
  it('waits as long as the API asks, then tries again', async () => {
    expect(await run(res(429, { 'retry-after': '4' }), res(200))).toEqual({ out: 200, calls: 2, waits: [4000] });
    expect(await run(res(429, { 'ratelimit-reset': '7' }), res(200))).toEqual({ out: 200, calls: 2, waits: [7000] });
  });

  it('never waits longer than the page can, and has its own pace when not told', async () => {
    expect((await run(res(429, { 'retry-after': '60' }), res(200))).waits).toEqual([10000]);
    expect((await run(res(429), res(429), res(200))).waits).toEqual([1000, 3000]);
    expect((await run(res(429, { 'retry-after': 'soon' }), res(200))).waits).toEqual([1000]);
  });

  it('retries an overloaded API and a dropped connection', async () => {
    expect((await run(res(503), res(200))).out).toBe(200);
    expect((await run(new Error('ECONNRESET'), res(200))).out).toBe(200);
  });

  it('gives up after three tries and hands back the last answer', async () => {
    expect(await run(res(429), res(429), res(429))).toMatchObject({ out: 429, calls: 3 });
    expect(await run(new Error('a'), new Error('b'), new Error('c'))).toMatchObject({ out: 'c', calls: 3 });
  });

  it('takes a real answer at its word: a 404 or a 200 is not asked twice', async () => {
    expect((await run(res(404))).calls).toBe(1);
    expect((await run(res(200))).calls).toBe(1);
    expect((await run(res(500))).calls).toBe(1);
  });
});

describe('prerender.mjs', () => {
  // Nothing else here loads it, so a typo only showed up as a failed production deploy.
  it('parses', () => {
    expect(() => execFileSync(process.execPath, ['--check', path.resolve(__dirname, '../../scripts/prerender.mjs')], { stdio: 'pipe' })).not.toThrow();
  });

  const src = readFileSync(path.resolve(__dirname, '../../scripts/prerender.mjs'), 'utf8');
  it('never writes a page whose data the API refused to send', () => {
    const refused = src.indexOf('if (refused.size > 0)');
    expect(refused).toBeGreaterThan(-1);
    expect(refused).toBeLessThan(src.indexOf('writeFileSync(outPath, hoistSeoTags'));
    expect(src.slice(refused, refused + 500)).toMatch(/errorBake = true;[\s\S]*throw/);
  });
});
