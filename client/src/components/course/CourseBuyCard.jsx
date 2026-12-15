// Course page v2 buy card: the desktop sticky card (and, inline, the mobile card) plus
// the mobile bottom bar. Mirrors ServiceDetail's BookingCard: the cover collapses
// (`compact`) once the reader scrolls past the hero. Price is the course price as is:
// courses carry no platform fee.
import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Star, Check, Link2, Share2, Play, ListVideo, FolderOpen, ArrowRight } from 'lucide-react';
import StickyBuyBar from '../common/StickyBuyBar';

export const priceLabel = (price) => (Number(price) > 0 ? `₹${Number(price).toLocaleString('en-IN')}` : 'Free');
// Price, then the host's optional compare price struck through and "₹X off" (rupees, never %).
export function CoursePrice({ course, className = '' }) {
  const price = Number(course.price) || 0;
  const compare = Number(course.compare_price) || 0;
  return (
    <div className={`cd-price ${className}`}>
      <span className="cd-price-now">{priceLabel(price)}</span>
      {compare > price && price > 0 && (
        <>
          <s className="cd-price-was">{priceLabel(compare)}</s>
          <span className="cd-price-off">{`${Math.floor(((compare - price) / compare) * 100)}% off`}</span>
        </>
      )}
    </div>
  );
}
const safeUrl = (u) => (/^https?:\/\//i.test(String(u || '')) ? u : null);

const TRUST = {
  watch: ['Watch on phone or laptop, at your pace', 'Yours for as long as it is on Meeticulous', 'Instant access after payment'],
  online: ['Folder shared to your Google account', 'Open it any time from Your courses', 'Host notes and updates in one place'],
};

const shareLink = async (url, title) => {
  if (navigator.share) {
    try { await navigator.share({ url, title }); } catch { /* dismissed */ }
    return;
  }
  copyLink(url);
};
const copyLink = (url) => {
  navigator.clipboard?.writeText(url).then(() => toast.success('Link copied'), () => toast.error(url));
};

export default function CourseBuyCard({
  course, online, parts, previewLesson, onPreview, onEnroll, onWatch,
  content = null, isHost = false, shareUrl, compact = false, motionOK = true,
  end = false, // end-of-page mobile variant: title + endMeta up top, price + CTA pinned to the bottom, no secondary preview button / policy note
  endMeta = null, // host / rating / updated / parts block, end variant only
}) {
  const owned = !!content;
  const free = !(Number(course.price) > 0);
  const imgWrapRef = useRef(null);
  const [imgH, setImgH] = useState(0);
  // Reserve the cover height before paint so the collapse never jumps (ServiceDetail).
  useLayoutEffect(() => {
    if (imgWrapRef.current) setImgH(imgWrapRef.current.scrollHeight);
  }, [course.thumbnail_url]);

  const access = safeUrl(content?.access_url);

  const buy = (
    <>
      {owned ? (
          <>
            <p className="cd-owned"><Check size={18} aria-hidden="true" /> You own this course</p>
            {online ? (
              <>
                {access ? (
                  <div className="cd-ctas">
                    <a href={access} target="_blank" rel="noopener noreferrer" className="mt-btn mt-btn--l mt-btn--block">
                      Open the course folder <ArrowRight size={16} aria-hidden="true" />
                    </a>
                  </div>
                ) : null}
                <p className="cd-owned-line">
                  {isHost
                    ? 'Buyers get this link after paying'
                    : content.google_email
                      ? `Shared with ${content.google_email}`
                      : 'Your host shares the folder with the Google email you gave at checkout.'}
                </p>
              </>
            ) : (
              <div className="cd-ctas">
                <button type="button" onClick={onWatch} className="mt-btn mt-btn--l mt-btn--block">Start watching</button>
              </div>
            )}
          </>
        ) : (
          <>
            <CoursePrice course={course} className="sd-price-value" />
            <div className="cd-ctas">
              <button type="button" onClick={onEnroll} className="mt-btn mt-btn--l mt-btn--block">
                {free ? 'Get it free' : 'Enroll now'}
              </button>
              {previewLesson && !end && (
                <button type="button" onClick={onPreview} className="mt-btn mt-btn--secondary mt-btn--l mt-btn--block">
                  Watch the free preview
                </button>
              )}
            </div>
            {!end && <p className="sd-policy-note">By enrolling, you agree to our <Link to="/terms">Guest Policies</Link>.</p>}
          </>
        )}
    </>
  );

  return (
    <div className={`sd-booking-card cd-card${end ? ' cd-card--end' : ''}`}>
      <div
        ref={imgWrapRef}
        aria-hidden={compact || undefined}
        className="sd-booking-thumb-collapse"
        style={{
          maxHeight: compact ? 0 : (imgH || 240),
          opacity: compact ? 0 : 1,
          transform: compact ? 'translateY(-10px) scale(0.97)' : 'none',
          transition: motionOK
            ? 'max-height 460ms cubic-bezier(0.22,1,0.36,1), opacity 300ms ease, transform 460ms cubic-bezier(0.22,1,0.36,1)'
            : 'none',
        }}
      >
        <div className="sd-booking-thumb">
          {course.thumbnail_url
            ? <img src={course.thumbnail_url} alt={`${course.title} cover`} className="sd-booking-thumb-img" />
            : <div className="cd-cover-ph" />}
          <div className="sd-booking-thumb-pills">
            <span className="sd-thumb-duration-pill">
              {online ? <FolderOpen size={13} aria-hidden="true" /> : <ListVideo size={13} aria-hidden="true" />}
              <span>{parts}</span>
            </span>
            {end && (
              <span className="sd-thumb-duration-pill" aria-label="Rated 0.0 out of 5, no ratings yet">
                <Star size={13} aria-hidden="true" /><span>0.0/5</span>
              </span>
            )}
          </div>
          {previewLesson && !owned && (
            <button type="button" className="cd-preview" onClick={onPreview} tabIndex={compact ? -1 : undefined}>
              <span className="cd-preview-disc"><Play size={24} fill="currentColor" aria-hidden="true" /></span>
              <span className="cd-preview-label">Preview this course</span>
            </button>
          )}
        </div>
      </div>

      <div className="sd-booking-body">
        {end && <h2 className="cd-end-title">{course.title}</h2>}
        {end && endMeta}
        {!end && buy}

        <ul className="sd-trust-list">
          {TRUST[online ? 'online' : 'watch'].map((t) => (
            <li key={t}><span className="sd-trust-ico"><Check size={16} aria-hidden="true" /></span><span>{t}</span></li>
          ))}
        </ul>
      </div>

      {end && <div className="sd-booking-body cd-end-buy">{buy}</div>}

      {!end && <div className="cd-card-foot">
        <button type="button" className="cd-iconbtn" aria-label="Copy link" onClick={() => copyLink(shareUrl)}>
          <Link2 size={18} aria-hidden="true" />
        </button>
        <button type="button" className="cd-iconbtn" aria-label="Share" onClick={() => shareLink(shareUrl, course.title)}>
          <Share2 size={18} aria-hidden="true" />
        </button>
      </div>}
    </div>
  );
}

// Mobile bottom bar (< lg): the shared StickyBuyBar. Mirrors the card's own CTA —
// price + Enroll for a visitor; Start watching / Open the course folder once owned —
// and is hidden by the page while that CTA is on screen.
export function CourseMobileBar({ course, hidden, onEnroll, content = null, online = false, onWatch }) {
  const free = !(Number(course.price) > 0);
  const tab = hidden ? -1 : undefined;
  if (content) {
    const access = safeUrl(content.access_url);
    if (online && !access) return null; // the card has no button either, only a note
    return (
      <StickyBuyBar figure="You own this" hidden={hidden} label="Your course">
        {online ? (
          <a href={access} target="_blank" rel="noopener noreferrer" tabIndex={tab} className="mt-btn">Open the course folder</a>
        ) : (
          <button type="button" onClick={onWatch} tabIndex={tab} className="mt-btn">Start watching</button>
        )}
      </StickyBuyBar>
    );
  }
  return (
    <StickyBuyBar figure={priceLabel(course.price)} note="Pay once, rewatch any time" hidden={hidden}>
      <button type="button" onClick={onEnroll} tabIndex={tab} className="mt-btn">
        {free ? 'Get it free' : 'Enroll now'}
      </button>
    </StickyBuyBar>
  );
}
