/**
 * Independent QR Scan-Reliability & Export Verification Script
 *
 * Uses headless Chromium (Puppeteer) to rasterize every QR SVG style and
 * assembled card PNG at realistic print/screen dimensions, then decodes the
 * resulting pixel buffers with `jsqr` (an independent QR decoder) to prove
 * that every single variation resolves to the exact intended URL.
 *
 * Also writes verified standalone SVG & PNG assets to `designs/qr-design-system/`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';
import jsQR from 'jsqr';
import { buildQrSvg } from '../src/components/qr-system/qrSvgBuilder.js';
import { buildAssembledCardSvg } from '../src/components/qr-system/qrExport.js';
import { DEFAULT_SAMPLE_CONFIG, HOLDER_STYLES, QR_STYLES } from '../src/components/qr-system/qrTokens.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../../designs/qr-design-system');
fs.mkdirSync(path.join(OUT_DIR, 'qr-styles'), { recursive: true });
fs.mkdirSync(path.join(OUT_DIR, 'holders'), { recursive: true });
fs.mkdirSync(path.join(OUT_DIR, 'combinations'), { recursive: true });

const TEST_URLS = [
  DEFAULT_SAMPLE_CONFIG.url,
  'https://meeticulous.com/demo/clinic-verma?ref=desk-stand',
];

async function decodeSvgInPage(page, svgString, width, height) {
  const result = await page.evaluate(
    async ({ svg, w, h }) => {
      const img = new Image();
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = url;
      });
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      const imageData = ctx.getImageData(0, 0, w, h);
      return {
        rgba: Array.from(imageData.data),
        pngDataUrl: canvas.toDataURL('image/png'),
      };
    },
    { svg: svgString, w: width, h: height }
  );

  const decoded = jsQR(new Uint8ClampedArray(result.rgba), width, height, {
    inversionAttempts: 'dontInvert',
  });

  return {
    decodedText: decoded ? decoded.data : null,
    pngBase64: result.pngDataUrl.replace(/^data:image\/png;base64,/, ''),
  };
}

async function main() {
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setContent('<!doctype html><html><body></body></html>');

  let failures = 0;

  console.log('\n=== 1. Independent jsQR Verification of QR Styles (2 URLs × 3 Styles) ===');
  for (const url of TEST_URLS) {
    for (const style of QR_STYLES) {
      const { svg, meta } = buildQrSvg(style.id, url, { sizePx: 600 });
      const { decodedText, pngBase64 } = await decodeSvgInPage(page, svg, 600, 600);
      const pass = decodedText === url;
      if (!pass) failures++;
      console.log(
        `${pass ? 'PASS' : 'FAIL'} | ${style.code} (${style.name}) | EC-${meta.errorCorrection} | decoded=${decodedText}`
      );

      // Export default sample URL assets
      if (url === DEFAULT_SAMPLE_CONFIG.url) {
        fs.writeFileSync(path.join(OUT_DIR, 'qr-styles', `${style.id}.svg`), svg, 'utf8');
        fs.writeFileSync(path.join(OUT_DIR, 'qr-styles', `${style.id}.png`), Buffer.from(pngBase64, 'base64'));
      }
    }
  }

  console.log('\n=== 2. Exporting Independent Empty Holders ===');
  for (const holder of HOLDER_STYLES) {
    const { svg } = buildAssembledCardSvg(holder.id, null, DEFAULT_SAMPLE_CONFIG, 'countertop');
    const { pngBase64 } = await decodeSvgInPage(page, svg, 600, 900);
    fs.writeFileSync(path.join(OUT_DIR, 'holders', `${holder.id}-empty.svg`), svg, 'utf8');
    fs.writeFileSync(path.join(OUT_DIR, 'holders', `${holder.id}-empty.png`), Buffer.from(pngBase64, 'base64'));
    console.log(`EXPORTED | ${holder.code} (${holder.name}) empty SVG + PNG`);
  }

  console.log('\n=== 3. Independent jsQR Verification of All 9 Assembled Countertop Cards ===');
  let comboIndex = 1;
  for (const style of QR_STYLES) {
    for (const holder of HOLDER_STYLES) {
      const { svg } = buildAssembledCardSvg(holder.id, style.id, DEFAULT_SAMPLE_CONFIG, 'countertop');
      const { decodedText, pngBase64 } = await decodeSvgInPage(page, svg, 800, 1200);
      const pass = decodedText === DEFAULT_SAMPLE_CONFIG.url;
      if (!pass) failures++;
      console.log(
        `${pass ? 'PASS' : 'FAIL'} | Combo ${comboIndex}: ${style.code} × ${holder.code} | decoded=${decodedText}`
      );
      const stem = `combo-${comboIndex}-${style.id}-${holder.id}`;
      fs.writeFileSync(path.join(OUT_DIR, 'combinations', `${stem}.svg`), svg, 'utf8');
      fs.writeFileSync(path.join(OUT_DIR, 'combinations', `${stem}.png`), Buffer.from(pngBase64, 'base64'));
      comboIndex++;
    }
  }

  await browser.close();

  if (failures > 0) {
    console.error(`\nFAILED: ${failures} QR verification(s) did not decode to the expected URL.`);
    process.exit(1);
  }
  console.log(`\nALL 15 INDEPENDENT jsQR DECODING CHECKS PASSED (6 standalone + 9 assembled cards).`);
  console.log(`Exported assets saved to: ${OUT_DIR}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
