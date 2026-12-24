// client/src/components/admin/ui/StatCard.jsx
import { Link } from 'react-router-dom';
import Ic from '../Ic';
import { IC } from '../adminNav';

// Only wrap in a Link when there is somewhere to go. Previously this fell back to
// `to="#"`, so cards with no destination still rendered as links — pointer cursor,
// hover lift, and a click that just dirtied the URL with a bare '#'.
const Shell = ({ to, className, children }) => (to
  ? <Link to={to} className={`${className} hover:bg-[var(--adm-card-hover)] group block`}>{children}</Link>
  : <div className={className}>{children}</div>
);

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

/**
 * @param compact  Small heading above an icon+value on one line. For metadata
 *                 rows (plan, renewal, counts) where the full card's icon tile
 *                 and large value cost more height than they earn.
 */
const StatCard = ({ label, value, sub, icon, iconColor, change, to, compact = false }) => {
  if (compact) {
    return (
      <Shell to={to} className="adm-card rounded-lg px-4 py-3 transition-colors">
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
  return (
    <Shell to={to} className="adm-card rounded-lg p-4 sm:p-5 transition-colors">
      <p className="text-[13px] font-medium adm-t2 mb-3">{label}</p>
      {/* Wraps so a long rupee figure drops under its icon on a phone, never out of the card. */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {icon && <IconTile icon={icon} iconColor={iconColor} size={19} className="w-10 h-10 sm:w-11 sm:h-11 rounded-md" />}
        <p className="font-display text-2xl sm:text-[28px] leading-none font-bold adm-t1 tracking-tight tabular-nums">{value}</p>
        {change !== undefined && <Change change={change} />}
      </div>
      {sub && <p className="text-[12px] adm-t3 mt-3">{sub}</p>}
    </Shell>
  );
};
export default StatCard;
