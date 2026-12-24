// Custom Meeticulous Loop & Slot icon suite (maroon 2.1px round stroke + pink dot)
// plus shared profile UI primitives (RatingPill, CamcalCount, MetricCount, ExpandCta, Price).
import { Link } from 'react-router-dom';

const MAROON = 'var(--mt-maroon)';
const PINK = 'var(--mt-pink)';
const TICK = 'var(--maroon-200)';
const CAMCAL_ICON = '/brand/ds/01-logo/icon/mt-icon-small-color.svg';

export const MtClock = ({ size = 17, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={MAROON} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3.5 2" />
    <circle cx="12" cy="5.6" r="0.9" fill={TICK} stroke="none" />
    <circle cx="18.4" cy="12" r="0.9" fill={TICK} stroke="none" />
    <circle cx="12" cy="18.4" r="0.9" fill={TICK} stroke="none" />
    <circle cx="5.6" cy="12" r="0.9" fill={TICK} stroke="none" />
    <circle cx="12" cy="12" r="2.1" fill={PINK} stroke="none" />
  </svg>
);

export const MtMeet = ({ size = 18, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={MAROON} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <rect x="2.5" y="6" width="13.5" height="12" rx="3.5" />
    <path d="m16 10.2 5.2-3a.6.6 0 0 1 .9.52v8.56a.6.6 0 0 1-.9.52l-5.2-3" />
    <circle cx="7.4" cy="12" r="2.2" fill={PINK} stroke="none" />
  </svg>
);

export const MtMap = ({ size = 17, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={MAROON} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 1 1 13 0c0 5.4-6.5 11-6.5 11Z" />
    <circle cx="12" cy="10" r="2.7" fill={PINK} stroke="none" />
  </svg>
);

export const MtDoc = ({ size = 17, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={MAROON} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <path d="M14.5 3H7a2.5 2.5 0 0 0-2.5 2.5v13A2.5 2.5 0 0 0 7 21h10a2.5 2.5 0 0 0 2.5-2.5V8Z" />
    <path d="M14 3v4.5a1 1 0 0 0 1 1h4.5" />
    <path d="M8.5 13h7" />
    <path d="M8.5 16.5h4.5" />
    <circle cx="9.2" cy="8.8" r="1.9" fill={PINK} stroke="none" />
  </svg>
);

export const MtSheet = ({ size = 17, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={MAROON} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <rect x="3.5" y="4" width="17" height="16" rx="3" />
    <path d="M3.5 9.5h17" />
    <path d="M10 9.5V20" />
    <circle cx="15" cy="14.8" r="2.1" fill={PINK} stroke="none" />
  </svg>
);

export const MtCal = ({ size = 17, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={MAROON} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
    <path d="M8 3v4M16 3v4M3.5 10h17" />
    <circle cx="15.5" cy="15.2" r="2.1" fill={PINK} stroke="none" />
  </svg>
);

export const MtDownload = ({ size = 16, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={MAROON} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <path d="M4.5 15.5v2A2.5 2.5 0 0 0 7 20h10a2.5 2.5 0 0 0 2.5-2.5v-2" />
    <path d="M12 4.5v10" />
    <path d="m8.2 11.2 3.8 3.8 3.8-3.8" />
    <circle cx="17.5" cy="6.2" r="2" fill={PINK} stroke="none" />
  </svg>
);

export const MtLayers = ({ size = 17, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={MAROON} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <rect x="3.5" y="4.5" width="17" height="11" rx="2.8" />
    <path d="M6.5 19.5h11" />
    <polygon points="10.2 8 14.6 10 10.2 12 10.2 8" fill={PINK} stroke="none" />
  </svg>
);

export const MtLearner = ({ size = 16, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={MAROON} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <circle cx="12" cy="8.2" r="3.6" />
    <path d="M5 19.5a7 7 0 0 1 14 0" />
    <circle cx="17.8" cy="6.5" r="2" fill={PINK} stroke="none" />
  </svg>
);

export const MtLock = ({ size = 15, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={MAROON} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <rect x="4.5" y="10.5" width="15" height="10" rx="3" />
    <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    <circle cx="12" cy="15.5" r="1.9" fill={PINK} stroke="none" />
  </svg>
);

export const MtHeart = ({ size = 16, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={MAROON} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <path d="M19 13.6c1.5-1.5 2.5-3.1 2.5-5.1A5.2 5.2 0 0 0 16.3 3.5c-1.7 0-3.1.8-4.3 2.2-1.2-1.4-2.6-2.2-4.3-2.2A5.2 5.2 0 0 0 2.5 8.5c0 2 1 3.6 2.5 5.1L12 20.3Z" />
    <circle cx="8.2" cy="8.6" r="1.7" fill={PINK} stroke="none" />
  </svg>
);

export const MtComment = ({ size = 16, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={MAROON} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <path d="M20.5 11.5a8 8 0 0 1-11.8 7L4 20l1.5-4.3A8 8 0 1 1 20.5 11.5Z" />
    <circle cx="9.2" cy="11.5" r="1.4" fill={PINK} stroke="none" />
    <circle cx="14.5" cy="11.5" r="1.4" fill={PINK} stroke="none" />
  </svg>
);

export const MtCrown = ({ size = 16, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={MAROON} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <path d="M4 17.5 2.8 8l4.7 3.6L12 6l4.5 5.6L21.2 8 20 17.5H4Z" />
    <path d="M5 20.5h14" />
    <circle cx="12" cy="13.5" r="1.9" fill={PINK} stroke="none" />
  </svg>
);

export const MtStar = ({ size = 13, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={className}>
    <path
      d="M12 4.1 14.58 8.86 19.96 9.81 16.17 13.75 16.92 19.18 12 16.79 7.08 19.18 7.83 13.75 4.04 9.81 9.42 8.86 Z"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="2.7"
      strokeLinejoin="round"
      strokeLinecap="round"
    />
    <circle cx="12" cy="12.5" r="1.85" fill="var(--rating-bg, var(--mt-white))" />
  </svg>
);

export const MtSun = ({ size = 14, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2M12 19.5v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2.5 12h2M19.5 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
  </svg>
);

export const MtMoon = ({ size = 14, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a6.6 6.6 0 0 0 11 11Z" />
  </svg>
);

export const MtPlaySolid = ({ size = 18, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={MAROON} aria-hidden="true" className={className}>
    <path d="M8.4 6.2c0-1.1 1.2-1.8 2.2-1.2l8.9 5.8c.9.6.9 1.8 0 2.4l-8.9 5.8c-1 .6-2.2-.1-2.2-1.2V6.2Z" />
  </svg>
);

export const MtArrowRight = ({ size = 16, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <path d="M5 12h14" />
    <path d="m12 5 7 7-7 7" />
  </svg>
);

export const MtCheck = ({ size = 13, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

export const MtVerified = ({ size = 16, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z" />
    <path d="m9 12 2 2 4-4" />
  </svg>
);

// Color-coded rating pill: >=4.5 Green · >=3.5 Light Green · >=2.5 Orange · <2.5 Red.
// Only renders for real ratings > 0 (never fabricates).
export const RatingPill = ({ rating }) => {
  const val = Number(rating);
  if (!Number.isFinite(val) || val <= 0) return null;
  const tier = val >= 4.5 ? 'high' : val >= 3.5 ? 'good' : val >= 2.5 ? 'mid' : 'low';
  return (
    <span
      className={`hp-pill-rating hp-pill-rating-${tier}`}
      title={`Rated ${val.toFixed(1)} out of 5`}
      aria-label={`Rated ${val.toFixed(1)} out of 5`}
    >
      <MtStar />
      <span>{val.toFixed(1)}</span>
    </span>
  );
};

// Official camera+calendar icon x N baseline-locked count (Services).
export const CamcalCount = ({ count }) => {
  const n = Number(count) || 0;
  if (n <= 0) return null;
  return (
    <span className="hp-camcal-count" title={`Booked ${n} times`} aria-label={`Booked ${n} times`}>
      <img src={CAMCAL_ICON} alt="" aria-hidden="true" />
      <span className="hp-camcal-x" aria-hidden="true">x</span>
      <span className="hp-camcal-num">{n.toLocaleString('en-IN')}</span>
    </span>
  );
};

// Baseline-locked custom icon x N count (Products / Courses).
export const MetricCount = ({ icon, count, label }) => {
  const n = Number(count) || 0;
  if (n <= 0) return null;
  return (
    <span className="hp-camcal-count" title={`${n.toLocaleString('en-IN')} ${label}`} aria-label={`${n.toLocaleString('en-IN')} ${label}`}>
      <span className="hp-metric-count-ico" aria-hidden="true">{icon}</span>
      <span className="hp-camcal-x" aria-hidden="true">x</span>
      <span className="hp-camcal-num">{n.toLocaleString('en-IN')}</span>
    </span>
  );
};

// Signature expanding arrow CTA: 42px circle -> pill on card/button hover (zero lift).
// Inline background references --profile-accent (with --hp-cta-bg hover override).
export const ExpandCta = ({ to, label }) => (
  <Link
    to={to}
    aria-label={label}
    className="hp-expand-cta"
    style={{
      background: 'var(--hp-cta-bg, var(--profile-accent, var(--mt-maroon)))',
      color: 'var(--profile-accent-text, var(--mt-white))',
    }}
  >
    <span className="hp-expand-cta-label">
      <span>{label}</span>
    </span>
    <span className="hp-expand-cta-arrow" aria-hidden="true">
      <MtArrowRight />
    </span>
  </Link>
);

// Bottom-bar icons on a host's page (phones). Idle = the public navbar's own artwork
// (public/nav/editorial); active = the same shape filled. Both take the text colour, so
// they follow the host's theme; the pink dot never changes.
const CUT = 'var(--mt-white)'; // lines cut out of a filled shape
const BUBBLE = 'M7.5 4h9a4 4 0 0 1 4 4v5.5a4 4 0 0 1-4 4H12l-4.5 3.5v-3.5a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4Z';
const TAB_ART = {
  service: (on) => (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="3.2" fill={on ? 'currentColor' : 'none'} />
      <path d="M8 3v3.5M16 3v3.5" />
      <path d={on ? 'M6 10h12' : 'M3.5 10h17'} stroke={on ? CUT : undefined} />
      <circle cx="15.2" cy="14.8" r="2.3" fill={PINK} stroke="none" />
    </>
  ),
  product: (on) => (
    <>
      <path d="M14 3.5H7.2A2.7 2.7 0 0 0 4.5 6.2v11.6a2.7 2.7 0 0 0 2.7 2.7h9.6a2.7 2.7 0 0 0 2.7-2.7V9Z" fill={on ? 'currentColor' : 'none'} />
      <path d={on ? 'M8.5 13.2h7M8.5 16.5h4.2' : 'M14 3.5V8a1 1 0 0 0 1 1h4.5M8.5 13.2h7M8.5 16.5h4.2'} stroke={on ? CUT : undefined} />
      <circle cx="9.2" cy="8.8" r="2" fill={PINK} stroke="none" />
    </>
  ),
  course: (on) => (
    <>
      <rect x="3.5" y="4.5" width="17" height="11.5" rx="3" fill={on ? 'currentColor' : 'none'} />
      <path d="M7.5 19.5h9" />
      <polygon points="10.2 7.8 15.2 10.25 10.2 12.7" fill={PINK} stroke="none" />
    </>
  ),
  membership: (on) => (
    <>
      <path d="M4.2 17 3 8.2l4.8 3.4L12 6l4.2 5.6L21 8.2 19.8 17H4.2Z" fill={on ? 'currentColor' : 'none'} />
      <path d="M5.5 20.2h13" />
      <circle cx="12" cy="13.2" r="2.1" fill={PINK} stroke="none" />
    </>
  ),
  feed: (on) => (
    <>
      <circle cx="9.2" cy="12" r="5" fill={on ? 'currentColor' : 'none'} />
      <circle cx="14.8" cy="12" r="5" fill={on ? 'currentColor' : 'none'} />
      {on && <path d="M12 7.86a5 5 0 0 1 0 8.28 5 5 0 0 1 0-8.28Z" fill={CUT} stroke="none" />}
      <circle cx="12" cy="12" r="2.1" fill={PINK} stroke="none" />
    </>
  ),
  // The rest are for Tithi's profile (/community/tithi). Bubble and share are the community set's shapes.
  replies: (on) => (
    <>
      <path d={BUBBLE} fill={on ? 'currentColor' : 'none'} />
      <path d="M8 9h8M8 12.75h3.6" stroke={on ? CUT : undefined} />
      <circle cx="15.4" cy="12.75" r="1.7" fill={PINK} stroke="none" />
    </>
  ),
  badge: (on) => (
    <>
      <path d="M8.4 14.4 7.2 20.6 12 18.1l4.8 2.5-1.2-6.2" />
      <circle cx="12" cy="9.4" r="5.9" fill={on ? 'currentColor' : 'none'} />
      <circle cx="12" cy="9.4" r="2.1" fill={PINK} stroke="none" />
    </>
  ),
  person: (on) => (
    <>
      <circle cx="11" cy="8.4" r="4" fill={on ? 'currentColor' : 'none'} />
      <path d="M3.8 20.4a7.2 7.2 0 0 1 14.4 0" />
      <circle cx="18.6" cy="6" r="2" fill={PINK} stroke="none" />
    </>
  ),
  welcome: () => (
    <>
      <path d="M12 14.2S6 10.9 6 7.1A3.2 3.2 0 0 1 12 5.5a3.2 3.2 0 0 1 6 1.6c0 3.8-6 7.1-6 7.1Z" />
      <path d="M3.5 14.8c1.3 3.6 4.5 5.7 8.5 5.7s7.2-2.1 8.5-5.7" />
      <circle cx="12" cy="9" r="1.7" fill={PINK} stroke="none" />
    </>
  ),
  answer: () => (
    <>
      <path d={BUBBLE} />
      <path d="M10 8.7a2 2 0 0 1 3.9.6c0 1.2-1.9 1.4-1.9 2.4" />
      <circle cx="12" cy="14.6" r="1.4" fill={PINK} stroke="none" />
    </>
  ),
  update: () => (
    <>
      <path d="M8 8.4H5.6a2.1 2.1 0 0 0-2.1 2.1v3a2.1 2.1 0 0 0 2.1 2.1H8l7.9 3.9a1.1 1.1 0 0 0 1.6-1V5.5a1.1 1.1 0 0 0-1.6-1Z" />
      <path d="M8 15.6v3a1.7 1.7 0 0 0 3.4 0v-1.2M20.8 10.2v3.6" />
      <circle cx="12.9" cy="12" r="2" fill={PINK} stroke="none" />
    </>
  ),
  ai: () => (
    <>
      <path d="M12 3.2c.9 5 3.8 7.9 8.8 8.8-5 .9-7.9 3.8-8.8 8.8-.9-5-3.8-7.9-8.8-8.8 5-.9 7.9-3.8 8.8-8.8Z" />
      <circle cx="12" cy="12" r="2.1" fill={PINK} stroke="none" />
    </>
  ),
  share: () => (
    <>
      <path d="M19.5 13v3.5A3.5 3.5 0 0 1 16 20H8a3.5 3.5 0 0 1-3.5-3.5v-8A3.5 3.5 0 0 1 8 5h3.5" />
      <path d="M9.5 14.5Q12.2 8.8 18.8 5.2M14.2 4.8h5v5" />
      <circle cx="9.5" cy="14.5" r="1.7" fill={PINK} stroke="none" />
    </>
  ),
};
export const ProfileTabIcon = ({ name, active = false, size = 24, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    {TAB_ART[name](active)}
  </svg>
);

// Baseline-aligned price display: ₹ and number in separate spans (3px gap, -1px nudge).
export const Price = ({ label }) => {
  if (typeof label === 'string' && label.startsWith('₹')) {
    return (
      <span className="inline-flex items-baseline" style={{ gap: 3 }}>
        <span>₹</span>
        <span style={{ transform: 'translateY(-1px)' }}>{label.slice(1)}</span>
      </span>
    );
  }
  return <>{label}</>;
};

export const formatInrPrice = (price, { priceOnRequest = false } = {}) => {
  if (priceOnRequest) return 'On request';
  const n = Number(price);
  if (!Number.isFinite(n) || n === 0) return 'Free';
  return `₹${n.toLocaleString('en-IN')}`;
};
