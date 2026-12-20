/**
 * Meeticulous QR SVG Builder
 *
 * Pure, framework-agnostic SVG generator for all three QR visual styles.
 * Produces 100% self-contained, scalable, standards-compliant SVG markup
 * (zero external image references so exported SVGs work anywhere).
 *
 * All three styles encode the exact same configurable URL via `buildQrMatrix`.
 */
import { BRAND_HEX } from './qrTokens.js';
import {
  buildQrMatrix,
  getSafeCenterBox,
  isAlignmentModule,
  isFinderZone,
  isTimingModule,
} from './qrMatrix.js';

// Exact untouched official Meeticulous `ee` path from design-system/assets/01-logo/mark/mt-ee-mark-primary.svg
const OFFICIAL_EE_PATH =
  'M14 63 C30 62 55 56 62 44 C68 30 55 18 42 22 C25 27 18 50 22 68 C26 86 50 92 72 78 C90 66 110 58 122 46 C130 34 118 18 104 22 C88 27 80 50 84 68 C88 86 112 92 138 74';

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function inBox(r, c, box) {
  if (!box) return false;
  return r >= box.start && r <= box.end && c >= box.start && c <= box.end;
}

/**
 * QR 01 — Signature Minimal
 * Precision, simplicity and trust. EC Level Q, zero center obstruction.
 */
function buildMinimalSvg(value, { sizePx = 280, quietZone = 4 } = {}) {
  const matrix = buildQrMatrix(value, 'Q');
  const { size, modules, finderOrigins } = matrix;
  const total = size + quietZone * 2;
  const ink = BRAND_HEX.ink;

  const parts = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${sizePx}" height="${sizePx}" viewBox="0 0 ${total} ${total}" shape-rendering="geometricPrecision" role="img" aria-label="Meeticulous QR Code — Signature Minimal">`
  );
  parts.push(`<rect width="${total}" height="${total}" fill="${BRAND_HEX.white}"/>`);

  // Finder patterns — crisp architectural geometry (1:1:3:1:1 ratio preserved)
  for (const f of finderOrigins) {
    const x = f.c + quietZone;
    const y = f.r + quietZone;
    parts.push(
      `<rect x="${x + 0.5}" y="${y + 0.5}" width="6" height="6" rx="0.55" fill="none" stroke="${ink}" stroke-width="1"/>`
    );
    parts.push(`<rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx="0.3" fill="${ink}"/>`);
  }

  // Data, timing & alignment modules — seamless high-contrast precision squares
  const rects = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!modules[r][c] || isFinderZone(r, c, size)) continue;
      const x = (c + quietZone - 0.01).toFixed(2);
      const y = (r + quietZone - 0.01).toFixed(2);
      rects.push(`<rect x="${x}" y="${y}" width="1.02" height="1.02"/>`);
    }
  }
  parts.push(`<g fill="${ink}">${rects.join('')}</g>`);
  parts.push('</svg>');

  return {
    svg: parts.join(''),
    meta: {
      styleId: 'qr-01',
      version: matrix.version,
      moduleCount: size,
      errorCorrection: 'Q',
      quietZoneModules: quietZone,
      centerAreaFraction: 0,
      value: matrix.value,
    },
  };
}

/**
 * QR 02 — Meeticulous Signature
 * Recognisable Loop & Slot brand identity: rounded horizontal capsule runs,
 * custom maroon Loop & Slot finder frames, and safe white-buffered official `ee` mark.
 * Uses EC Level H (30% recovery) with <=14% center mark area.
 */
