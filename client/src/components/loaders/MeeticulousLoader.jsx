import { useEffect, useState } from 'react';
import ServerRoomMascot, { MASCOT_META } from './ServerRoomMascot';
import './loaders.css';

// ── 01 · The Slot Pulse ──────────────────────────────────────────────────────
// 2×2 rounded calendar cells cycling open (marigold) → booked (maroon + pink dot).
// Ideal for booking engine, services, products, courses, memberships, and inline slots.
export function SlotPulse({
  size = 48,
  color,
  label = 'Loading',
  className = '',
}) {
  const style = {
    '--sp-size': typeof size === 'number' ? `${size}px` : size,
    ...(color ? { '--sp-accent': color } : {}),
  };
  return (
    <div
      className={`mt-slot-pulse ${className}`.trim()}
      style={style}
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <span className="mt-slot-cell" aria-hidden="true" />
      <span className="mt-slot-cell" aria-hidden="true" />
      <span className="mt-slot-cell" aria-hidden="true" />
      <span className="mt-slot-cell" aria-hidden="true" />
    </div>
  );
}

// ── 02 · Contextual Agent on Duty ────────────────────────────────────────────
// Shows the Server Room vector mascot responsible for the current flow.
// agent: 'pal' (bookings) | 'rupy' (payments) | 'ankur' (community/courses) | 'tara' (insights)
export function AgentDuty({
  agent = 'pal',
  message,
  subtitle,
  compact = false,
  className = '',
}) {
  const m = MASCOT_META[agent] || MASCOT_META.pal;
  const line = message || m.defaultMessage;
  return (
    <div
      className={`mt-agent-duty ${compact ? 'mt-agent-duty--compact' : ''} ${className}`.trim()}
      role="status"
      aria-live="polite"
      aria-label={`${m.name} ${line}`}
    >
      <div className="mt-agent-duty__badge">
        <div className="mt-agent-duty__bob">
          <ServerRoomMascot
            agent={m.id}
            size={compact ? 42 : 68}
            expression={m.id === 'rupy' ? 'excited' : 'happy'}
            withShadow={!compact}
          />
        </div>
      </div>
      <div>
        <p className="mt-agent-duty__copy">
          <em>{m.name}</em> {line}
        </p>
        {subtitle && <p className="mt-agent-duty__sub">{subtitle}</p>}
        {!compact && (
          <div className="mt-agent-duty__dots" style={{ '--agent-accent': m.color }} aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        )}
      </div>
    </div>
  );
}

// ── 03 · Slot Peek-a-Boo ─────────────────────────────────────────────────────
// Pal, Rupy, Ankur, and Tara take turns peeking up behind a maroon slot card.
// Universal loader for App.jsx Suspense route transitions & auth callbacks.
const PEEK_ORDER = ['pal', 'rupy', 'ankur', 'tara'];

export function SlotPeekaboo({ label = 'Loading page', className = '' }) {
  const [idx, setIdx] = useState(0);
  const [up, setUp] = useState(true);

  useEffect(() => {
    let swapTimer = null;
    const id = setInterval(() => {
      setUp(false);
      swapTimer = setTimeout(() => {
        setIdx((i) => (i + 1) % PEEK_ORDER.length);
        setUp(true);
      }, 240);
    }, 1500);
    return () => {
      clearInterval(id);
      if (swapTimer) clearTimeout(swapTimer);
    };
  }, []);

  const current = PEEK_ORDER[idx];
  const dotColor = MASCOT_META[current]?.color || 'var(--mt-pink)';

  return (
    <div className={`mt-peek ${className}`.trim()} role="status" aria-live="polite" aria-label={label}>
      <div className="mt-peek__stage" aria-hidden="true">
        <div className="mt-peek__mask">
          <div className={`mt-peek__sprite ${up ? 'is-up' : ''}`}>
            <ServerRoomMascot agent={current} size={66} withShadow={false} />
          </div>
        </div>
        <div className="mt-peek__card">
          <div className="mt-peek__top">
            <span className="mt-peek__pill" />
            <span className="mt-peek__dot" style={{ background: dotColor }} />
          </div>
          <span className="mt-peek__bar" />
        </div>
      </div>
    </div>
  );
}

// ── 04 · The Agent March ─────────────────────────────────────────────────────
// All four Server Room mascots facing front, each with a distinct walk cycle
// on a scrolling brand road beneath their feet. Ideal for onboarding & setup.
export function AgentMarch({ label = 'Getting your space ready…', className = '' }) {
  return (
    <div className={`mt-march ${className}`.trim()} role="status" aria-live="polite" aria-label={label}>
      <div className="mt-march__lane" aria-hidden="true">
        <div className="mt-march__parade">
          {PEEK_ORDER.map((id) => (
            <div key={id} className={`mt-march__walker mt-march__walker--${id}`}>
              <ServerRoomMascot
                agent={id}
                size={54}
                expression={id === 'rupy' ? 'excited' : 'happy'}
                withShadow={false}
              />
              <span className="mt-march__shadow" />
            </div>
          ))}
        </div>
        <div className="mt-march__road">
          <div className="mt-march__dashes" />
        </div>
      </div>
      {label && <p className="mt-march__label">{label}</p>}
    </div>
  );
}

// ── 05 · The "ee" Ink Stroke Monogram ────────────────────────────────────────
// Signature rose/maroon "ee" stroke + bouncing booked dot.
// Ideal for HostProfile (adapts to host theme color) and editorial/public pages.
export function EeStroke({
  color,
  strokeColor,
  label = 'Loading',
  showWordmark = true,
  className = '',
}) {
  const style = {
    ...(color ? { '--ee-main': color } : {}),
    ...(strokeColor ? { '--ee-stroke': strokeColor } : color ? { '--ee-stroke': color } : {}),
  };
  return (
    <div className={`mt-ee ${className}`.trim()} style={style} role="status" aria-live="polite" aria-label={label}>
      <svg className="mt-ee__svg" viewBox="0 0 116 74" aria-hidden="true">
        <path
          className="mt-ee__bg"
          d="M 12 42 C 26 42, 46 39, 46 27 C 46 16, 35 12, 26 15 C 14 19, 12 36, 17 48 C 22 59, 38 61, 50 51 C 62 41, 88 39, 88 27 C 88 16, 77 12, 68 15 C 56 19, 54 36, 59 48 C 64 59, 81 61, 95 50"
        />
        <path
          className="mt-ee__ink"
          d="M 12 42 C 26 42, 46 39, 46 27 C 46 16, 35 12, 26 15 C 14 19, 12 36, 17 48 C 22 59, 38 61, 50 51 C 62 41, 88 39, 88 27 C 88 16, 77 12, 68 15 C 56 19, 54 36, 59 48 C 64 59, 81 61, 95 50"
        />
        <circle className="mt-ee__dot" cx="98" cy="18" r="6" />
      </svg>
      {showWordmark && (
        <span className="mt-ee__caption" aria-hidden="true">
          m<span>ee</span>ticulous
        </span>
      )}
    </div>
  );
}

// Shared centered full-screen / section wrapper on brand cream ground.
export function LoaderScreen({ children, minHeight = 'min-h-screen', bg = 'bg-cream', className = '' }) {
  return (
    <div className={`${minHeight} ${bg} flex items-center justify-center p-6 ${className}`.trim()}>
      {children}
    </div>
  );
}
