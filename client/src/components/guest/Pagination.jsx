/**
 * Pagination.jsx — the "Meeeeeeeeeet" pager for Explore, à la Google's "Goooogle". The e's
 * are one unbroken ee thread, the brand's own line (assets/02-ee/mt-ee-thread) going round
 * ten times: one loop per page slot, left→right = pages 1‥10. The current page's loop is
 * drawn in a palette colour; loops for pages that exist are links; the rest is dead thread.
 * M and t are decoration. Arrows carry rel="prev"/"next" and scroll to top on change.
 *
 * Props: page, totalPages, hrefFor(pageNum) => string
 */
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DEFAULT_THEME_COLOR } from '../../utils/themeUtils';

// Ten fixed slots so the brand word is always "Meeeeeeeeeet".
const SLOTS = 10;
// Founder palette (photo), black/white excluded. Cycled by page → across 10
// slots each colour lands exactly twice. Only the active loop shows its colour.
const PAGE_COLORS = [DEFAULT_THEME_COLOR, '#FF4D93', '#4AB765', '#FFCC1C', '#269CEF'];
const colorFor = (p) => PAGE_COLORS[(p - 1) % PAGE_COLORS.length];

// The official ee, taken apart: its first loop, and its second, which repeats every STEP
// units. Each loop starts exactly where the one before ends, so the line never breaks.
const STEP = 62;
function loop(p) {
  if (p === 1) return 'M14 63 C30 62 55 56 62 44 C68 30 55 18 42 22 C25 27 18 50 22 68 C26 86 50 92 72 78';
  const x = (n) => n + STEP * (p - 2);
  const end = p === SLOTS ? `${x(138)} 74` : `${x(134)} 78`;
  return `M${x(72)} 78 C${x(90)} 66 ${x(110)} 58 ${x(122)} 46 C${x(130)} 34 ${x(118)} 18 ${x(104)} 22 C${x(88)} 27 ${x(80)} 50 ${x(84)} 68 C${x(88)} 86 ${x(112)} 92 ${end}`;
}

const arrowBase =
  'flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors duration-150';

export default function Pagination({ page, totalPages, hrefFor }) {
  // Show the full word from the first page on as brand decoration — only truly
  // empty results (no pages) hide it.
  if (!totalPages) return null;
  const toTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  const slots = Array.from({ length: SLOTS }, (_, i) => i + 1);

  return (
    <nav className="mt-10 flex items-center justify-center gap-1 sm:gap-2" aria-label="Pagination">
      <Link
        to={hrefFor(Math.max(1, page - 1))}
        rel="prev"
        aria-label="Previous page"
        aria-disabled={page === 1}
        onClick={(e) => (page === 1 ? e.preventDefault() : toTop())}
        className={`${arrowBase} ${page === 1
          ? 'pointer-events-none text-neutral-300'
          : 'text-neutral-600 hover:bg-black/[0.04] hover:text-ink'}`}
      >
        <ChevronLeft size={18} />
      </Link>

      <svg viewBox="-160 -32 884 140" className="h-auto w-full min-w-0 max-w-[22rem] select-none overflow-visible sm:max-w-[26rem]"
        fill="none" strokeWidth="19" strokeLinecap="round" strokeLinejoin="round">
        <g aria-hidden="true" className="fill-current font-heading font-extrabold text-neutral-300" style={{ fontSize: 168 }}>
          <text x="-4" y="97" textAnchor="end">M</text>
          <text x="648" y="97">t</text>
        </g>
        <g transform="translate(-4.8 0) skewX(5)">
          {slots.filter((p) => p > totalPages).map((p) => (
            <path key={p} d={loop(p)} aria-hidden="true" className="stroke-current text-neutral-200" />
          ))}
          {slots.filter((p) => p <= totalPages).map((p) => (
            <Link key={p} to={hrefFor(p)} aria-label={`Page ${p}`} aria-current={p === page ? 'page' : undefined} onClick={toTop}
              className="pager-loop text-neutral-300 hover:text-neutral-500">
              {/* The whole height of the loop answers, not just the line. */}
              <rect x={14 + STEP * (p - 1)} y="-32" width={STEP} height="140" stroke="none" fill="transparent" />
              <path d={loop(p)} className="stroke-current transition-colors duration-150" />
            </Link>
          ))}
          {/* Drawn last, over its neighbours, so the coloured loop is whole. */}
          {page <= SLOTS && <path key={page} d={loop(page)} pathLength="1" aria-hidden="true" stroke={colorFor(page)} className="pager-ink pointer-events-none" />}
        </g>
      </svg>

      <Link
        to={hrefFor(Math.min(totalPages, page + 1))}
        rel="next"
        aria-label="Next page"
        aria-disabled={page === totalPages}
        onClick={(e) => (page === totalPages ? e.preventDefault() : toTop())}
        className={`${arrowBase} ${page === totalPages
          ? 'pointer-events-none text-neutral-300'
          : 'text-neutral-600 hover:bg-black/[0.04] hover:text-ink'}`}
      >
        <ChevronRight size={18} />
      </Link>
    </nav>
  );
}
