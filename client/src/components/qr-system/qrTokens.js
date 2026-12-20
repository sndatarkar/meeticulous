/**
 * Meeticulous QR Design System — Tokens, Print Specs, Presets & Design Metadata
 *
 * Strictly aligned with design-system/BRAND_RULES.md ("Loop & Slot"):
 * - Official palette tokens only (no stray hexes, no gradients, no neon, no fake ratings)
 * - Poppins for UI/body, Bricolage Grotesque 800 for display headlines, Instrument Serif italic for 1 human accent
 * - Official untouched brand assets served from /brand/ds/
 */

// Every colour is a brand token from styles/brand.css (design-system/tokens). Nothing is
// hard-coded here: on-screen components use the var() form, and the SVG / PNG / print
// exports (files that leave the page, where var() can't resolve) read the computed value.
const COLOR_TOKENS = {
  maroon: 'mt-maroon',
  maroonDark: 'mt-maroon-dark',
  maroonDeep: 'maroon-800',
  rose: 'mt-rose',
  pink: 'mt-pink',
  blush: 'mt-blush',
  pinkSoft: 'pink-100',
  cream: 'mt-cream',
  ink: 'mt-ink',
  inkSoft: 'neutral-700',
  muted: 'neutral-600',
  faint: 'neutral-500',
  disabled: 'neutral-400',
  line: 'neutral-300',
  border: 'neutral-200',
  surface: 'neutral-100',
  slotLine: 'slot-line',
  marigold: 'mt-marigold',
  marigoldSoft: 'marigold-100',
  marigoldDeep: 'marigold-800',
  green: 'green-700',
  greenSoft: 'green-100',
  white: 'mt-white',
};

/** For on-screen styles: `var(--mt-maroon)` etc. */
export const BRAND_COLORS = Object.fromEntries(
  Object.entries(COLOR_TOKENS).map(([k, t]) => [k, `var(--${t})`])
);

/** A brand colour mixed with transparency, still from the token (e.g. shadows, tints). */
export const tint = (key, pct) => `color-mix(in srgb, ${BRAND_COLORS[key]} ${pct}%, transparent)`;

/**
 * For exported files: the resolved token value, read from the page's CSS at call time
 * (the same values brand.css ships). Falls back to the var() form when no stylesheet
 * is loaded (unit tests).
 */
export const BRAND_HEX = new Proxy({}, {
  get(_, key) {
    const t = COLOR_TOKENS[key];
    if (!t) return undefined;
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      const v = (getComputedStyle(root).getPropertyValue(`--${t}`) || root.style.getPropertyValue(`--${t}`)).trim();
      if (v) return v;
    }
    return `var(--${t})`;
  },
});

export const BRAND_ASSETS = {
  wordmarkFull: '/brand/ds/01-logo/wordmark/mt-wordmark-full-color.svg',
  wordmarkInverse: '/brand/ds/01-logo/wordmark/mt-wordmark-inverse.svg',
  wordmarkMonoBlack: '/brand/ds/01-logo/wordmark/mt-wordmark-mono-black.svg',
  wordmarkMonoPrimary: '/brand/ds/01-logo/wordmark/mt-wordmark-mono-primary.svg',
  wordmarkMonoWhite: '/brand/ds/01-logo/wordmark/mt-wordmark-mono-white.svg',
  eeMarkPrimary: '/brand/ds/01-logo/mark/mt-ee-mark-primary.svg',
  eeMarkWhite: '/brand/ds/01-logo/mark/mt-ee-mark-white.svg',
  eeThreadRose: '/brand/ds/02-ee/mt-ee-thread-rose.svg',
  eeThreadPink: '/brand/ds/02-ee/mt-ee-thread-pink.svg',
  eeThreadWhite: '/brand/ds/02-ee/mt-ee-thread-white.svg',
  slotsOnMaroon: '/brand/ds/03-patterns/mt-pattern-slots-on-maroon.svg',
  slotsOnCream: '/brand/ds/03-patterns/mt-pattern-slots-on-cream.svg',
  slotsOnBlush: '/brand/ds/03-patterns/mt-pattern-slots-on-blush.svg',
  iconColor: '/brand/ds/01-logo/icon/mt-icon-color.svg',
};

/**
 * Safe placeholder destination for design exploration.
 * Clearly identified in the UI as a non-production sample URL.
 */
export const DEFAULT_SAMPLE_CONFIG = {
  url: 'https://meeticulous.com/demo/dr-ananya-sharma',
  isPlaceholder: true,
  ctaHeadline: 'Scan to Book Appointment',
  ctaAccent: 'In ten seconds.',
  ctaSupporting: 'Point your phone camera to view open slots and confirm.',
  hostName: 'Dr. Ananya Sharma',
  hostRole: 'Dermatology & Skin Studio',
  handle: 'meeticulous.com/demo/dr-ananya-sharma',
  elementCode: 'Mt',
  elementNumber: '09',
  showNfc: true,
};

