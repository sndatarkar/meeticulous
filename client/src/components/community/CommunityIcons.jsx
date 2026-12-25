// The community action icons, three states each: rest (warm grey outline), hover (maroon
// outline, pink dot) and solid (active). Same drawings as design-system/icons/community/.
// Decorative: the button that holds one carries the accessible name.
// fire, idea, okay, question and sad are the blog article reactions (BlogEngagement.jsx).
const FLAME = 'M12.6 3.2c.3 3.4 5.9 5.4 5.9 10.9a6.5 6.5 0 0 1-13 0c0-2.4 1.1-4.2 2.6-5.5.2 1.5.8 2.5 1.8 3C9.6 8.3 10.5 5.2 12.6 3.2Z';
const BULB = 'M9.3 16.6c0-1.5-.7-2.3-1.5-3.2a6.1 6.1 0 1 1 8.4 0c-.8.9-1.5 1.7-1.5 3.2Z';
const BUBBLE = 'M8 3.75h8A4.25 4.25 0 0 1 20.25 8v5.25A4.25 4.25 0 0 1 16 17.5h-3.7L8 20.9v-3.4a4.25 4.25 0 0 1-4.25-4.25V8A4.25 4.25 0 0 1 8 3.75Z';
const HOOK = 'M9.9 8.7a2.15 2.15 0 1 1 3.2 1.9c-.7.4-1.1.8-1.1 1.5'; // the question mark
const FACE = { x: 4, y: 4, width: 16, height: 16, rx: 5.5 }; // a slot, not a circle
const FLAT = 'M9 9.9v.6M15 9.9v.6M9.2 14.8h4';
const FROWN = 'M9 9.4v.6M15 9.4v.6M9.2 16a3.7 3.7 0 0 1 5.6 0';

const OUTLINE = {
  like: (c) => (
    <>
      <path d="M12 20.25C12 20.25 4 15.2 4 9.25A4.75 4.75 0 0 1 12 5.9a4.75 4.75 0 0 1 8 3.35c0 5.95-8 11-8 11Z" />
      <path d="M6.6 9.2a2.15 2.15 0 0 1 1.6-1.9" stroke={c.detail} />
      {c.hover && <circle cx="15.4" cy="9.2" r="1.15" fill={c.dot} stroke="none" />}
    </>
  ),
  reply: (c) => (
    <>
      <path d="M7.5 4h9a4 4 0 0 1 4 4v5.5a4 4 0 0 1-4 4H12l-4.5 3.5v-3.5a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4Z" />
      <path d="M8 9h8M8 12.75h4.2" stroke={c.detail} />
      <circle cx="15.6" cy="12.75" r="1.15" fill={c.dot} stroke="none" />
    </>
  ),
  share: (c) => (
    <>
      <path d="M19.5 13v3.5a3.5 3.5 0 0 1-3.5 3.5H8a3.5 3.5 0 0 1-3.5-3.5v-8A3.5 3.5 0 0 1 8 5h3.5" />
      <path d="M9.5 14.5Q12.2 8.8 18.8 5.2" stroke={c.hover ? c.main : c.detail} />
      <path d="M14.2 4.8h5v5" />
      <circle cx="9.5" cy="14.5" r="1.25" fill={c.dot} stroke="none" />
    </>
  ),
  save: (c) => (
    <>
      <path d="M6.5 4.5h11a2 2 0 0 1 2 2v14l-7.5-4.4-7.5 4.4v-14a2 2 0 0 1 2-2Z" />
      <path d="M9.5 12.2h5" stroke={c.detail} />
      <circle cx="12" cy="8.5" r="1.1" fill={c.dot} stroke="none" />
    </>
  ),
  fire: (c) => (
    <>
      <path d={FLAME} />
      <path d="M9.3 14.7a2.8 2.8 0 0 0 2 2.7" stroke={c.detail} />
      <circle cx="14.2" cy="14.4" r="1.2" fill={c.dot} stroke="none" />
    </>
  ),
  idea: (c) => (
    <>
      <path d={BULB} />
      <path d="M10 20h4" />
      <path d="M8.9 9.3a3.2 3.2 0 0 1 2-2.7" stroke={c.detail} />
      <circle cx="14.4" cy="9.8" r="1.2" fill={c.dot} stroke="none" />
    </>
  ),
  okay: (c) => (
    <>
      <rect {...FACE} />
      <path d={FLAT} />
      <circle cx="16.2" cy="14.8" r="1.2" fill={c.dot} stroke="none" />
    </>
  ),
  question: (c) => (
    <>
      <path d={BUBBLE} />
      <path d={HOOK} />
      <circle cx="12" cy="14.6" r="1.2" fill={c.dot} stroke="none" />
    </>
  ),
  sad: (c) => (
    <>
      <rect {...FACE} />
      <path d={FROWN} />
      <circle cx="16.6" cy="12.7" r="1.2" fill={c.dot} stroke="none" />
    </>
  ),
};

const MAROON = 'var(--mt-maroon)';
const BLUSH = 'var(--mt-blush)';
const PINK = 'var(--mt-pink)';

