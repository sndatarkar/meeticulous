/**
 * generateOgCards.mjs — Deterministic 1200x630 Open Graph card generator.
 *
 * Serves client/public/ over an ephemeral in-process localhost HTTP server so
 * Chromium caches the 3 self-hosted brand WOFF2 fonts once and streams 3D plush
 * dioramas / studio hero photos directly without multi-megabyte CDP base64 IPC.
 * Renders all ~105 cards into client/public/og/<name>.jpg in ~10 seconds.
 *
 * Also refreshes the two root default fallback images:
 *   - client/public/og-image.png           (from `home`)
 *   - client/public/service-og-default.png (from `service-booking-default`)
 *
 * Usage:
 *   node scripts/generateOgCards.mjs
 *   node scripts/generateOgCards.mjs --only=for-doctors,pricing
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';
import { OG_CARDS } from '../src/config/ogManifest.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const OUT_DIR = path.join(PUBLIC_DIR, 'og');

fs.mkdirSync(OUT_DIR, { recursive: true });

// Pre-verify every referenced asset exists on disk before launching Chrome
for (const [name, card] of Object.entries(OG_CARDS)) {
  for (const rel of [card.asset, card.illo].filter(Boolean)) {
    const full = path.join(PUBLIC_DIR, rel);
    if (!fs.existsSync(full)) {
      throw new Error(`[generateOgCards] Card "${name}" references missing asset: ${rel}`);
    }
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

// Exact continuous ee ribbon path from HomeHero.jsx
const EE_PATH =
  'M-4000,130 L0,130 C40,130 70,128 95,110 C125,88 135,50 105,40 C70,30 40,75 45,120 ' +
  'C50,175 95,195 140,170 C170,150 200,110 225,95 C255,72 265,40 235,35 ' +
  'C200,30 172,75 178,120 C185,170 230,195 280,175 C320,160 360,150 400,150 L4000,150';

const BASE_CSS = `
  @font-face {
    font-family: 'Bricolage Grotesque';
    src: url('/fonts/bricolage-grotesque-latin-var.woff2') format('woff2');
    font-weight: 100 900;
    font-style: normal;
  }
  @font-face {
    font-family: 'Poppins';
    src: url('/fonts/poppins-latin-500.woff2') format('woff2');
    font-weight: 500;
  }
  @font-face {
    font-family: 'Poppins';
    src: url('/fonts/poppins-latin-600.woff2') format('woff2');
    font-weight: 600;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1200px;
    height: 630px;
    overflow: hidden;
    -webkit-font-smoothing: antialiased;
    text-rendering: geometricPrecision;
  }
  .headline {
    font-family: 'Bricolage Grotesque', sans-serif;
    font-weight: 800;
    letter-spacing: -0.042em;
    line-height: 1.0;
    text-wrap: balance;
  }
  .kicker {
    font-family: 'Poppins', sans-serif;
    font-weight: 600;
    font-size: 14px;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    margin-bottom: 16px;
  }
`;

const esc = (s) =>
  String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const assetUrl = (rel) => '/' + rel.split('/').map(encodeURIComponent).join('/');

function fontSizeFor(line1, line2, baseMax) {
  const maxChars = Math.max(String(line1 || '').length, String(line2 || '').length);
  if (maxChars <= 16) return baseMax;
  if (maxChars <= 19) return baseMax - 6;
  if (maxChars <= 22) return baseMax - 12;
  return baseMax - 18;
}

function renderCardHtml(card) {
  const kickerHtml = card.kicker ? `<div class="kicker">${esc(card.kicker)}</div>` : '';

  if (card.archetype === 'crimson') {
    const fsPx = card.fontSize || fontSizeFor(card.line1, card.line2, 82);
    const w = card.assetWidth || 500;
    return `<!DOCTYPE html><html><head><style>${BASE_CSS}
      .stage { position: relative; width: 1200px; height: 630px; background: #960D32; overflow: hidden; }
      .pattern {
        position: absolute; inset: 0;
        background-image: url('/brand/ds/03-patterns/mt-pattern-loop-rose.svg');
        background-repeat: repeat; background-size: 140px; opacity: 0.09;
        -webkit-mask-image: radial-gradient(120% 110% at 100% 0%, #000 0%, transparent 58%);
        mask-image: radial-gradient(120% 110% at 100% 0%, #000 0%, transparent 58%);
      }
      .wordmark { position: absolute; top: 56px; left: 72px; height: 34px; z-index: 10; }
      .copy { position: absolute; left: 72px; top: ${card.kicker ? 158 : 190}px; z-index: 10; max-width: ${card.copyWidth || 575}px; }
      .kicker { color: #FF9FB0; }
      .art {
        position: absolute; right: 40px; bottom: 54px;
        width: ${w}px; max-height: 485px; height: auto;
        object-fit: contain; object-position: right bottom; z-index: 8;
      }
      .ribbon { position: absolute; left: 52px; bottom: 18px; width: 390px; overflow: visible; z-index: 5; }
    </style></head><body>
      <div class="stage">
        <div class="pattern"></div>
        <img class="wordmark" src="/brand/ds/01-logo/wordmark/mt-wordmark-inverse.svg" alt="Meeticulous" />
        <div class="copy">
          ${kickerHtml}
          <h1 class="headline" style="font-size: ${fsPx}px; color: #FFFFFF;">
            ${esc(card.line1)}<br>
            <span style="color: #FF9FB0;">${esc(card.line2)}</span>
          </h1>
        </div>
        <img class="art" src="${assetUrl(card.asset)}" alt="" />
        <svg class="ribbon" viewBox="0 0 560 220" aria-hidden="true">
          <path d="${EE_PATH}" fill="none" stroke="#FF9FB0" stroke-width="30" stroke-linecap="butt" stroke-linejoin="round" />
        </svg>
      </div>
    </body></html>`;
  }

  if (card.archetype === 'studio') {
    const bg = card.bg || '#FFFFFF';
    const fsPx = fontSizeFor(card.line1, card.line2, 66);
    const isFramed = card.mode === 'framed';
    const rightVisual = isFramed
      ? `<div class="photo-frame"><img src="${assetUrl(card.asset)}" alt="" /></div>`
      : `<img class="hero-photo" src="${assetUrl(card.asset)}" alt="" /><div class="left-fade"></div>`;
    return `<!DOCTYPE html><html><head><style>${BASE_CSS}
      .stage {
        position: relative; width: 1200px; height: 630px;
        background: ${bg}; overflow: hidden; border: 2px solid #EBDCD9;
      }
      .top-bar { position: absolute; top: 0; left: 0; right: 0; height: 10px; background: #960D32; z-index: 15; }
      .hero-photo {
        position: absolute; top: 10px; right: -140px;
        height: 620px; width: auto; object-fit: cover; z-index: 2;
      }
      .left-fade {
        position: absolute; top: 10px; left: 0; bottom: 0; width: 520px;
        background: linear-gradient(90deg, ${bg} 0%, ${bg} 82%, rgba(255,255,255,0) 100%);
        z-index: 4;
      }
      .photo-frame {
        position: absolute; top: 54px; right: 48px; width: 530px; height: 522px;
        border-radius: 26px; border: 2px solid #EBDCD9; overflow: hidden; z-index: 4; background: #FBF5F3;
      }
      .photo-frame img { width: 100%; height: 100%; object-fit: cover; display: block; }
      .wordmark { position: absolute; top: 56px; left: 68px; height: 33px; z-index: 10; }
      .copy { position: absolute; left: 68px; top: 190px; z-index: 10; max-width: 480px; }
      .kicker { color: #960D32; }
      .ribbon { position: absolute; left: 58px; bottom: 22px; width: 310px; overflow: visible; z-index: 10; }
    </style></head><body>
      <div class="stage">
        <div class="top-bar"></div>
        ${rightVisual}
        <img class="wordmark" src="/brand/ds/01-logo/wordmark/mt-wordmark-full-color.svg" alt="Meeticulous" />
        <div class="copy">
          ${kickerHtml}
          <h1 class="headline" style="font-size: ${fsPx}px; color: #2B0A14;">
            ${esc(card.line1)}<br>
            <span style="color: #960D32;">${esc(card.line2)}</span>
          </h1>
        </div>
        <svg class="ribbon" viewBox="0 0 560 220" aria-hidden="true">
          <path d="${EE_PATH}" fill="none" stroke="#E0506F" stroke-width="26" stroke-linecap="butt" stroke-linejoin="round" />
        </svg>
      </div>
    </body></html>`;
  }

  if (card.archetype === 'gallery') {
    const mat = card.mat || '#FFE4EA';
    const fsPx = fontSizeFor(card.line1, card.line2, 78);
    const w = card.assetWidth || 525;
    const innerBorder = mat.toUpperCase() === '#FBF5F3' ? 'border: 2px solid #EBDCD9;' : '';
    return `<!DOCTYPE html><html><head><style>${BASE_CSS}
      .outer-mat {
        position: relative; width: 1200px; height: 630px;
        background: ${mat}; padding: 20px; overflow: hidden;
      }
      .inner-stage {
        position: relative; width: 100%; height: 100%;
        background: #FFFFFF; border-radius: 28px; overflow: hidden; ${innerBorder}
      }
      .wordmark { position: absolute; top: 46px; left: 56px; height: 32px; z-index: 10; }
      .copy { position: absolute; left: 56px; top: 174px; z-index: 10; max-width: 545px; }
      .kicker { color: #960D32; }
      .diorama {
        position: absolute; right: 28px; bottom: 26px;
        width: ${w}px; max-height: 485px; height: auto;
        object-fit: contain; object-position: right bottom; z-index: 8;
      }
      .ribbon { position: absolute; left: 44px; bottom: 16px; width: 300px; overflow: visible; z-index: 6; }
    </style></head><body>
      <div class="outer-mat">
        <div class="inner-stage">
          <img class="wordmark" src="/brand/ds/01-logo/wordmark/mt-wordmark-full-color.svg" alt="Meeticulous" />
          <div class="copy">
            ${kickerHtml}
            <h1 class="headline" style="font-size: ${fsPx}px; color: #2B0A14;">
              ${esc(card.line1)}<br>
              <span style="color: #960D32;">${esc(card.line2)}</span>
            </h1>
          </div>
          <img class="diorama" src="${assetUrl(card.asset)}" alt="" />
          <svg class="ribbon" viewBox="0 0 560 220" aria-hidden="true">
            <path d="${EE_PATH}" fill="none" stroke="#960D32" stroke-width="26" stroke-linecap="butt" stroke-linejoin="round" />
          </svg>
        </div>
      </div>
    </body></html>`;
  }

  // archetype === 'monograph'
  const isInk = card.tone === 'ink';
  const fsPx = fontSizeFor(card.line1, card.line2, 74);
  const bg = isInk ? '#2B0A14' : '#FBF5F3';
  const borderCss = isInk ? '' : 'border: 2px solid #EBDCD9;';
  const topBar = isInk ? '' : '<div class="top-bar"></div>';
  const wordmark = isInk
    ? '/brand/ds/01-logo/wordmark/mt-wordmark-inverse.svg'
    : '/brand/ds/01-logo/wordmark/mt-wordmark-full-color.svg';
  const kickerColor = isInk ? '#FF9FB0' : '#960D32';
  const h1Color = isInk ? '#FFFFFF' : '#2B0A14';
  const accentColor = isInk ? '#FF9FB0' : '#960D32';
  const ribbonColor = isInk ? '#E0506F' : '#960D32';
  const patternPath = isInk
    ? '/brand/ds/03-patterns/mt-pattern-loop-rose.svg'
    : '/brand/ds/03-patterns/mt-pattern-loop-on-cream.svg';
  const patternOpacity = isInk ? '0.08' : '0.45';

  let rightStage = '';
  if (card.asset) {
    const w = card.assetWidth || 430;
    rightStage = `<img class="art" style="width:${w}px" src="${assetUrl(card.asset)}" alt="" />`;
  } else if (card.illo) {
    rightStage = `<div class="specimen-box"><img class="illo" src="${assetUrl(card.illo)}" alt="" /></div>`;
  } else {
    const mark = esc(card.mark || 'Aa');
    rightStage = `<div class="specimen-box"><span class="specimen-mark">${mark}</span></div>`;
  }

  return `<!DOCTYPE html><html><head><style>${BASE_CSS}
    .stage { position: relative; width: 1200px; height: 630px; background: ${bg}; overflow: hidden; ${borderCss} }
    .top-bar { position: absolute; top: 0; left: 0; right: 0; height: 10px; background: #960D32; z-index: 15; }
    .pattern {
      position: absolute; inset: 0;
      background-image: url('${patternPath}');
      background-repeat: repeat; background-size: 140px; opacity: ${patternOpacity};
      -webkit-mask-image: radial-gradient(120% 110% at 100% 0%, #000 0%, transparent 56%);
      mask-image: radial-gradient(120% 110% at 100% 0%, #000 0%, transparent 56%);
    }
    .wordmark { position: absolute; top: 56px; left: 72px; height: 33px; z-index: 10; }
    .copy { position: absolute; left: 72px; top: 162px; z-index: 10; max-width: 590px; }
    .kicker { color: ${kickerColor}; }
    .art {
      position: absolute; right: 54px; bottom: 54px;
      max-height: 465px; height: auto; object-fit: contain; z-index: 8;
    }
    .specimen-box {
      position: absolute; right: 64px; top: 96px; width: 390px; height: 438px;
      border-radius: 28px;
      background: ${isInk ? 'rgba(150, 13, 50, 0.24)' : '#FFFFFF'};
      border: 2px solid ${isInk ? 'rgba(255, 159, 176, 0.22)' : '#EBDCD9'};
      display: flex; align-items: center; justify-content: center;
      z-index: 8;
    }
    .illo { width: 285px; height: 285px; object-fit: contain; }
    .specimen-mark {
      font-family: 'Bricolage Grotesque', sans-serif;
      font-weight: 800;
      font-size: 190px;
      line-height: 1;
      color: ${accentColor};
      user-select: none;
    }
    .ribbon { position: absolute; left: 52px; bottom: 20px; width: 340px; overflow: visible; z-index: 6; }
  </style></head><body>
    <div class="stage">
      ${topBar}
      <div class="pattern"></div>
      <img class="wordmark" src="${wordmark}" alt="Meeticulous" />
      <div class="copy">
        ${kickerHtml}
        <h1 class="headline" style="font-size: ${fsPx}px; color: ${h1Color};">
          ${esc(card.line1)}<br>
          <span style="color: ${accentColor};">${esc(card.line2)}</span>
        </h1>
      </div>
      ${rightStage}
      <svg class="ribbon" viewBox="0 0 560 220" aria-hidden="true">
        <path d="${EE_PATH}" fill="none" stroke="${ribbonColor}" stroke-width="28" stroke-linecap="butt" stroke-linejoin="round" />
      </svg>
    </div>
  </body></html>`;
}

// Start ephemeral static server serving PUBLIC_DIR + virtual /__card/<name>.html
const fileCache = new Map();
const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  if (urlPath.startsWith('/__card/')) {
    const cardName = urlPath.slice('/__card/'.length).replace(/\.html$/, '');
    const card = OG_CARDS[cardName];
    if (!card) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderCardHtml(card));
    return;
  }
  const diskPath = path.join(PUBLIC_DIR, urlPath);
  if (!diskPath.startsWith(PUBLIC_DIR) || !fs.existsSync(diskPath) || fs.statSync(diskPath).isDirectory()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  if (!fileCache.has(diskPath)) fileCache.set(diskPath, fs.readFileSync(diskPath));
  const ext = path.extname(diskPath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': 'public, max-age=3600',
  });
  res.end(fileCache.get(diskPath));
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const ORIGIN = `http://127.0.0.1:${port}`;

const onlyArg = process.argv.find((a) => a.startsWith('--only='));
const skipExisting = process.argv.includes('--skip-existing');
const filterSet = onlyArg ? new Set(onlyArg.slice('--only='.length).split(',').map((s) => s.trim())) : null;

const entries = Object.entries(OG_CARDS).filter(([name]) => {
  if (filterSet && !filterSet.has(name)) return false;
  if (skipExisting && fs.existsSync(path.join(OUT_DIR, `${name}.jpg`))) return false;
  return true;
});
const t0 = Date.now();
console.log(`[generateOgCards] Rendering ${entries.length} OG cards via ${ORIGIN}...`);

const LAUNCH_OPTS = {
  headless: 'new',
  protocolTimeout: 120000,
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
};

// Both halves of a headline are Bricolage 800, which runs wide. Shrink the headline by up to a fifth
// to keep it on two lines; if that isn't enough, allow a third, then a fourth, clear of the ribbon.
async function settle(page) {
  const fits = await page.evaluate(async () => {
    await document.fonts.ready;
    const h1 = document.querySelector('h1');
    const max = parseFloat(h1.style.fontSize);
    const floor = document.querySelector('.ribbon').getBoundingClientRect().top - 12;
    for (const lines of [2, 3, 4]) {
      for (let px = max; px >= max * 0.8; px -= 1) {
        h1.style.fontSize = `${px}px`;
        const box = h1.getBoundingClientRect();
        if (Math.round(box.height / px) <= lines && box.bottom <= floor && h1.scrollWidth <= h1.clientWidth) return true;
      }
    }
    return false;
  });
  if (!fits) throw new Error(`[generateOgCards] headline does not fit: ${page.url()}`);
}

let count = 0;
let maxKb = 0;
let totalBytes = 0;

// Render in clean 20-card browser batches so headless Chromium on Windows never
// accumulates shared-memory framebuffer handles across 100+ screenshots.
const BATCH_SIZE = 20;
for (let i = 0; i < entries.length; i += BATCH_SIZE) {
  const batch = entries.slice(i, i + BATCH_SIZE);
  const browser = await puppeteer.launch(LAUNCH_OPTS);
  const queue = [...batch];
  await Promise.all(
    Array.from({ length: Math.min(2, batch.length) }, async () => {
      const page = await browser.newPage();
      await page.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
      while (queue.length > 0) {
        const item = queue.shift();
        if (!item) break;
        const [name] = item;
        await page.goto(`${ORIGIN}/__card/${name}.html`, { waitUntil: 'networkidle0' });
        await settle(page);
        const outPath = path.join(OUT_DIR, `${name}.jpg`);
        await page.screenshot({ path: outPath, type: 'jpeg', quality: 90 });
        const size = fs.statSync(outPath).size;
        const kb = Math.round(size / 1024);
        if (kb > 290) {
          throw new Error(`[generateOgCards] ${name}.jpg is ${kb} KB (>290 KB WhatsApp limit)`);
        }
        totalBytes += size;
        if (kb > maxKb) maxKb = kb;
        count++;
      }
      await page.close();
    }),
  );
  await browser.close();
  console.log(`[generateOgCards] Progress: ${count}/${entries.length} rendered`);
}

if (!filterSet || filterSet.has('home')) {
  const browser = await puppeteer.launch(LAUNCH_OPTS);
  const p = await browser.newPage();
  await p.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
  for (const [cardName, targetRelPath] of [['home', 'og-image.png'], ['service-booking-default', 'service-og-default.png']]) {
    await p.goto(`${ORIGIN}/__card/${cardName}.html`, { waitUntil: 'networkidle0' });
    await settle(p);
    const outPath = path.join(PUBLIC_DIR, targetRelPath);
    await p.screenshot({ path: outPath, type: 'png' });
    const kb = Math.round(fs.statSync(outPath).size / 1024);
    console.log(`[generateOgCards] Updated root fallback ${targetRelPath} (${kb} KB)`);
  }
  await p.close();
  await browser.close();
}

server.close();
console.log(
  `[generateOgCards] Done in ${((Date.now() - t0) / 1000).toFixed(1)}s! ${count} cards written to client/public/og/ ` +
  `(batch total ${(totalBytes / (1024 * 1024)).toFixed(2)} MB, max ${maxKb} KB/card).`,
);
