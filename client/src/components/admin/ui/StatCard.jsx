// client/src/components/admin/ui/StatCard.jsx
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Ic from '../Ic';
import { IC } from '../adminNav';
import { StatCardSkeleton } from './Skeleton';

// A card is pressable only when it has somewhere to go. The link/button is a layer over
// the card, not a wrapper, so the "i" button beside it stays a real, separate button.
const Shell = ({ to, onClick, label, className, children }) => {
  const cover = 'absolute inset-0 z-[1] rounded-[inherit] adm-focus';
  return (
    <div className={`relative ${className} ${to || onClick ? 'hover:bg-[var(--adm-card-hover)]' : ''}`}>
      {onClick ? <button type="button" onClick={onClick} aria-label={`${label}: open details`} className={cover} />
        : to ? <Link to={to} aria-label={label} className={cover} /> : null}
      {children}
    </div>
  );
};

// Callers pass a solid Tailwind fill (`bg-amber-500`). Read it as a meaning and paint
// the matching soft --adm-* pair, so the tile follows light/dark and stays on palette.
const TONES = [
  [/green|emerald|teal/, 'ok'],
  [/amber|yellow|orange/, 'warn'],
  [/red/, 'danger'],
  [/gray|neutral/, 'neutral'],
];
const toneOf = (iconColor = '') => TONES.find(([re]) => re.test(iconColor))?.[1] || 'info';

const IconTile = ({ icon, iconColor, className, size }) => (
  <span className={`adm-badge-${toneOf(iconColor)} flex items-center justify-center flex-shrink-0 ${className}`}>
    <Ic d={IC[icon]} size={size} />
  </span>
);

const Change = ({ change }) => (
  <span className={`adm-badge ml-auto ${change >= 0 ? 'adm-badge-ok' : 'adm-badge-danger'}`}>
    <Ic d={change >= 0 ? IC.trendUp : IC.trendDn} size={11} />
    {Math.abs(change)}%
  </span>
);

// The small "i": says in plain words what the number counts.
const Info = ({ label, text }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <span ref={ref} className="relative z-[2] flex-shrink-0">
      <button type="button" aria-label={`About ${label}`} aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className={`relative grid h-5 !min-h-0 w-5 place-items-center before:absolute before:-inset-3 before:content-[''] rounded-full text-[12px] font-bold leading-none transition-colors adm-focus ${open ? 'bg-[var(--mt-maroon)] text-white' : 'adm-badge-info hover:bg-[var(--mt-maroon)] hover:text-white'}`}>i</button>
      {open && (
        <span role="note" className="adm-pop absolute right-0 top-full z-30 mt-2 block w-60 max-w-[calc(100vw-3rem)] rounded-md bg-[var(--mt-ink)] p-3 text-left text-[12px] leading-relaxed text-white shadow-lg">
          <strong className="mb-1 block font-semibold">{label}</strong>{text}
        </span>
      )}
    </span>
  );
};

const TREND = { up: ['↗', 'ok'], down: ['↘', 'danger'], flat: ['→', null] };

/**
 * @param onClick   Opens the detail panel. Wins over `to`.
 * @param info      Plain-words explanation behind the "i" button.
 * @param trend     { text, dir: 'up'|'down'|'flat' } shown before `sub`. Real figures only.
 * @param highlight Tints the card: this number needs attention.
 * @param loading   Shows the card's skeleton.
 * @param compact   Small heading above an icon+value on one line. For metadata
 *                  rows (plan, renewal, counts) where the full card's icon tile
 *                  and large value cost more height than they earn.
 */
const StatCard = ({ label, value, sub, icon, iconColor, change, to, onClick, info, trend, highlight = false, loading = false, compact = false }) => {
  if (loading) return <StatCardSkeleton />;
  if (compact) {
    return (
      <Shell to={to} onClick={onClick} label={label} className="adm-card rounded-md px-4 py-3 transition-colors">
        <p className="text-[12px] font-medium adm-t3 mb-1.5">{label}</p>
        <div className="flex items-center gap-2">
          {icon && <IconTile icon={icon} iconColor={iconColor} size={14} className="w-7 h-7 rounded-sm" />}
          <span className="text-[15px] font-semibold adm-t1 tabular-nums truncate">{value}</span>
          {change !== undefined && <Change change={change} />}
        </div>
        {sub && <p className="text-[12px] adm-t3 mt-1 truncate">{sub}</p>}
      </Shell>
    );
  }
  const [arrow, tone] = TREND[trend?.dir] || TREND.flat;
  return (
    <Shell to={to} onClick={onClick} label={label}
      className={`adm-card flex min-h-[126px] flex-col justify-between rounded-md p-4 transition-colors sm:min-h-[144px] sm:p-5 ${highlight ? '!border-[var(--adm-danger)] !bg-[var(--adm-danger-bg)]' : ''}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[13px] font-medium adm-t2">{label}</p>
        {info && <Info label={label} text={info} />}
      </div>
      <div className="mt-3">
        {/* Wraps so a long rupee figure drops under its icon on a phone, never out of the card. */}
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
          {icon && <IconTile icon={icon} iconColor={iconColor} size={19} className="w-9 h-9 sm:w-10 sm:h-10 rounded-sm" />}
          <p className={`font-display leading-none font-bold adm-t1 tabular-nums ${String(value).length > 9 ? 'text-xl sm:text-[22px]' : 'text-2xl sm:text-[28px]'}`}>{value}</p>
          {change !== undefined && <Change change={change} />}
        </div>
        {(trend || sub) && (
          <p className="mt-2.5 text-[12px] leading-snug adm-t3">
            {trend && <span className="mr-1.5 font-semibold tabular-nums" style={{ color: tone ? `var(--adm-${tone})` : 'var(--adm-text-2)' }}><span aria-hidden="true">{arrow} </span>{trend.text}</span>}
            {sub}
          </p>
        )}
      </div>
    </Shell>
  );
};
export default StatCard;

// A row of number cards. While `loading`, the same number of skeletons holds the space.
export const StatRow = ({ cards, loading = false, className = '' }) => (
  <div role={loading ? 'status' : undefined} aria-busy={loading || undefined}
    className={`mb-5 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-4 ${cards.length === 3 ? 'lg:grid-cols-3' : 'xl:grid-cols-4'} ${className}`}>
    {loading && <span className="sr-only">Loading…</span>}
    {cards.map((c) => <StatCard key={c.label} {...c} loading={loading} />)}
  </div>
);
