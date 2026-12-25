/**
 * Meeticulous QR Design System — Export Engine
 *
 * Provides clean, self-contained exports for:
 * - Individual QR styles: Scalable SVG + 1200px (300 DPI) PNG
 * - Individual backgrounds (empty slot) & all 9 combinations:
 *   - Vector SVG (exact print aspect ratio)
 *   - High-resolution PNG (300 DPI raster)
 *   - Print-ready PDF sheet (exact 100×150 mm countertop or 89×51 mm visiting card
 *     with 3 mm bleed & crop marks via browser print-to-PDF)
 */
import { BRAND_HEX, PRINT_SPECS } from './qrTokens.js';
import { buildQrSvg } from './qrSvgBuilder.js';

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Exports a single QR style as a pure, standalone scalable SVG.
 */
export function downloadQrSvg(styleId, config) {
  const { svg } = buildQrSvg(styleId, config.url, {
    sizePx: 1000,
    elementCode: config.elementCode,
    elementNumber: config.elementNumber,
  });
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, `meeticulous-${styleId}.svg`);
}

/**
 * Exports a single QR style as a high-resolution PNG (default 1200×1200 px).
 */
export function downloadQrPng(styleId, config, pxSize = 1200) {
  const { svg } = buildQrSvg(styleId, config.url, {
    sizePx: pxSize,
    elementCode: config.elementCode,
    elementNumber: config.elementNumber,
  });
  return rasterizeSvgToPng(svg, pxSize, pxSize, `meeticulous-${styleId}.png`);
}

function rasterizeSvgToPng(svgString, width, height, filename) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = BRAND_HEX.white;
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob((pngBlob) => {
          URL.revokeObjectURL(url);
          if (!pngBlob) return reject(new Error('PNG export failed'));
          triggerDownload(pngBlob, filename);
          resolve();
        }, 'image/png');
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not rasterize SVG'));
    };

    img.src = url;
  });
}

/**
 * Builds a self-contained, print-accurate SVG for any card holder (with any QR style or empty slot).
 * Dimensions use 10px per mm:
 * - Countertop 100 × 150 mm => 1000 × 1500 viewBox
 * - Visiting   89 × 51 mm   => 890 × 510 viewBox
 */
