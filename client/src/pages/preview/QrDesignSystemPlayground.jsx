/**
 * Meeticulous QR Design System Playground
 *
 * Isolated design exploration route: /preview/qr-design-system
 * Demonstrates:
 * - Section A: Three independent QR visual styles (QR 01, QR 02, QR 03)
 * - Section B: Three independent card/background holders with empty QR slots
 * - Section C: Full 9-combination modular matrix (3 QR × 3 Backgrounds)
 * - Section D: Five realistic physical-world mockups
 * - Section E: Design critique, print specs & Top 3 recommended combinations
 */
import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  Layers,
  Printer,
  QrCode as QrIcon,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import {
  BRAND_ASSETS,
  BRAND_COLORS,
  CTA_PRESETS,
  DEFAULT_SAMPLE_CONFIG,
  HOLDER_STYLES,
  PRINT_SPECS,
  QR_STYLES,
  TOP_RECOMMENDATIONS,
} from '../../components/qr-system/qrTokens';
import { QrCode, verifyQrSvgInBrowser } from '../../components/qr-system/QrCodeStyles';
import { QrCardHolder } from '../../components/qr-system/QrCardHolders';
import { QrPhysicalMockups } from '../../components/qr-system/QrMockups';
import {
  downloadCardAsset,
  downloadQrPng,
  downloadQrSvg,
  openPrintReadyPdf,
} from '../../components/qr-system/qrExport';

function SectionHeader({ letter, title, subtitle }) {
  return (
    <div className="mb-6 flex flex-col gap-1.5 border-t-2 pt-8" style={{ borderColor: BRAND_COLORS.ink }}>
      <div className="flex items-center gap-2">
        <span
          className="inline-flex items-center rounded-full px-3 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em]"
          style={{ backgroundColor: BRAND_COLORS.maroon, color: BRAND_COLORS.white }}
        >
          Section {letter}
        </span>
      </div>
      <h2
        className="m-0 font-display text-[28px] font-extrabold leading-tight tracking-[-0.035em] sm:text-[32px]"
        style={{ color: BRAND_COLORS.ink }}
      >
        {title}
      </h2>
      <p className="m-0 max-w-[70ch] text-[14.5px] leading-relaxed" style={{ color: BRAND_COLORS.muted }}>
        {subtitle}
      </p>
    </div>
  );
}

