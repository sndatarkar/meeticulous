import { describe, it, expect } from 'vitest';
import baseline from '../../brand-debt.json';
import { countAll, sourceFiles } from '../../scripts/brandDebt.mjs';

/**
 * Brand guard for the whole client (design-system/BRAND_RULES.md).
 *
 * 1. Debt ratchet: hard-coded colours, off-palette Tailwind colours, fonts,
 *    radii and shadows are counted per file (scripts/brandDebt.mjs) and
 *    compared with the frozen counts in brand-debt.json. A count may only go
 *    down. Old debt never blocks a PR; new debt can't land.
 * 2. ee: never rotated (BRAND_RULES "ee thread" / "ee clip"). Two named
 *    exceptions: the mark as the About gallery clip (founder call 2026-12-08)
 *    and the InsightBand's diagonal thread (founder call 2026-11-25).
 *
 * hostDashboardBrand.test.js stays as the stricter zero-tolerance list for the
 * host dashboard pages.
 */

const FIX = `
How to fix (design-system/BRAND_RULES.md, "Use tokens"):
  colour      → maroon / rose / pink / blush / cream / ink / neutral-* classes, or var(--mt-*)
  offPalette  → kit colour names instead of gray/blue/green/amber… (red-* only for errors)
  font        → font-display / font-sans / font-serif
  radius      → rounded-md (inputs) / lg (slots) / xl (cards) / 3xl (dialogs) / full (buttons, tags)
  shadow      → var(--shadow-*), overlays and hover lift only
  rawErrorToast → toastError(err, 'what you were doing') from utils/toastError.js
  lowContrast → (public marketing pages) text-muted, not text-neutral-400; white/70+ on maroon, not white/50 or lower

Moved or renamed a file, or the value is genuine data (a host theme palette, a
third-party brand colour)? Run \`node scripts/brandDebt.mjs\` in client/ and commit
brand-debt.json. It is CODEOWNERS-protected, so the design owner reviews the raise.`;

describe('brand debt ratchet', () => {
  const now = countAll();
  const up = [];
  const down = [];
  for (const file of new Set([...Object.keys(baseline), ...Object.keys(now)])) {
    const cats = new Set([...Object.keys(baseline[file] ?? {}), ...Object.keys(now[file] ?? {})]);
    for (const cat of cats) {
      const was = baseline[file]?.[cat] ?? 0;
      const is = now[file]?.[cat] ?? 0;
      if (is > was) up.push(`${file}  ${cat} ${was} → ${is}`);
      if (is < was) down.push(`${file}  ${cat} ${was} → ${is}`);
    }
  }

  it('no file adds hard-coded styling', () => {
    expect(up, `Hard-coded styling went UP:\n  ${up.join('\n  ')}\n${FIX}`).toEqual([]);
  });

  it('removed debt is locked in', () => {
    expect(
      down,
      `Nice: debt went DOWN. Lock it in so it can't creep back:\n  cd client && node scripts/brandDebt.mjs\nthen commit brand-debt.json.\n  ${down.join('\n  ')}`,
    ).toEqual([]);
  });
});

describe('ee mark', () => {
  // ponytail: reads <img> tags and the pegSrc prop only; an ee turned by a CSS
  // class elsewhere is not caught. Add a CSS scan if that ever happens.
  const TAG = /<img\b[^>]*\/brand\/ds\/02-ee\/(mt-ee-[\w-]+)\.svg[^>]*>/g;
  // The mark files (mt-ee-rose.svg, mt-ee-pink.svg, …), not the threads.
  const PEG = /pegSrc=\{?["'`][^"'`]*\/brand\/ds\/02-ee\/mt-ee-(?!thread)/;
  const GALLERY = 'components/about/WorkGallery.jsx';
  const THREAD_OK = [
    'components/dashboard/ui/v2.jsx', // InsightBand diagonal (founder call 2026-11-25)
    // Known debt, frozen: the /host-lab mock's PromoBanner tilts its thread −18°.
    // Fix it or delete the mock, then drop this line.
    'pages/hostlab/sections/Today.desktop.jsx',
  ];

  it('is never rotated, except the two named founder calls', () => {
    const bad = [];
    for (const { rel, src } of sourceFiles()) {
      for (const [tag, name] of src.matchAll(TAG)) {
        const bandThread = THREAD_OK.includes(rel) && name.startsWith('mt-ee-thread');
        if (/rotate/.test(tag) && !bandThread) bad.push(`${rel}: ${name} <img> is rotated`);
      }
      // The polaroid line turns its pegSrc 90°: only the gallery may hang the ee there.
      if (rel !== GALLERY && PEG.test(src)) {
        bad.push(`${rel}: ee used as a polaroid clip outside the About gallery`);
      }
    }
    expect(bad, 'BRAND_RULES: the ee is never rotated (exceptions: About gallery clip, InsightBand thread). Never redraw or recolour it.').toEqual([]);
  });
});
