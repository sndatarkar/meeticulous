import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { COMPETITORS } from '../data/competitors';

// Rival colours (design-system/tokens/rivals.css, mirrored in
// client/src/styles/rival-tokens.css): the other product's side of a /compare page.

const read = (p) => fs.readFileSync(path.resolve(__dirname, p), 'utf8');
const blocks = (css) => Object.fromEntries(
  [...css.matchAll(/\[data-rival="([a-z-]+)"\]\s*\{([^}]*)\}/g)].map(([, key, body]) => [
    key,
    Object.fromEntries([...body.matchAll(/--rival-([a-z-]+)\s*:\s*([^;]+);/g)].map(([, k, v]) => [k, v.trim()])),
  ]),
);
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((s) => (s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

const tokens = blocks(read('../../../design-system/tokens/rivals.css'));

describe('rival tokens', () => {
  it('client mirror matches the design-system source', () => {
    expect(Object.keys(tokens).length).toBeGreaterThan(0);
    expect(blocks(read('../styles/rival-tokens.css'))).toEqual(tokens);
  });

  it.each(Object.entries(tokens))('%s: brand colour matches competitors.js and text clears AA', (key, t) => {
    expect(t.accent).toBe(COMPETITORS[key].color);
    expect(ratio(t['on-ink'], t.ink)).toBeGreaterThanOrEqual(4.5);
    for (const ground of [t.tint, '#FFFFFF']) {
      expect(ratio(t.ink, ground)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t.muted, ground)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t.accent, ground)).toBeGreaterThanOrEqual(3);
    }
  });

  it('page look: mirror matches the source and text clears AA', () => {
    const look = (css) => css.match(/\[data-look="calendly"\]\s*\{([^}]*)\}/)[1].trim();
    const css = look(read('../../../design-system/tokens/rivals.css'));
    expect(look(read('../styles/rival-tokens.css'))).toBe(css);
    const t = (k) => css.match(new RegExp(`--look-${k}:([^;]+);`))[1];
    for (const ground of [t('page'), t('panel'), '#FFFFFF']) {
      expect(ratio(t('ink'), ground)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t('muted'), ground)).toBeGreaterThanOrEqual(4.5);
    }
    // Our own gradient is built from brand tokens only.
    expect(css.match(/--look-dusk:([^;]+);/)[1]).not.toMatch(/#[0-9A-F]{3}/i);
    // White copy sits on the first three (blue) stops of the sky.
    t('sky').match(/#[0-9A-F]{6}/g).slice(0, 3).forEach((stop) => expect(ratio('#FFFFFF', stop)).toBeGreaterThanOrEqual(4.5));
  });
});
