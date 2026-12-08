// Strips from the ee mark's own path (assets/02-ee/mt-ee-*.svg), so nothing is redrawn by hand:
//   07-bands/mt-band-ribbon-{maroon|blush}.svg  B1 · the ee at ribbon weight, tone-on-tone, off both edges
//   07-bands/mt-band-segment-cream.svg          B2 · same ribbon, colour shifts maroon → rose → pink → maroon
//   05-dividers/mt-divider-ee-{color}.svg       D5 · separate ee marks with even gaps (seamless repeat-x)
// Usage: node design-system/assets/07-bands/gen-strips.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dividers = path.resolve(here, '../05-dividers');
const C = { maroon: '#960D32', maroon500: '#B8224C', rose: '#E0506F', pink: '#FF9FB0', pink300: '#FFC9D3', blush: '#FFE4EA', cream: '#FBF5F3', white: '#FFFFFF' };

// The ee mark: start point + 8 cubics (two loops), stroke 19, skewX(5). Copied from mt-ee-*.svg.
const EE_START = [14, 63];
const EE = [
  [30, 62, 55, 56, 62, 44], [68, 30, 55, 18, 42, 22], [25, 27, 18, 50, 22, 68], [26, 86, 50, 92, 72, 78],
  [90, 66, 110, 58, 122, 46], [130, 34, 118, 18, 104, 22], [88, 27, 80, 50, 84, 68], [88, 86, 112, 92, 138, 74],
];
const n = (v) => +v.toFixed(1);
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice">\n${body}\n</svg>\n`;

// ---- Bands: the ee scaled to ribbon weight (s=3.2 keeps the mark's stroke-to-loop ratio), with
// lead-in/out curves that leave the canvas on both sides. Height 360; the ee is centred at x = cx.
const H = 360, s = 3.2, ribbonW = n(19 * s);
// Butt caps: both outer ends sit off-canvas, and B2's colour joins meet flush instead of bulging.
const stroke = (d, color) => `  <path d="${d}" fill="none" stroke="${color}" stroke-width="${ribbonW}" stroke-linecap="butt" stroke-linejoin="round" transform="skewX(5)"/>`;
const geometry = (W, cx) => {
  const dx = cx - 76 * s, dy = 180 - 55 * s;
  const P = (x, y) => `${n(x * s + dx)} ${n(y * s + dy)}`;
  const start = P(...EE_START);
  // One cubic in, arriving along the mark's own start tangent (16, -1) so there is no kink.
  const leadIn = `M-90 318C170 318 ${n(EE_START[0] * s + dx - 16 * 12)} ${n(EE_START[1] * s + dy + 12)} ${start}`;
  const loop = (from, to) => EE.slice(from, to).map((c) => `C${P(c[0], c[1])} ${P(c[2], c[3])} ${P(c[4], c[5])}`).join('');
  const end = EE[7].slice(4); // (138, 74), heading up-right
  const leadOut = `C${P(end[0] + 26, end[1] - 18)} ${W - 190} 70 ${W + 100} 92`;
  return { start, loop, leadIn, leadOut, at: (i) => P(EE[i][4], EE[i][5]) };
};

// One geometry for every band: 5760 wide (16:1), the ee centred. CSS sizes it by HEIGHT (B1: the band's
// height; B2: a fixed ribbon height at the foot), so the loops are never cropped top or bottom and the
// ends stay off-screen up to ~4480px (B1 at 280px) / ~2880px (B2 at 180px).
const W = 5760, g = geometry(W, W / 2);
// B1: tone-on-tone, so type may sit over it.
const ribbon = (ground, color) => svg(W, H, `  <rect width="${W}" height="${H}" fill="${ground}"/>\n` + stroke(g.leadIn + g.loop(0, 8) + g.leadOut, color));
fs.writeFileSync(path.join(here, 'mt-band-ribbon-maroon.svg'), ribbon(C.maroon, C.maroon500));
fs.writeFileSync(path.join(here, 'mt-band-ribbon-blush.svg'), ribbon(C.blush, C.pink300));

// B2: drawn at a fixed height along the band's foot, so type always sits ABOVE it.
// Segments meet end to end on a shared tangent. First e rose, second e pink.
fs.writeFileSync(path.join(here, 'mt-band-segment-cream.svg'), svg(W, H, [
  `  <rect width="${W}" height="${H}" fill="${C.cream}"/>`,
  stroke(g.leadIn, C.maroon),
  stroke(`M${g.start}` + g.loop(0, 4), C.rose),
  stroke(`M${g.at(3)}` + g.loop(4, 8), C.pink),
  stroke(`M${g.at(7)}` + g.leadOut, C.maroon),
].join('\n')));

// ---- D5: separate ee marks. One period = the mark's box (161.2u) + a gap; 8 periods, so the
// file tiles seamlessly with repeat-x and also works alone as a fixed-width row (emails).
const GAP = 110, PERIOD = 161.2 + GAP, COUNT = 8;
const mark = (x, color) => `  <path transform="translate(${n(x - 4.8)} 0) skewX(5)" d="M${EE_START.join(' ')} ${EE.map((c) => 'C' + c.join(' ')).join(' ')}" fill="none" stroke="${color}" stroke-width="19" stroke-linecap="round" stroke-linejoin="round"/>`;
for (const name of ['rose', 'maroon', 'pink', 'white']) {
  const w = n(PERIOD * COUNT), body = Array.from({ length: COUNT }, (_, i) => mark(i * PERIOD + GAP / 2 + 3.4, C[name])).join('\n');
  fs.writeFileSync(path.join(dividers, `mt-divider-ee-${name}.svg`),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 3.1 ${w} 100.9" width="${w}" height="101">\n${body}\n</svg>\n`);
}
console.log('bands: 3, ee dividers: 4');
