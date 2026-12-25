/**
 * Meeticulous Independent QR Card Holders (Backgrounds 01, 02, 03)
 *
 * CRITICAL ARCHITECTURAL RULE:
 * Each holder is 100% independent of the QR style placed inside it.
 * It accepts ANY QR component (or an EmptyQrPlaceholder) via the `qrSlot` prop.
 *
 * Supports two physical print formats:
 * - `countertop`: Portrait 100 × 150 mm (2:3 aspect ratio)
 * - `visiting`:   Landscape 89 × 51 mm (3.5" × 2" standard business card)
 */
import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown, QrCode as QrIcon, Wifi } from 'lucide-react';
import { BRAND_ASSETS, BRAND_COLORS, tint } from './qrTokens';

/**
 * Placeholder shown in Section B (Background Styles) to demonstrate that
 * every holder works independently before any QR style is dropped in.
 */
export function EmptyQrPlaceholder({ compact = false }) {
  return (
    <div
      className="flex aspect-square w-full flex-col items-center justify-center rounded-md border-2 border-dashed text-center"
      style={{
        borderColor: BRAND_COLORS.border,
        backgroundColor: BRAND_COLORS.cream,
        color: BRAND_COLORS.muted,
      }}
    >
      <QrIcon className={compact ? 'h-5 w-5 opacity-60' : 'h-8 w-8 opacity-60'} strokeWidth={1.75} />
      <span
        className="mt-1.5 font-sans font-semibold tracking-tight"
        style={{ fontSize: compact ? '9px' : '11px', color: BRAND_COLORS.ink }}
      >
        QR Slot
      </span>
      {!compact && (
        <span className="mt-0.5 font-sans text-[10px]" style={{ color: BRAND_COLORS.muted }}>
          Any style (01 / 02 / 03)
        </span>
      )}
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────────
 * BACKGROUND 01: Premium Minimal Card
 * Sophisticated simplicity — archival white, generous whitespace, editorial type.
 * ────────────────────────────────────────────────────────────────────────────── */
export function Holder01Minimal({
  qrSlot,
  config,
  format = 'countertop',
  className = '',
}) {
  const { ctaHeadline, ctaSupporting, hostName, hostRole, handle } = config;

  if (format === 'visiting') {
    return (
      <div
        className={`relative flex w-full overflow-hidden rounded-lg bg-white font-sans ${className}`}
        style={{
          aspectRatio: '89 / 51',
          border: `1.5px solid ${BRAND_COLORS.border}`,
          color: BRAND_COLORS.ink,
        }}
        data-holder-id="bg-01"
        data-holder-format="visiting"
      >
        {/* Left editorial column */}
        <div className="flex flex-1 flex-col justify-between p-4 pr-2">
          <img
            src={BRAND_ASSETS.wordmarkFull}
            alt="Meeticulous"
            className="h-3.5 w-auto self-start object-contain"
          />
          <div>
            <p
              className="m-0 font-display text-[13px] font-extrabold leading-[1.15] tracking-[-0.03em]"
              style={{ color: BRAND_COLORS.ink }}
            >
              {ctaHeadline}
            </p>
            <p
              className="m-0 mt-1 text-[9.5px] font-medium leading-[1.3]"
              style={{ color: BRAND_COLORS.muted }}
            >
              {hostName} · {hostRole}
            </p>
          </div>
          <p
            className="m-0 truncate text-[8.5px] font-medium"
            style={{ color: BRAND_COLORS.maroon }}
          >
            {handle}
          </p>
        </div>

        {/* Right dedicated QR column */}
        <div
          className="flex w-[40%] shrink-0 items-center justify-center p-3"
          style={{ borderLeft: `1px solid ${BRAND_COLORS.slotLine}` }}
        >
          <div className="aspect-square w-full max-w-[104px] overflow-hidden rounded-sm bg-white p-1">
            {qrSlot || <EmptyQrPlaceholder compact />}
          </div>
        </div>
      </div>
    );
  }

  // Portrait Countertop Card (100 × 150 mm · 2:3)
  return (
    <div
      className={`relative flex w-full flex-col justify-between overflow-hidden rounded-xl bg-white p-6 font-sans ${className}`}
      style={{
        aspectRatio: '2 / 3',
        border: `1.5px solid ${BRAND_COLORS.border}`,
        color: BRAND_COLORS.ink,
      }}
      data-holder-id="bg-01"
      data-holder-format="countertop"
    >
      {/* Top: Untouched official wordmark + understated hairline */}
      <div className="flex flex-col items-center pt-1">
        <img
          src={BRAND_ASSETS.wordmarkFull}
          alt="Meeticulous"
          className="h-5 w-auto object-contain"
        />
        <div
          className="mt-3.5 h-[1.5px] w-10 rounded-full"
          style={{ backgroundColor: BRAND_COLORS.border }}
        />
      </div>

      {/* Center: Dedicated archival QR stage */}
      <div className="my-3 flex flex-col items-center">
        <div
          className="w-[74%] overflow-hidden rounded-lg bg-white p-2.5"
          style={{ border: `1.5px solid ${BRAND_COLORS.border}` }}
        >
          {qrSlot || <EmptyQrPlaceholder />}
        </div>
      </div>

      {/* Bottom: Editorial action headline + calm instruction + host anchor */}
      <div className="flex flex-col items-center text-center">
        <h3
          className="m-0 font-display text-[19px] font-extrabold leading-[1.12] tracking-[-0.03em]"
          style={{ color: BRAND_COLORS.ink }}
        >
          {ctaHeadline}
        </h3>
        <p
          className="m-0 mt-1.5 max-w-[26ch] text-[11px] font-normal leading-[1.4]"
          style={{ color: BRAND_COLORS.muted }}
        >
          {ctaSupporting}
        </p>

        <div
          className="mt-3.5 flex w-full items-center justify-between border-t pt-2.5 text-left"
          style={{ borderColor: BRAND_COLORS.slotLine }}
        >
          <div className="min-w-0">
            <p
              className="m-0 truncate text-[10.5px] font-semibold leading-tight"
              style={{ color: BRAND_COLORS.ink }}
            >
              {hostName}
            </p>
            <p
              className="m-0 truncate text-[9.5px] leading-tight"
              style={{ color: BRAND_COLORS.muted }}
            >
              {hostRole}
            </p>
          </div>
          <span
            className="ml-2 shrink-0 rounded-full px-2 py-0.5 text-[9px] font-semibold"
            style={{ backgroundColor: BRAND_COLORS.cream, color: BRAND_COLORS.maroon }}
          >
            Book online
          </span>
        </div>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────────
 * BACKGROUND 02: Meeticulous Brand Experience
 * Ownable Loop & Slot + Periodic identity — maroon monolith, cream base,
 * subtle slot pattern, ONE ee thread bleeding off edge, Mt element badge.
 * ────────────────────────────────────────────────────────────────────────────── */
export function Holder02BrandExperience({
  qrSlot,
  config,
  format = 'countertop',
  className = '',
}) {
  const { ctaHeadline, ctaAccent, hostName, hostRole, handle, elementCode, elementNumber } = config;

  if (format === 'visiting') {
    return (
      <div
        className={`relative flex w-full overflow-hidden rounded-lg font-sans ${className}`}
        style={{
          aspectRatio: '89 / 51',
          backgroundColor: BRAND_COLORS.maroon,
          color: BRAND_COLORS.white,
        }}
        data-holder-id="bg-02"
        data-holder-format="visiting"
      >
        {/* Subtle tone-on-tone slot pattern */}
        <img
          src={BRAND_ASSETS.slotsOnMaroon}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.12]"
        />
        {/* Single ee thread bleeding off bottom-left */}
        <img
          src={BRAND_ASSETS.eeThreadPink}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-3 -left-4 h-12 w-auto opacity-30"
        />

        {/* Left maroon brand zone */}
        <div className="relative z-10 flex flex-1 flex-col justify-between p-4 pr-2">
          <div className="flex items-center justify-between gap-2">
            <img
              src={BRAND_ASSETS.wordmarkInverse}
              alt="Meeticulous"
              className="h-3.5 w-auto object-contain"
            />
          </div>

          <div>
            <p className="m-0 font-display text-[13px] font-extrabold leading-[1.14] tracking-[-0.03em] text-white">
              {ctaHeadline}
            </p>
            <p
              className="m-0 mt-0.5 font-display text-[10px] font-extrabold leading-tight tracking-[-0.02em]"
              style={{ color: BRAND_COLORS.blush }}
            >
              {ctaAccent}
            </p>
          </div>

          <p className="m-0 truncate text-[9px] font-medium" style={{ color: BRAND_COLORS.blush }}>
            {hostName}
          </p>
        </div>

        {/* Right cream QR plinth */}
        <div
          className="relative z-10 flex w-[41%] shrink-0 items-center justify-center p-2.5"
          style={{ backgroundColor: BRAND_COLORS.cream }}
        >
          <div className="aspect-square w-full max-w-[104px] overflow-hidden rounded-md bg-white p-1.5 shadow-sm">
            {qrSlot || <EmptyQrPlaceholder compact />}
          </div>
        </div>
      </div>
    );
  }

  // Portrait Countertop Card (100 × 150 mm · 2:3)
  return (
    <div
      className={`relative flex w-full flex-col overflow-hidden rounded-xl font-sans ${className}`}
      style={{
        aspectRatio: '2 / 3',
        backgroundColor: BRAND_COLORS.cream,
        border: `1.5px solid ${BRAND_COLORS.border}`,
      }}
      data-holder-id="bg-02"
      data-holder-format="countertop"
    >
      {/* Top Ground: Deep Maroon Monolith with Loop & Slot pattern + single ee thread */}
      <div
        className="relative flex flex-col px-6 pb-16 pt-5"
        style={{ backgroundColor: BRAND_COLORS.maroon }}
      >
        <img
          src={BRAND_ASSETS.slotsOnMaroon}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.13]"
        />
        {/* ONE ee thread per layout, bleeding off right edge behind content */}
        <img
          src={BRAND_ASSETS.eeThreadPink}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 bottom-3 h-20 w-auto opacity-[0.16]"
        />

        {/* Brand header row */}
        <div className="relative z-10 flex items-center justify-between">
          <img
            src={BRAND_ASSETS.wordmarkInverse}
            alt="Meeticulous"
            className="h-4.5 w-auto object-contain"
            style={{ height: '18px' }}
          />
        </div>

        {/* Two-beat Meeticulous headline (display face, second beat in blush) */}
        <div className="relative z-10 mt-4">
          <h3 className="m-0 font-display text-[20px] font-extrabold leading-[1.08] tracking-[-0.035em] text-white">
            {ctaHeadline}
          </h3>
          {ctaAccent && (
            <p
              className="m-0 mt-1 font-display text-[14px] font-extrabold leading-tight tracking-[-0.03em]"
              style={{ color: BRAND_COLORS.blush }}
            >
              {ctaAccent}
            </p>
          )}
        </div>
      </div>

      {/* Center: Pure white QR plinth bridging the maroon/cream horizon */}
      <div className="relative z-10 -mt-12 flex flex-1 flex-col items-center justify-between px-6 pb-5">
        <div
          className="w-[78%] overflow-hidden rounded-xl bg-white p-2.5"
          style={{
            border: `2px solid ${BRAND_COLORS.white}`,
            boxShadow: 'var(--shadow-md)',
          }}
        >
          {qrSlot || <EmptyQrPlaceholder />}
        </div>

        {/* Bottom on warm cream */}
        <div className="mt-3 flex w-full flex-col items-center text-center">
          <p
            className="m-0 font-display text-[13px] font-extrabold tracking-[-0.02em]"
            style={{ color: BRAND_COLORS.ink }}
          >
            {hostName}
          </p>
          <p className="m-0 mt-0.5 text-[10px] font-medium" style={{ color: BRAND_COLORS.muted }}>
            {hostRole}
          </p>
          <div
            className="mt-2.5 inline-flex max-w-full items-center gap-1.5 rounded-full px-3 py-1"
            style={{ backgroundColor: BRAND_COLORS.blush }}
          >
            <span
              className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: BRAND_COLORS.maroon }}
            />
            <span
              className="truncate text-[9.5px] font-semibold"
              style={{ color: BRAND_COLORS.maroon }}
            >
              {handle}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────────
 * BACKGROUND 03: Conversion-First Countertop Display
 * Maximum clarity and action from 1.5–2.5 m distance.
 * High-contrast dark ink header, directional scan cue, blush action frame,
 * large white QR plinth, optional subtle NFC indicator.
 * ────────────────────────────────────────────────────────────────────────────── */
export function Holder03ConversionCountertop({
  qrSlot,
  config,
  format = 'countertop',
  className = '',
}) {
  const { ctaHeadline, ctaSupporting, hostName, hostRole, showNfc } = config;

  if (format === 'visiting') {
    return (
      <div
        className={`relative flex w-full overflow-hidden rounded-lg bg-white font-sans ${className}`}
        style={{
          aspectRatio: '89 / 51',
          border: `2px solid ${BRAND_COLORS.ink}`,
          color: BRAND_COLORS.ink,
        }}
        data-holder-id="bg-03"
        data-holder-format="visiting"
      >
        {/* Left high-contrast action zone */}
        <div
          className="flex flex-1 flex-col justify-between p-3.5 pr-3 text-white"
          style={{ backgroundColor: BRAND_COLORS.ink }}
        >
          <div className="flex items-center gap-1.5">
            <span
              className="inline-block h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: BRAND_COLORS.pink }}
            />
            <span
              className="text-[8px] font-semibold uppercase tracking-[0.08em]"
              style={{ color: BRAND_COLORS.blush }}
            >
              Instant booking
            </span>
          </div>

          <div>
            <p className="m-0 font-display text-[13.5px] font-extrabold leading-[1.12] tracking-[-0.03em] text-white">
              {ctaHeadline}
            </p>
            <p className="m-0 mt-1 text-[9px] leading-[1.3]" style={{ color: BRAND_COLORS.blush }}>
              {hostName}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2">
            <img
              src={BRAND_ASSETS.wordmarkMonoWhite}
              alt="Meeticulous"
              className="h-3 w-auto object-contain opacity-90"
            />
            {showNfc && (
              <span
                className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[7.5px] font-semibold"
                style={{ backgroundColor: tint('blush', 16), color: BRAND_COLORS.blush }}
              >
                <Wifi className="h-2.5 w-2.5 rotate-90" strokeWidth={2.2} />
                NFC
              </span>
            )}
          </div>
        </div>

        {/* Right blush action frame + QR */}
        <div
          className="flex w-[42%] shrink-0 items-center justify-center p-2.5"
          style={{ backgroundColor: BRAND_COLORS.blush }}
        >
          <div className="aspect-square w-full max-w-[104px] overflow-hidden rounded-sm bg-white p-1.5 shadow-sm">
            {qrSlot || <EmptyQrPlaceholder compact />}
          </div>
        </div>
      </div>
    );
  }

  // Portrait Countertop Display (100 × 150 mm · 2:3)
  return (
    <div
      className={`relative flex w-full flex-col overflow-hidden rounded-xl bg-white font-sans ${className}`}
      style={{
        aspectRatio: '2 / 3',
        border: `2px solid ${BRAND_COLORS.ink}`,
        color: BRAND_COLORS.ink,
      }}
      data-holder-id="bg-03"
      data-holder-format="countertop"
    >
      {/* Top Action Header: Unmistakable headline + directional cue */}
      <div
        className="relative flex flex-col items-center px-5 pb-4 pt-4 text-center text-white"
        style={{ backgroundColor: BRAND_COLORS.ink }}
      >
        <div className="flex items-center gap-1.5">
          <span
            className="inline-block h-2 w-2 rounded-full"
            style={{ backgroundColor: BRAND_COLORS.pink }}
          />
          <span
            className="text-[9.5px] font-semibold uppercase tracking-[0.1em]"
            style={{ color: BRAND_COLORS.blush }}
          >
            Camera Scan · No App Needed
          </span>
        </div>

        <h3 className="m-0 mt-1.5 font-display text-[21px] font-extrabold leading-[1.08] tracking-[-0.03em] text-white">
          {ctaHeadline}
        </h3>

        <div
          className="mt-2 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
          style={{ backgroundColor: BRAND_COLORS.maroon, color: BRAND_COLORS.white }}
        >
          <span>Point camera below</span>
          <ArrowDown className="h-3 w-3" strokeWidth={2.5} />
        </div>
      </div>

      {/* Middle Contrasting Action Zone: Blush field + high-visibility QR plinth */}
      <div
        className="relative flex flex-1 flex-col items-center justify-center px-5 py-4"
        style={{ backgroundColor: BRAND_COLORS.blush }}
      >
        {/* Subtle scan-frame corner brackets strictly outside the white QR plinth */}
        <div className="relative w-[80%] p-2">
          <span
            className="pointer-events-none absolute left-0 top-0 h-4 w-4 rounded-tl-sm border-l-[3px] border-t-[3px]"
            style={{ borderColor: BRAND_COLORS.maroon }}
          />
          <span
            className="pointer-events-none absolute right-0 top-0 h-4 w-4 rounded-tr-sm border-r-[3px] border-t-[3px]"
            style={{ borderColor: BRAND_COLORS.maroon }}
          />
          <span
            className="pointer-events-none absolute bottom-0 left-0 h-4 w-4 rounded-bl-sm border-b-[3px] border-l-[3px]"
            style={{ borderColor: BRAND_COLORS.maroon }}
          />
          <span
            className="pointer-events-none absolute bottom-0 right-0 h-4 w-4 rounded-br-sm border-b-[3px] border-r-[3px]"
            style={{ borderColor: BRAND_COLORS.maroon }}
          />

          <div className="overflow-hidden rounded-lg bg-white p-2 shadow-sm">
            {qrSlot || <EmptyQrPlaceholder />}
          </div>
        </div>

        {/* Optional subtle NFC contactless indicator */}
        {showNfc && (
          <div
            className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[10px] font-semibold"
            style={{ color: BRAND_COLORS.ink, border: `1px solid ${BRAND_COLORS.border}` }}
          >
            <Wifi className="h-3 w-3 rotate-90" style={{ color: BRAND_COLORS.maroon }} strokeWidth={2.3} />
            <span>Tap NFC or scan QR</span>
          </div>
        )}
      </div>

      {/* Bottom Trust & Brand Bar */}
      <div className="flex flex-col items-center bg-white px-5 py-3 text-center">
        <p className="m-0 text-[10.5px] font-medium leading-snug" style={{ color: BRAND_COLORS.inkSoft }}>
          {ctaSupporting}
        </p>
        <div
          className="mt-2.5 flex w-full items-center justify-between border-t pt-2"
          style={{ borderColor: BRAND_COLORS.slotLine }}
        >
          <div className="min-w-0 text-left">
            <p className="m-0 truncate text-[10px] font-bold" style={{ color: BRAND_COLORS.ink }}>
              {hostName}
            </p>
            <p className="m-0 truncate text-[9px]" style={{ color: BRAND_COLORS.muted }}>
              {hostRole}
            </p>
          </div>
          <img
            src={BRAND_ASSETS.wordmarkFull}
            alt="Meeticulous"
            className="ml-2 h-3.5 w-auto shrink-0 object-contain"
          />
        </div>
      </div>
    </div>
  );
}

/**
 * Unified modular dispatcher — renders any holder ID with any QR slot.
 */
// Each holder is laid out for a natural width. Squeezed narrower, its fixed aspect ratio
// would crop its own content (QR, CTA, footer), so below that width it renders at the
// natural size and is scaled down whole. Above it, it fills the space as before.
const NATURAL_WIDTH = { countertop: 300, visiting: 400 };

function pickHolder(holderId, props) {
  switch (holderId) {
    case 'bg-02':
      return <Holder02BrandExperience {...props} />;
    case 'bg-03':
      return <Holder03ConversionCountertop {...props} />;
    default:
      return <Holder01Minimal {...props} />;
  }
}

export function QrCardHolder({ holderId = 'bg-01', ...props }) {
  const ref = useRef(null);
  const [scale, setScale] = useState(1);
  const base = NATURAL_WIDTH[props.format] || NATURAL_WIDTH.countertop;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([e]) => setScale(Math.min(1, e.contentRect.width / base)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [base]);
  return (
    <div ref={ref} className="w-full">
      <div style={scale < 1 ? { width: base, zoom: scale } : undefined}>{pickHolder(holderId, props)}</div>
    </div>
  );
}
