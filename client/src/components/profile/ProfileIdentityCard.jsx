import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Link2, X } from 'lucide-react';
import { socialLabel } from '../../utils/socialLinks';
import { MtArrowRight, MtMoon, MtSun, MtVerified } from './ProfileIcons';

const EE_PINK = '/brand/ds/02-ee/mt-ee-pink.svg';

const humanizeSlug = (s) =>
  String(s || '')
    .replace(/[-_]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());

const SOCIAL_PATHS = {
  instagram: (
    <>
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </>
  ),
  youtube: (
    <>
      <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
      <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" />
    </>
  ),
  linkedin: (
    <>
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect x="2" y="9" width="4" height="12" />
      <circle cx="4" cy="4" r="2" />
    </>
  ),
  facebook: <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />,
  twitter: <path d="M23 3a10.9 10.9 0 0 1-3.14 1.53 4.48 4.48 0 0 0-7.86 3v1A10.66 10.66 0 0 1 3 4s-4 9 5 13a11.64 11.64 0 0 1-7 2c9 5 20 0 20-11.5a4.5 4.5 0 0 0-.08-.83A7.72 7.72 0 0 0 23 3z" />,
  whatsapp: <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />,
  website: (
    <>
      <circle cx="12" cy="12" r="10" />
      <line x1="2" y1="12" x2="22" y2="12" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </>
  ),
  github: <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22" />,
  email: (
    <>
      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
      <polyline points="22,6 12,13 2,6" />
    </>
  ),
};

const getInitials = (name) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (parts[0]?.[0] || '?').toUpperCase();
};

/**
 * Derive extra category labels (beyond the primary category) from real host fields.
 */
function getExtraCategories(host, primaryLabel) {
  const raw = Array.isArray(host?.extra_categories) && host.extra_categories.length
    ? host.extra_categories
    : Array.isArray(host?.categories)
      ? host.categories
      : [];
  const primarySlug = String(host?.primary_category || '').toLowerCase().trim();
  const primaryNorm = String(primaryLabel || '').toLowerCase().trim();
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    if (!item) continue;
    const rawStr = String(item).trim();
    if (!rawStr) continue;
    if (primarySlug && rawStr.toLowerCase() === primarySlug) continue;
    const label = rawStr.includes('-') || rawStr.includes('_') ? humanizeSlug(rawStr) : rawStr;
    const norm = label.toLowerCase();
    if (!label || norm === primaryNorm || seen.has(norm)) continue;
    seen.add(norm);
    out.push(label);
  }
  return out;
}

/**
 * Shared profile identity card used in BOTH:
 * - Desktop sticky left 320px sidebar (<aside className="hp-desktop-aside">)
 * - Mobile native-app Profile Sheet (<div className="hp-profile-sheet">)
 *
 * Features default dark Loop & Slot ink mode, single 30px cover theme button,
 * 0ms text/icon/border flip + synchronized GPU radial background flood wipe.
 */
