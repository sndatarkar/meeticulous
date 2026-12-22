/**
 * checkOgImages.mjs — verify every OG card referenced across the codebase exists
 * on disk in client/public/og/, has exact 1200x630 dimensions, and stays under
 * WhatsApp's 300 KB og:image ceiling.
 *
 * Run:
 *   npm run og:check
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { OG_CARDS } from '../src/config/ogManifest.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC_DIR = path.join(__dirname, '..', 'src');
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const OG_DIR = path.join(PUBLIC_DIR, 'og');

const MAX_BYTES = 300 * 1024; // WhatsApp drops og:image payloads > ~300 KB
const MIN_BYTES = 10 * 1024;

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((ent) => {
    const full = path.join(dir, ent.name);
    return ent.isDirectory() ? walk(full) : /\.(jsx?|mjs)$/.test(ent.name) ? [full] : [];
  });
}

function readJpegDimensions(buf) {
  if (buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 < buf.length) {
    if (buf[offset] !== 0xff) { offset++; continue; }
    const marker = buf[offset + 1];
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      const height = buf.readUInt16BE(offset + 5);
      const width = buf.readUInt16BE(offset + 7);
      return { width, height };
    }
    if (marker === 0xd9 || marker === 0xda) break;
    const segLen = buf.readUInt16BE(offset + 2);
    offset += 2 + segLen;
  }
  return null;
}

function readPngDimensions(buf) {
  if (buf.length < 24 || buf.toString('ascii', 1, 4) !== 'PNG') return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

// Collect every literal ogCard('name') call in client/src
const referenced = new Set(Object.keys(OG_CARDS));
for (const file of walk(SRC_DIR)) {
  if (file.includes('__tests__') || file.endsWith('.test.js') || file.endsWith('.test.jsx')) continue;
  const src = fs.readFileSync(file, 'utf8');
  for (const m of src.matchAll(/\bogCard\(\s*['"]([a-z0-9-]+)['"]/g)) {
    referenced.add(m[1]);
  }
}

let errors = 0;

for (const name of [...referenced].sort()) {
  if (!OG_CARDS[name]) {
    console.error(`  MISS-MANIFEST  ogCard('${name}') is not declared in src/config/ogManifest.js`);
    errors++;
  }
  const filePath = path.join(OG_DIR, `${name}.jpg`);
  if (!fs.existsSync(filePath)) {
    console.error(`  MISS-FILE      public/og/${name}.jpg does not exist`);
    errors++;
    continue;
  }
  const buf = fs.readFileSync(filePath);
  if (buf.length < MIN_BYTES || buf.length > MAX_BYTES) {
    console.error(`  BAD-SIZE       public/og/${name}.jpg is ${Math.round(buf.length / 1024)} KB (must be 10–300 KB)`);
    errors++;
  }
  const dims = readJpegDimensions(buf);
  if (!dims || dims.width !== 1200 || dims.height !== 630) {
    console.error(`  BAD-DIMS       public/og/${name}.jpg is ${dims ? `${dims.width}x${dims.height}` : 'unreadable'} (expected 1200x630)`);
    errors++;
  }
}

for (const rootPng of ['og-image.png', 'service-og-default.png']) {
  const p = path.join(PUBLIC_DIR, rootPng);
  if (!fs.existsSync(p)) {
    console.error(`  MISS-ROOT      public/${rootPng} missing`);
    errors++;
    continue;
  }
  const buf = fs.readFileSync(p);
  const dims = readPngDimensions(buf);
  if (!dims || dims.width !== 1200 || dims.height !== 630) {
    console.error(`  BAD-ROOT-DIMS  public/${rootPng} is ${dims ? `${dims.width}x${dims.height}` : 'unreadable'} (expected 1200x630)`);
    errors++;
  }
  if (buf.length > MAX_BYTES) {
    console.error(`  BAD-ROOT-SIZE  public/${rootPng} is ${Math.round(buf.length / 1024)} KB (>300 KB)`);
    errors++;
  }
}

if (errors > 0) {
  console.error(`\n[og-check] FAILED with ${errors} issue(s). Run \`npm run og:generate\` to rebuild.`);
  process.exitCode = 1;
} else {
  console.log(`[og-check] OK — ${referenced.size} cards + 2 root fallbacks verified (1200x630, <300 KB).`);
}
