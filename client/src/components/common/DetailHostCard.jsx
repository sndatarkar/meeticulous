import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  getInitials, MtClockIcon, MtLayersIcon, MtCheckIcon, MtArrowRightIcon, RatingPill, CamcalCount,
} from '../service/ServiceDetailLoopParts';
import { HostPhoto } from './HostAvatar';
import '../../styles/service-detail-upgrade.css';

const DetailHostCard = ({ vendor, totalServices = 0, totalBookings = 0, rating = 0, onBook, checkoutPath }) => {
  const [bioExpanded, setBioExpanded] = useState(false);
  const [bioCanExpand, setBioCanExpand] = useState(false);
  const bioRef = useRef(null);

  useLayoutEffect(() => {
    const bio = vendor?.bio || '';
    if (!bio) { setBioCanExpand(false); return; }
    const measure = () => {
      const el = bioRef.current;
      if (!el) return;
      if (el.scrollHeight > 0 && el.clientHeight > 0) {
        if (!bioExpanded) setBioCanExpand(el.scrollHeight > el.clientHeight + 1);
      } else {
        setBioCanExpand(bio.length > 150);
      }
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [vendor?.bio, bioExpanded]);

  if (!vendor?.name) return <p className="text-faint text-sm">No host info.</p>;

  // Clean single primary role — avoids duplicated "profession · tagline" clutter.
  const primaryRole = vendor.profession || vendor.tagline || '';
  // Years hosting from the join date, when the vendor payload carries it.
  const years = vendor.created_at
    ? Math.max(1, Math.floor((Date.now() - new Date(vendor.created_at).getTime()) / (365.25 * 864e5)))
    : null;
  const hasSignals = totalBookings > 0 || totalServices > 0 || Boolean(years);

  return (
    <div className="sd-host-card">
      <div className="sd-host-top">
        {/* Left column: circular avatar + verified seal + mobile rating pill directly below avatar */}
        <div className="sd-host-avatar-col">
          <div className="sd-host-avatar-wrap">
            <div className="sd-host-avatar">
              <HostPhoto src={vendor.profile_image} alt={[vendor.name, vendor.profession].filter(Boolean).join(', ')}
                fallback={<span>{getInitials(vendor.name)}</span>} />
            </div>
            {vendor.is_verified && (
              <span className="sd-host-verified" aria-label="Verified host" title="Verified host">
                <MtCheckIcon size={12} />
              </span>
            )}
          </div>
          {rating > 0 && (
            <div className="sd-host-rating-mobile">
              <RatingPill rating={rating} />
            </div>
          )}
        </div>

        <div className="sd-host-info">
          <div className="sd-host-name-row">
            <h3 className="sd-host-name">{vendor.name}</h3>
            {rating > 0 && (
              <span className="sd-host-rating-desktop">
                <RatingPill rating={rating} />
              </span>
            )}
          </div>

          {primaryRole && <p className="sd-host-role">{primaryRole}</p>}

          {/* Signal strip — real data only */}
          {hasSignals && (
            <div className="sd-host-signals">
              <CamcalCount count={totalBookings} tone="dark" />
              {totalServices > 0 && (
                <span className="sd-signal-item">
                  <MtLayersIcon size={15} tone="dark" />
                  <span>{totalServices} {totalServices === 1 ? 'service' : 'services'}</span>
                </span>
              )}
              {years && (
                <span className="sd-signal-item">
                  <MtClockIcon size={15} tone="dark" />
                  <span>{years} {years === 1 ? 'yr hosting' : 'yrs hosting'}</span>
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {(vendor.bio || onBook || checkoutPath || vendor.username) && (
        <div className="sd-host-bottom">
          {vendor.bio && (
            <div className="sd-host-bio-col">
              <p ref={bioRef} className={`sd-host-bio ${bioExpanded ? '' : 'is-clamped'}`}>
                {vendor.bio}
              </p>
              {(bioCanExpand || bioExpanded) && (
                <button
                  type="button"
                  className="sd-bio-toggle"
                  aria-expanded={bioExpanded}
                  onClick={() => setBioExpanded((e) => !e)}
                >
                  {bioExpanded ? 'Hide' : 'Read more'}
                </button>
              )}
            </div>
          )}

          {/* Actions — desktop: stacked 172px col beside bio; mobile: side-by-side 2-col row */}
          {(onBook || checkoutPath || vendor.username) && (
            <div className={`sd-host-actions${vendor.bio ? '' : ' sd-host-actions--no-bio'}`}>
              {checkoutPath ? (
                <Link to={checkoutPath} className="sd-host-btn-primary">
                  <span>Get it</span>
                  <MtArrowRightIcon size={14} />
                </Link>
              ) : onBook && (
                <button type="button" onClick={onBook} className="sd-host-btn-primary">
                  <span>Book now</span>
                  <MtArrowRightIcon size={14} />
                </button>
              )}
              {vendor.username && (
                <Link to={`/${vendor.username}`} className="sd-host-btn-outline">
                  <span>Visit profile</span>
                  <MtArrowRightIcon size={14} />
                </Link>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default DetailHostCard;
