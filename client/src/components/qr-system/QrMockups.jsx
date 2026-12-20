/**
 * Section D: Physical World Mockups
 *
 * Realistic environmental & hardware previews showing how the modular
 * Meeticulous QR combinations perform in physical spaces:
 * 1. Reception Desk (warm wood counter + tabletop stand)
 * 2. Clinic Counter (architectural stone check-in surface)
 * 3. Professional Office (consultant studio desk)
 * 4. Acrylic Stand (clear 4 mm architectural L-stand with beveled specular edge)
 * 5. Visiting Card (horizontal 89 × 51 mm tactile matte card pair)
 */
import { QrCode } from './QrCodeStyles';
import { QrCardHolder } from './QrCardHolders';
import { BRAND_COLORS } from './qrTokens';

function MockupCaption({ badge, title, detail, spec }) {
  return (
    <div className="flex flex-col gap-1 px-1 pt-3">
      <div className="flex items-center justify-between gap-2">
        <span
          className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
          style={{ backgroundColor: BRAND_COLORS.blush, color: BRAND_COLORS.maroon }}
        >
          {badge}
        </span>
        <span className="text-[11px] font-medium" style={{ color: BRAND_COLORS.muted }}>
          {spec}
        </span>
      </div>
      <h4
        className="m-0 mt-1 font-display text-[16px] font-extrabold tracking-[-0.02em]"
        style={{ color: BRAND_COLORS.ink }}
      >
        {title}
      </h4>
      <p className="m-0 text-[12.5px] leading-relaxed" style={{ color: BRAND_COLORS.muted }}>
        {detail}
      </p>
    </div>
  );
}