const SOLID = {
  like: (
    <>
      <path d="M12 20.5C12 20.5 3.75 15.3 3.75 9.2A4.85 4.85 0 0 1 12 5.75 4.85 4.85 0 0 1 20.25 9.2c0 6.1-8.25 11.3-8.25 11.3Z" fill={MAROON} />
      <path d="M6.6 9.2a2.15 2.15 0 0 1 1.6-1.9" stroke={BLUSH} strokeWidth="1.75" />
      <circle cx="15.4" cy="9.2" r="1.15" fill={PINK} />
    </>
  ),
  reply: (
    <>
      <path d="M7.5 3.75h9a4.25 4.25 0 0 1 4.25 4.25v5.5a4.25 4.25 0 0 1-4.25 4.25H12.2l-4.7 3.65v-3.65A4.25 4.25 0 0 1 3.25 13.5V8A4.25 4.25 0 0 1 7.5 3.75Z" fill={MAROON} />
      <path d="M8 9h8M8 12.75h4.2" stroke={BLUSH} strokeWidth="1.85" />
      <circle cx="15.6" cy="12.75" r="1.2" fill={PINK} />
    </>
  ),
  share: (
    <>
      <rect x="3.5" y="4.5" width="17" height="16" rx="4.5" fill={MAROON} />
      <path d="M8.8 15.6Q11 10.6 15.9 8.6M12.3 8.2h4v4" stroke={BLUSH} strokeWidth="1.8" />
      <circle cx="8.8" cy="15.6" r="1.25" fill={PINK} />
    </>
  ),
  save: (
    <>
      <path d="M6.5 4h11a2.25 2.25 0 0 1 2.25 2.25v14.5L12 16.2l-7.75 4.55V6.25A2.25 2.25 0 0 1 6.5 4Z" fill={MAROON} />
      <path d="M9.4 12.4h5.2" stroke={BLUSH} strokeWidth="1.85" />
      <circle cx="12" cy="8.5" r="1.15" fill={PINK} />
    </>
  ),
  fire: (
    <>
      <path d={FLAME} fill={MAROON} stroke={MAROON} strokeWidth="1.85" />
      <path d="M9.3 14.7a2.8 2.8 0 0 0 2 2.7" stroke={BLUSH} strokeWidth="1.85" />
      <circle cx="14.2" cy="14.4" r="1.2" fill={PINK} />
    </>
  ),
  idea: (
    <>
      <path d={BULB} fill={MAROON} stroke={MAROON} strokeWidth="1.85" />
      <path d="M10 20h4" stroke={MAROON} strokeWidth="1.85" />
      <path d="M8.9 9.3a3.2 3.2 0 0 1 2-2.7" stroke={BLUSH} strokeWidth="1.85" />
      <circle cx="14.4" cy="9.8" r="1.2" fill={PINK} />
    </>
  ),
  okay: (
    <>
      <rect {...FACE} fill={MAROON} stroke={MAROON} strokeWidth="1.85" />
      <path d={FLAT} stroke={BLUSH} strokeWidth="1.85" />
      <circle cx="16.2" cy="14.8" r="1.2" fill={PINK} />
    </>
  ),
  question: (
    <>
      <path d={BUBBLE} fill={MAROON} stroke={MAROON} strokeWidth="1.85" />
      <path d={HOOK} stroke={BLUSH} strokeWidth="1.85" />
      <circle cx="12" cy="14.6" r="1.2" fill={PINK} />
    </>
  ),
  sad: (
    <>
      <rect {...FACE} fill={MAROON} stroke={MAROON} strokeWidth="1.85" />
      <path d={FROWN} stroke={BLUSH} strokeWidth="1.85" />
      <circle cx="16.6" cy="12.7" r="1.2" fill={PINK} />
    </>
  ),
  solved: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="6" fill="var(--success)" />
      <path d="M8.2 12.2 10.9 14.9 16 9.4" stroke="var(--mt-white)" strokeWidth="2.1" />
      <circle cx="16.8" cy="16.5" r="1.05" fill="var(--success-bg)" />
    </>
  ),
};

const REST = { main: 'var(--neutral-500)', detail: 'var(--neutral-300)', dot: 'var(--neutral-400)' };
const HOVER = { main: MAROON, detail: 'var(--community-detail)', dot: PINK, hover: true };

function Svg({ size, children, ...rest }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
      {children}
    </svg>
  );
}

// `fx` = what useClickFx returns: the glyph's animation class, a counter that restarts it,
// and the particle layer.
export default function CommunityIcon({ name, active = false, size = 20, fx }) {
  const cls = fx?.glyphClass || '';
  const k = fx?.playId || 0;
  return (
    <span className="mt-ico-wrap">
      {fx?.layers}
      {active ? (
        <span key={`s${k}`} className={`mt-ico-solid ${cls}`}><Svg size={size}>{SOLID[name]}</Svg></span>
      ) : (
        <>
          <span key={`r${k}`} className={`mt-ico-rest ${cls}`}>
            <Svg size={size} stroke={REST.main} strokeWidth="1.75">{OUTLINE[name](REST)}</Svg>
          </span>
          <span key={`h${k}`} className={`mt-ico-hover ${cls}`}>
            <Svg size={size} stroke={HOVER.main} strokeWidth="2">{OUTLINE[name](HOVER)}</Svg>
          </span>
        </>
      )}
    </span>
  );
}
