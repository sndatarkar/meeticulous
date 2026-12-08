// Dashboard nav glyphs in the illustration grammar (camera+calendar parts):
// rounded bodies, round 2px strokes, blush-rose details, one pink dot where a
// "live / booked / now" thing exists. P = primary stroke, S = detail, D = pink dot.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Usage: node design-system/icons/dashboard/gen-svg.mjs, then export-png.js.

const out = process.argv[2] || path.dirname(fileURLToPath(import.meta.url));
const V = {
  active:   { P: '#960D32', S: '#E9B8C2', D: '#FF9FB0', w: 2 },    // light ground (maroon-600, illo blush-rose, pink)
  inactive: { P: '#8C716D', S: '#D9C4C0', D: '#B39A96', w: 1.75 }, // neutral-500 / -300 / -400
  onbrand:  { P: '#FFFFFF', S: '#EB93A6', D: '#FF9FB0', w: 2 },    // the maroon active row (maroon-300, pink)
  locked:   { P: '#D9C4C0', S: '#D9C4C0', D: '#D9C4C0', w: 1.75 }, // neutral-300, Pro-gated rows
};

const dot = (x, y, r, k = 'S') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${k}" stroke="none"/>`;
const star = (cx, cy, ro, ri) => {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? ri : ro;
    return `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  });
  return `M${pts.join('L')}Z`;
};

const calendar = {
  p: '<rect x="3" y="5.5" width="18" height="15" rx="3.5"/><path d="M8 3.5v4M16 3.5v4"/>',
  s: dot(9, 11.5, 1.4) + dot(15, 11.5, 1.4) + dot(15, 16.25, 1.4),
  d: dot(9, 16.25, 2, 'D'),
};
const bubble = {
  p: '<path d="M7.5 4h9a4 4 0 0 1 4 4v5.5a4 4 0 0 1-4 4H12l-4.5 3.5v-3.5a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4Z"/>',
  s: '<path d="M8 9h8M8 12.75h4" stroke="S"/>',
  d: dot(15.6, 12.75, 1.7, 'D'),
};
const person = { p: '<circle cx="9" cy="8.5" r="3.5"/><path d="M3 20v-.5a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v.5"/>' };

const G = {
  'nav-overview': {
    p: '<rect x="3.5" y="3.5" width="7.5" height="17" rx="3"/><rect x="13" y="3.5" width="7.5" height="7.5" rx="2.5"/>',
    s: '<rect x="13" y="13" width="7.5" height="7.5" rx="2.5" stroke="S"/>',
    d: dot(16.75, 7.25, 1.8, 'D'),
  },
  'nav-bookings': calendar,
  'nav-availability': {
    p: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    s: dot(12, 5.6, 0.9) + dot(18.4, 12, 0.9) + dot(12, 18.4, 0.9) + dot(5.6, 12, 0.9),
    d: dot(12, 12, 1.9, 'D'),
  },
  'nav-customers': {
    p: person.p,
    s: '<path d="M15.5 5a3.5 3.5 0 0 1 0 7M18 14.6a5 5 0 0 1 3 4.4v1" stroke="S"/>',
  },
  'nav-chat': bubble,
  'nav-services': {
    p: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/>',
    s: '<rect x="13.5" y="13.5" width="7" height="7" rx="2" stroke="S"/>',
    d: dot(7, 7, 1.8, 'D'),
  },
  'nav-products': {
    p: '<path d="M12 3.2 20 7.6v8.8l-8 4.4-8-4.4V7.6Z"/><path d="M4 7.6l8 4.4 8-4.4M12 12v8.8"/>',
    s: '<path d="M8 5.4l8 4.4" stroke="S"/>',
  },
  'nav-courses': {
    p: '<rect x="3" y="4" width="18" height="13" rx="3.5"/><path d="M10.5 8.25v4.5l3.75-2.25Z"/>',
    s: '<path d="M7 20.5h10" stroke="S"/>',
  },
  'nav-memberships': {
    p: '<rect x="3" y="6" width="18" height="12.5" rx="3.5"/>',
    s: '<path d="M7 15h5" stroke="S"/>',
    d: dot(16.5, 10.5, 1.9, 'D'),
  },
  'nav-testimonials': {
    p: '<path d="M7.5 4h9a4 4 0 0 1 4 4v5.5a4 4 0 0 1-4 4H12l-4.5 3.5v-3.5a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4Z"/>',
    s: `<path d="${star(12, 10.9, 3.8, 1.7)}" fill="S" stroke="S" stroke-width="1"/>`,
  },
  'nav-coupons': {
    p: '<path d="M5 5.5h14a2 2 0 0 1 2 2V10a2 2 0 0 0 0 4v2.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V14a2 2 0 0 0 0-4V7.5a2 2 0 0 1 2-2Z"/><path d="M9.5 14.5l5-5"/>',
    s: dot(9.6, 9.6, 1.3) + dot(14.4, 14.4, 1.3),
  },
  'nav-earnings': {
    p: '<path d="M3.5 3.5v15a2 2 0 0 0 2 2h15"/><path d="M7.5 15l3.5-4 3 2.5 4.5-5.5"/>',
    d: dot(18.6, 7.6, 2, 'D'),
  },
  'nav-payouts': {
    p: '<rect x="2.5" y="6" width="19" height="12" rx="3"/><circle cx="12" cy="12" r="2.9"/>',
    s: dot(6.2, 12, 1.1) + dot(17.8, 12, 1.1),
    d: dot(12, 12, 1.3, 'D'),
  },
  'nav-invoices': {
    p: '<path d="M14 3H7.5A2.5 2.5 0 0 0 5 5.5v13A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V8Z"/><path d="M14 3v3.5A1.5 1.5 0 0 0 15.5 8H19"/>',
    s: '<path d="M9 12.5h6M9 16h4" stroke="S"/>',
  },
  'nav-transactions': {
    p: '<path d="M5.5 20.5V6A2.5 2.5 0 0 1 8 3.5h8A2.5 2.5 0 0 1 18.5 6v14.5l-2.17-1.5-2.16 1.5L12 19l-2.17 1.5-2.16-1.5Z"/>',
    s: '<path d="M9 8.5h6M9 12h6M9 15.5h3" stroke="S"/>',
  },
  'nav-plan': {
    p: '<path d="M10 6Q11 12.5 17.5 13.5 11 14.5 10 21 9 14.5 2.5 13.5 9 12.5 10 6Z"/>',
    s: '<path d="M18 3Q18.4 5.6 21 6 18.4 6.4 18 9 17.6 6.4 15 6 17.6 5.6 18 3Z" stroke="S"/>',
  },
  'nav-profile': {
    p: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5V20a6 6 0 0 1 6-6h3a6 6 0 0 1 6 6v.5"/>',
  },
  'nav-refer': {
    p: '<rect x="3.5" y="7.5" width="17" height="4" rx="1.75"/><path d="M5 11.5v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/><path d="M12 7.5H8.75a2.25 2.25 0 1 1 0-4.5C11 3 12 7.5 12 7.5Zm0 0h3.25a2.25 2.25 0 1 0 0-4.5C13 3 12 7.5 12 7.5Z"/>',
    s: '<path d="M12 11.5v9" stroke="S"/>',
  },
  'rail-overview': {
    p: '<path d="M4 10.5 12 4l8 6.5V18a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18Z"/>',
    s: '<path d="M10 20.5v-4a2 2 0 0 1 4 0v4" stroke="S"/>',
  },
  'rail-bookings': calendar,
  'rail-catalog': {
    p: '<rect x="8" y="3" width="8" height="7.5" rx="2.5"/><rect x="3" y="12.5" width="8" height="8" rx="2.5"/>',
    s: '<rect x="13" y="12.5" width="8" height="8" rx="2.5" stroke="S"/>',
    d: dot(12, 6.75, 1.8, 'D'),
  },
  'rail-chat': bubble,
  'rail-earnings': {
    p: '<rect x="3" y="6" width="18" height="14" rx="3.5"/><path d="M6.5 6l8.7-2.5A1.5 1.5 0 0 1 17 5v1"/><path d="M21 10.5h-4a2.5 2.5 0 0 0 0 5h4"/>',
    d: dot(17, 13, 1.5, 'D'),
  },
  'rail-settings': {
    p: '<path d="M9.83 5.45L10.83 3.08L13.17 3.08L14.17 5.45L15.10 5.83L17.49 4.86L19.14 6.51L18.17 8.90L18.55 9.83L20.92 10.83L20.92 13.17L18.55 14.17L18.17 15.10L19.14 17.49L17.49 19.14L15.10 18.17L14.17 18.55L13.17 20.92L10.83 20.92L9.83 18.55L8.90 18.17L6.51 19.14L4.86 17.49L5.83 15.10L5.45 14.17L3.08 13.17L3.08 10.83L5.45 9.83L5.83 8.90L4.86 6.51L6.51 4.86L8.90 5.83Z"/>',
    s: '<circle cx="12" cy="12" r="2.75" stroke="S"/>',
  },
};
const LOCKED = ['nav-customers', 'nav-products'];

const render = (g, v) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${v.P}" stroke-width="${v.w}" stroke-linecap="round" stroke-linejoin="round">\n` +
  `  ${(g.p + (g.s || '') + (g.d || '')).replaceAll('"S"', `"${v.S}"`).replaceAll('"D"', `"${v.D}"`).replace(/></g, '>\n  <')}\n</svg>\n`;

let n = 0;
for (const [name, g] of Object.entries(G)) {
  for (const k of ['active', 'inactive', 'onbrand', ...(LOCKED.includes(name) ? ['locked'] : [])]) {
    fs.writeFileSync(path.join(out, `${name}-${k}.svg`), render(g, V[k]));
    n++;
  }
}
console.log(`${n} SVGs → ${out}`);
