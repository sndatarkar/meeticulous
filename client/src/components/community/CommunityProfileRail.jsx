import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Check, Link2, X } from 'lucide-react';
import { getMyCard } from '../../services/communityApi';
import { getVendorBadges } from '../../services/api';

function Seal({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-label="Verified" className="shrink-0">
      <path fill="var(--mt-maroon)" d="M21 12c0 1.27-.63 2.39-1.59 3.07a3.75 3.75 0 0 1-1.04 3.3 3.75 3.75 0 0 1-3.3 1.04A3.75 3.75 0 0 1 12 21c-1.27 0-2.39-.63-3.07-1.59a3.75 3.75 0 0 1-3.3-1.04 3.75 3.75 0 0 1-1.04-3.3A3.75 3.75 0 0 1 3 12c0-1.27.63-2.39 1.59-3.07a3.75 3.75 0 0 1 1.04-3.3 3.75 3.75 0 0 1 3.3-1.04A3.75 3.75 0 0 1 12 3c1.27 0 2.39.63 3.07 1.59a3.75 3.75 0 0 1 3.3 1.04 3.75 3.75 0 0 1 1.04 3.3A3.75 3.75 0 0 1 21 12z" />
      <path d="M8.5 12.5l2.25 2.25L15.5 10" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Stat({ v, l, star = false, divided = false }) {
  return (
    <div className="relative min-w-0 flex-1 px-1">
      {divided && <span aria-hidden="true" className="absolute left-0 top-1/2 h-6 w-px -translate-y-1/2 bg-line" />}
      <dd className="flex items-center justify-center gap-0.5 font-display text-[17px] font-extrabold leading-none text-ink tabular-nums">
        {v}{star && <span className="text-[12px] leading-none" style={{ color: 'var(--mt-marigold)' }}>★</span>}
      </dd>
      <dt className="mt-1 text-[12px] font-medium text-muted">{l}</dt>
    </div>
  );
}

// Left rail for the community home (v2, desktop, 320px — mirrors HostProfile.jsx).
// Flat white 24px-radius card, real profile/cover photos, stats, Dashboard + Copy link
// icon button, and live host Badges. Fits above the fold with zero rail scrolling.
export default function CommunityProfileRail({ user }) {
  const [card, setCard] = useState(null);
  const [badges, setBadges] = useState([]);
  const [badgeInfo, setBadgeInfo] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!user) return undefined;
    let live = true;
    getMyCard().then((d) => { if (live) setCard(d); }).catch(() => {});
    return () => { live = false; };
  }, [user]);

  const isHost = card ? card.is_host : !!user?.is_host;

  useEffect(() => {
    if (!user?.id || !isHost) return undefined;
    let live = true;
    getVendorBadges(user.id)
      .then((res) => { if (live) setBadges(res?.data?.badges || res?.data || []); })
      .catch(() => {});
    return () => { live = false; };
  }, [user?.id, isHost]);

  // Logged-out visitor: clean public invitation card (no fake "You / Member" chrome).
  if (!user) {
    return (
      <section className="rounded-3xl bg-white p-5">
        <h2 className="font-display text-xl font-extrabold leading-tight tracking-tight text-maroon">
          Join the Meeticulous Circle.
        </h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
          Ask pricing questions, swap playbooks on reducing no-shows, and follow product updates from the team.
        </p>
        <div className="mt-4 flex gap-2">
          <Link
            to="/become-a-host"
            className="flex h-9 flex-1 items-center justify-center rounded-xl bg-maroon px-3 text-[13px] font-semibold text-white no-underline transition-colors hover:bg-maroon-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose"
          >
            Set up booking page
          </Link>
          <Link
            to="/login"
            className="flex h-9 items-center justify-center rounded-xl border border-line bg-white px-3.5 text-[13px] font-semibold text-ink no-underline transition-colors hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose"
          >
            Log in
          </Link>
        </div>
      </section>
    );
  }

  const name = user.name || user.first_name || 'You';
  const initial = name.charAt(0).toUpperCase();
  const avatarUrl = user.profile_image || card?.profile_image || null;
  const coverUrl = user.cover_image || card?.cover_image || null;
  const username = card?.username || user.username || null;
  const profileUrl = username ? `${window.location.origin}/${username}` : `${window.location.origin}/dashboard/profile`;
  const subtitle = [card?.profession || user.profession, card?.location || user.location].filter(Boolean).join(', ')
    || `${isHost ? 'Host' : 'Member'}${card?.member_since ? ` · since ${card.member_since}` : ''}`;

  const copyBookingLink = () => {
    try { navigator.clipboard?.writeText(profileUrl); } catch { /* ignore */ }
    setCopied(true);
    toast.success('Booking link copied');
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <>
      <section className="overflow-hidden rounded-3xl bg-white">
        {coverUrl ? (
          <img src={coverUrl} alt="" className="block h-[100px] w-full bg-blush object-cover" />
        ) : (
          <div
            aria-hidden="true"
            className="h-[100px] w-full bg-blush bg-center"
            style={{ backgroundImage: "url('/brand/ds/03-patterns/mt-pattern-loop-on-blush.svg')", backgroundSize: '220px auto' }}
          />
        )}

        <div className="px-5 pb-5 text-center">
          <div className="relative z-[2] -mt-10 flex justify-center">
            <div className="grid h-20 w-20 place-items-center overflow-hidden rounded-full border-[3px] border-white bg-blush font-display text-[26px] font-extrabold text-maroon">
              {avatarUrl
                ? <img src={avatarUrl} alt={name} className="h-full w-full object-cover" />
                : initial}
            </div>
          </div>

          <div className="mt-2 inline-flex items-center justify-center gap-1.5 font-display text-[19px] font-extrabold leading-tight tracking-tight text-ink">
            <span className="truncate">{name}</span>
            {(card?.verified || user.is_verified) && <Seal />}
          </div>
          <p className="mt-0.5 truncate text-[13px] text-muted">{subtitle}</p>

          {isHost ? (
            <>
              <dl className="mt-3.5 flex w-full items-center border-t border-line pt-3.5 text-center">
                <Stat v={card ? card.bookings : '—'} l="Bookings" />
                <Stat v={card?.rating != null ? card.rating : 'New'} l="Rating" divided />
                <Stat v={card ? card.services : '—'} l="Services" divided />
              </dl>

              <div className="mt-3.5 flex gap-2">
                <Link
                  to="/dashboard"
                  className="flex h-9 flex-1 items-center justify-center rounded-xl bg-cream px-3 text-[12.5px] font-semibold text-maroon no-underline transition-colors hover:bg-blush focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose"
                >
                  Dashboard
                </Link>
                <button
                  type="button"
                  onClick={copyBookingLink}
                  title={copied ? 'Link copied' : 'Copy booking link'}
                  aria-label={copied ? 'Booking link copied' : 'Copy booking link'}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-cream text-maroon transition-colors hover:bg-blush focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose"
                >
                  {copied ? <Check size={16} strokeWidth={2.4} aria-hidden="true" /> : <Link2 size={16} aria-hidden="true" />}
                </button>
              </div>

              {badges.length > 0 && (
                <div className="mt-3.5 border-t border-line pt-3.5 text-center">
                  <div className="mb-2 text-[12px] font-medium text-muted">Badges</div>
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {badges.map((b, i) => {
                      const label = b.label || b.name || 'Badge';
                      return (
                        <button
                          key={b.id || b.key || i}
                          type="button"
                          onClick={() => setBadgeInfo(b)}
                          title={label}
                          aria-label={label}
                          className="grid h-7 w-7 place-items-center overflow-hidden rounded-lg bg-cream transition-colors hover:bg-blush focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose"
                        >
                          {b.image_url
                            ? <img src={b.image_url} alt={label} className="h-full w-full object-contain p-0.5" />
                            : <span className="text-[12px] font-bold text-maroon">{label.charAt(0).toUpperCase()}</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <p className="mt-3 border-t border-line pt-3 text-[13px] text-muted">
                Welcome to the Circle — introduce yourself and find your people.
              </p>
              <Link
                to="/become-a-host"
                className="mt-3.5 flex h-9 w-full items-center justify-center rounded-xl bg-maroon px-3 text-[13px] font-semibold text-white no-underline transition-colors hover:bg-maroon-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose"
              >
                Become a host
              </Link>
            </>
          )}
        </div>
      </section>

      {badgeInfo && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          style={{ background: 'rgba(43,10,20,0.45)' }}
          onClick={() => setBadgeInfo(null)}
          role="dialog"
          aria-modal="true"
          aria-label={badgeInfo.name || badgeInfo.label || 'Badge'}
        >
          <div className="relative w-full max-w-[320px] rounded-3xl bg-white p-7 text-center shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setBadgeInfo(null)}
              aria-label="Close"
              className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-xl text-muted transition-colors hover:bg-cream"
            >
              <X size={16} aria-hidden="true" />
            </button>
            <div className="mx-auto grid h-16 w-16 place-items-center overflow-hidden rounded-2xl border border-line bg-blush">
              {badgeInfo.image_url
                ? <img src={badgeInfo.image_url} alt="" className="h-full w-full object-contain p-2" />
                : <span className="font-display text-2xl font-extrabold text-maroon">{(badgeInfo.name || badgeInfo.label || 'B').charAt(0).toUpperCase()}</span>}
            </div>
            <h3 className="mt-4 font-display text-lg font-extrabold text-ink">{badgeInfo.name || badgeInfo.label}</h3>
            {badgeInfo.description && <p className="mt-2 text-sm leading-relaxed text-muted">{badgeInfo.description}</p>}
            <button
              type="button"
              onClick={() => setBadgeInfo(null)}
              className="mt-5 flex h-10 w-full items-center justify-center rounded-xl bg-maroon text-sm font-semibold text-white transition-colors hover:bg-maroon-dark"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
