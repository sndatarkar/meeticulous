// One badge's medal: the badge's own official icon (badges.image_url), with a
// soft glow that follows the icon's own shape + sparkles once earned, greyed
// until then. No circles drawn around it: progress lives in a bar beside it.
import './badges.css';

// Sparkle positions (% of the medal box) — corners and top, clear of the icon's centre.
const SPOTS = [[-6, 6, 0], [92, 2, 0.5], [94, 72, 1], [-8, 78, 1.5], [44, -12, 0.8], [72, 96, 1.8]];

const Sparkle = ({ x, y, d, small }) => (
  <svg viewBox="0 0 10 10" aria-hidden="true" className={`bdg-spark${small ? ' bdg-spark--sm' : ''}`}
    style={{ left: `${x}%`, top: `${y}%`, '--bdg-delay': `${d}s` }}>
    <path fill="currentColor" d="M5 0l1.3 3.7L10 5 6.3 6.3 5 10 3.7 6.3 0 5l3.7-1.3z" />
  </svg>
);

/**
 * @param badge     { name, image_url, earned }
 * @param size      px, or null to size it with className
 * @param sparkles  how many sparkles when earned (0 = none)
 */
export default function Medallion({ badge, size = 112, sparkles = 3, className = '' }) {
  const earned = !!badge?.earned;
  return (
    <div className={`bdg-med ${earned ? '' : 'bdg-med--locked'} ${className}`} style={size ? { width: size, height: size } : undefined} aria-hidden="true">
      {badge?.image_url
        ? <img className="bdg-med__img" src={badge.image_url} alt="" draggable="false" />
        : <span className="bdg-med__fallback">{(badge?.name || 'B').charAt(0).toUpperCase()}</span>}
      {earned && SPOTS.slice(0, sparkles).map(([x, y, d], i) => <Sparkle key={i} x={x} y={y} d={d} small={i % 2 === 1} />)}
    </div>
  );
}