export function QrPhysicalMockups({ config }) {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
      {/* 1. RECEPTION DESK — QR 02 + BG 03 */}
      <article className="flex flex-col rounded-xl bg-white p-4" style={{ border: `1.5px solid ${BRAND_COLORS.border}` }}>
        <div
          className="relative flex min-h-[340px] flex-col items-center justify-end overflow-hidden rounded-lg px-6 pb-8 pt-6"
          style={{ backgroundColor: 'var(--neutral-100)' }}
        >
          {/* Architectural wall & soft warm wooden desk plane */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[108px]"
            style={{
              backgroundColor: 'var(--neutral-200)',
              borderTop: '2px solid var(--neutral-300)',
            }}
          />
          {/* Subtle ambient desk shadow under wooden stand */}
          <div
            className="pointer-events-none absolute bottom-[44px] h-[18px] w-[176px] rounded-full opacity-30"
            style={{ backgroundColor: 'var(--mt-ink)', filter: 'blur(8px)' }}
          />
          {/* Countertop stand card */}
          <div className="relative z-10 w-[172px] origin-bottom transition-transform duration-200 hover:-translate-y-1">
            <div className="overflow-hidden rounded-lg [box-shadow:var(--shadow-lg)]">
              <QrCardHolder
                holderId="bg-03"
                config={config}
                format="countertop"
                qrSlot={<QrCode styleId="qr-02" value={config.url} size={220} elementCode={config.elementCode} elementNumber={config.elementNumber} />}
              />
            </div>
            {/* Solid walnut slotted tabletop base */}
            <div
              className="mx-auto -mt-1.5 h-[16px] w-[144px] rounded-b-sm rounded-t-xs"
              style={{
                backgroundColor: 'var(--neutral-800)',
                borderTop: '2px solid var(--neutral-700)',
                boxShadow: 'var(--shadow-md)',
              }}
            />
          </div>
        </div>
        <MockupCaption
          badge="Reception Desk"
          spec="QR 02 × BG 03 · 100×150 mm"
          title="High-footfall check-in counter"
          detail="Dark ink headline pulls attention from 2 m away; matte laminated card in a slotted walnut base prevents overhead LED glare."
        />
      </article>

      {/* 2. CLINIC COUNTER — QR 01 + BG 01 */}
      <article className="flex flex-col rounded-xl bg-white p-4" style={{ border: `1.5px solid ${BRAND_COLORS.border}` }}>
        <div
          className="relative flex min-h-[340px] flex-col items-center justify-end overflow-hidden rounded-lg px-6 pb-8 pt-6"
          style={{ backgroundColor: 'var(--neutral-100)' }}
        >
          {/* Clean architectural clinic stone counter */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[108px]"
            style={{
              backgroundColor: 'var(--neutral-200)',
              borderTop: '2px solid var(--neutral-300)',
            }}
          />
          {/* Minimal architectural brass/matte-ink easel base */}
          <div
            className="pointer-events-none absolute bottom-[44px] h-[16px] w-[172px] rounded-full opacity-20"
            style={{ backgroundColor: 'var(--mt-ink)', filter: 'blur(7px)' }}
          />
          <div className="relative z-10 w-[172px] origin-bottom transition-transform duration-200 hover:-translate-y-1">
            <div className="overflow-hidden rounded-lg [box-shadow:var(--shadow-lg)]">
              <QrCardHolder
                holderId="bg-01"
                config={config}
                format="countertop"
                qrSlot={<QrCode styleId="qr-01" value={config.url} size={220} elementCode={config.elementCode} elementNumber={config.elementNumber} />}
              />
            </div>
            <div
              className="mx-auto -mt-1 h-[12px] w-[132px] rounded-b-xs rounded-t-xs"
              style={{ backgroundColor: BRAND_COLORS.ink }}
            />
          </div>
        </div>
        <MockupCaption
          badge="Clinic Counter"
          spec="QR 01 × BG 01 · 100×150 mm"
          title="Calm specialist & dental reception"
          detail="Archival white surface and 18.2:1 ink contrast project clinical trust and scan effortlessly under bright fluorescent lighting."
        />
      </article>

      {/* 3. ACRYLIC STAND — QR 03 + BG 02 */}
      <article className="flex flex-col rounded-xl bg-white p-4" style={{ border: `1.5px solid ${BRAND_COLORS.border}` }}>
        <div
          className="relative flex min-h-[340px] flex-col items-center justify-end overflow-hidden rounded-lg px-6 pb-8 pt-6"
          style={{ backgroundColor: 'var(--neutral-100)' }}
        >
          {/* Studio terrazzo surface */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[108px]"
            style={{
              backgroundColor: 'var(--neutral-200)',
              borderTop: '2px solid var(--neutral-300)',
            }}
          />
          {/* Clear 4mm acrylic magnetic block housing */}
          <div className="relative z-10 w-[184px] rounded-xl bg-white/60 p-2 [box-shadow:var(--shadow-lg)] ring-2 ring-white/90 transition-transform duration-200 hover:-translate-y-1">
            {/* Acrylic corner magnets (subtle metallic dots outside card) */}
            <span className="pointer-events-none absolute left-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-neutral-400" />
            <span className="pointer-events-none absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-neutral-400" />
            <span className="pointer-events-none absolute bottom-1.5 left-1.5 h-1.5 w-1.5 rounded-full bg-neutral-400" />
            <span className="pointer-events-none absolute bottom-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-neutral-400" />
            <div className="overflow-hidden rounded-lg">
              <QrCardHolder
                holderId="bg-02"
                config={config}
                format="countertop"
                qrSlot={<QrCode styleId="qr-03" value={config.url} size={220} elementCode={config.elementCode} elementNumber={config.elementNumber} />}
              />
            </div>
          </div>
          {/* Thick acrylic base thickness rim */}
          <div
            className="relative z-10 -mt-1 h-[10px] w-[188px] rounded-b-sm border border-white/80 bg-white/50 shadow-sm"
          />
        </div>
        <MockupCaption
          badge="Acrylic Stand"
          spec="QR 03 × BG 02 · 4 mm Acrylic"
          title="Magnetic crystal acrylic block"
          detail="Showcases Meeticulous maroon monolith + Periodic Identity QR (Mt·09) as a tactile studio centerpiece."
        />
      </article>

      {/* 4. PROFESSIONAL OFFICE — QR 02 + BG 01 */}
      <article className="flex flex-col rounded-xl bg-white p-4" style={{ border: `1.5px solid ${BRAND_COLORS.border}` }}>
        <div
          className="relative flex min-h-[340px] flex-col items-center justify-end overflow-hidden rounded-lg px-6 pb-8 pt-6"
          style={{ backgroundColor: 'var(--neutral-100)' }}
        >
          {/* Matte architectural desk surface */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[108px]"
            style={{
              backgroundColor: 'var(--neutral-800)',
              borderTop: '2px solid var(--neutral-700)',
            }}
          />
          <div className="relative z-10 w-[172px] origin-bottom transition-transform duration-200 hover:-translate-y-1">
            <div className="overflow-hidden rounded-lg [box-shadow:var(--shadow-lg)]">
              <QrCardHolder
                holderId="bg-01"
                config={config}
                format="countertop"
                qrSlot={<QrCode styleId="qr-02" value={config.url} size={220} elementCode={config.elementCode} elementNumber={config.elementNumber} />}
              />
            </div>
            <div
              className="mx-auto -mt-1 h-[11px] w-[124px] rounded-b-xs"
              style={{ backgroundColor: 'var(--neutral-500)' }}
            />
          </div>
        </div>
        <MockupCaption
          badge="Professional Office"
          spec="QR 02 × BG 01 · Consultant Desk"
          title="CA, legal & advisory studio desk"
          detail="Pairs minimalist editorial typography with the subtle maroon ee QR centerpiece for a refined executive presence."
        />
      </article>

      {/* 5. VISITING CARD — Horizontal 89 × 51 mm pair (spans 2 cols on desktop) */}
      <article
        className="flex flex-col rounded-xl bg-white p-4 md:col-span-2"
        style={{ border: `1.5px solid ${BRAND_COLORS.border}` }}
      >
        <div
          className="relative flex min-h-[340px] flex-col items-center justify-center gap-6 overflow-hidden rounded-lg p-6 sm:flex-row"
          style={{ backgroundColor: BRAND_COLORS.cream }}
        >
          {/* Tactile visiting card #1: Minimal (QR 01 × BG 01) */}
          <div className="w-full max-w-[290px] transition-transform duration-200 hover:-translate-y-1">
            <div className="overflow-hidden rounded-lg [box-shadow:var(--shadow-lg)]">
              <QrCardHolder
                holderId="bg-01"
                config={config}
                format="visiting"
                qrSlot={<QrCode styleId="qr-01" value={config.url} size={180} elementCode={config.elementCode} elementNumber={config.elementNumber} />}
              />
            </div>
            <p className="m-0 mt-2.5 text-center text-[11px] font-semibold" style={{ color: BRAND_COLORS.muted }}>
              400 GSM Cotton White · QR 01 × BG 01
            </p>
          </div>

          {/* Tactile visiting card #2: Brand Experience (QR 02 × BG 02) */}
          <div className="w-full max-w-[290px] transition-transform duration-200 hover:-translate-y-1">
            <div className="overflow-hidden rounded-lg [box-shadow:var(--shadow-lg)]">
              <QrCardHolder
                holderId="bg-02"
                config={config}
                format="visiting"
                qrSlot={<QrCode styleId="qr-02" value={config.url} size={180} elementCode={config.elementCode} elementNumber={config.elementNumber} />}
              />
            </div>
            <p className="m-0 mt-2.5 text-center text-[11px] font-semibold" style={{ color: BRAND_COLORS.muted }}>
              Soft-Touch Matte Maroon · QR 02 × BG 02
            </p>
          </div>
        </div>
        <MockupCaption
          badge="Visiting Card Adaptation"
          spec="89 × 51 mm (3.5&quot; × 2&quot;) · 5 mm safe zone"
          title="Compact landscape visiting card system"
          detail="Both QR 01 (22 mm min) and QR 02 (24 mm min) adapt cleanly to horizontal pocket cards without crowding thumb-grip margins or sacrificing quiet zones."
        />
      </article>
    </div>
  );
}