export function buildAssembledCardSvg(holderId, qrStyleId, config, format = 'countertop') {
  const isVisiting = format === 'visiting';
  const W = isVisiting ? 890 : 1000;
  const H = isVisiting ? 510 : 1500;

  const qrData = qrStyleId
    ? buildQrSvg(qrStyleId, config.url, {
        sizePx: 600,
        elementCode: config.elementCode,
        elementNumber: config.elementNumber,
      })
    : null;

  // Strip outer <svg ...> wrapper so we can nest the QR cleanly inside a positioned <svg>
  const embedQr = (x, y, size) => {
    if (!qrData) {
      return (
        `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="28" fill="${BRAND_HEX.cream}" stroke="${BRAND_HEX.border}" stroke-width="5" stroke-dasharray="16 12"/>` +
        `<text x="${x + size / 2}" y="${y + size / 2 + 8}" text-anchor="middle" font-family="Poppins, sans-serif" font-weight="600" font-size="30" fill="${BRAND_HEX.muted}">QR SLOT</text>`
      );
    }
    const inner = qrData.svg
      .replace(/^<svg[^>]*>/, '')
      .replace(/<\/svg>$/, '');
    const vbMatch = qrData.svg.match(/viewBox="([^"]+)"/);
    const vb = vbMatch ? vbMatch[1] : '0 0 40 40';
    return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="${vb}">${inner}</svg>`;
  };

  const headline = escapeXml(config.ctaHeadline);
  const accent = escapeXml(config.ctaAccent);
  const supporting = escapeXml(config.ctaSupporting);
  const hostName = escapeXml(config.hostName);
  const hostRole = escapeXml(config.hostRole);
  const handle = escapeXml(config.handle);
  const elCode = escapeXml(config.elementCode || 'Mt');
  const elNum = escapeXml(config.elementNumber || '09');

  const parts = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" shape-rendering="geometricPrecision">`
  );

  if (isVisiting) {
    // ── VISITING CARD 89 × 51 mm (890 × 510) ──
    if (holderId === 'bg-01') {
      parts.push(`<rect width="${W}" height="${H}" rx="42" fill="${BRAND_HEX.white}" stroke="${BRAND_HEX.border}" stroke-width="4"/>`);
      parts.push(`<line x1="540" y1="36" x2="540" y2="474" stroke="${BRAND_HEX.slotLine}" stroke-width="3"/>`);
      parts.push(`<text x="54" y="92" font-family="'Bricolage Grotesque', Poppins, sans-serif" font-weight="800" font-size="34" letter-spacing="-1.2" fill="${BRAND_HEX.maroon}">Meeticulous</text>`);
      parts.push(`<text x="54" y="232" font-family="'Bricolage Grotesque', Poppins, sans-serif" font-weight="800" font-size="40" letter-spacing="-1.4" fill="${BRAND_HEX.ink}">${headline}</text>`);
      parts.push(`<text x="54" y="286" font-family="Poppins, sans-serif" font-weight="500" font-size="24" fill="${BRAND_HEX.muted}">${hostName} · ${hostRole}</text>`);
      parts.push(`<text x="54" y="446" font-family="Poppins, sans-serif" font-weight="600" font-size="22" fill="${BRAND_HEX.maroon}">${handle}</text>`);
      parts.push(embedQr(585, 115, 260));
    } else if (holderId === 'bg-02') {
      parts.push(`<rect width="${W}" height="${H}" rx="42" fill="${BRAND_HEX.maroon}"/>`);
      parts.push(`<rect x="530" y="0" width="360" height="${H}" fill="${BRAND_HEX.cream}"/>`);
      parts.push(`<text x="54" y="92" font-family="'Bricolage Grotesque', Poppins, sans-serif" font-weight="800" font-size="34" letter-spacing="-1.2" fill="${BRAND_HEX.white}">Meeticulous</text>`);
      parts.push(`<text x="54" y="238" font-family="'Bricolage Grotesque', Poppins, sans-serif" font-weight="800" font-size="40" letter-spacing="-1.4" fill="${BRAND_HEX.white}">${headline}</text>`);
      parts.push(`<text x="54" y="294" font-family="'Bricolage Grotesque', Poppins, sans-serif" font-weight="800" font-size="27" letter-spacing="-0.8" fill="${BRAND_HEX.blush}">${accent}</text>`);
      parts.push(`<text x="54" y="446" font-family="Poppins, sans-serif" font-weight="500" font-size="24" fill="${BRAND_HEX.blush}">${hostName}</text>`);
      parts.push(`<rect x="568" y="98" width="284" height="284" rx="30" fill="${BRAND_HEX.white}"/>`);
      parts.push(embedQr(582, 112, 256));
    } else {
      parts.push(`<rect width="${W}" height="${H}" rx="42" fill="${BRAND_HEX.ink}"/>`);
      parts.push(`<rect x="520" y="0" width="370" height="${H}" fill="${BRAND_HEX.blush}"/>`);
      parts.push(`<circle cx="62" cy="78" r="8" fill="${BRAND_HEX.pink}"/>`);
      parts.push(`<text x="82" y="86" font-family="Poppins, sans-serif" font-weight="600" font-size="20" letter-spacing="2" fill="${BRAND_HEX.blush}">INSTANT BOOKING</text>`);
      parts.push(`<text x="54" y="226" font-family="'Bricolage Grotesque', Poppins, sans-serif" font-weight="800" font-size="40" letter-spacing="-1.4" fill="${BRAND_HEX.white}">${headline}</text>`);
      parts.push(`<text x="54" y="280" font-family="Poppins, sans-serif" font-weight="500" font-size="24" fill="${BRAND_HEX.blush}">${hostName}</text>`);
      parts.push(`<text x="54" y="446" font-family="'Bricolage Grotesque', Poppins, sans-serif" font-weight="800" font-size="28" fill="${BRAND_HEX.white}">Meeticulous</text>`);
      parts.push(`<rect x="564" y="96" width="286" height="286" rx="28" fill="${BRAND_HEX.white}"/>`);
      parts.push(embedQr(578, 110, 258));
    }
  } else {
    // ── COUNTERTOP CARD 100 × 150 mm (1000 × 1500) ──
    if (holderId === 'bg-01') {
      parts.push(`<rect width="${W}" height="${H}" rx="64" fill="${BRAND_HEX.white}" stroke="${BRAND_HEX.border}" stroke-width="5"/>`);
      parts.push(`<text x="500" y="138" text-anchor="middle" font-family="'Bricolage Grotesque', Poppins, sans-serif" font-weight="800" font-size="52" letter-spacing="-2" fill="${BRAND_HEX.maroon}">Meeticulous</text>`);
      parts.push(`<rect x="440" y="176" width="120" height="5" rx="2.5" fill="${BRAND_HEX.border}"/>`);
      parts.push(`<rect x="150" y="250" width="700" height="700" rx="52" fill="${BRAND_HEX.white}" stroke="${BRAND_HEX.border}" stroke-width="4"/>`);
      parts.push(embedQr(185, 285, 630));
      parts.push(`<text x="500" y="1080" text-anchor="middle" font-family="'Bricolage Grotesque', Poppins, sans-serif" font-weight="800" font-size="58" letter-spacing="-2" fill="${BRAND_HEX.ink}">${headline}</text>`);
      parts.push(`<text x="500" y="1146" text-anchor="middle" font-family="Poppins, sans-serif" font-weight="400" font-size="30" fill="${BRAND_HEX.muted}">${supporting}</text>`);
      parts.push(`<line x1="90" y1="1290" x2="910" y2="1290" stroke="${BRAND_HEX.slotLine}" stroke-width="3"/>`);
      parts.push(`<text x="90" y="1364" font-family="Poppins, sans-serif" font-weight="600" font-size="32" fill="${BRAND_HEX.ink}">${hostName}</text>`);
      parts.push(`<text x="90" y="1408" font-family="Poppins, sans-serif" font-weight="400" font-size="26" fill="${BRAND_HEX.muted}">${hostRole}</text>`);
    } else if (holderId === 'bg-02') {
      parts.push(`<rect width="${W}" height="${H}" rx="64" fill="${BRAND_HEX.cream}" stroke="${BRAND_HEX.border}" stroke-width="5"/>`);
      parts.push(`<path d="M 0 64 Q 0 0 64 0 L 936 0 Q 1000 0 1000 64 L 1000 660 L 0 660 Z" fill="${BRAND_HEX.maroon}"/>`);
      parts.push(`<text x="80" y="128" font-family="'Bricolage Grotesque', Poppins, sans-serif" font-weight="800" font-size="46" letter-spacing="-1.6" fill="${BRAND_HEX.white}">Meeticulous</text>`);
      parts.push(`<text x="80" y="280" font-family="'Bricolage Grotesque', Poppins, sans-serif" font-weight="800" font-size="60" letter-spacing="-2.2" fill="${BRAND_HEX.white}">${headline}</text>`);
      parts.push(`<text x="80" y="346" font-family="'Bricolage Grotesque', Poppins, sans-serif" font-weight="800" font-size="40" letter-spacing="-1.2" fill="${BRAND_HEX.blush}">${accent}</text>`);
      // White QR plinth bridging maroon & cream
      parts.push(`<rect x="130" y="420" width="740" height="740" rx="56" fill="${BRAND_HEX.white}" stroke="${BRAND_HEX.white}" stroke-width="8"/>`);
      parts.push(embedQr(165, 455, 670));
      parts.push(`<text x="500" y="1272" text-anchor="middle" font-family="'Bricolage Grotesque', Poppins, sans-serif" font-weight="800" font-size="38" fill="${BRAND_HEX.ink}">${hostName}</text>`);
      parts.push(`<text x="500" y="1320" text-anchor="middle" font-family="Poppins, sans-serif" font-weight="500" font-size="28" fill="${BRAND_HEX.muted}">${hostRole}</text>`);
      parts.push(`<rect x="150" y="1364" width="700" height="62" rx="31" fill="${BRAND_HEX.blush}"/>`);
      parts.push(`<text x="500" y="1404" text-anchor="middle" font-family="Poppins, sans-serif" font-weight="600" font-size="22" fill="${BRAND_HEX.maroon}">${handle}</text>`);
    } else {
      parts.push(`<rect width="${W}" height="${H}" rx="64" fill="${BRAND_HEX.white}" stroke="${BRAND_HEX.ink}" stroke-width="7"/>`);
      parts.push(`<path d="M 0 64 Q 0 0 64 0 L 936 0 Q 1000 0 1000 64 L 1000 340 L 0 340 Z" fill="${BRAND_HEX.ink}"/>`);
      parts.push(`<rect x="0" y="340" width="1000" height="840" fill="${BRAND_HEX.blush}"/>`);
      parts.push(`<circle cx="290" cy="94" r="9" fill="${BRAND_HEX.pink}"/>`);
      parts.push(`<text x="314" y="103" font-family="Poppins, sans-serif" font-weight="600" font-size="23" letter-spacing="2.2" fill="${BRAND_HEX.blush}">CAMERA SCAN · NO APP NEEDED</text>`);
      parts.push(`<text x="500" y="206" text-anchor="middle" font-family="'Bricolage Grotesque', Poppins, sans-serif" font-weight="800" font-size="62" letter-spacing="-2" fill="${BRAND_HEX.white}">${headline}</text>`);
      parts.push(`<rect x="330" y="246" width="340" height="54" rx="27" fill="${BRAND_HEX.maroon}"/>`);
      parts.push(`<text x="500" y="282" text-anchor="middle" font-family="Poppins, sans-serif" font-weight="600" font-size="25" fill="${BRAND_HEX.white}">Point camera below ↓</text>`);
      // White QR plinth inside blush action stage
      parts.push(`<rect x="135" y="405" width="730" height="730" rx="48" fill="${BRAND_HEX.white}"/>`);
      parts.push(embedQr(170, 440, 660));
      parts.push(`<text x="500" y="1268" text-anchor="middle" font-family="Poppins, sans-serif" font-weight="500" font-size="28" fill="${BRAND_HEX.inkSoft}">${supporting}</text>`);
      parts.push(`<line x1="80" y1="1320" x2="920" y2="1320" stroke="${BRAND_HEX.slotLine}" stroke-width="3"/>`);
      parts.push(`<text x="80" y="1392" font-family="Poppins, sans-serif" font-weight="700" font-size="30" fill="${BRAND_HEX.ink}">${hostName}</text>`);
      parts.push(`<text x="80" y="1434" font-family="Poppins, sans-serif" font-weight="400" font-size="24" fill="${BRAND_HEX.muted}">${hostRole}</text>`);
      parts.push(`<text x="920" y="1410" text-anchor="end" font-family="'Bricolage Grotesque', Poppins, sans-serif" font-weight="800" font-size="34" fill="${BRAND_HEX.maroon}">Meeticulous</text>`);
    }
  }

  parts.push('</svg>');
  return { svg: parts.join(''), width: W, height: H };
}