export const CTA_PRESETS = [
  {
    id: 'schedule',
    label: 'Schedule It',
    headline: 'Scan to Schedule It',
    accent: 'Pick a time that works.',
    supporting: 'Open your camera to view live availability and book.',
  },
  {
    id: 'appointment',
    label: 'Book Appointment',
    headline: 'Scan to Book Appointment',
    accent: 'In ten seconds.',
    supporting: 'Point your phone camera to view open slots and confirm.',
  },
  {
    id: 'profile',
    label: 'View Profile',
    headline: 'Scan to View Profile',
    accent: 'Services & open hours.',
    supporting: 'See full service menu, timings and booking options.',
  },
  {
    id: 'review',
    label: 'Leave a Review',
    headline: 'Scan to Leave a Review',
    accent: 'Honest feedback helps.',
    supporting: 'Share your real experience from today’s visit.',
  },
  {
    id: 'start',
    label: 'Get Started',
    headline: 'Scan to Get Started',
    accent: 'No app needed.',
    supporting: 'Open your camera — works on any smartphone.',
  },
];

export const PRINT_SPECS = {
  countertop: {
    id: 'countertop',
    name: 'Countertop Display Card',
    trimMm: { width: 100, height: 150 },
    bleedMm: { width: 106, height: 156 },
    safeMarginMm: 8,
    minQrMm: 48,
    aspectRatio: '2 / 3',
    finishNote: '350 GSM matte laminate or 4 mm clear acrylic L-stand (anti-glare recommended under clinic overhead LEDs)',
  },
  visiting: {
    id: 'visiting',
    name: 'Visiting Card',
    trimMm: { width: 89, height: 51 },
    bleedMm: { width: 95, height: 57 },
    safeMarginMm: 5,
    minQrMm: 22,
    aspectRatio: '89 / 51',
    finishNote: '400 GSM uncoated cotton or soft-touch matte; avoid spot-UV directly over the QR quiet zone',
  },
};

export const QR_STYLES = [
  {
    id: 'qr-01',
    code: 'QR 01',
    name: 'Signature Minimal',
    tagline: 'Precision, simplicity and trust',
    errorCorrection: 'Q',
    quietZoneModules: 4,
    contrastRatio: '18.2:1 (--mt-ink on --mt-white)',
    minPhysicalMm: 18,
    strengths: [
      'Fastest camera lock-on across low-light, tilted angles and older smartphones.',
      'Zero center obstruction keeps module density low and print-safe down to 18 mm.',
      'Neutral enough to sit cleanly on any brand or partner surface.',
    ],
    weaknesses: [
      'Relies on the surrounding holder for Meeticulous brand recognition.',
      'Less visually ownable when used completely standalone as a bare sticker.',
    ],
    bestFor: 'Visiting cards, small stickers, thermal receipts, dim lounges and universal fallback.',
  },
  {
    id: 'qr-02',
    code: 'QR 02',
    name: 'Meeticulous Signature',
    tagline: 'Recognisable brand identity',
    errorCorrection: 'H',
    quietZoneModules: 4,
    contrastRatio: '8.7:1 (--mt-maroon on --mt-white) + 18.2:1 ink core',
    minPhysicalMm: 24,
    strengths: [
      'Unmistakably Meeticulous via Loop & Slot rounded modules, maroon finder frames and the official ee centerpiece.',
      'Error Correction H (30% recovery) comfortably protects the ≤15% white-buffered center mark.',
      'Feels like a bespoke physical product rather than a utility barcode.',
    ],
    weaknesses: [
      'Slightly denser matrix due to EC Level H; needs at least 24 mm physical width.',
      'Needs matte print or anti-glare acrylic so deep maroon never washes out under harsh spotlights.',
    ],
    bestFor: 'Countertop cards, reception standees, studio check-in desks and flagship brand collateral.',
  },
  {
    id: 'qr-03',
    code: 'QR 03',
    name: 'Periodic Identity',
    tagline: 'Structured periodic-table geometry',
    errorCorrection: 'H',
    quietZoneModules: 4,
    contrastRatio: '18.2:1 (--mt-ink lattice) + 8.7:1 (--mt-maroon element frames)',
    minPhysicalMm: 26,
    strengths: [
      'Most distinctive and memorable visual language: micro-gapped modular matrix + Mt (09) element centerpiece + bracketed finder frames.',
      'High-contrast ink data cells preserve reliable optical edge detection despite stylized lattice gaps.',
      'Turns the QR itself into a conversation-starting design signature.',
    ],
    weaknesses: [
      'Micro-gapped modules require crisp print resolution (≥300 DPI) and ≥26 mm physical size.',
      'Visual texture is busier than QR 01 — pairs best with calm or structured holders.',
    ],
    bestFor: 'Design-forward studios, premium acrylic blocks, launch kits and brand-first table tents.',
  },
];

