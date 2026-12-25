// client/src/components/admin/Ic.jsx
// Draws one icon from our own set (see icons.js for the grammar). Follows the text colour,
// so it works on light, dark and maroon grounds. The dot is pink on neutral and maroon
// surfaces and takes the state's colour inside a green, amber or red chip (.adm-ic-dot).
const Ic = ({ d, size = 18, className = '', strokeWidth = 2 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"
    strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"
    className={`flex-shrink-0 ${className}`}>
    {(Array.isArray(d) ? d : [d]).map((p, i) => {
      if (!p) return null;
      if (typeof p === 'string') return <path key={i} d={p} />;
      if (p.s) return <path key={i} d={p.s} strokeOpacity="0.45" />;
      // Dots turn to specks below 14px, unless they are the drawing itself.
      if (size < 14 && p.as !== 'main') return null;
      const [cx, cy, r] = p.dot;
      return <circle key={i} cx={cx} cy={cy} r={r} stroke="none" fill="currentColor"
        fillOpacity={p.as === 'soft' ? 0.45 : undefined} className={p.as === 'pink' ? 'adm-ic-dot' : undefined} />;
    })}
  </svg>
);

export default Ic;