export default function ProfileIdentityCard({
  host,
  hostAlt,
  profileSlug,
  stats,
  socialLinks,
  badges,
  isDark,
  onToggleDark,
  useH1 = false,
  isMobileSheet = false,
  onCloseMobile,
  onSelectBadge,
  onViewSessions,
}) {
  const [bioExpanded, setBioExpanded] = useState(false);
  const [catsOpen, setCatsOpen] = useState(false);

  const cardRef = useRef(null);
  const bgClipRef = useRef(null);
  const coverRef = useRef(null);
  const themeBtnRef = useRef(null);
  const floodTimerRef = useRef(null);
  const roleRef = useRef(null);

  useEffect(() => () => {
    if (floodTimerRef.current) clearTimeout(floodTimerRef.current);
  }, []);

  // Close category popover on outside click or Escape
  useEffect(() => {
    if (!catsOpen) return undefined;
    const onPointer = (e) => {
      if (roleRef.current && !roleRef.current.contains(e.target)) setCatsOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setCatsOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [catsOpen]);

  const handleThemeToggle = () => {
    const nextDark = !isDark;
    const card = cardRef.current;
    const bgClip = bgClipRef.current;
    const cover = coverRef.current;
    const btn = themeBtnRef.current;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

    if (!card || !bgClip || !cover || !btn || prefersReduced) {
      onToggleDark(nextDark);
      return;
    }

    // Cancel any in-flight flood cleanly
    if (floodTimerRef.current) {
      clearTimeout(floodTimerRef.current);
      floodTimerRef.current = null;
    }
    bgClip.innerHTML = '';
    cover.querySelectorAll('.hp-flood-dot').forEach((n) => n.remove());

    const cardRect = card.getBoundingClientRect();
    const coverRect = cover.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();

    const cx = btnRect.left - cardRect.left + btnRect.width / 2;
    const cy = btnRect.top - cardRect.top + btnRect.height / 2;
    const maxR = Math.ceil(Math.hypot(Math.max(cx, cardRect.width - cx), Math.max(cy, cardRect.height - cy))) + 8;

    const coverCx = btnRect.left - coverRect.left + btnRect.width / 2;
    const coverCy = btnRect.top - coverRect.top + btnRect.height / 2;
    const coverMaxR = Math.ceil(Math.hypot(Math.max(coverCx, coverRect.width - coverCx), Math.max(coverCy, coverRect.height - coverCy))) + 8;

    // Hold old surface colors while new surface floods radially from the button
    const oldCardBg = window.getComputedStyle(card).backgroundColor;
    const oldCoverBg = window.getComputedStyle(cover).backgroundColor;
    card.style.setProperty('--card-bg-hold', oldCardBg);
    card.style.setProperty('--cover-bg-hold', oldCoverBg);

    // 0ms text, icon, button, and border flip
    card.classList.add('hp-no-theme-transition');
    onToggleDark(nextDark);

    const nextCardBg = nextDark ? 'var(--mt-ink)' : 'var(--mt-white)';
    const nextCoverBg = nextDark ? 'var(--maroon-800)' : 'var(--profile-accent, var(--mt-maroon))';

    const cardDot = document.createElement('span');
    cardDot.className = 'hp-flood-dot';
    cardDot.style.width = `${maxR * 2}px`;
    cardDot.style.height = `${maxR * 2}px`;
    cardDot.style.left = `${cx - maxR}px`;
    cardDot.style.top = `${cy - maxR}px`;
    cardDot.style.background = nextCardBg;
    bgClip.appendChild(cardDot);

    const coverDot = document.createElement('span');
    coverDot.className = 'hp-flood-dot';
    coverDot.style.width = `${coverMaxR * 2}px`;
    coverDot.style.height = `${coverMaxR * 2}px`;
    coverDot.style.left = `${coverCx - coverMaxR}px`;
    coverDot.style.top = `${coverCy - coverMaxR}px`;
    coverDot.style.background = nextCoverBg;
    cover.insertBefore(coverDot, cover.firstChild);

    // Commit scale(0) then smoothly overflow radially across full card
    cardDot.getBoundingClientRect();
    requestAnimationFrame(() => {
      cardDot.classList.add('is-expanded');
      coverDot.classList.add('is-expanded');
    });

    const finish = () => {
      floodTimerRef.current = null;
      card.style.removeProperty('--card-bg-hold');
      card.style.removeProperty('--cover-bg-hold');
      requestAnimationFrame(() => {
        cardDot.remove();
        coverDot.remove();
        requestAnimationFrame(() => {
          card.classList.remove('hp-no-theme-transition');
        });
      });
    };

    cardDot.addEventListener(
      'transitionend',
      (ev) => {
        if (ev.target !== cardDot || ev.propertyName !== 'transform') return;
        if (floodTimerRef.current) {
          clearTimeout(floodTimerRef.current);
          floodTimerRef.current = null;
        }
        finish();
      },
      { once: true },
    );
    floodTimerRef.current = setTimeout(finish, 460);
  };

  const primaryRole = host?.primary_category_label || host?.profession || '';
  const extraCategories = getExtraCategories(host, primaryRole);
  const bio = host?.bio || '';
  const NameTag = useH1 && !isMobileSheet ? 'h1' : 'div';
  const WrapperTag = isMobileSheet ? 'div' : 'aside';

  return (
    <WrapperTag
      ref={cardRef}
      className={
        isMobileSheet
          ? `hp-profile-sheet ${isDark ? 'hp-identity-dark' : ''}`
          : `hidden lg:block hp-desktop-aside ${isDark ? 'hp-identity-dark' : ''}`
      }
      onClick={isMobileSheet ? (e) => e.stopPropagation() : undefined}
      role={isMobileSheet ? 'dialog' : undefined}
      aria-modal={isMobileSheet ? 'true' : undefined}
      aria-label={isMobileSheet ? `${host.name} profile` : undefined}
    >
      <div ref={bgClipRef} className="hp-bg-clip" aria-hidden="true" />

      {isMobileSheet && (
        <div className="hp-sheet-grip" aria-hidden="true">
          <span />
        </div>
      )}

      {/* Cover band */}
      <div ref={coverRef} className="hp-cover">
        {host.cover_image ? (
          <img
            src={host.cover_image}
            alt={`${host.name} cover`}
            loading="eager"
            decoding="async"
            className="hp-cover-img"
          />
        ) : (
          <img
            src={EE_PINK}
            alt=""
            aria-hidden="true"
            className="hp-cover-ee"
          />
        )}

        <button
          ref={themeBtnRef}
          type="button"
          className={`hp-cover-theme-btn ${isDark ? 'is-dark' : ''} ${isMobileSheet ? 'is-mobile-pos' : ''}`}
          aria-pressed={isDark}
          aria-label={`Switch profile card to ${isDark ? 'light' : 'dark'} mode`}
          title={isDark ? 'Light mode' : 'Dark mode'}
          onClick={handleThemeToggle}
        >
          {isDark ? <MtSun /> : <MtMoon />}
        </button>

        {isMobileSheet && (
          <button
            type="button"
            className="hp-sheet-close"
            onClick={onCloseMobile}
            aria-label="Close profile"
          >
            <X size={15} strokeWidth={2.2} />
          </button>
        )}
      </div>

      {/* Card body */}
      <div className="hp-identity-body">
        <div className="hp-avatar-wrap">
          {host.profile_image ? (
            <img
              src={host.profile_image}
              alt={hostAlt}
              width={80}
              height={80}
              fetchpriority={isMobileSheet ? undefined : 'high'}
              decoding="async"
            />
          ) : (
            <span className="hp-avatar-initials">{getInitials(host.name)}</span>
          )}
        </div>

        <NameTag className="hp-identity-name">
          <span>{host.name}</span>
          {host.is_verified && (
            <span className="hp-verified-icon" role="img" title="Verified host" aria-label="Verified">
              <MtVerified size={17} />
            </span>
          )}
        </NameTag>

        {primaryRole && (
          <div ref={roleRef} className="hp-identity-role">
            <span>{primaryRole}</span>
            {extraCategories.length > 0 && (
              <>
                <button
                  type="button"
                  className="hp-cat-more-pill"
                  onClick={() => setCatsOpen((v) => !v)}
                  aria-expanded={catsOpen}
                  aria-label={`${extraCategories.length} more categories: ${extraCategories.join(', ')}`}
                >
                  +{extraCategories.length}
                </button>
                <div
                  className={`hp-cat-popover ${catsOpen ? 'is-open' : ''}`}
                  role="tooltip"
                >
                  {extraCategories.map((cat) => (
                    <span key={cat} className="hp-cat-chip">
                      {cat}
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {host.location && <p className="hp-identity-location">{host.location}</p>}

        {bio && (
          <>
            <p className={`hp-identity-bio ${bioExpanded ? '' : 'is-clamped'}`}>{bio}</p>
            {bio.length > 100 && (
              <button
                type="button"
                className="hp-bio-toggle"
                onClick={() => setBioExpanded((v) => !v)}
                aria-expanded={bioExpanded}
              >
                {bioExpanded ? 'Hide' : 'Read more'}
              </button>
            )}
          </>
        )}

        {/* 3-cell contextual stats strip */}
        <div className="hp-stats-strip">
          {stats.map((st) => (
            <div
              key={st.l}
              className="hp-stat-cell"
              data-tip={st.tip || undefined}
              tabIndex={st.tip ? 0 : undefined}
              aria-label={st.tip || undefined}
            >
              <div className="hp-stat-val">{st.n}</div>
              <div className="hp-stat-label uppercase tracking-wider">{st.l}</div>
            </div>
          ))}
        </div>

        {/* Social links */}
        {socialLinks.length > 0 && (
          <div className="hp-social-row" aria-label="Social profiles">
            {socialLinks.map(({ key, href }) => {
              // Platforms without a drawn glyph get a plain link mark.
              const path = SOCIAL_PATHS[key];
              const label = socialLabel(key);
              return (
                <a
                  key={key}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className="hp-social-btn"
                  title={label}
                  aria-label={label}
                >
                  {path ? (
                    <svg
                      width="15"
                      height="15"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      {path}
                    </svg>
                  ) : (
                    <Link2 width={15} height={15} strokeWidth={1.9} aria-hidden="true" />
                  )}
                </a>
              );
            })}
          </div>
        )}

        {/* Badges ribbon */}
        {badges.length > 0 && (
          <div className="hp-badge-ribbon">
            <div className="hp-badge-icons">
              {badges.slice(0, 4).map((b, i) => {
                const label = b.label || b.name || 'Badge';
                return (
                  <button
                    key={b.id || i}
                    type="button"
                    className="hp-badge-mini"
                    title={label}
                    aria-label={label}
                    onClick={() => onSelectBadge?.(b)}
                  >
                    {b.image_url ? (
                      <img
                        src={b.image_url}
                        alt={label}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="font-display font-extrabold text-xs">
                        {label.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <Link
              to={`/${profileSlug}/badges`}
              className="hp-badge-link"
              onClick={isMobileSheet ? onCloseMobile : undefined}
            >
              <span>
                All {badges.length} {badges.length === 1 ? 'badge' : 'badges'}
              </span>
              <MtArrowRight size={13} />
            </Link>
          </div>
        )}

        {isMobileSheet && (
          <button
            type="button"
            onClick={onViewSessions || onCloseMobile}
            className="hp-tier-btn hp-tier-btn-primary mt-4"
          >
            View sessions
          </button>
        )}
      </div>
    </WrapperTag>
  );
}
