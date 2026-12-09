#!/usr/bin/env node
// Brand debt ratchet — counts hard-coded styling in client/src, per file.
//
// design-system/BRAND_RULES.md: "Use tokens. Never hard-code colours, fonts,
// radii or shadows." Hundreds of files predate the rule, so the CI check
// (src/tests/brandDebt.test.js) freezes today's count per file in
// brand-debt.json and fails when any count goes UP. Old debt never blocks
// anyone; new debt can't land; the total only goes down.
//
//   cd client && node scripts/brandDebt.mjs   → rewrites brand-debt.json from the current tree.
//
// Run it after you REMOVE debt (the check asks you to, so the lower number is
// locked in). Running it to ACCEPT new debt is possible, but the file is
// CODEOWNERS-protected, so the design owner sees every raise.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CLIENT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SRC = path.join(CLIENT, 'src');
export const BASELINE = path.join(CLIENT, 'brand-debt.json');

// A token reference (`var(--mt-…)`) is the right way, so it never counts.
// (The \s* sits inside the lookahead, or backtracking would skip past the quote.)
const NOT_VAR = String.raw`\s*:(?!\s*[\x27"\x60]?var\()`;

// Each category is one BRAND_RULES ask. Only JS/JSX idioms are matched (inline
// style keys, Tailwind classes); CSS inside template strings is not parsed,
// except for colours, which are caught anywhere.
export const CATEGORIES = {
  // #hex (not an HTML entity like &#8377;) and rgb()/hsl() literals.
  colour: [/(?<!&)#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g, /\b(?:rgba?|hsla?)\(/g],
  // Tailwind colour names that are not in Loop & Slot. red-* stays allowed for
  // genuine error states; neutral-* is the kit's warm ramp; teal is repointed to rose.
  offPalette: [
    /\b(?:text|bg|border|ring|from|via|to|fill|stroke|divide|placeholder|outline|decoration|accent|caret)-(?:gray|slate|zinc|stone|amber|yellow|lime|green|emerald|cyan|sky|blue|indigo|violet|purple|fuchsia|orange)-\d/g,
  ],
  font: [new RegExp(String.raw`\bfontFamily${NOT_VAR}`, 'g'), /\bfont-\[/g],
  // Nothing is square-cornered, and radii come from the scale (rounded-md … full).
  radius: [new RegExp(String.raw`\bborderRadius${NOT_VAR}`, 'g'), /\brounded(?:-[trblse]{1,2})?-(?:none|\[)/g],
  shadow: [new RegExp(String.raw`\bboxShadow${NOT_VAR}`, 'g'), /\bshadow-\[/g],
  // Error copy is brand voice too: an API error goes through toastError(err,
  // fallback) (utils/toastError.js + config/messageCatalog.js), never a
  // hand-rolled `e.response?.data?.message || '…'` or a bare 'Failed'.
  rawErrorToast: [/toast\.error\([^;]*?response\?\.data\?\.(?:message|error)\b/g, /toast\.error\(\s*['"]Failed['"]\s*\)/g],
};

// WCAG 2.2 AA (audit A11Y-002, BRAND_RULES "Contrast ≥4.5:1 for body text"):
// neutral-400 is 2.63:1 on cream; white at ≤50% is 3.65:1 on maroon-dark.
// Use text-muted (6.61:1 on cream) and white/70+ on maroon. Public marketing
// files only: the dashboard keeps neutral-400 as its disabled tone (--fg-disabled).
// ponytail: decorative icons count too (the background isn't knowable
// statically); they sit in the frozen baseline, only new uses fail.
export const PUBLIC_ONLY = {
  lowContrast: [/\btext-neutral-400\b/g, /\btext-white\/(?:[1-4]?[05]|50|\[0?\.(?:[0-4]\d*|5)\])(?![\d.])/g],
};
export const isPublic = (rel) =>
  /^components\/(?:home|pricing|lp|about|for|compare|features)\//.test(rel) ||
  rel === 'components/common/Footer.jsx' ||
  /^pages\/(?:compare|features|for|tools)\//.test(rel) ||
  /^pages\/(?:Home|Pricing|Compare|About|Blog|BlogPost|AppointmentBookingSoftware|EarningsCalculator|Testimonials)\.jsx$/.test(rel);

const isTest =(rel) => /(^|\/)(tests|__tests__)\//.test(rel) || /\.test\.[jt]sx?$/.test(rel);

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(js|jsx)$/.test(e.name)) out.push(p);
  }
  return out;
}

// Comments cite PR numbers ("PR #412") that would read as colours. Rough strip:
// block comments, and `//` comments that start a line or follow whitespace
// (so the `//` in "https://" survives).
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');

export function countFile(src, rel = '') {
  const code = stripComments(src);
  const counts = {};
  const cats = isPublic(rel) ? { ...CATEGORIES, ...PUBLIC_ONLY } : CATEGORIES;
  for (const [cat, patterns] of Object.entries(cats)) {
    const n = patterns.reduce((sum, re) => sum + (code.match(re)?.length ?? 0), 0);
    if (n) counts[cat] = n;
  }
  return counts;
}

// Every non-test .js/.jsx under src: [{ rel: 'pages/Foo.jsx', src }], sorted.
export const sourceFiles = () =>
  walk(SRC)
    .sort()
    .map((file) => ({ rel: path.relative(SRC, file).split(path.sep).join('/'), file }))
    .filter(({ rel }) => !isTest(rel))
    .map(({ rel, file }) => ({ rel, src: fs.readFileSync(file, 'utf8') }));

// { 'components/Foo.jsx': { colour: 3, radius: 1 }, … } — only files with debt.
export function countAll() {
  const result = {};
  for (const { rel, src } of sourceFiles()) {
    const counts = countFile(src, rel);
    if (Object.keys(counts).length) result[rel] = counts;
  }
  return result;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const all = countAll();
  fs.writeFileSync(BASELINE, JSON.stringify(all, null, 2) + '\n');
  const totals = {};
  for (const c of Object.values(all)) for (const [k, v] of Object.entries(c)) totals[k] = (totals[k] ?? 0) + v;
  console.log(`brand-debt.json: ${Object.keys(all).length} files`, totals);
}
