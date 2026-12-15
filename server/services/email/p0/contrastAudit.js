/**
 * server/services/email/p0/contrastAudit.js
 *
 * Programmatic WCAG 2.2 AA contrast calculator & auditor for the Meeticulous
 * email design system. Calculates exact relative luminance and contrast ratios
 * for every foreground/background color pair used across tokens, components,
 * badges, buttons, footers, and dark-mode surfaces.
 */
'use strict';

const { tokens } = require('./tokens');

function hexToRgb(hex) {
  const clean = String(hex).replace(/^#/, '').trim();
  const full =
    clean.length === 3
      ? clean.split('').map((c) => c + c).join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    throw new Error(`Invalid hex color: ${hex}`);
  }
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function channelLuminance(c8) {
  const s = c8 / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(b);
}

function contrastRatio(fgHex, bgHex) {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

function auditColorPairs() {
  const C = tokens.color;
  const pairs = [
    // Primary surfaces & body typography
    { id: 'body-on-surface', label: 'Primary text on white card', fg: C.textPrimary, bg: C.surface, min: 4.5, category: 'Body' },
    { id: 'secondary-on-surface', label: 'Secondary text on white card', fg: C.textSecondary, bg: C.surface, min: 4.5, category: 'Body' },
    { id: 'muted-on-surface', label: 'Muted metadata/caption on white card', fg: C.textMuted, bg: C.surface, min: 4.5, category: 'Metadata' },
    { id: 'brand-link-on-surface', label: 'Brand link / eyebrow / heading on white', fg: C.textBrand, bg: C.surface, min: 4.5, category: 'Links & Headings' },
    { id: 'body-on-cream', label: 'Primary text on cream background', fg: C.textPrimary, bg: C.background, min: 4.5, category: 'Cards' },
    { id: 'secondary-on-cream', label: 'Secondary text on cream background', fg: C.textSecondary, bg: C.background, min: 4.5, category: 'Cards' },
    { id: 'muted-on-cream', label: 'Muted text on cream background', fg: C.textMuted, bg: C.background, min: 4.5, category: 'Metadata' },
    { id: 'brand-on-cream', label: 'Brand text on cream background', fg: C.textBrand, bg: C.background, min: 4.5, category: 'Cards' },

    // Blush & sunken surfaces (illustration cards, OTP, footers)
    { id: 'body-on-blush', label: 'Primary text on blush surface', fg: C.textPrimary, bg: C.blush, min: 4.5, category: 'Surfaces' },
    { id: 'secondary-on-blush', label: 'Secondary text on blush surface', fg: C.textSecondary, bg: C.blush, min: 4.5, category: 'Surfaces' },
    { id: 'brand-on-blush', label: 'Brand heading / OTP code on blush surface', fg: C.textBrand, bg: C.blush, min: 4.5, category: 'OTP & Badges' },
    { id: 'secondary-on-sunken', label: 'Footer secondary text on warm sunken ground', fg: C.textSecondary, bg: C.sunken, min: 4.5, category: 'Footer' },
    { id: 'muted-on-sunken', label: 'Footer legal/muted text on warm sunken ground', fg: C.textMuted, bg: C.sunken, min: 4.5, category: 'Footer' },
    { id: 'brand-link-on-sunken', label: 'Footer links on warm sunken ground', fg: C.textBrand, bg: C.sunken, min: 4.5, category: 'Footer' },

    // Maroon brand surfaces (headers, primary buttons, booked slot tiles)
    { id: 'white-on-primary', label: 'White CTA / text on primary maroon', fg: C.textOnBrand, bg: C.primary, min: 4.5, category: 'Buttons & Headers' },
    { id: 'blush-on-primary', label: 'Slot sub-label (blush) on primary maroon', fg: C.textOnBrandSoft, bg: C.primary, min: 4.5, category: 'Booking Card' },
    { id: 'pink-on-primary-dark', label: 'Context tag (pink) on dark maroon header pill', fg: C.textOnBrandAccent, bg: C.primaryDark, min: 4.5, category: 'Headers' },

    // Yellow / Marigold surfaces (open slots, reminders, warning badges)
    { id: 'open-fg-on-marigold', label: 'Dark brown text on marigold yellow slot/step', fg: C.openFg, bg: C.openBg, min: 4.5, category: 'Yellow / Marigold' },
    { id: 'open-fg-on-warning-bg', label: 'Dark brown text on pale yellow warning surface', fg: C.openFg, bg: C.warningBg, min: 4.5, category: 'Yellow / Warning' },
    { id: 'warning-fg-on-warning-bg', label: 'Warning badge text on pale yellow warning surface', fg: C.warningText || C.warning, bg: C.warningBg, min: 4.5, category: 'Yellow / Warning' },

    // Functional status surfaces (success & error)
    { id: 'success-on-success-bg', label: 'Success status text on success tint', fg: C.success, bg: C.successBg, min: 4.5, category: 'Status' },
    { id: 'error-on-error-bg', label: 'Error / cancelled text on error tint', fg: C.error, bg: C.errorBg, min: 4.5, category: 'Status' },

    // Dark-mode surfaces
    { id: 'dark-fg1-on-card', label: 'Dark mode primary text on maroon-900 card', fg: C.background, bg: C.maroon900, min: 4.5, category: 'Dark Mode' },
    { id: 'dark-fg2-on-card', label: 'Dark mode secondary text on maroon-900 card', fg: C.neutral300, bg: C.maroon900, min: 4.5, category: 'Dark Mode' },
    { id: 'dark-pink-on-card', label: 'Dark mode brand heading/link on maroon-900', fg: C.pink, bg: C.maroon900, min: 4.5, category: 'Dark Mode' },
    { id: 'dark-fg1-on-soft', label: 'Dark mode primary text on maroon-800 panel', fg: C.background, bg: C.maroon800, min: 4.5, category: 'Dark Mode' },
    { id: 'dark-fg2-on-soft', label: 'Dark mode secondary text on maroon-800 panel', fg: C.neutral300, bg: C.maroon800, min: 4.5, category: 'Dark Mode' },
    { id: 'dark-pink-on-soft', label: 'Dark mode link/heading on maroon-800 panel', fg: C.pink, bg: C.maroon800, min: 4.5, category: 'Dark Mode' },
  ];

  const results = pairs.map((p) => {
    const ratio = contrastRatio(p.fg, p.bg);
    return {
      ...p,
      ratio,
      pass: ratio >= p.min,
    };
  });

  return {
    total: results.length,
    passed: results.filter((r) => r.pass).length,
    failed: results.filter((r) => !r.pass).length,
    failures: results.filter((r) => !r.pass),
    results,
  };
}

module.exports = { contrastRatio, relativeLuminance, auditColorPairs };

if (require.main === module) {
  const report = auditColorPairs();
  console.log(`WCAG 2.2 AA Contrast Audit: ${report.passed}/${report.total} passed, ${report.failed} failed`);
  for (const r of report.results) {
    console.log(`${r.pass ? 'PASS' : 'FAIL'} [${r.ratio}:1 >= ${r.min}:1] ${r.id}: ${r.fg} on ${r.bg} (${r.label})`);
  }
  if (report.failed > 0) process.exitCode = 1;
}
