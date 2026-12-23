import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { EeStroke } from '../loaders/MeeticulousLoader';

const BadgeArt = ({ badge }) =>
  badge.image_url ? (
    <img src={badge.image_url} alt="" className="w-full h-full object-contain" />
  ) : (
    <span
      className="font-display font-extrabold text-2xl"
      style={{ color: 'var(--profile-accent-ink, var(--mt-maroon))' }}
    >
      {(badge.name || 'B').charAt(0).toUpperCase()}
    </span>
  );

/**
 * Right column of /:username/badges. The host card, header and tabs around it
 * belong to HostProfile. Negative badges are filtered server-side.
 */
export function ProfileBadges({ badges, loaded, onSelect }) {
  if (!loaded && !badges.length)
    return (
      <div className="hp-card py-16 flex justify-center">
        <EeStroke color="var(--profile-accent, var(--mt-maroon))" label="Loading badges" />
      </div>
    );
  if (!badges.length)
    return (
      <div className="hp-card py-16 text-center" style={{ borderStyle: 'dashed' }}>
        <p className="font-semibold m-0" style={{ color: 'var(--mt-ink)' }}>
          No badges earned yet.
        </p>
      </div>
    );
  return (
    <>
      <h2 className="hp-section-title" style={{ margin: '0 0 16px' }}>
        {badges.length} {badges.length === 1 ? 'badge' : 'badges'} earned
      </h2>
      <div className="hp-badge-grid">
        {badges.map((b) => (
          <button
            key={b.id}
            type="button"
            className="hp-card hp-badge-card"
            onClick={() => onSelect(b)}
          >
            <span className="hp-badge-card-art">
              <BadgeArt badge={b} />
            </span>
            <span className="hp-badge-card-name">{b.name}</span>
            {b.is_bas_team && <span className="hp-badge-card-team">Meeticulous Team</span>}
          </button>
        ))}
      </div>
    </>
  );
}

/** Badge popup: focus stays inside and returns to the badge that opened it. Escape is HostProfile's. */
export function BadgeDialog({ badge, onClose }) {
  const boxRef = useRef(null);

  useEffect(() => {
    const opener = document.activeElement;
    boxRef.current?.querySelector('button')?.focus();
    return () => opener?.focus?.();
  }, []);

  const trapTab = (e) => {
    if (e.key !== 'Tab') return;
    const buttons = boxRef.current.querySelectorAll('button');
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const meta = [
    badge.earned_at &&
      `Earned ${new Date(badge.earned_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}`,
    badge.rank && `Unlock rank #${badge.rank}`,
  ].filter(Boolean);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4"
      style={{ background: 'var(--bg-overlay)' }}
      onClick={onClose}
      onKeyDown={trapTab}
      role="dialog"
      aria-modal="true"
      aria-label={badge.name || 'Badge'}
    >
      <div
        ref={boxRef}
        className="relative w-full max-w-[340px] rounded-3xl p-7 text-center"
        style={{
          background: 'var(--mt-white)',
          border: '2px solid var(--neutral-200)',
          boxShadow: 'var(--shadow-lg)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="hp-mac-close absolute"
          style={{ top: 14, right: 14, width: 30, height: 30 }}
        >
          <X size={15} />
        </button>
        <div
          className="mx-auto flex items-center justify-center overflow-hidden rounded-lg p-2"
          style={{
            width: 96,
            height: 96,
            background: 'var(--mt-cream)',
            border: '2px solid var(--neutral-200)',
          }}
        >
          <BadgeArt badge={badge} />
        </div>
        <h3
          className="font-display font-extrabold text-lg mt-4 mb-0"
          style={{ color: 'var(--mt-ink)' }}
        >
          {badge.name}
        </h3>
        {badge.is_bas_team && (
          <p className="text-xs font-semibold mt-1 mb-0" style={{ color: 'var(--mt-maroon)' }}>
            Meeticulous Team endorsement
          </p>
        )}
        {badge.description && (
          <p
            className="text-sm leading-relaxed mt-2 mb-0"
            style={{ color: 'var(--neutral-600)' }}
          >
            {badge.description}
          </p>
        )}
        {meta.length > 0 && (
          <p className="text-xs mt-3 mb-0" style={{ color: 'var(--fg-3)' }}>
            {meta.join(' · ')}
          </p>
        )}
        <button type="button" onClick={onClose} className="hp-tier-btn hp-tier-btn-primary mt-6">
          Got it
        </button>
      </div>
    </div>
  );
}
