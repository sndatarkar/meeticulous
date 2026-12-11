import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { PASS_FAMILIES, passKey } from '../utils/passStyles';

// Member pass colourways (design-system/tokens/pass.css, mirrored in
// client/src/styles/pass-tokens.css). Every text pair must clear WCAG AA
// 4.5:1 and the official ee mark must clear 3:1 on its badge, because the
// passes use hues outside Loop & Slot and contrast is easy to lose.

const read = (p) => fs.readFileSync(path.resolve(__dirname, p), 'utf8');
const SOURCE = read('../../../design-system/tokens/pass.css');
const MIRROR = read('../styles/pass-tokens.css');

const blocks = (css) => Object.fromEntries(
  [...css.matchAll(/\[data-pass="([a-z-]+)"\]\s*\{([^}]*)\}/g)].map(([, key, body]) => [
    key,
    Object.fromEntries([...body.matchAll(/--pass-([a-z0-9-]+)\s*:\s*([^;]+);/g)].map(([, k, v]) => [k, v.trim()])),
  ]),
);

const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lum = (hex) => {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};
const EE = { 'var(--pass-ee-ink)': '#2B0A14', 'var(--pass-ee-white)': '#FFFFFF' };

const tokens = blocks(SOURCE);
const ALL_KEYS = PASS_FAMILIES.flatMap((f) => f.colourways.map((c) => passKey(f.id, c)));

describe('member pass tokens', () => {
  it('defines exactly the colourways the app offers', () => {
    expect(Object.keys(tokens).sort()).toEqual([...ALL_KEYS].sort());
  });

  it('client mirror matches the design-system source', () => {
    expect(blocks(MIRROR)).toEqual(tokens);
  });

  const PAIRS = [
    ['fg', 'bg'], ['sub', 'bg'], ['pill-fg', 'pill-bg'], ['av-fg', 'av-bg'],
    ['det-fg', 'det-bg'], ['strip-fg', 'strip-bg'],
    ['slot-filled-fg', 'slot-filled'], ['slot-open-fg', 'slot-open'],
    ['buy-fg', 'buy-bg'], ['cta-fg', 'cta-bg'],
  ];

  it.each(ALL_KEYS)('%s: every text pair is at least 4.5:1', (key) => {
    const t = tokens[key];
    const fails = [];
    for (const [fg, bg] of PAIRS) {
      if (!t[fg] || !t[bg]) continue;
      const r = ratio(t[fg], t[bg]);
      if (r < 4.5) fails.push(`${fg} on ${bg}: ${r.toFixed(2)}`);
    }
    // The price sits on its own chip, or straight on the card when the chip is transparent.
    // Groovy Pop sets its host, price and footer text on a solid dock panel.
    if (t['dock-bg']) {
      for (const fg of ['fg', 'sub']) {
        const r = ratio(t[fg], t['dock-bg']);
        if (r < 4.5) fails.push(`${fg} on dock-bg: ${r.toFixed(2)}`);
      }
    }
    const priceBg = t['price-bg'] === 'transparent' ? (t['dock-bg'] || t.bg) : t['price-bg'];
    const pr = ratio(t['price-fg'], priceBg);
    if (pr < 4.5) fails.push(`price: ${pr.toFixed(2)}`);
    expect(fails).toEqual([]);
  });

  it.each(ALL_KEYS)('%s: the Subscribe button stands out on the price card (3:1)', (key) => {
    const t = tokens[key];
    expect(ratio(t['cta-bg'], t['buy-bg'])).toBeGreaterThanOrEqual(3);
  });

  it.each(ALL_KEYS)('%s: the price card ee badge (buy-fg ground) shows its mark at 3:1', (key) => {
    const t = tokens[key];
    expect(EE[t['buy-ee-img']]).toBeTruthy();
    expect(ratio(EE[t['buy-ee-img']], t['buy-fg'])).toBeGreaterThanOrEqual(3);
    expect(ratio(t['buy-fg'], t['buy-bg'])).toBeGreaterThanOrEqual(3); // the badge itself stands out on the card
  });

  it.each(ALL_KEYS)('%s: the official ee mark is at least 3:1 on its badge', (key) => {
    const t = tokens[key];
    expect(EE[t['ee-img']]).toBeTruthy();
    expect(ratio(EE[t['ee-img']], t['ee-bg'])).toBeGreaterThanOrEqual(3);
  });

  it('pass tokens only use official ee files, never a redrawn mark', () => {
    expect(SOURCE).toMatch(/mt-ee-ink\.svg/);
    expect(SOURCE).not.toMatch(/<path/);
  });
});
