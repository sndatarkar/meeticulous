/**
 * server/services/email/p0/tokens.js
 *
 * Shared design tokens for the Meeticulous P0 Email System.
 * - Colors and radii are sourced exclusively from ../emailTokens.generated.js
 *   (which is generated from design-system/tokens/*.css). Zero raw hex values here.
 * - Typography is strictly Poppins ONLY with generic sans-serif fallback,
 *   per the Meeticulous P0 email typography constraint.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const base = require('../emailTokens.generated');

const CLIENT_PUBLIC_DIR = path.resolve(__dirname, '../../../../client/public');
const INLINE_CACHE = new Map();

function readInlineDataUri(relPath) {
  if (INLINE_CACHE.has(relPath)) return INLINE_CACHE.get(relPath);
  const full = path.join(CLIENT_PUBLIC_DIR, relPath);
  if (!fs.existsSync(full)) {
    throw new Error(`Missing email asset for inline export: ${full}`);
  }
  const b64 = fs.readFileSync(full).toString('base64');
  const uri = `data:image/png;base64,${b64}`;
  INLINE_CACHE.set(relPath, uri);
  return uri;
}

const C = base.color;
const R = base.radius;

const FONT_POPPINS = "'Poppins', sans-serif";
const POPPINS_GOOGLE_URL =
  'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap';

const tokens = Object.freeze({
  color: Object.freeze({
    // Brand
    primary: C.mtMaroon,           // #960D32
    primaryDark: C.mtMaroonDark,   // #7A0A28
    rose: C.mtRose,                // #E0506F (accents & ee stroke only, never body text)
    pink: C.mtPink,                // #FF9FB0 (booked dot & on-brand accent)
    blush: C.mtBlush,              // #FFE4EA (soft brand ground)
    maroon50: C.maroon50,          // #FDF2F4
    maroon100: C.maroon100,        // #FBE3E8
    maroon800: C.maroon800,        // #5C0820
    maroon900: C.maroon900,        // #3D0516

    // Grounds & surfaces
    background: C.bgPage,          // #FBF5F3 (warm cream)
    surface: C.bgSurface,          // #FFFFFF
    sunken: C.bgSunken,            // #F5ECEA
    inverse: C.bgInverse,          // #2B0A14

    // Text
    textPrimary: C.fg1,            // #2B0A14 (maroon-ink)
    textSecondary: C.fg2,          // #6B524F (7.13:1 on white, 6.61:1 on cream, 6.14:1 on sunken)
    textMuted: C.fg2,              // #6B524F (upgraded from #8C716D to pass WCAG 2.2 AA >= 4.5:1 everywhere)
    textBrand: C.fgBrand,          // #960D32
    textOnBrand: C.fgOnBrand,      // #FFFFFF
    textOnBrandSoft: C.fgOnBrand2, // #FFE4EA
    textOnBrandAccent: C.fgOnBrandAccent, // #FF9FB0

    // Borders
    border: C.border1,             // #EBDCD9
    borderStrong: C.border2,       // #D9C4C0
    borderInk: C.borderStrong,     // #2B0A14
    borderOnBrand: C.borderOnBrand,// #B5345A
    slotLine: C.slotLine,          // #EBD6D4

    // Slot & booking status
    bookedBg: C.statusBookedBg,    // #960D32
    bookedDot: C.statusBooked,     // #FF9FB0
    openBg: C.statusOpen,          // #F6C35A (open slots / current step ONLY)
    openFg: C.statusOpenFg,        // #5A3A00

    // Functional feedback
    success: C.success,            // #1F7A4D
    successBg: C.successBg,        // #E3F4EA
    warning: C.warning,            // #C68A12 (decorative accent bar only)
    warningText: C.statusOpenFg,   // #5A3A00 (9.10:1 on #FDF0D2, 6.31:1 on #F6C35A — WCAG AA compliant)
    warningBg: C.warningBg,        // #FDF0D2
    error: C.danger,               // #B42318
    errorBg: C.dangerBg,           // #FDE8E6

    // Dark-mode neutrals
    neutral300: C.neutral300,      // #D9C4C0
    neutral700: C.neutral700,      // #4D3634
  }),

  font: Object.freeze({
    family: FONT_POPPINS,
    googleUrl: POPPINS_GOOGLE_URL,
  }),

  radius: Object.freeze({
    input: R.radiusInput,          // 8px
    md: R.radiusMd,                // 16px
    slot: R.slotRadius,            // 20px
    card: R.radiusXl,              // 24px
    pill: R.radiusPill,            // 999px
  }),

  space: Object.freeze({
    xs: '8px',
    sm: '12px',
    md: '16px',
    lg: '24px',
    xl: '32px',
    xxl: '40px',
  }),

  legal: Object.freeze({
    brandName: 'Meeticulous',
    company: 'Rajmudra Media LLP',
    address: 'Eureka Coworking, 2nd Floor, Mate Square, Nagpur, Maharashtra 440022, India',
    supportEmail: 'team@meeticulous.com',
    websiteUrl: 'https://meeticulous.com',
  }),
});

/**
 * Resolve asset URLs cleanly for either production email delivery
 * (https://meeticulous.com) or local Vite / gallery preview (empty base or relative).
 */
function createAssetUrl(assetBase = 'https://meeticulous.com') {
  if (assetBase === '__INLINE__') {
    return {
      ds: (name) => readInlineDataUri(path.join('images', 'email', 'ds', `${name}.png`)),
      mascot: (name) => readInlineDataUri(path.join('about', `mascot-${name}.png`)),
    };
  }
  const base = String(assetBase || '').replace(/\/$/, '');
  return {
    ds: (name) => `${base}/images/email/ds/${name}.png`,
    mascot: (name) => `${base}/about/mascot-${name}.png`,
  };
}

module.exports = { tokens, createAssetUrl };
