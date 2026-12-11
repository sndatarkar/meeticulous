import { useId } from 'react';

// Official Meeticulous mascots in the glossy 3D vector style from the
// api.meeticulous.com Server Room (server/utils/serverRoomScript.js).
// Pure inline SVG — razor sharp at any DPI, zero image requests, SSR/test safe.

export const MASCOT_META = {
  pal: {
    id: 'pal',
    name: 'Pal',
    role: 'Bookings',
    color: '#3B82F6',
    shade: '#1D4ED8',
    face: '#F7E7C6',
    accent: '#FF6B8B',
    defaultMessage: 'is lining up the slots…',
  },
  rupy: {
    id: 'rupy',
    name: 'Rupy',
    role: 'Payments',
    color: '#F97316',
    shade: '#C2410C',
    face: '#F7E7C6',
    accent: '#FED7AA',
    defaultMessage: 'is getting things ready…',
  },
  ankur: {
    id: 'ankur',
    name: 'Ankur',
    role: 'Community & Growth',
    color: '#84CC16',
    shade: '#4D7C0F',
    face: '#ECFCCB',
    accent: '#22C55E',
    defaultMessage: 'is opening the room…',
  },
  tara: {
    id: 'tara',
    name: 'Tara',
    role: 'Insights & Memberships',
    color: '#9333EA',
    shade: '#6B21A8',
    face: '#F7E7C6',
    accent: '#D8B4FE',
    defaultMessage: 'is pulling it together…',
  },
};

const INK = '#2B0A14';

// 5-point rounded star path for Tara (centered at 50,52, outer r=32, inner r=23)
function starPath(cx = 50, cy = 52, outer = 32, inner = 23) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? outer : inner;
    const ang = (i * Math.PI) / 5 - Math.PI / 2;
    pts.push(`${(cx + Math.cos(ang) * rad).toFixed(1)} ${(cy + Math.sin(ang) * rad).toFixed(1)}`);
  }
  return `M ${pts.join(' L ')} Z`;
}

const TARA_STAR = starPath();