function buildSignatureSvg(value, { sizePx = 280, quietZone = 4 } = {}) {
  const matrix = buildQrMatrix(value, 'H');
  const { size, modules, finderOrigins, alignmentCenters } = matrix;
  const total = size + quietZone * 2;
  const centerBox = getSafeCenterBox(size, 0.21);

  const ink = BRAND_HEX.ink;
  const maroon = BRAND_HEX.maroon;
  const blush = BRAND_HEX.blush;

  const parts = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${sizePx}" height="${sizePx}" viewBox="0 0 ${total} ${total}" shape-rendering="geometricPrecision" role="img" aria-label="Meeticulous QR Code — Meeticulous Signature">`
  );
  parts.push(`<rect width="${total}" height="${total}" fill="${BRAND_HEX.white}"/>`);

  // Custom Loop & Slot finder patterns (rounded 20%-scale frames in Meeticulous maroon)
  for (const f of finderOrigins) {
    const x = f.c + quietZone;
    const y = f.r + quietZone;
    const coreColor = f.id === 'tr' ? maroon : ink;
    parts.push(
      `<rect x="${x + 0.5}" y="${y + 0.5}" width="6" height="6" rx="1.65" fill="none" stroke="${maroon}" stroke-width="1.02"/>`
    );
    parts.push(`<rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx="0.9" fill="${coreColor}"/>`);
  }

  // Data modules — smooth horizontal Loop & Slot capsules for contiguous runs, rounded slots for singles
  const inkShapes = [];
  const maroonShapes = [];

  for (let r = 0; r < size; r++) {
    let c = 0;
    while (c < size) {
      if (
        !modules[r][c] ||
        isFinderZone(r, c, size) ||
        inBox(r, c, centerBox)
      ) {
        c++;
        continue;
      }

      // Preserve crisp alignment & timing modules individually for maximum optical reliability
      if (isTimingModule(r, c) || isAlignmentModule(r, c, alignmentCenters)) {
        const x = (c + quietZone + 0.08).toFixed(2);
        const y = (r + quietZone + 0.08).toFixed(2);
        const target = isAlignmentModule(r, c, alignmentCenters) ? maroonShapes : inkShapes;
        target.push(`<rect x="${x}" y="${y}" width="0.84" height="0.84" rx="0.28"/>`);
        c++;
        continue;
      }

      // Group contiguous horizontal data modules into a Loop & Slot capsule
      let runEnd = c;
      while (
        runEnd + 1 < size &&
        modules[r][runEnd + 1] &&
        !isFinderZone(r, runEnd + 1, size) &&
        !inBox(r, runEnd + 1, centerBox) &&
        !isTimingModule(r, runEnd + 1) &&
        !isAlignmentModule(r, runEnd + 1, alignmentCenters)
      ) {
        runEnd++;
      }

      const runLen = runEnd - c + 1;
      const x = (c + quietZone + 0.08).toFixed(2);
      const y = (r + quietZone + 0.09).toFixed(2);
      const w = (runLen - 0.16).toFixed(2);
      const h = '0.82';
      const rx = runLen === 1 ? '0.38' : '0.41';
      inkShapes.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}"/>`);

      c = runEnd + 1;
    }
  }

  parts.push(`<g fill="${ink}">${inkShapes.join('')}</g>`);
  if (maroonShapes.length > 0) {
    parts.push(`<g fill="${maroon}">${maroonShapes.join('')}</g>`);
  }

  // Safe central Meeticulous `ee` mark (white quiet buffer + soft blush fill + official ee stroke)
  const bx = centerBox.start + quietZone;
  const by = centerBox.start + quietZone;
  const bw = centerBox.span;
  const pad = 0.35;
  const innerX = bx + pad;
  const innerY = by + pad;
  const innerW = bw - pad * 2;

  parts.push(`<rect x="${bx}" y="${by}" width="${bw}" height="${bw}" rx="1.25" fill="${BRAND_HEX.white}"/>`);
  parts.push(
    `<rect x="${innerX.toFixed(2)}" y="${innerY.toFixed(2)}" width="${innerW.toFixed(2)}" height="${innerW.toFixed(2)}" rx="1.0" fill="${blush}" stroke="${maroon}" stroke-width="0.2"/>`
  );

  // Place official ee path centered inside innerW (native path spans ~x:4..148, y:16..92 => 144x76)
  const eeScale = (innerW * 0.72) / 140;
  const eeCx = innerX + innerW / 2;
  const eeCy = innerY + innerW / 2;
  parts.push(
    `<g transform="translate(${eeCx.toFixed(2)} ${eeCy.toFixed(2)}) scale(${eeScale.toFixed(4)}) translate(-76 -55)">` +
      `<path transform="translate(-4.8 0) skewX(5)" d="${OFFICIAL_EE_PATH}" fill="none" stroke="${maroon}" stroke-width="19" stroke-linecap="round" stroke-linejoin="round"/>` +
      `</g>`
  );

  parts.push('</svg>');

  return {
    svg: parts.join(''),
    meta: {
      styleId: 'qr-02',
      version: matrix.version,
      moduleCount: size,
      errorCorrection: 'H',
      quietZoneModules: quietZone,
      centerAreaFraction: Number(centerBox.areaFraction.toFixed(3)),
      value: matrix.value,
    },
  };
}

