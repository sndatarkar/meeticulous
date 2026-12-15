import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { MtArrowRight } from './ProfileIcons';

const ANKUR_IMG = '/about/mascot-ankur.png';
const TOP_ROOM = 120; // header (~64px) + the 42px pill + a gap
const WORDMARK_IMG = '/brand/ds/01-logo/wordmark/mt-wordmark-full-color.svg';

/**
 * Floating bottom-right macOS-inspired Ankur dock.
 * - Hidden when host.show_branding === false (Pro white-label) or inside ?preview=1.
 * - Resting: compact 42px circular Ankur icon.
 * - Desktop hover: smoothly widens horizontally into a pill ("Want a page like this?").
 * - Click: opens clean macOS claim-your-page modal (zero extra chips/utility links).
 * - Dynamically clamps above the footer so it never overlaps the footer CTA, and
 *   steps aside once the footer leaves no room (it used to land on the header).
 * - Hides while a field elsewhere on the page has focus (`.mt-hide-while-typing`),
 *   so it never sits on an input the guest is filling in.
 */
export default function AnkurDock({ firstName, username, showBranding = true, isPreview = false }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [handle, setHandle] = useState('');
  const [bottomPx, setBottomPx] = useState(null);
  const dockRef = useRef(null);

  const visible = showBranding !== false && !isPreview;

  useEffect(() => {
    if (!visible) return undefined;
    const syncDockAboveFooter = () => {
      // The site <Footer/> is the LAST <footer> in the page; testimonial cards
      // also render <footer> elements, so querySelector (first match) is wrong.
      const footers = document.querySelectorAll('.host-profile footer');
      const footer = footers[footers.length - 1];
      const isMobile = window.innerWidth < 1024;
      const baseBottom = isMobile ? 74 : 20;
      if (!footer) {
        setBottomPx(baseBottom);
        return;
      }
      const footerTop = footer.getBoundingClientRect().top;
      const overlap = Math.max(0, window.innerHeight - footerTop);
      setBottomPx(baseBottom + overlap);
    };

    const raf = requestAnimationFrame(syncDockAboveFooter);
    window.addEventListener('scroll', syncDockAboveFooter, { passive: true });
    window.addEventListener('resize', syncDockAboveFooter, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', syncDockAboveFooter);
      window.removeEventListener('resize', syncDockAboveFooter);
    };
  }, [visible]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (!visible) return null;

  const cleanHandle = handle.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '');

  const onClaim = (e) => {
    e.preventDefault();
    const qs = new URLSearchParams();
    if (username) qs.set('ref', username);
    if (cleanHandle) qs.set('slug', cleanHandle);
    const query = qs.toString();
    navigate(`/become-a-host${query ? `?${query}` : ''}`);
  };

  const noRoom = !open && bottomPx != null && bottomPx > window.innerHeight - TOP_ROOM;

  return (
    <div
      ref={dockRef}
      className="hp-mac-dock mt-hide-while-typing"
      style={bottomPx != null ? { bottom: `${bottomPx}px`, visibility: noRoom ? 'hidden' : undefined } : undefined}
    >
      {open && (
        <section
          className="hp-mac-window"
          role="dialog"
          aria-label="Start your own Meeticulous page"
        >
          <div className="hp-mac-titlebar">
            <img
              src={WORDMARK_IMG}
              alt="Meeticulous"
              style={{ height: 15, width: 'auto' }}
            />
            <button
              type="button"
              className="hp-mac-close"
              aria-label="Close"
              onClick={() => setOpen(false)}
            >
              <X size={13} strokeWidth={2.3} />
            </button>
          </div>

          <div className="hp-mac-body">
            <div className="hp-mac-chat-bubble">
              <span className="hp-mac-icon-ring" style={{ width: 34, height: 34 }}>
                <img src={ANKUR_IMG} alt="Ankur" style={{ width: 26, height: 26 }} />
              </span>
              <div className="hp-mac-bubble-text">
                <div
                  className="font-display font-extrabold leading-tight"
                  style={{ fontSize: 15.5, color: 'var(--mt-ink)' }}
                >
                  Liked {firstName || 'this'}’s page?
                  <br />
                  <span className="hp-serif-beat" style={{ color: 'var(--mt-maroon)' }}>
                    Start yours in minutes.
                  </span>
                </div>
                <p
                  className="m-0 mt-1.5 leading-snug"
                  style={{ fontSize: 12.5, color: 'var(--neutral-600)' }}
                >
                  Claim your link for bookings, guides &amp; courses — free to start.
                </p>
              </div>
            </div>

            <form onSubmit={onClaim}>
              <div className="hp-handle-claim-box">
                <span className="hp-handle-prefix">meeticulous.com/</span>
                <input
                  type="text"
                  placeholder="yourname"
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  aria-label="Claim your username"
                />
              </div>
              <button type="submit" className="hp-handle-claim-btn">
                <span>
                  {cleanHandle ? `Claim /${cleanHandle} — Free` : 'Start your page — Free'}
                </span>
                <MtArrowRight size={15} />
              </button>
            </form>
          </div>

          <div className="hp-mac-foot">
            <span>Built on Meeticulous</span>
            <Link to="/login-as-vendor" className="hp-mac-signin">
              Already a host? Sign in
            </Link>
          </div>
        </section>
      )}

      <button
        type="button"
        className={`hp-mac-pill ${open ? 'is-open' : ''}`}
        aria-expanded={open}
        aria-label="Start your own page on Meeticulous"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="hp-mac-icon-ring">
          <img src={ANKUR_IMG} alt="Ankur" />
          <span className="hp-mac-dot" aria-hidden="true" />
        </span>
        <span className="hp-mac-pill-label">
          <span className="hp-mac-pill-title">Want a page like this?</span>
          <span className="hp-mac-pill-sub">Start yours — Free</span>
        </span>
      </button>
    </div>
  );
}
