#!/usr/bin/env node
/**
 * Exports the email mascots, seals and icons as 3x transparent PNGs, because Gmail and
 * Outlook strip inline SVG. The source is the exact SVG the email components draw
 * (server/services/email), never a redrawn copy. Re-run after adding a drawing or colour:
 *
 *   cd client && node scripts/genEmailImages.mjs
 *
 * Writes public/images/email/ds/em-<name>.png. tests/unit/emailShells.test.js (server)
 * fails when one is missing.
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '../public/images/email/ds');
const require = createRequire(import.meta.url);
const EMAIL = path.resolve(HERE, '../../server/services/email');
const { ALL_TEMPLATES, renderEmailById } = require(path.join(EMAIL, 'p0'));
const { COMMUNITY_TEMPLATES } = require(path.join(EMAIL, 'community/templates'));
const { getStatusStyle } = require(path.join(EMAIL, 'p0/components'));
const { renderMascotSvg, renderPillIcon } = require(path.join(EMAIL, 'p0/mascots'));
const { findSvgs } = require(path.join(EMAIL, 'emailImages'));

const STATUSES = ['confirmed', 'paid', 'pending', 'reminder', 'rescheduled', 'cancelled', 'failed', 'verification', 'security', 'critical'];
const MASCOTS = ['ankur-wave', 'ankur-pal-celebrate', 'pal-curious', 'pal-happy', 'pal-ankur-team', 'rupy-proud', 'tara-starry', 'squad-wave'];
const html = [
  ...ALL_TEMPLATES.map((t) => renderEmailById(t.id, { assetBase: '' }).html),
  ...COMMUNITY_TEMPLATES.map((t) => t.renderHtml({}, { assetBase: '' })),
  ...MASCOTS.map((m) => renderMascotSvg(m)),
  ...STATUSES.map((s) => { const st = getStatusStyle(s); return renderPillIcon(st.icon, st.fg); }),
].join('');

// One file per name, at the largest size it is drawn.
const byName = new Map();
for (const s of findSvgs(html)) if (!byName.has(s.name) || byName.get(s.name).width < s.width) byName.set(s.name, s);

const browser = await puppeteer.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 400, height: 300, deviceScaleFactor: 3 });
  for (const { name, svg, width, height } of byName.values()) {
    await page.setContent(`<style>body{margin:0;background:transparent}div{width:${width}px;height:${height}px}svg{display:block!important;margin:0!important;width:${width}px;height:${height}px!important}</style><div>${svg}</div>`);
    const el = await page.$('div');
    await el.screenshot({ path: path.join(OUT, `em-${name}.png`), omitBackground: true });
  }
} finally {
  await browser.close();
}
console.log(`wrote ${byName.size} images to ${path.relative(process.cwd(), OUT)}`);