/**
 * Downloads an assembled card (or empty background holder) as SVG or 300 DPI PNG.
 */
export function downloadCardAsset(holderId, qrStyleId, config, format = 'countertop', ext = 'png') {
  const { svg, width, height } = buildAssembledCardSvg(holderId, qrStyleId, config, format);
  const tag = qrStyleId ? `${qrStyleId}-${holderId}` : `${holderId}-empty`;
  const filename = `meeticulous-${tag}-${format}.${ext}`;

  if (ext === 'svg') {
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    triggerDownload(blob, filename);
    return Promise.resolve();
  }
  // 300 DPI print raster (~1.2x base 10px/mm => 1200×1800 for countertop, 1068×612 for visiting)
  const scale = 1.2;
  return rasterizeSvgToPng(svg, Math.round(width * scale), Math.round(height * scale), filename);
}

/**
 * Opens a Print-Ready PDF sheet in a clean print window with exact mm trim dimensions,
 * 3 mm bleed area, and corner crop marks so the user can immediately Save as PDF
 * or send straight to a commercial printer.
 */
export function openPrintReadyPdf(holderId, qrStyleId, config, format = 'countertop') {
  const spec = PRINT_SPECS[format] || PRINT_SPECS.countertop;
  const { svg } = buildAssembledCardSvg(holderId, qrStyleId, config, format);
  const label = qrStyleId ? `${qrStyleId.toUpperCase()} × ${holderId.toUpperCase()}` : `${holderId.toUpperCase()} (Empty Holder)`;

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Meeticulous Print-Ready PDF — ${label}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@700;800&family=Instrument+Serif:ital@1&family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet" />
<style>
  @page { size: ${spec.bleedMm.width + 20}mm ${spec.bleedMm.height + 24}mm; margin: 0; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body {
    margin: 0; padding: 12mm 10mm;
    background: ${BRAND_HEX.cream}; color: ${BRAND_HEX.ink};
    font-family: Poppins, sans-serif;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    min-height: 100vh;
  }
  .toolbar {
    margin-bottom: 16px; display: flex; align-items: center; gap: 12px;
    background: ${BRAND_HEX.white}; border: 1.5px solid ${BRAND_HEX.border}; border-radius: 999px;
    padding: 8px 18px; font-size: 13px;
  }
  .btn {
    background: ${BRAND_HEX.maroon}; color: ${BRAND_HEX.white}; border: none; border-radius: 999px;
    padding: 8px 18px; font-family: Poppins, sans-serif; font-weight: 600; cursor: pointer;
  }
  .sheet {
    position: relative;
    width: ${spec.bleedMm.width}mm;
    height: ${spec.bleedMm.height}mm;
    background: ${BRAND_HEX.white};
    display: flex; align-items: center; justify-content: center;
  }
  .trim {
    width: ${spec.trimMm.width}mm;
    height: ${spec.trimMm.height}mm;
  }
  .trim svg { width: 100%; height: 100%; display: block; }
  .crop { position: absolute; width: 4mm; height: 4mm; border-color: ${BRAND_HEX.ink}; }
  .tl { top: 3mm; left: 3mm; border-top: 0.25mm solid; border-left: 0.25mm solid; }
  .tr { top: 3mm; right: 3mm; border-top: 0.25mm solid; border-right: 0.25mm solid; }
  .bl { bottom: 3mm; left: 3mm; border-bottom: 0.25mm solid; border-left: 0.25mm solid; }
  .br { bottom: 3mm; right: 3mm; border-bottom: 0.25mm solid; border-right: 0.25mm solid; }
  .slug {
    margin-top: 6mm; font-size: 9pt; color: ${BRAND_HEX.muted}; text-align: center;
  }
  @media print {
    body { background: ${BRAND_HEX.white}; padding: 0; }
    .toolbar { display: none !important; }
  }
</style>
</head>
<body>
  <div class="toolbar">
    <span><strong>${spec.name}</strong> · Trim ${spec.trimMm.width}×${spec.trimMm.height} mm · 3 mm bleed</span>
    <button class="btn" onclick="window.print()">Print / Save as PDF</button>
  </div>
  <div class="sheet">
    <span class="crop tl"></span><span class="crop tr"></span>
    <span class="crop bl"></span><span class="crop br"></span>
    <div class="trim">${svg}</div>
  </div>
  <div class="slug">Meeticulous QR System · ${label} · Trim ${spec.trimMm.width}×${spec.trimMm.height} mm · ${spec.finishNote}</div>
</body>
</html>`;

  const win = window.open('', '_blank');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
  }
}