export const HOLDER_STYLES = [
  {
    id: 'bg-01',
    code: 'Background 01',
    name: 'Premium Minimal Card',
    tagline: 'Sophisticated simplicity',
    surfaces: 'Pure white (--mt-white) + warm border (--neutral-200) + ink (--mt-ink)',
    strengths: [
      'Architectural restraint that elevates luxury clinics, therapists, CAs and studios.',
      'Maximum quiet-zone breathing room gives every QR style effortless optical clarity.',
      'Prints identically on uncoated cotton stock, matte PVC or framed acrylic.',
    ],
    weaknesses: [
      'Lower visual pull from across a busy retail room compared to a bold maroon header.',
      'Requires deliberate eye-level placement on a clean surface.',
    ],
    bestFor: 'Private clinics, specialist doctors, lawyers, architects, executive offices and consulting rooms.',
  },
  {
    id: 'bg-02',
    code: 'Background 02',
    name: 'Meeticulous Brand Experience',
    tagline: 'Ownable brand identity',
    surfaces: 'Deep maroon (--mt-maroon) monolith + warm cream (--mt-cream) + subtle Loop & Slot pattern + single ee thread',
    strengths: [
      'Instantly recognisable from 2–3 meters as an official Meeticulous touchpoint.',
      'Strictly honours Loop & Slot brand rules (2 grounds, single ee thread, untouched inverse wordmark).',
      'Balances periodic element detail (`Mt · 09`) with a pristine white QR stage.',
    ],
    weaknesses: [
      'Rich maroon ink coverage requires calibrated CMYK/Pantone printing on matte stock to avoid glare.',
      'Stronger brand voice may feel bold for ultra-minimal monochrome interiors.',
    ],
    bestFor: 'Flagship salons, wellness studios, creator workspaces, partner events and Meeticulous showcase kits.',
  },
  {
    id: 'bg-03',
    code: 'Background 03',
    name: 'Conversion-First Countertop Display',
    tagline: 'Maximum clarity and action',
    surfaces: 'High-contrast ink (--mt-ink) action header + blush (--mt-blush) focal stage + white QR plinth',
    strengths: [
      'Engineered for 1.5–2.5 m distance legibility: unmistakable headline, directional scan cue and crisp contrast plinth.',
      'Optional subtle NFC tap indicator reduces friction for modern phones without clutter.',
      'Zero cognitive load — customers understand what scanning accomplishes in under 1 second.',
    ],
    weaknesses: [
      'More utilitarian and action-driven than editorial minimal cards.',
      'Best suited to active check-in counters rather than intimate coffee tables.',
    ],
    bestFor: 'Busy reception desks, dental/diagnostic counters, retail checkout desks and high-footfall clinics.',
  },
];

export const TOP_RECOMMENDATIONS = [
  {
    rank: 1,
    comboId: 'qr-02__bg-03',
    qrId: 'qr-02',
    holderId: 'bg-03',
    title: 'QR 02 (Meeticulous Signature) + Background 03 (Conversion-First)',
    role: 'Primary Flagship Countertop Standard',
    rationale:
      'Delivers the highest real-world conversion rate while remaining unmistakably Meeticulous. The dark ink action header commands attention from 2 meters, the blush stage guides the eye cleanly to the white plinth, and QR 02 brings the official ee mark and maroon Loop & Slot finders with full EC-H reliability.',
  },
  {
    rank: 2,
    comboId: 'qr-01__bg-01',
    qrId: 'qr-01',
    holderId: 'bg-01',
    title: 'QR 01 (Signature Minimal) + Background 01 (Premium Minimal)',
    role: 'Executive, Clinic & Visiting Card Standard',
    rationale:
      'Timeless, zero-friction sophistication. Scales effortlessly from a 100×150 mm consulting-room acrylic stand down to an 89×51 mm cotton visiting card with 18.2:1 contrast and fastest possible camera lock-on in any lighting.',
  },
  {
    rank: 3,
    comboId: 'qr-03__bg-02',
    qrId: 'qr-03',
    holderId: 'bg-02',
    title: 'QR 03 (Periodic Identity) + Background 02 (Meeticulous Brand Experience)',
    role: 'Signature Brand Showcase & Launch Edition',
    rationale:
      'The most ownable, memorable expression of Meeticulous. The maroon Loop & Slot monolith frames the modular Periodic Identity QR (`Mt · 09`) like a collectible design object — ideal for flagship partners, studios and brand ambassador kits.',
  },
];
