import ServerRoomMascot, { MASCOT_META } from './ServerRoomMascot';
import './loaders.css';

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

// Mascot order for the Agent March.
const PEEK_ORDER = ['pal', 'rupy', 'ankur', 'tara'];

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
// Signature rose/maroon "ee" stroke + bouncing booked dot. The one loader for pages and
// sections across the site (the slot-card loaders were retired, founder 2026-12-23).
// On a host's pages pass the host's colour; `size` is the mark's width in px, and small
// inline uses (buttons, list rows) drop the wordmark.
export function EeStroke({
  color,
  strokeColor,
  label = 'Loading',
  showWordmark = true,
  size,
  className = '',
}) {
  const style = {
    ...(size ? { '--ee-w': `${size}px` } : {}),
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
