/**
 * Self-contained Loop & Slot primitives for ServiceDetail's upgraded
 * Right Sticky Sidebar, Dark Left Host Section, and Sticky Section Nav.
 * Uses CSS design tokens exclusively (zero hard-coded hex literals).
 */

export const getInitials = (name) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
};

export const MtClockIcon = ({ size = 16, tone = 'light', className = '' }) => {
  const stroke = tone === 'dark' ? 'var(--mt-cream)' : 'var(--mt-maroon)';
  const ticks = tone === 'dark' ? 'var(--mt-pink)' : 'var(--maroon-200)';
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
      <circle cx="12" cy="5.6" r="0.9" fill={ticks} stroke="none" />
      <circle cx="18.4" cy="12" r="0.9" fill={ticks} stroke="none" />
      <circle cx="12" cy="18.4" r="0.9" fill={ticks} stroke="none" />
      <circle cx="5.6" cy="12" r="0.9" fill={ticks} stroke="none" />
      <circle cx="12" cy="12" r="2.1" fill="var(--mt-pink)" stroke="none" />
    </svg>
  );
};

export const MtMeetIcon = ({ size = 16, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="var(--mt-maroon)" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <rect x="2.5" y="6" width="13.5" height="12" rx="3.5" />
    <path d="m16 10.2 5.2-3a.6.6 0 0 1 .9.52v8.56a.6.6 0 0 1-.9.52l-5.2-3" />
    <circle cx="7.4" cy="12" r="2.2" fill="var(--mt-pink)" stroke="none" />
  </svg>
);

export const MtMapIcon = ({ size = 16, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="var(--mt-maroon)" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 1 1 13 0c0 5.4-6.5 11-6.5 11Z" />
    <circle cx="12" cy="10" r="2.7" fill="var(--mt-pink)" stroke="none" />
  </svg>
);

export const MtLayersIcon = ({ size = 15, tone = 'light', className = '' }) => {
  const stroke = tone === 'dark' ? 'var(--mt-cream)' : 'var(--mt-maroon)';
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <rect x="3.5" y="4.5" width="17" height="11" rx="2.8" />
      <path d="M6.5 19.5h11" />
      <polygon points="10.2 8 14.6 10 10.2 12 10.2 8" fill="var(--mt-pink)" stroke="none" />
    </svg>
  );
};

export const MtVerifiedIcon = ({ size = 15, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z" />
    <path d="m9 12 2 2 4-4" />
  </svg>
);

export const MtCheckIcon = ({ size = 12, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

export const MtArrowRightIcon = ({ size = 15, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <path d="M5 12h14" />
    <path d="m12 5 7 7-7 7" />
  </svg>
);

/** Crisp compact section-nav icons (14px, 2px round stroke, currentColor) */
export const SectionNavIcon = ({ id }) => {
  const common = {
    width: 14,
    height: 14,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  };
  switch (id) {
    case 'overview':
      return (
        <svg {...common}>
          <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
          <path d="M14 2v4a2 2 0 0 0 2 2h4" />
          <path d="M8 13h8M8 17h5" />
        </svg>
      );
    case 'deliverables':
      return (
        <svg {...common}>
          <path d="m3 17 2 2 4-4" />
          <path d="m3 7 2 2 4-4" />
          <path d="M13 6h8M13 12h8M13 18h8" />
        </svg>
      );
    case 'host':
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="4" />
          <path d="M5 20a7 7 0 0 1 14 0" />
        </svg>
      );
    case 'faq':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4" />
          <path d="M12 17.5h.01" />
        </svg>
      );
    case 'notes':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 16v-4M12 8.5h.01" />
        </svg>
      );
    case 'reviews':
      return (
        <svg {...common}>
          <polygon points="12 3 14.8 8.7 21 9.6 16.5 14 17.6 20.2 12 17.3 6.4 20.2 7.5 14 3 9.6 9.2 8.7 12 3" />
        </svg>
      );
    default:
      return null;
  }
};

const MtStarIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">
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

/** Color-coded rating pill: >=4.5 Green · >=3.5 Light Green · >=2.5 Orange · <2.5 Red */
export const RatingPill = ({ rating }) => {
  const val = Number(rating);
  if (!val || Number.isNaN(val) || val <= 0) return null;
  const tier = val >= 4.5 ? 'high' : val >= 3.5 ? 'good' : val >= 2.5 ? 'mid' : 'low';
  return (
    <span
      className={`sd-pill-rating sd-pill-rating--${tier}`}
      title={`Rated ${val.toFixed(1)} out of 5`}
      aria-label={`Rated ${val.toFixed(1)} out of 5`}
    >
      <MtStarIcon />
      <span>{val.toFixed(1)}</span>
    </span>
  );
};

/** Official camera+calendar x N booking count — baseline-locked lockup */
export const CamcalCount = ({ count, tone = 'light' }) => {
  const n = Number(count);
  if (!n || Number.isNaN(n) || n <= 0) return null;
  const src = tone === 'dark'
    ? '/brand/ds/01-logo/icon/mt-icon-color-reversed.svg'
    : '/brand/ds/01-logo/icon/mt-icon-small-color.svg';
  return (
    <span
      className={`sd-camcal-count${tone === 'dark' ? ' sd-camcal-count--dark' : ''}`}
      title={`Booked ${n} ${n === 1 ? 'time' : 'times'}`}
      aria-label={`Booked ${n} ${n === 1 ? 'time' : 'times'}`}
    >
      <img
        src={src}
        alt=""
        aria-hidden="true"
        onError={(e) => { e.currentTarget.style.display = 'none'; }}
      />
      <span className="sd-camcal-x" aria-hidden="true">x</span>
      <span className="sd-camcal-num">{n.toLocaleString('en-IN')}</span>
    </span>
  );
};
