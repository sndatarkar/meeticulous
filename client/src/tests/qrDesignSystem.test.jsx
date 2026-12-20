import { beforeAll, describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { buildQrMatrix, getSafeCenterBox, isFinderZone } from '../components/qr-system/qrMatrix';
import { buildQrSvg } from '../components/qr-system/qrSvgBuilder';
import { buildAssembledCardSvg } from '../components/qr-system/qrExport';
import { QrCode } from '../components/qr-system/QrCodeStyles';
import { QrCardHolder } from '../components/qr-system/QrCardHolders';
import { DEFAULT_SAMPLE_CONFIG, HOLDER_STYLES, QR_STYLES } from '../components/qr-system/qrTokens';

// Exports read brand tokens from the page's CSS; give the test page the white token
// brand.css ships, so the exported SVG carries a real colour as it does in the browser.
beforeAll(() => { document.documentElement.style.setProperty('--mt-white', '#FFFFFF'); });

const SAMPLE_URL = DEFAULT_SAMPLE_CONFIG.url;
const ALT_URL = 'https://meeticulous.com/demo/studio-kora?src=countertop';

describe('Meeticulous QR Matrix Engine', () => {
  it('encodes identical configurable payloads with ISO finder origins', () => {
    const m1 = buildQrMatrix(SAMPLE_URL, 'Q');
    const m2 = buildQrMatrix(SAMPLE_URL, 'H');

    expect(m1.value).toBe(SAMPLE_URL);
    expect(m2.value).toBe(SAMPLE_URL);
    expect(m1.size).toBeGreaterThanOrEqual(21);
    expect(m2.size).toBeGreaterThanOrEqual(21);
    expect(m1.finderOrigins).toHaveLength(3);
    expect(isFinderZone(0, 0, m1.size)).toBe(true);
    expect(isFinderZone(0, m1.size - 1, m1.size)).toBe(true);
    expect(isFinderZone(m1.size - 1, 0, m1.size)).toBe(true);
  });

  it('keeps center logo/element cutout well within EC-H 30% recovery budget', () => {
    const matrix = buildQrMatrix(SAMPLE_URL, 'H');
    const box = getSafeCenterBox(matrix.size, 0.22);
    expect(box.areaFraction).toBeLessThanOrEqual(0.16);
    expect(box.start).toBeGreaterThanOrEqual(8);
    expect(box.end).toBeLessThanOrEqual(matrix.size - 9);
  });
});

describe('Three Independent QR Visual Styles', () => {
  it.each(QR_STYLES)('$code ($name) produces standalone SVG with >=4 module quiet zone', (style) => {
    const { svg, meta } = buildQrSvg(style.id, SAMPLE_URL, { sizePx: 320 });
    expect(svg.startsWith('<svg ')).toBe(true);
    expect(svg.endsWith('</svg>')).toBe(true);
    expect(svg).toContain('fill="#FFFFFF"');
    expect(meta.styleId).toBe(style.id);
    expect(meta.quietZoneModules).toBeGreaterThanOrEqual(4);
    expect(meta.errorCorrection).toBe(style.errorCorrection);
    expect(meta.value).toBe(SAMPLE_URL);
  });

  it('updates SVG output cleanly when payload URL changes', () => {
    for (const style of QR_STYLES) {
      const a = buildQrSvg(style.id, SAMPLE_URL);
      const b = buildQrSvg(style.id, ALT_URL);
      expect(a.svg).not.toBe(b.svg);
      expect(b.meta.value).toBe(ALT_URL);
    }
  });
});

describe('Modular 3x3 Combination System', () => {
  it('renders all 3 holders independently with an empty QR slot placeholder', () => {
    for (const holder of HOLDER_STYLES) {
      const { unmount } = render(
        <QrCardHolder holderId={holder.id} config={DEFAULT_SAMPLE_CONFIG} format="countertop" qrSlot={null} />
      );
      expect(screen.getByText('QR Slot')).toBeInTheDocument();
      unmount();
    }
  });

  it('renders all 9 QR x Holder combinations in both countertop and visiting formats', () => {
    for (const format of ['countertop', 'visiting']) {
      for (const qr of QR_STYLES) {
        for (const holder of HOLDER_STYLES) {
          const { container, unmount } = render(
            <QrCardHolder
              holderId={holder.id}
              config={DEFAULT_SAMPLE_CONFIG}
              format={format}
              qrSlot={<QrCode styleId={qr.id} value={SAMPLE_URL} size={200} />}
            />
          );
          expect(container.querySelector(`[data-holder-id="${holder.id}"]`)).not.toBeNull();
          expect(container.querySelector(`[data-holder-format="${format}"]`)).not.toBeNull();
          expect(container.querySelector(`[data-qr-style="${qr.id}"]`)).not.toBeNull();
          unmount();
        }
      }
    }
  });

  it('generates print-ready SVG exports for all 9 combinations and empty holders', () => {
    for (const holder of HOLDER_STYLES) {
      const empty = buildAssembledCardSvg(holder.id, null, DEFAULT_SAMPLE_CONFIG, 'countertop');
      expect(empty.svg).toContain('QR SLOT');
      expect(empty.width).toBe(1000);
      expect(empty.height).toBe(1500);

      for (const qr of QR_STYLES) {
        const assembled = buildAssembledCardSvg(holder.id, qr.id, DEFAULT_SAMPLE_CONFIG, 'visiting');
        expect(assembled.svg.startsWith('<svg ')).toBe(true);
        expect(assembled.width).toBe(890);
        expect(assembled.height).toBe(510);
      }
    }
  });
});