export default function QrDesignSystemPlayground() {
  const [config, setConfig] = useState(DEFAULT_SAMPLE_CONFIG);
  const [format, setFormat] = useState('countertop');
  const [activePreset, setActivePreset] = useState('appointment');
  const [verifications, setVerifications] = useState({});
  const [verifying, setVerifying] = useState(false);

  const isPlaceholderUrl = config.url === DEFAULT_SAMPLE_CONFIG.url;

  // Run independent browser-side jsQR verification whenever the URL changes
  useEffect(() => {
    let cancelled = false;
    setVerifying(true);

    Promise.all(
      QR_STYLES.map(async (style) => {
        const res = await verifyQrSvgInBrowser(style.id, config.url, {
          elementCode: config.elementCode,
          elementNumber: config.elementNumber,
        });
        return [style.id, res];
      })
    ).then((entries) => {
      if (cancelled) return;
      setVerifications(Object.fromEntries(entries));
      setVerifying(false);
    });

    return () => {
      cancelled = true;
    };
  }, [config.url, config.elementCode, config.elementNumber]);

  const applyPreset = (preset) => {
    setActivePreset(preset.id);
    setConfig((prev) => ({
      ...prev,
      ctaHeadline: preset.headline,
      ctaAccent: preset.accent,
      ctaSupporting: preset.supporting,
    }));
  };

  const handleUrlChange = (nextUrl) => {
    const cleanHandle = nextUrl.replace(/^https?:\/\//i, '').slice(0, 44);
    setConfig((prev) => ({
      ...prev,
      url: nextUrl,
      handle: cleanHandle || prev.handle,
    }));
  };

  const resetSample = () => {
    setActivePreset('appointment');
    setConfig(DEFAULT_SAMPLE_CONFIG);
  };

  const allVerified =
    !verifying &&
    QR_STYLES.every((s) => verifications[s.id]?.ok === true);

  const spec = PRINT_SPECS[format];

  return (
    <div
      className="min-h-screen font-sans"
      style={{ backgroundColor: BRAND_COLORS.cream, color: BRAND_COLORS.ink }}
    >
      {/* Top Brand Navigation Bar */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-sm"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--mt-cream) 94%, transparent)',
          borderColor: BRAND_COLORS.border,
        }}
      >
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <img
              src={BRAND_ASSETS.wordmarkFull}
              alt="Meeticulous"
              className="h-5 w-auto object-contain"
            />
            <span className="h-4 w-[1.5px]" style={{ backgroundColor: BRAND_COLORS.border }} />
            <span className="text-[13px] font-semibold" style={{ color: BRAND_COLORS.ink }}>
              QR Design System Playground
            </span>
          </div>

          <nav aria-label="Playground sections" className="flex flex-wrap items-center gap-1.5 text-[12px] font-semibold">
            {[
              { id: 'section-a', label: 'A · QR Styles' },
              { id: 'section-b', label: 'B · Holders' },
              { id: 'section-c', label: 'C · 9 Combinations' },
              { id: 'section-d', label: 'D · Mockups' },
              { id: 'section-e', label: 'E · Comparison' },
            ].map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className="rounded-full px-3 py-1 transition-colors hover:bg-blush"
                style={{ color: BRAND_COLORS.ink }}
              >
                {item.label}
              </a>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-5 pb-20 pt-8">
        {/* Hero Banner */}
        <section
          className="relative overflow-hidden rounded-3xl px-6 py-8 sm:px-10 sm:py-10"
          style={{ backgroundColor: BRAND_COLORS.maroon, color: BRAND_COLORS.white }}
        >
          <img
            src={BRAND_ASSETS.slotsOnMaroon}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.12]"
          />
          <img
            src={BRAND_ASSETS.eeThreadPink}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 bottom-2 h-32 w-auto opacity-[0.16]"
          />

          <div className="relative z-10 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em]"
                style={{ backgroundColor: BRAND_COLORS.maroonDark, color: BRAND_COLORS.blush }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Modular Print &amp; Physical Identity System
              </span>
              <h1 className="m-0 mt-3 font-display text-[32px] font-extrabold leading-[1.06] tracking-[-0.04em] text-white sm:text-[42px]">
                Three QR treatments. Three independent holders.{' '}
                <span className="font-serif font-normal italic" style={{ color: BRAND_COLORS.blush }}>
                  Nine working combinations.
                </span>
              </h1>
              <p className="m-0 mt-3 max-w-[64ch] text-[14.5px] leading-relaxed" style={{ color: BRAND_COLORS.blush }}>
                Built strictly on Meeticulous Loop &amp; Slot tokens and Periodic Identity geometry. Every QR code is a genuine, ISO-compliant, independently decoded matrix decoupled from its physical card holder.
              </p>
            </div>

            <div className="lg:col-span-4 lg:flex lg:justify-end">
              <div
                className="rounded-lg p-4"
                style={{
                  backgroundColor: BRAND_COLORS.maroonDark,
                  border: '1.5px solid color-mix(in srgb, var(--mt-blush) 25%, transparent)',
                }}
              >
                <div className="flex items-center gap-2 text-[12px] font-semibold text-white">
                  <ShieldCheck className="h-4 w-4" style={{ color: BRAND_COLORS.pink }} />
                  <span>Independent jsQR Scan Check</span>
                </div>
                <p className="m-0 mt-1 text-[12px]" style={{ color: BRAND_COLORS.blush }}>
                  {verifying
                    ? 'Rasterizing and decoding all 3 QR styles...'
                    : allVerified
                    ? 'All 3 QR styles decoded to exact payload.'
                    : 'Check decoder status below.'}
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {QR_STYLES.map((s) => {
                    const v = verifications[s.id];
                    return (
                      <span
                        key={s.id}
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                        style={{
                          backgroundColor: v?.ok ? 'var(--green-100)' : 'var(--red-100)',
                          color: v?.ok ? 'var(--green-700)' : 'var(--red-700)',
                        }}
                      >
                        {v?.ok ? <CheckCircle2 className="h-3 w-3" /> : <AlertCircle className="h-3 w-3" />}
                        {s.code} {v?.ok ? `✓ (${v.ms}ms)` : '…'}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Live Configurator Bar */}
        <section
          aria-label="Live QR system configurator"
          className="mt-6 rounded-xl bg-white p-5 sm:p-6"
          style={{ border: `1.5px solid ${BRAND_COLORS.border}` }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4" style={{ borderColor: BRAND_COLORS.slotLine }}>
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4" style={{ color: BRAND_COLORS.maroon }} />
              <h2 className="m-0 font-display text-[17px] font-extrabold tracking-[-0.02em]">
                Live Payload &amp; Print Controls
              </h2>
              {isPlaceholderUrl && (
                <span
                  className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                  style={{ backgroundColor: 'var(--marigold-100)', color: 'var(--marigold-800)' }}
                >
                  Sample Placeholder URL (not live production)
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Format Toggle */}
              <div
                className="inline-flex rounded-full p-1"
                style={{ backgroundColor: BRAND_COLORS.cream, border: `1px solid ${BRAND_COLORS.border}` }}
              >
                {[
                  { id: 'countertop', label: 'Countertop (100×150 mm)' },
                  { id: 'visiting', label: 'Visiting Card (89×51 mm)' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFormat(opt.id)}
                    className="rounded-full px-3 py-1 text-[12px] font-semibold transition-colors"
                    style={{
                      backgroundColor: format === opt.id ? BRAND_COLORS.maroon : 'transparent',
                      color: format === opt.id ? BRAND_COLORS.white : BRAND_COLORS.ink,
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={resetSample}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold transition-colors hover:bg-blush"
                style={{
                  backgroundColor: BRAND_COLORS.cream,
                  color: BRAND_COLORS.ink,
                  border: `1px solid ${BRAND_COLORS.border}`,
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset sample
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-12">
            {/* Configurable URL */}
            <div className="md:col-span-5">
              <label className="block text-[12px] font-semibold" style={{ color: BRAND_COLORS.ink }}>
                Encoded QR Destination URL (shared across all 3 QR styles)
              </label>
              <input
                type="url"
                value={config.url}
                onChange={(e) => handleUrlChange(e.target.value)}
                className="mt-1.5 w-full rounded-sm px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-rose"
                style={{
                  border: `1.5px solid ${BRAND_COLORS.border}`,
                  backgroundColor: BRAND_COLORS.cream,
                  color: BRAND_COLORS.ink,
                }}
              />
            </div>

            {/* Host Name */}
            <div className="md:col-span-3">
              <label className="block text-[12px] font-semibold" style={{ color: BRAND_COLORS.ink }}>
                Host / Practice Name
              </label>
              <input
                type="text"
                value={config.hostName}
                onChange={(e) => setConfig((p) => ({ ...p, hostName: e.target.value }))}
                className="mt-1.5 w-full rounded-sm px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-rose"
                style={{
                  border: `1.5px solid ${BRAND_COLORS.border}`,
                  backgroundColor: BRAND_COLORS.cream,
                  color: BRAND_COLORS.ink,
                }}
              />
            </div>

            {/* Host Role */}
            <div className="md:col-span-2">
              <label className="block text-[12px] font-semibold" style={{ color: BRAND_COLORS.ink }}>
                Specialty / Role
              </label>
              <input
                type="text"
                value={config.hostRole}
                onChange={(e) => setConfig((p) => ({ ...p, hostRole: e.target.value }))}
                className="mt-1.5 w-full rounded-sm px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-rose"
                style={{
                  border: `1.5px solid ${BRAND_COLORS.border}`,
                  backgroundColor: BRAND_COLORS.cream,
                  color: BRAND_COLORS.ink,
                }}
              />
            </div>

            {/* NFC toggle */}
            <div className="flex flex-col justify-end md:col-span-2">
              <label className="flex cursor-pointer items-center gap-2 rounded-sm px-3 py-2 text-[12.5px] font-semibold"
                style={{ border: `1.5px solid ${BRAND_COLORS.border}`, backgroundColor: BRAND_COLORS.cream }}
              >
                <input
                  type="checkbox"
                  checked={config.showNfc}
                  onChange={(e) => setConfig((p) => ({ ...p, showNfc: e.target.checked }))}
                  className="accent-maroon"
                />
                <span>Show NFC cue</span>
              </label>
            </div>
          </div>

          {/* Contextual CTA Presets */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-[12px] font-semibold" style={{ color: BRAND_COLORS.muted }}>
              Contextual CTA:
            </span>
            {CTA_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                className="rounded-full px-3 py-1 text-[12px] font-semibold transition-colors"
                style={{
                  backgroundColor: activePreset === preset.id ? BRAND_COLORS.blush : BRAND_COLORS.cream,
                  color: activePreset === preset.id ? BRAND_COLORS.maroon : BRAND_COLORS.ink,
                  border: `1.5px solid ${activePreset === preset.id ? BRAND_COLORS.maroon : BRAND_COLORS.border}`,
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════════════════════
         * SECTION A: QR STYLES (INDEPENDENT)
         * ══════════════════════════════════════════════════════════════════════ */}
        <section id="section-a" className="mt-12 scroll-mt-20">
          <SectionHeader
            letter="A"
            title="Independent QR Styles"
            subtitle="Three genuinely distinct, standards-compliant QR visual treatments encoding the exact same URL. Each style is a standalone reusable component that drops into any background without layout changes."
          />

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {QR_STYLES.map((style) => {
              const v = verifications[style.id];
              return (
                <article
                  key={style.id}
                  className="flex flex-col justify-between rounded-xl bg-white p-6"
                  style={{ border: `1.5px solid ${BRAND_COLORS.border}` }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="rounded-full px-3 py-0.5 text-[11px] font-bold"
                        style={{ backgroundColor: BRAND_COLORS.blush, color: BRAND_COLORS.maroon }}
                      >
                        {style.code}
                      </span>
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                        style={{
                          backgroundColor: v?.ok ? 'var(--green-100)' : BRAND_COLORS.cream,
                          color: v?.ok ? 'var(--green-700)' : BRAND_COLORS.muted,
                        }}
                      >
                        {v?.ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <QrIcon className="h-3.5 w-3.5" />}
                        {v?.ok ? `Verified · EC-${style.errorCorrection}` : `EC-${style.errorCorrection}`}
                      </span>
                    </div>

                    <h3
                      className="m-0 mt-3 font-display text-[20px] font-extrabold tracking-[-0.03em]"
                      style={{ color: BRAND_COLORS.ink }}
                    >
                      {style.name}
                    </h3>
                    <p className="m-0 mt-0.5 text-[13px]" style={{ color: BRAND_COLORS.muted }}>
                      {style.tagline}
                    </p>

                    {/* Equal-size QR presentation box */}
                    <div
                      className="mt-5 flex items-center justify-center rounded-lg p-5"
                      style={{ backgroundColor: BRAND_COLORS.cream, border: `1px solid ${BRAND_COLORS.slotLine}` }}
                    >
                      <div className="w-[220px] overflow-hidden rounded-md bg-white p-2 shadow-sm">
                        <QrCode
                          styleId={style.id}
                          value={config.url}
                          size={204}
                          elementCode={config.elementCode}
                          elementNumber={config.elementNumber}
                        />
                      </div>
                    </div>

                    {/* Engineering telemetry */}
                    <dl className="mt-4 grid grid-cols-2 gap-2 text-[12px]">
                      <div className="rounded-sm p-2.5" style={{ backgroundColor: BRAND_COLORS.cream }}>
                        <dt className="font-medium" style={{ color: BRAND_COLORS.muted }}>Min physical size</dt>
                        <dd className="m-0 mt-0.5 font-semibold">{style.minPhysicalMm} × {style.minPhysicalMm} mm</dd>
                      </div>
                      <div className="rounded-sm p-2.5" style={{ backgroundColor: BRAND_COLORS.cream }}>
                        <dt className="font-medium" style={{ color: BRAND_COLORS.muted }}>Quiet zone</dt>
                        <dd className="m-0 mt-0.5 font-semibold">{style.quietZoneModules} modules (ISO)</dd>
                      </div>
                    </dl>
                  </div>

                  {/* Export Actions */}
                  <div className="mt-5 flex items-center gap-2 border-t pt-4" style={{ borderColor: BRAND_COLORS.slotLine }}>
                    <button
                      type="button"
                      onClick={() => downloadQrSvg(style.id, config)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-[12px] font-semibold text-white transition-colors hover:opacity-90"
                      style={{ backgroundColor: BRAND_COLORS.maroon }}
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export SVG
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadQrPng(style.id, config)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-[12px] font-semibold transition-colors hover:bg-blush"
                      style={{
                        backgroundColor: BRAND_COLORS.cream,
                        color: BRAND_COLORS.ink,
                        border: `1.5px solid ${BRAND_COLORS.border}`,
                      }}
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export PNG
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════════════════════
         * SECTION B: BACKGROUND / HOLDER STYLES (EMPTY QR PLACEHOLDER)
         * ══════════════════════════════════════════════════════════════════════ */}
        <section id="section-b" className="mt-14 scroll-mt-20">
          <SectionHeader
            letter="B"
            title="Independent Background & Holder Systems"
            subtitle={`Shown with an empty QR slot to prove complete architectural decoupling. Currently previewing ${spec.name} (${spec.trimMm.width} × ${spec.trimMm.height} mm).`}
          />

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {HOLDER_STYLES.map((holder) => (
              <article
                key={holder.id}
                className="flex flex-col justify-between rounded-xl bg-white p-5"
                style={{ border: `1.5px solid ${BRAND_COLORS.border}` }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="rounded-full px-3 py-0.5 text-[11px] font-bold"
                      style={{ backgroundColor: BRAND_COLORS.ink, color: BRAND_COLORS.white }}
                    >
                      {holder.code}
                    </span>
                    <span className="text-[11px] font-semibold" style={{ color: BRAND_COLORS.muted }}>
                      {spec.trimMm.width}×{spec.trimMm.height} mm
                    </span>
                  </div>
                  <h3
                    className="m-0 mt-2.5 font-display text-[19px] font-extrabold tracking-[-0.03em]"
                    style={{ color: BRAND_COLORS.ink }}
                  >
                    {holder.name}
                  </h3>
                  <p className="m-0 mt-0.5 text-[12.5px]" style={{ color: BRAND_COLORS.muted }}>
                    {holder.tagline}
                  </p>

                  {/* Holder preview with EMPTY QR slot */}
                  <div className="mt-4 flex items-center justify-center rounded-lg p-4" style={{ backgroundColor: BRAND_COLORS.cream }}>
                    <div className={format === 'visiting' ? 'w-full max-w-[310px]' : 'w-full max-w-[260px]'}>
                      <QrCardHolder holderId={holder.id} config={config} format={format} qrSlot={null} />
                    </div>
                  </div>
                </div>

                {/* Background-only exports */}
                <div className="mt-4 flex items-center gap-2 border-t pt-3.5" style={{ borderColor: BRAND_COLORS.slotLine }}>
                  <button
                    type="button"
                    onClick={() => downloadCardAsset(holder.id, null, config, format, 'svg')}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-full px-2.5 py-1.5 text-[11.5px] font-semibold transition-colors hover:bg-blush"
                    style={{ backgroundColor: BRAND_COLORS.cream, border: `1px solid ${BRAND_COLORS.border}` }}
                  >
                    <Download className="h-3 w-3" /> SVG
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadCardAsset(holder.id, null, config, format, 'png')}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-full px-2.5 py-1.5 text-[11.5px] font-semibold transition-colors hover:bg-blush"
                    style={{ backgroundColor: BRAND_COLORS.cream, border: `1px solid ${BRAND_COLORS.border}` }}
                  >
                    <Download className="h-3 w-3" /> PNG
                  </button>
                  <button
                    type="button"
                    onClick={() => openPrintReadyPdf(holder.id, null, config, format)}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-full px-2.5 py-1.5 text-[11.5px] font-semibold text-white"
                    style={{ backgroundColor: BRAND_COLORS.ink }}
                  >
                    <Printer className="h-3 w-3" /> PDF
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════════════════════
         * SECTION C: 9-COMBINATION MATRIX GALLERY (3 QR × 3 BACKGROUNDS)
         * ══════════════════════════════════════════════════════════════════════ */}
        <section id="section-c" className="mt-14 scroll-mt-20">
          <SectionHeader
            letter="C"
            title="Full 9-Combination Matrix Gallery"
            subtitle="Every QR style paired with every independent background holder. Compare visual hierarchy, contrast, brand recognition and scan clarity side-by-side before choosing primary directions."
          />

          {/* Column header bar on desktop */}
          <div className="mb-3 hidden grid-cols-3 gap-5 lg:grid">
            {HOLDER_STYLES.map((h) => (
              <div
                key={h.id}
                className="rounded-md px-4 py-2.5 text-center"
                style={{ backgroundColor: BRAND_COLORS.white, border: `1.5px solid ${BRAND_COLORS.border}` }}
              >
                <span className="text-[11px] font-bold uppercase tracking-[0.06em]" style={{ color: BRAND_COLORS.maroon }}>
                  {h.code}
                </span>
                <p className="m-0 font-display text-[15px] font-extrabold">{h.name}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-8">
            {QR_STYLES.map((qr, rowIdx) => (
              <div key={qr.id} className="flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <span
                    className="rounded-full px-3 py-0.5 text-[11px] font-bold text-white"
                    style={{ backgroundColor: BRAND_COLORS.maroon }}
                  >
                    Row {rowIdx + 1} · {qr.code}
                  </span>
                  <span className="font-display text-[16px] font-extrabold">{qr.name}</span>
                  <span className="text-[12.5px]" style={{ color: BRAND_COLORS.muted }}>
                    — {qr.tagline}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                  {HOLDER_STYLES.map((holder, colIdx) => {
                    const comboNum = rowIdx * 3 + colIdx + 1;
                    const rec = TOP_RECOMMENDATIONS.find(
                      (r) => r.qrId === qr.id && r.holderId === holder.id
                    );

                    return (
                      <article
                        key={`${qr.id}-${holder.id}`}
                        className="flex flex-col justify-between rounded-xl bg-white p-4"
                        style={{
                          border: rec
                            ? `2px solid ${BRAND_COLORS.maroon}`
                            : `1.5px solid ${BRAND_COLORS.border}`,
                        }}
                      >
                        <div>
                          <div className="mb-3 flex items-center justify-between gap-2">
                            <span className="text-[12px] font-bold" style={{ color: BRAND_COLORS.ink }}>
                              Combination {comboNum}
                            </span>
                            {rec ? (
                              <span
                                className="rounded-full px-2.5 py-0.5 text-[10.5px] font-bold"
                                style={{ backgroundColor: BRAND_COLORS.blush, color: BRAND_COLORS.maroon }}
                              >
                                Top Pick #{rec.rank}
                              </span>
                            ) : (
                              <span className="text-[11px] font-medium" style={{ color: BRAND_COLORS.muted }}>
                                {qr.code} × {holder.code.replace('Background ', 'BG ')}
                              </span>
                            )}
                          </div>

                          <div
                            className="flex items-center justify-center rounded-lg p-3.5"
                            style={{ backgroundColor: BRAND_COLORS.cream }}
                          >
                            <div className={format === 'visiting' ? 'w-full max-w-[300px]' : 'w-full max-w-[260px]'}>
                              <QrCardHolder
                                holderId={holder.id}
                                config={config}
                                format={format}
                                qrSlot={
                                  <QrCode
                                    styleId={qr.id}
                                    value={config.url}
                                    size={240}
                                    elementCode={config.elementCode}
                                    elementNumber={config.elementNumber}
                                  />
                                }
                              />
                            </div>
                          </div>
                        </div>

                        {/* Export row */}
                        <div className="mt-3.5 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => downloadCardAsset(holder.id, qr.id, config, format, 'svg')}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-full px-2 py-1.5 text-[11px] font-semibold transition-colors hover:bg-blush"
                            style={{ backgroundColor: BRAND_COLORS.cream, border: `1px solid ${BRAND_COLORS.border}` }}
                          >
                            <Download className="h-3 w-3" /> SVG
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadCardAsset(holder.id, qr.id, config, format, 'png')}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-full px-2 py-1.5 text-[11px] font-semibold transition-colors hover:bg-blush"
                            style={{ backgroundColor: BRAND_COLORS.cream, border: `1px solid ${BRAND_COLORS.border}` }}
                          >
                            <Download className="h-3 w-3" /> PNG
                          </button>
                          <button
                            type="button"
                            onClick={() => openPrintReadyPdf(holder.id, qr.id, config, format)}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-full px-2 py-1.5 text-[11px] font-semibold text-white"
                            style={{ backgroundColor: BRAND_COLORS.maroon }}
                          >
                            <FileText className="h-3 w-3" /> Print PDF
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════════════════════
         * SECTION D: PHYSICAL MOCKUPS
         * ══════════════════════════════════════════════════════════════════════ */}
        <section id="section-d" className="mt-14 scroll-mt-20">
          <SectionHeader
            letter="D"
            title="Physical-World Mockups"
            subtitle="Realistic previews across reception desks, clinic counters, consultant offices, 4 mm acrylic stands and 89 × 51 mm visiting cards."
          />
          <QrPhysicalMockups config={config} />
        </section>

        {/* ══════════════════════════════════════════════════════════════════════
         * SECTION E: COMPARISON & TOP 3 RECOMMENDATIONS
         * ══════════════════════════════════════════════════════════════════════ */}
        <section id="section-e" className="mt-14 scroll-mt-20">
          <SectionHeader
            letter="E"
            title="System Critique, Print Specs & Top 3 Recommendations"
            subtitle="Objective evaluation of visual identity, strengths, weaknesses, physical printing requirements and the three combinations best positioned to become Meeticulous’s primary QR system."
          />

          {/* Top 3 Recommendations */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {TOP_RECOMMENDATIONS.map((rec) => (
              <article
                key={rec.comboId}
                className="flex flex-col justify-between rounded-xl bg-white p-6"
                style={{ border: `2px solid ${BRAND_COLORS.maroon}` }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="rounded-full px-3 py-0.5 text-[11px] font-bold text-white"
                      style={{ backgroundColor: BRAND_COLORS.maroon }}
                    >
                      Recommendation #{rec.rank}
                    </span>
                    <span className="text-[11px] font-semibold" style={{ color: BRAND_COLORS.maroon }}>
                      {rec.role}
                    </span>
                  </div>
                  <h3
                    className="m-0 mt-3 font-display text-[18px] font-extrabold leading-snug tracking-[-0.025em]"
                    style={{ color: BRAND_COLORS.ink }}
                  >
                    {rec.title}
                  </h3>
                  <p className="m-0 mt-2.5 text-[13.5px] leading-relaxed" style={{ color: BRAND_COLORS.inkSoft }}>
                    {rec.rationale}
                  </p>
                </div>
              </article>
            ))}
          </div>

          {/* Detailed Comparison Table */}
          <div
            className="mt-8 overflow-x-auto rounded-xl bg-white p-5"
            style={{ border: `1.5px solid ${BRAND_COLORS.border}` }}
          >
            <h3 className="m-0 mb-4 font-display text-[19px] font-extrabold tracking-[-0.025em]">
              Component-by-Component Evaluation
            </h3>
            <table className="w-full min-w-[720px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b-2" style={{ borderColor: BRAND_COLORS.ink }}>
                  <th className="py-2.5 pr-4 font-bold">Component</th>
                  <th className="py-2.5 pr-4 font-bold">Visual Identity</th>
                  <th className="py-2.5 pr-4 font-bold">Strengths</th>
                  <th className="py-2.5 pr-4 font-bold">Trade-offs</th>
                  <th className="py-2.5 font-bold">Intended Usage</th>
                </tr>
              </thead>
              <tbody>
                {[...QR_STYLES, ...HOLDER_STYLES].map((item) => (
                  <tr key={item.id} className="border-b align-top" style={{ borderColor: BRAND_COLORS.slotLine }}>
                    <td className="py-3.5 pr-4 font-semibold">
                      <span className="block text-[11px] uppercase tracking-wide" style={{ color: BRAND_COLORS.maroon }}>
                        {item.code}
                      </span>
                      {item.name}
                    </td>
                    <td className="py-3.5 pr-4" style={{ color: BRAND_COLORS.inkSoft }}>
                      {item.tagline}
                    </td>
                    <td className="py-3.5 pr-4">
                      <ul className="m-0 list-disc pl-4 text-[12.5px] leading-relaxed">
                        {item.strengths.map((s) => (
                          <li key={s}>{s}</li>
                        ))}
                      </ul>
                    </td>
                    <td className="py-3.5 pr-4" style={{ color: BRAND_COLORS.muted }}>
                      <ul className="m-0 list-disc pl-4 text-[12.5px] leading-relaxed">
                        {item.weaknesses.map((w) => (
                          <li key={w}>{w}</li>
                        ))}
                      </ul>
                    </td>
                    <td className="py-3.5 text-[12.5px] font-medium">{item.bestFor}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Print & Physical Engineering Notes */}
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            {Object.values(PRINT_SPECS).map((ps) => (
              <div
                key={ps.id}
                className="rounded-lg bg-white p-5"
                style={{ border: `1.5px solid ${BRAND_COLORS.border}` }}
              >
                <div className="flex items-center justify-between">
                  <h4 className="m-0 font-display text-[16px] font-extrabold">{ps.name}</h4>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                    style={{ backgroundColor: BRAND_COLORS.cream, color: BRAND_COLORS.maroon }}
                  >
                    Trim {ps.trimMm.width} × {ps.trimMm.height} mm
                  </span>
                </div>
                <p className="m-0 mt-2 text-[12.5px] leading-relaxed" style={{ color: BRAND_COLORS.muted }}>
                  <strong>Bleed canvas:</strong> {ps.bleedMm.width} × {ps.bleedMm.height} mm (3 mm per side) ·{' '}
                  <strong>Safe margin:</strong> {ps.safeMarginMm} mm · <strong>Min QR width:</strong> {ps.minQrMm} mm.
                </p>
                <p className="m-0 mt-1.5 text-[12.5px] leading-relaxed" style={{ color: BRAND_COLORS.inkSoft }}>
                  <strong>Stock &amp; finish:</strong> {ps.finishNote}.
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
