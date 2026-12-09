import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { Link } from 'react-router-dom';
import { Avatar } from './AuthorChip';
import MiniProfileSheet from './MiniProfileSheet';
import { DEFAULT_THEME_COLOR } from '../../utils/themeUtils';

// Touch devices get the mini-profile bottom sheet; pointer devices keep the
// inline popover. Evaluated once at module load (pointer type is stable enough).
const isCoarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)')?.matches;

// Role-coloured identity seal next to the author name. Colour encodes role:
//   guest grey · host rose · host+guest maroon · staff maroon + org mark.
// Staff accounts (Tithi, Shubham for now) also show the tiny Meeticulous mark,
// Twitter-affiliation style. Click opens a simple mini profile card (to grow later).
const ROLE_COLOR = {
  guest: '#8C716D',      // grey
  host: '#E0506F',       // rose
  host_guest: DEFAULT_THEME_COLOR, // maroon
  staff: DEFAULT_THEME_COLOR,      // maroon
};
const ROLE_LABEL = { guest: 'Guest', host: 'Host', host_guest: 'Host & guest', staff: 'Staff' };

// Filled scalloped check (same mark used on the host profile), tinted per role.
function Seal({ color, size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path fill={color} d="M21 12c0 1.268-.63 2.39-1.593 3.068a3.745 3.745 0 0 1-1.043 3.296 3.745 3.745 0 0 1-3.296 1.043A3.745 3.745 0 0 1 12 21c-1.268 0-2.39-.63-3.068-1.593a3.746 3.746 0 0 1-3.296-1.043 3.745 3.745 0 0 1-1.043-3.296A3.745 3.745 0 0 1 3 12c0-1.268.63-2.39 1.593-3.068a3.745 3.745 0 0 1 1.043-3.296 3.746 3.746 0 0 1 3.296-1.043A3.746 3.746 0 0 1 12 3c1.268 0 2.39.63 3.068 1.593a3.746 3.746 0 0 1 3.296 1.043 3.746 3.746 0 0 1 1.043 3.296A3.745 3.745 0 0 1 21 12Z" />
      <path d="M8.5 12.5l2.25 2.25L15.5 10" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function IdentityBadge({ author }) {
  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [shift, setShift] = useState(0);
  const ref = useRef(null);
  const pop = useRef(null);

  // Anchoring the card to the seal is not enough: a seal near either edge of the screen
  // opens a 15rem card straight off it, which is what cropped the one on a short name in
  // a reply. Measure once it is up and nudge it back inside, 8px clear of both edges.
  useLayoutEffect(() => {
    if (!open || !pop.current) { setShift(0); return; }
    const M = 8;
    const r = pop.current.getBoundingClientRect();
    const over = r.right > window.innerWidth - M ? window.innerWidth - M - r.right : 0;
    const under = r.left + over < M ? M - (r.left + over) : 0;
    setShift(over + under);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  if (!author || author.role === 'deleted') return null;
  const isStaff = author.badge === 'official' || author.badge === 'staff';
  const roleKey = isStaff ? 'staff' : (author.role || 'guest');
  const color = ROLE_COLOR[roleKey] || ROLE_COLOR.guest;

  return (
    <span ref={ref} className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => (isCoarse ? setSheet(true) : setOpen((o) => !o))}
        aria-label={`${ROLE_LABEL[roleKey]} — view profile`}
        aria-expanded={isCoarse ? sheet : open}
        className="inline-flex items-center gap-0.5 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-maroon/40"
      >
        <Seal color={color} />
        {isStaff && <img src="/brand/ee-rounded-primary.svg" alt="" width="14" height="14" className="h-[14px] w-[14px] rounded-[3px]" loading="lazy" onError={(e) => e.currentTarget.remove()} />}
      </button>

      {open && (
        <span ref={pop} role="dialog" aria-label={`${author.display_name} profile`}
          style={shift ? { transform: `translateX(${shift}px)` } : undefined}
          className="absolute left-0 top-full z-50 mt-2 w-[min(15rem,calc(100vw-2rem))] rounded-2xl border border-line bg-white p-4 shadow-[0_12px_32px_rgba(43,10,20,0.14)]">
          <span className="flex items-center gap-3">
            <Avatar author={author} size="m" />
            <span className="min-w-0 flex-1">
              <span className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-ink">
                <span className="min-w-0 truncate" title={author.display_name}>{author.display_name}</span>
                <span className="shrink-0"><Seal color={color} size={14} /></span>
              </span>
              <span className="mt-0.5 block truncate mt-post__meta">{ROLE_LABEL[roleKey]}{isStaff ? ' · Meeticulous' : ''}</span>
            </span>
          </span>
          {author.profile_url && (
            <Link to={author.profile_url} onClick={() => setOpen(false)}
              style={{ minHeight: 0 }}
              className="mt-3 flex h-9 w-full items-center justify-center rounded-full bg-maroon/10 text-sm font-semibold text-maroon no-underline transition-colors hover:bg-maroon/15">
              View profile
            </Link>
          )}
        </span>
      )}

      {sheet && <MiniProfileSheet author={author} onClose={() => setSheet(false)} />}
    </span>
  );
}