export default function ServerRoomMascot({
  agent = 'pal',
  size = 64,
  expression = 'happy', // 'happy' | 'excited'
  walking = false,
  withShadow = true,
  className = '',
}) {
  const uid = useId().replace(/:/g, '');
  const m = MASCOT_META[agent] || MASCOT_META.pal;
  const gradId = `mt-mascot-grad-${m.id}-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden="true"
      className={`mt-sr-mascot ${walking ? 'is-walking' : ''} ${className}`.trim()}
    >
      <defs>
        <radialGradient id={gradId} cx="38%" cy="30%" r="72%">
          <stop offset="0%" stopColor={m.color} />
          <stop offset="100%" stopColor={m.shade} />
        </radialGradient>
      </defs>

      {/* Soft ground shadow */}
      {withShadow && (
        <ellipse cx="50" cy="90" rx="24" ry="6.5" fill="rgba(43, 10, 20, 0.16)" />
      )}

      {/* Agent-specific back accessories */}
      {m.id === 'pal' && (
        <g>
          {/* 3 pink axolotl gills on each side */}
          {[-1, 1].map((side) =>
            [-0.32, 0, 0.32].map((ang, idx) => (
              <ellipse
                key={`${side}-${idx}`}
                cx={50 + side * 31}
                cy={52 + ang * 22}
                rx="8.5"
                ry="3.6"
                fill={m.accent}
                stroke={INK}
                strokeWidth="1.2"
                transform={`rotate(${side * ang * 46} ${50 + side * 31} ${52 + ang * 22})`}
              />
            )),
          )}
          {/* Blue top tuft */}
          <ellipse
            cx="47"
            cy="21"
            rx="5.5"
            ry="8"
            fill={m.color}
            stroke={INK}
            strokeWidth="1.4"
            transform="rotate(-18 47 21)"
          />
        </g>
      )}

      {m.id === 'rupy' && (
        <g>
          {/* Wagging striped red-panda tail */}
          <g className="mt-sr-tail">
            <ellipse
              cx="80"
              cy="64"
              rx="13.5"
              ry="7"
              fill={m.color}
              stroke={INK}
              strokeWidth="1.6"
              transform="rotate(-22 80 64)"
            />
            <path
              d="M 76 59 L 79 70 M 83 56 L 86 67"
              stroke="#7C2D12"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </g>
          {/* Cream round ears with orange inner ear */}
          {[-1, 1].map((side) => (
            <g key={side}>
              <circle
                cx={50 + side * 18}
                cy="28"
                r="9.5"
                fill={m.face}
                stroke={INK}
                strokeWidth="1.6"
              />
              <circle cx={50 + side * 18} cy="28.5" r="5.5" fill={m.color} />
            </g>
          ))}
        </g>
      )}

      {m.id === 'ankur' && (
        <g className="mt-sr-leaves">
          <path d="M 50 27 L 50 23" stroke="#15803D" strokeWidth="2.4" strokeLinecap="round" />
          <ellipse
            cx="42"
            cy="20"
            rx="9.5"
            ry="4.8"
            fill="#22C55E"
            stroke={INK}
            strokeWidth="1.3"
            transform="rotate(34 42 20)"
          />
          <ellipse
            cx="58"
            cy="20.5"
            rx="8.5"
            ry="4.4"
            fill="#4ADE80"
            stroke={INK}
            strokeWidth="1.3"
            transform="rotate(-34 58 20.5)"
          />
        </g>
      )}

      {/* Feet */}
      <g fill={m.shade}>
        <rect className="mt-sr-foot-l" x="33" y="74" width="12" height="10" rx="5" />
        <rect className="mt-sr-foot-r" x="55" y="74" width="12" height="10" rx="5" />
      </g>

      {/* Main body */}
      {m.id === 'tara' ? (
        <path
          d={TARA_STAR}
          fill={`url(#${gradId})`}
          stroke={m.color}
          strokeWidth="5"
          strokeLinejoin="round"
        />
      ) : (
        <rect
          x="22"
          y="26"
          width="56"
          height="53"
          rx="25"
          fill={`url(#${gradId})`}
          stroke={INK}
          strokeWidth="1.8"
        />
      )}

      {/* Rounded cream/mint face */}
      <rect x="31" y="39" width="38" height="27" rx="13" fill={m.face} />

      {/* Blush cheeks */}
      <ellipse cx="37" cy="56" rx="3.4" ry="2" fill="#FF9FB0" opacity="0.65" />
      <ellipse cx="63" cy="56" rx="3.4" ry="2" fill="#FF9FB0" opacity="0.65" />

      {/* Eyes */}
      <g className="mt-sr-eyes">
        {expression === 'excited' ? (
          <g stroke="#1E1B2E" strokeWidth="2.4" strokeLinecap="round" fill="none">
            <path d="M 38.5 51 A 3.6 3.6 0 0 1 45.5 51" />
            <path d="M 54.5 51 A 3.6 3.6 0 0 1 61.5 51" />
          </g>
        ) : (
          <g fill="#1E1B2E">
            <ellipse cx="42" cy="50.5" rx="2.6" ry="4.2" />
            <ellipse cx="58" cy="50.5" rx="2.6" ry="4.2" />
            <circle cx="41" cy="49" r="1" fill="#FFFFFF" />
            <circle cx="57" cy="49" r="1" fill="#FFFFFF" />
          </g>
        )}
      </g>

      {/* Happy smile + pink tongue */}
      <path d="M 46.2 56 A 3.8 3.8 0 0 0 53.8 56 Z" fill="#1E1B2E" />
      <path d="M 48 58.6 A 2.1 2.1 0 0 1 52 58.6 Z" fill="#FB7185" />

      {/* Tara's round glasses */}
      {m.id === 'tara' && (
        <g stroke="#18181B" strokeWidth="2.4" fill="none">
          <circle cx="42" cy="50.5" r="7" />
          <circle cx="58" cy="50.5" r="7" />
          <line x1="49" y1="50.5" x2="51" y2="50.5" />
        </g>
      )}

      {/* Arms */}
      <ellipse
        className="mt-sr-arm-l"
        cx="23"
        cy="57"
        rx="7.2"
        ry="4.5"
        fill={m.color}
        stroke={INK}
        strokeWidth="1.2"
        transform="rotate(-18 23 57)"
      />
      <ellipse
        className="mt-sr-arm-r"
        cx="77"
        cy="57"
        rx="7.2"
        ry="4.5"
        fill={m.color}
        stroke={INK}
        strokeWidth="1.2"
        transform="rotate(18 77 57)"
      />
    </svg>
  );
}
