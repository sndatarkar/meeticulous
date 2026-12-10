import { describe, test, expect } from 'vitest';
import { hoistSeoTags } from '../../scripts/lib/hoistSeoTags.mjs';

describe('hoistSeoTags', () => {
  test('moves canonical + JSON-LD ahead of the first <style>', () => {
    const html = '<html><head><title>t</title><style>a{}</style><link rel="canonical" href="https://x/y"><script type="application/ld+json">{"a":1}</script><style>b{}</style></head><body></body></html>';
    const out = hoistSeoTags(html);
    expect(out.indexOf('rel="canonical"')).toBeLessThan(out.indexOf('<style'));
    expect(out.indexOf('application/ld+json')).toBeLessThan(out.indexOf('<style'));
    expect(out.match(/<style/g)).toHaveLength(2);
    expect(out.match(/canonical/g)).toHaveLength(1);
  });
  test('no-op when already first or no style', () => {
    const a = '<head><link rel="canonical" href="x"><style>a{}</style></head>';
    expect(hoistSeoTags(a)).toBe(a);
    const b = '<head><title>t</title></head>';
    expect(hoistSeoTags(b)).toBe(b);
  });
});
