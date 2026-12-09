// "What guests see": the host's REAL public profile card (same data the
// /:username page loads, same layout as its desktop identity card in
// HostProfile.jsx), showing only the one badge this page is about, at the
// size guests see it, ringed so the host spots it.
import { useEffect, useState } from 'react';
import { BadgeCheck } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { getHostProfile, getHostReviews } from '../../../services/api';
import { HostCover } from '../../../components/common/HostAvatar';
import { DEFAULT_THEME_COLOR, isValidHex } from '../../../utils/themeUtils';
import { guestLabel } from './badgeModel';

export default function ProfilePreview({ badge, businessDomain }) {
  const { user } = useAuth();
  const username = user?.username;
  const [host, setHost] = useState(null);
  const [services, setServices] = useState(0);
  const [rating, setRating] = useState(null);

  useEffect(() => {
    if (!username) return undefined;
    let alive = true;
    getHostProfile(username).then(({ data }) => {
      if (!alive) return;
      setHost(data?.host || null);
      setServices((data?.services || []).length);
    }).catch(() => {});
    getHostReviews(username).then(({ data }) => { if (alive) setRating(Number(data?.avg) || null); }).catch(() => {});
    return () => { alive = false; };
  }, [username]);

  // Before the profile loads (or with no username yet) fall back to the session's own fields.
  const h = host || { name: user?.name, profile_image: user?.profile_image, cover_image: user?.cover_image, profession: user?.profession, location: user?.location };
  const tc = isValidHex(h.theme_color) ? h.theme_color : DEFAULT_THEME_COLOR;
  const subtitle = [h.primary_category_label || h.profession || h.tagline, h.location].filter(Boolean).join(', ');
  const stats = [
    { n: services, l: 'Services' },
    { n: h.booking_count || 0, l: 'Bookings' },
    { n: rating ? rating.toFixed(1) : '—', l: 'Rating' },
  ];
  const label = guestLabel(badge, businessDomain);

  return (
    <div>
      <div className="mx-auto w-full max-w-[320px] overflow-hidden rounded-3xl border border-neutral-200 bg-white">
        <HostCover src={h.cover_image} alt="" themeColor={tc} className="w-full" style={{ height: 90, aspectRatio: 'auto' }} />
        <div className="px-6 pb-6 text-center">
          <div className="relative z-[2] -mt-10 flex justify-center">
            <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-2 border-white" style={{ background: `${tc}18` }}>
              {h.profile_image
                ? <img src={h.profile_image} alt="" width={80} height={80} className="h-full w-full object-cover" />
                : <span className="font-display text-3xl font-extrabold" style={{ color: tc }}>{(h.name || '?').charAt(0).toUpperCase()}</span>}
            </div>
          </div>
          <p className="mb-0 mt-3 flex items-center justify-center gap-1.5 font-display text-xl font-extrabold text-ink">
            <span className="truncate">{h.name || 'Your name'}</span>
            {h.is_verified && <BadgeCheck className="h-5 w-5 flex-shrink-0" strokeWidth={2.2} style={{ color: tc }} aria-label="Verified" />}
          </p>
          {subtitle && <p className="mb-0 text-sm text-faint">{subtitle}</p>}

          <div className="mt-4 flex items-center border-t border-neutral-200 pt-4 text-center">
            {stats.map((s, i) => (
              <div key={s.l} className="relative flex-1 px-1">
                {i > 0 && <span aria-hidden="true" className="absolute left-0 top-1/2 h-7 w-px -translate-y-1/2 bg-neutral-200" />}
                <div className="font-display text-[17px] font-extrabold leading-none text-ink">{s.n}</div>
                <div className="mt-1.5 text-[10px] font-semibold uppercase tracking-wider text-faint">{s.l}</div>
              </div>
            ))}
          </div>

          <div className="mt-5">
            <div className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-faint">Badges</div>
            <div className="flex justify-center">
              {/* Real size (22px) inside a ring that only this preview draws. */}
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full ring-2 ring-pink ring-offset-2 ring-offset-white">
                {badge.image_url
                  ? <img src={badge.image_url} alt={label} width={22} height={22} className="h-[22px] w-[22px] object-contain" />
                  : <span className="text-[11px] font-extrabold text-ink">{badge.name.charAt(0)}</span>}
              </span>
            </div>
          </div>
        </div>
      </div>
      <p className="mb-0 mt-3 text-center text-[13px] text-muted">
        Guests tap it to read <b className="font-semibold text-ink">{label}</b>.
        {username && <> <a className="bdg-link" href={`/${username}`} target="_blank" rel="noreferrer">Open your page</a></>}
      </p>
    </div>
  );
}
