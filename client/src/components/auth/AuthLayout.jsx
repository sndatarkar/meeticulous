import { Link } from 'react-router-dom';
import { MtCal, MtClock, MtDoc, MtLayers, MtMeet } from '../profile/ProfileIcons';
import '../../styles/auth.css';

// The frame every sign-in page shares: login (both doors), host signup, password reset.
// Desktop: a feature card on the maroon slot pattern, the form beside it. Phone and tablet: a small
// maroon scene, the form on a sheet the mascot stands on, then the features as icon + two words.
// Spec: docs/superpowers/specs/2026-12-26-auth-pages-redesign-design.md

// Three icons the shared set doesn't have, in the same grammar (2.1 round stroke, one pink dot).
const Glyph = ({ size = 24, dot, children }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="var(--mt-maroon)" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
    <circle cx={dot[0]} cy={dot[1]} r="2.1" fill="var(--mt-pink)" stroke="none" />
  </svg>
);
const LinkIcon = (p) => (
  <Glyph {...p} dot={[19, 19]}>
    <path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2" />
    <path d="M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2" />
  </Glyph>
);
const RupeeIcon = (p) => (
  <Glyph {...p} dot={[19, 5.4]}>
    <circle cx="12" cy="12" r="9" />
    <path d="M9 7.8h6M9 10.8h6M9 7.8h1.8a3 3 0 0 1 0 6H9l4.2 3.4" />
  </Glyph>
);
const BellIcon = (p) => (
  <Glyph {...p} dot={[17.6, 5.4]}>
    <path d="M6 9.5a6 6 0 0 1 12 0c0 5 2 6 2 7H4c0-1 2-2 2-7Z" />
    <path d="M10 20a2.2 2.2 0 0 0 4 0" />
  </Glyph>
);

// Every line here is a product promise: check it against the product before changing it.
// Each row: icon, title and line (desktop), then the phone label: two words, one line (founder, 2026-12-26).
// "Pick a new time if your host allows it": guests can only reschedule themselves with Pro hosts.
const SIDES = {
  host: {
    mascot: '/brand/mascots/01-ankur-welcome-wave.svg',
    headline: <>Whatever <br className="auth-br" />you’re great at,<br /><span>get booked for it.</span></>,
    features: [
      [LinkIcon, 'Your own booking page', 'One link with your services, prices and open times. Clients pick a slot themselves.', 'Booking page'],
      [RupeeIcon, 'Paid before the session', 'Clients pay by UPI, card or netbanking. A paid slot is confirmed after the payment goes through.', 'Paid upfront'],
      [MtMeet, 'Calendar and Meet links', 'Google Calendar sync, and a Google Meet link for online sessions.', 'Calendar sync'],
      [BellIcon, 'Reminders we send for you', '24 hours and 1 hour before, to you and your client.', 'Auto reminders'],
    ],
  },
  guest: {
    mascot: '/brand/mascots/10-pal-booked-slot.svg',
    headline: <>Your bookings,<br /><span>in one place.</span></>,
    features: [
      [MtCal, 'Upcoming sessions', 'The time, the host and the join link for each one.', 'Your sessions'],
      [MtClock, 'Change or cancel', 'Cancel from the booking page. Pick a new time if your host allows it.', 'Cancel online'],
      [MtLayers, 'Courses, files and memberships', 'Everything you’ve bought, in your library.', 'Your library'],
      [MtDoc, 'Invoices', 'Download the invoice for a paid booking.', 'GST invoices'],
    ],
  },
};

export default function AuthLayout({ side = 'host', features = true, children }) {
  const { mascot, headline, features: list } = SIDES[side];
  return (
    <div className="auth">
      <aside className="auth-side">
        <div className="auth-card">
          <Link to="/" aria-label="Meeticulous — home" className="auth-word">
            <img src="/brand/ds/01-logo/wordmark/mt-wordmark-inverse.svg" alt="" width="138" height="22" />
          </Link>
          {/* key: the scene moves in again when the side changes */}
          <div className="auth-scene" key={side}>
            <p className="auth-headline">{headline}</p>
            <img src={mascot} alt="" width="124" height="114" className="auth-mascot" />
          </div>
          <ul className="auth-features">
            {list.map(([Icon, title, body]) => (
              <li key={title}>
                <span className="auth-ico"><Icon size={24} /></span>
                <div><p className="auth-features__title">{title}</p><p>{body}</p></div>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <div className="auth-main">
        <div className="auth-col">
          <Link to="/" aria-label="Meeticulous — home" className="auth-ee">
            <img src="/brand/ee-rounded-primary.svg" alt="" width="48" height="48" />
          </Link>
          {children}
          {features && (
            <ul className="auth-mini">
              {list.map(([Icon, , , label]) => <li key={label}><Icon size={22} />{label}</li>)}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