/**
 * QR 03 — Periodic Identity
 * Structured modular square lattice inspired by the Periodic Table of Elements (`Mt` · 09).
 * Uses EC Level H (30% recovery), crisp micro-gapped square tiles, element-framed finders,
 * central periodic tile (`09` / `Mt`), and subtle outer coordinate ticks outside the 4-module quiet zone.
 */
function buildPeriodicSvg(
  value,
  { sizePx = 280, quietZone = 4, elementCode = 'Mt', elementNumber = '09' } = {}
) {
  const matrix = buildQrMatrix(value, 'H');
  const { size, modules, finderOrigins, alignmentCenters } = matrix;
  // Extra 0.75-module outer frame margin so coordinate ticks sit STRICTLY outside the 4-module quiet zone
  const outerPad = 0.75;
  const offset = quietZone + outerPad;
  const total = size + offset * 2;
  const centerBox = getSafeCenterBox(size, 0.22);

  const ink = BRAND_HEX.ink;
  const maroon = BRAND_HEX.maroon;
  const rose = BRAND_HEX.rose;
  const pinkSoft = BRAND_HEX.pinkSoft;

  const parts = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${sizePx}" height="${sizePx}" viewBox="0 0 ${total} ${total}" shape-rendering="geometricPrecision" role="img" aria-label="Meeticulous QR Code — Periodic Identity">`
  );
  parts.push(`<rect width="${total}" height="${total}" fill="${BRAND_HEX.white}"/>`);

  // Subtle architectural periodic-table corner brackets strictly outside the 4-module quiet zone
  const tickLen = 2.2;
  const tStroke = 0.22;
  const m = 0.45;
  const max = total - m;
  parts.push(
    `<g fill="none" stroke="${maroon}" stroke-width="${tStroke}" stroke-linecap="round" opacity="0.55">` +
      `<path d="M ${m} ${m + tickLen} L ${m} ${m + 0.5} Q ${m} ${m} ${m + 0.5} ${m} L ${m + tickLen} ${m}"/>` +
      `<path d="M ${max - tickLen} ${m} L ${max - 0.5} ${m} Q ${max} ${m} ${max} ${m + 0.5} L ${max} ${m + tickLen}"/>` +
      `<path d="M ${m} ${max - tickLen} L ${m} ${max - 0.5} Q ${m} ${max} ${m + 0.5} ${max} L ${m + tickLen} ${max}"/>` +
      `<path d="M ${max - tickLen} ${max} L ${max - 0.5} ${max} Q ${max} ${max} ${max} ${max - 0.5} L ${max} ${max - tickLen}"/>` +
      `</g>`
  );

  // Finder patterns — Periodic Element Frames (crisp maroon outer frame + deep ink nucleus)
  for (const f of finderOrigins) {
    const x = f.c + offset;
    const y = f.r + offset;
    parts.push(
      `<rect x="${x + 0.5}" y="${y + 0.5}" width="6" height="6" rx="0.85" fill="none" stroke="${maroon}" stroke-width="1.02"/>`
    );
    parts.push(`<rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx="0.38" fill="${ink}"/>`);
  }

  // Modular periodic square lattice (0.80 cell scale, crisp 0.20 structured grid gap)
  const inkTiles = [];
  const accentTiles = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!modules[r][c] || isFinderZone(r, c, size) || inBox(r, c, centerBox)) continue;
      const x = (c + offset + 0.1).toFixed(2);
      const y = (r + offset + 0.1).toFixed(2);
      if (isAlignmentModule(r, c, alignmentCenters)) {
        accentTiles.push(`<rect x="${x}" y="${y}" width="0.82" height="0.82" rx="0.16"/>`);
      } else {
        inkTiles.push(`<rect x="${x}" y="${y}" width="0.80" height="0.80" rx="0.15"/>`);
      }
    }
  }
  parts.push(`<g fill="${ink}">${inkTiles.join('')}</g>`);
  if (accentTiles.length > 0) {
    parts.push(`<g fill="${maroon}">${accentTiles.join('')}</g>`);
  }

  // Central Periodic Element Tile (white quiet buffer + structured element box)
  const bx = centerBox.start + offset;
  const by = centerBox.start + offset;
  const bw = centerBox.span;
  const pad = 0.35;
  const ix = bx + pad;
  const iy = by + pad;
  const iw = bw - pad * 2;

  const safeNum = escapeXml(elementNumber || '09');
  const safeSym = escapeXml(elementCode || 'Mt');

  parts.push(`<rect x="${bx}" y="${by}" width="${bw}" height="${bw}" rx="0.9" fill="${BRAND_HEX.white}"/>`);
  parts.push(
    `<rect x="${ix.toFixed(2)}" y="${iy.toFixed(2)}" width="${iw.toFixed(2)}" height="${iw.toFixed(2)}" rx="0.65" fill="${pinkSoft}" stroke="${maroon}" stroke-width="0.26"/>`
  );
  // Top-left atomic index
  parts.push(
    `<text x="${(ix + iw * 0.14).toFixed(2)}" y="${(iy + iw * 0.28).toFixed(2)}" font-family="Poppins, sans-serif" font-weight="600" font-size="${(iw * 0.19).toFixed(2)}" fill="${maroon}">${safeNum}</text>`
  );
  // Top-right booked dot accent
  parts.push(
    `<circle cx="${(ix + iw * 0.84).toFixed(2)}" cy="${(iy + iw * 0.21).toFixed(2)}" r="${(iw * 0.065).toFixed(2)}" fill="${rose}"/>`
  );
  // Central element symbol ("Mt")
  parts.push(
    `<text x="${(ix + iw * 0.5).toFixed(2)}" y="${(iy + iw * 0.69).toFixed(2)}" text-anchor="middle" font-family="'Bricolage Grotesque', Poppins, sans-serif" font-weight="800" font-size="${(iw * 0.44).toFixed(2)}" letter-spacing="-0.04em" fill="${ink}">${safeSym}</text>`
  );
  // Bottom micro-bar
  parts.push(
    `<rect x="${(ix + iw * 0.24).toFixed(2)}" y="${(iy + iw * 0.82).toFixed(2)}" width="${(iw * 0.52).toFixed(2)}" height="${(iw * 0.055).toFixed(2)}" rx="0.12" fill="${maroon}" opacity="0.8"/>`
  );

  parts.push('</svg>');

  return {
    svg: parts.join(''),
    meta: {
      styleId: 'qr-03',
      version: matrix.version,
      moduleCount: size,
      errorCorrection: 'H',
      quietZoneModules: quietZone,
      centerAreaFraction: Number(centerBox.areaFraction.toFixed(3)),
      value: matrix.value,
    },
  };
}

/**
 * Unified dispatcher: generates standalone SVG string + engineering metadata for any QR style ID.
 */
export function buildQrSvg(styleId, value, options = {}) {
  switch (styleId) {
    case 'qr-01':
      return buildMinimalSvg(value, options);
    case 'qr-02':
      return buildSignatureSvg(value, options);
    case 'qr-03':
      return buildPeriodicSvg(value, options);
    default:
      return buildMinimalSvg(value, options);
  }
}
