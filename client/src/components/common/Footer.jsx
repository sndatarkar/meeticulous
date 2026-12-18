import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, ArrowUpRight, ChevronDown } from 'lucide-react';
import OperatorCredit from './OperatorCredit';
import DoodleWordmark from './footer/DoodleWordmark';
import { openConsentSettings } from './ConsentBanner';
import './footer/footerStrips.css';

const EMAIL = 'team@meeticulous.com';

// Design-system assets (design-system/assets, served from /brand/ds).
const DS = '/brand/ds';
const ROUTE_START = '/become-a-host';

// Faint square grid (white lines ~5%) — same 40px graph-paper tile as the
// homepage hero, so the page opens and closes on the same motif; a radial mask
// fades it toward the edges. Inline SVG: no request, no layout cost.
// (Was a hexagon honeycomb.)
const GRID_TILE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40' viewBox='0 0 40 40'%3E%3Cpath d='M40 0V40H0' fill='none' stroke='%23FFFFFF' stroke-opacity='0.05' stroke-width='1'/%3E%3C/svg%3E";
const GRID_FADE = 'radial-gradient(ellipse 80% 75% at 50% 40%, #000 35%, transparent 100%)';

// Site footer link map (footer redesign, founder-approved 2026-12-18). The
// footer is the site map: every public page that no menu reaches lives here, so
// the navbar can shrink later. Every href is a real route in App.jsx.
// One job per column, at most 10 links each (founder rule):
//   Features — what the product does · For hosts — evaluate and sign up ·
//   Explore — find and book (guests) · Resources — learn and join in ·
//   Company — who we are · Help & contact — get a person · Legal.
// `badge` is used sparingly, only where the founder asked for one.
// /compare and /solutions are hubs that carry crawlable links to every
// /compare/* and /for/* page — keep both linked.
const COLUMNS = [
  {
    title: 'Features',
    links: [
      { t: 'Online scheduling', href: '/features/online-scheduling' },
      { t: 'Booking pages', href: '/features/booking-pages' },
      { t: 'Payments', href: '/features/payments' },
      { t: 'Reminders', href: '/features/notifications' },
      { t: 'Google Calendar', href: '/features/google-calendar' },
      { t: 'Availability', href: '/features/availability' },
      { t: 'Client management', href: '/features/client-management' },
      { t: 'Reviews & ratings', href: '/features/reviews' },
      { t: 'Analytics', href: '/features/analytics' },
      { t: 'Digital products', href: '/features/digital-products' },
    ],
  },
  {
    title: 'For hosts',
    links: [
      { t: 'Become a host', href: '/become-a-host' },
      { t: 'Log in', href: '/login' },
      { t: 'Pricing', href: '/pricing' },
      { t: 'How it works', href: '/how-it-works' },
      { t: 'Industries', href: '/solutions' },
      { t: 'Enterprise', href: '/enterprise' },
      { t: 'Templates', href: '/templates' },
      { t: 'Compare tools', href: '/compare' },
      { t: 'Booking software guide', href: '/appointment-booking-software' },
    ],
  },
  {
    title: 'Explore',
    links: [
      { t: 'Everything', href: '/explore' },
      { t: 'Services', href: '/explore/services' },
      { t: 'Hosts', href: '/explore/hosts' },
      { t: 'By profession', href: '/services' },
      { t: 'Courses', href: '/explore/courses', badge: 'New' },
      { t: 'Products', href: '/explore/products', badge: 'New' },
      { t: 'Curated lists', href: '/lists' },
      { t: 'Leaderboard', href: '/leaderboard' },
      { t: 'Host badges', href: '/badges' },
    ],
  },
  {
    title: 'Resources',
    links: [
      { t: 'Community', href: '/community' },
      { t: 'Blog', href: '/blog' },
      { t: 'Tools', href: '/tools' },
      { t: 'Guides & docs', href: '/help/docs' },
      { t: 'Glossary', href: '/glossary' },
      { t: "What's new", href: '/changelog' },
    ],
  },
  {
    title: 'Company',
    links: [
      { t: 'About', href: '/about' },
      { t: 'Our agents', href: '/agents' },
      { t: 'Careers', href: '/careers', badge: 'Hiring' },
      { t: 'Press', href: '/press' },
      { t: 'Wall of love', href: '/wall-of-love' },
      { t: 'Inaugurators', href: '/inaugurators' },
      { t: 'Moments', href: '/moments' },
      { t: 'Meeticulous in numbers', href: '/stats' },
    ],
  },
  {
    // Links first, then the contact block (ContactBlock).
    title: 'Help & contact',
    contact: true,
    links: [
      { t: 'Help Center', href: '/help' },
      { t: 'Support', href: '/support' },
      { t: 'Report a bug', href: '/report-a-bug' },
      { t: 'Contact us', href: '/contact' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { t: 'Terms', href: '/terms' },
      { t: 'Privacy', href: '/privacy' },
      { t: 'Refund', href: '/refund' },
      { t: 'Guest Booking Terms', href: '/guest-terms' },
      { t: 'Host Agreement', href: '/host-agreement' },
      { t: 'Host Fee Schedule', href: '/host-fees' },
      { t: 'Cookie settings', onClick: openConsentSettings },
    ],
  },
];

// The minimal footer shows the legal links as one row.
const LEGAL = COLUMNS.find((c) => c.title === 'Legal').links.filter((l) => l.href);

// Brand-icon paths (simple-icons, 24x24, fill=currentColor). Email uses a heroicons envelope glyph.
// href: null = account not created yet; the icon stays hidden until a URL is set.
// Brand accounts (founder, 2026-12-18).
const SOCIALS = [
  { name: 'Instagram', color: '#F56285', href: 'https://www.instagram.com/meeticulousapp/',
    d: 'M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z' },
  { name: 'X', color: '#FFFFFF', href: 'https://x.com/meeticulous',
    d: 'M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z' },
  { name: 'LinkedIn', color: '#4FA3F0', href: 'https://www.linkedin.com/company/meeticulous/',
    d: 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z' },
  { name: 'Facebook', color: '#4A90F5', href: 'https://www.facebook.com/meeticulousapp',
    d: 'M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z' },
  { name: 'WhatsApp', color: '#25D366', href: 'https://wa.me/15559708785?text=Namaste%2C%20I%20want%20to%20talk%20about%20Meeticulous',
    d: 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.149-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.885-9.885 9.885M20.52 3.449C18.24 1.245 15.24 0 12.045 0 5.463 0 .104 5.334.101 11.892c0 2.096.549 4.142 1.595 5.945L0 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.582 0 11.940-5.334 11.943-11.893a11.821 11.821 0 00-3.416-8.452z' },
  { name: 'Email', color: '#FF9FB0', href: `mailto:${EMAIL}`,
    d: 'M1.5 8.67v8.58a3 3 0 003 3h15a3 3 0 003-3V8.67l-8.928 5.493a3 3 0 01-3.144 0L1.5 8.67Zm21-1.94V6.75a3 3 0 00-3-3h-15a3 3 0 00-3 3v-.02l9.714 5.977a1.5 1.5 0 001.572 0L22.5 6.73Z' },
];

// Internal route -> <Link>; section anchor / mailto / http -> <a>.
function FLink({ href, className, children }) {
  const isInternal = href.startsWith('/') && !href.startsWith('/#');
  if (isInternal) return <Link to={href} className={className}>{children}</Link>;
  const ext = href.startsWith('http');
  return (
    <a href={href} className={className} {...(ext ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
      {children}
    </a>
  );
}

const scrollTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

// Links: coral hover + an underline that slides in from the left.
const LINK =
  'relative text-sm text-white/85 transition-colors hover:text-secondary hover:no-underline after:absolute after:-bottom-0.5 after:left-0 after:h-px after:w-full after:origin-left after:scale-x-0 after:bg-secondary after:transition-transform after:duration-300 hover:after:scale-x-100 motion-reduce:after:transition-none';
// Column links run one size smaller than body so six columns sit on one row.
const COL_LINK = LINK.replace('text-sm ', 'text-sm lg:text-[13.5px] ');
const BADGE = 'ml-1.5 inline-block rounded-full bg-pink px-2 py-px align-[2px] text-[10px] font-semibold leading-4 text-maroon-dark';

// Contact block at the foot of the "Help & contact" column (founder
// 2026-12-18): a person to write to, where we are, and how payments are
// handled. Address = the operating address used in email footers (registered
// office 440030 belongs on invoices only).
const WHATSAPP = () => SOCIALS.find((s) => s.name === 'WhatsApp').href;
const ADDRESS = ['Eureka Coworking, 2nd Floor,', 'Mate Square, Nagpur 440022,', 'Maharashtra, India'];

const ContactBlock = () => (
  <div className="mt-4 space-y-3 border-t border-white/10 pt-4">
    <ul className="space-y-2">
      <li><a href={`mailto:${EMAIL}`} className={COL_LINK}>{EMAIL}</a></li>
      <li>
        <a href={WHATSAPP()} target="_blank" rel="noopener noreferrer" className={COL_LINK}>WhatsApp us →</a>
      </li>
    </ul>
    <address className="text-sm not-italic leading-snug text-blush lg:text-[13.5px]">
      {ADDRESS.map((l) => <span key={l} className="block">{l}</span>)}
    </address>
    <p className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-blush/30 px-2.5 py-1 text-[11px] text-blush">
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-pink" />
      Payments secured by Razorpay
    </p>
  </div>
);

// Column heading: small pink overline on tablet + desktop; a 44px tap-to-open
// row on phones (one column open at a time).
function ColumnHeading({ title, isOpen, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={isOpen}
      className="flex min-h-[44px] w-full items-center justify-between text-left text-xs font-semibold uppercase tracking-[0.08em] text-pink sm:pointer-events-none sm:min-h-0 sm:cursor-default"
    >
      {title}
      <ChevronDown size={16} className={`transition-transform sm:hidden ${isOpen ? 'rotate-180' : ''}`} />
    </button>
  );
}

// The full footer shows these four, centred in the bottom bar (founder 2026-12-18).
const BAR_SOCIALS = ['LinkedIn', 'Facebook', 'Instagram', 'X'];

const Socials = ({ only, strong = false }) => (
  <div className="flex flex-wrap gap-2">
    {(only ? only.map((n) => SOCIALS.find((s) => s.name === n)) : SOCIALS).filter((s) => s?.href).map((s) => {
      const ext = s.href.startsWith('http');
      return (
        <a key={s.name} href={s.href} aria-label={s.name} {...(ext ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          style={{ '--brand': s.color }}
          className={`flex items-center justify-center rounded-[16px] border transition-colors hover:border-[var(--brand)] hover:text-[var(--brand)] hover:no-underline ${strong ? 'h-9 w-9 border-white/30 text-white/85' : 'h-8 w-8 border-white/15 text-white/55'}`}>
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
            <path d={s.d} />
          </svg>
        </a>
      );
    })}
  </div>
);

export default function Footer({ variant = 'full', showSignupCta = true }) {
  const year = new Date().getFullYear();
  const minimal = variant === 'minimal';
  const [open, setOpen] = useState(null); // phone accordion: one open column at a time

  return (
    <footer className={`relative overflow-hidden bg-maroon-dark px-5 pt-7 text-white sm:px-8 sm:pt-9 lg:pt-10 ${minimal ? 'pb-4' : 'pb-0'}`}>
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: `url("${GRID_TILE}")`, backgroundSize: '40px 40px', backgroundPosition: 'center top', maskImage: GRID_FADE, WebkitMaskImage: GRID_FADE }} />

      {/* Closing CTA — an oversized maroon strip across the top of the footer
          (bleeds past the footer's side + top padding). The whole strip is one
          link to sign-up; the last thing people see is the next step. */}
      {!minimal && showSignupCta && (
        <Link
          to={ROUTE_START}
          className="group relative z-[1] -mx-5 -mt-7 mb-9 block bg-maroon px-5 text-cream hover:text-cream hover:no-underline sm:-mx-8 sm:-mt-9 sm:mb-11 sm:px-8 lg:-mt-10"
        >
          <span className="mx-auto flex max-w-6xl items-center justify-center gap-4 py-8 sm:gap-6 sm:py-12 lg:gap-10 lg:py-16">
            <span className="whitespace-nowrap font-display text-[clamp(1.25rem,7.4vw,7.75rem)] font-extrabold leading-[0.95] tracking-[-0.045em]">
              Get started for free
            </span>
            <span
              aria-hidden="true"
              className="flex h-[clamp(3rem,7vw,7.25rem)] w-[clamp(3rem,7vw,7.25rem)] flex-shrink-0 items-center justify-center rounded-full border-[3px] border-current transition-[transform,background-color,color,border-color] duration-500 ease-[cubic-bezier(.2,.8,.2,1)] group-hover:rotate-45 group-hover:border-white group-hover:bg-white group-hover:text-maroon lg:border-[6px]"
            >
              <ArrowUpRight className="h-1/2 w-1/2" strokeWidth={2.4} />
            </span>
          </span>
        </Link>
      )}

      <div className={`relative mx-auto ${minimal ? 'max-w-6xl' : 'max-w-[86rem]'}`}>
        {minimal ? (
          /* Booking / profile pages: brand + a compact legal bar only */
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            <button type="button" onClick={scrollTop} className="text-left">
              <img src={`${DS}/01-logo/wordmark/mt-wordmark-inverse.svg`} alt="Meeticulous" width={150} height={24} className="h-6 w-auto" />
            </button>
            <nav aria-label="Legal" className="flex flex-wrap gap-x-5 gap-y-2 sm:max-w-xl sm:justify-end">
              {LEGAL.map((l) => (
                <FLink key={l.t} href={l.href} className={LINK}>
                  {l.t}
                </FLink>
              ))}
            </nav>
          </div>
        ) : (
          /* No logo column (founder 2026-12-18): the chalk wordmark at the bottom
             signs the footer. Seven columns on desktop; Help & contact is a
             little wider for the address. */
          <div className="grid sm:grid-cols-4 sm:gap-x-8 sm:gap-y-10 lg:grid-cols-[repeat(5,minmax(0,1fr))_minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-7">

            {COLUMNS.map((col) => {
              const isOpen = open === col.title;
              return (
                <nav key={col.title} aria-label={col.title} className={`border-t border-white/10 sm:border-0 ${col.contact ? 'sm:col-span-2 lg:col-span-1' : ''}`}>
                  <ColumnHeading title={col.title} isOpen={isOpen} onToggle={() => setOpen((o) => (o === col.title ? null : col.title))} />
                  <div className={`pb-3 sm:mt-4 sm:pb-0 ${isOpen ? 'block' : 'hidden'} sm:block`}>
                  <ul className="space-y-2">
                    {col.links.map((l) => (
                      <li key={l.t}>
                        {l.href ? (
                          <FLink href={l.href} className={COL_LINK}>
                            {l.t}
                          </FLink>
                        ) : (
                          <button type="button" onClick={l.onClick} className={`${COL_LINK} text-left leading-[inherit] min-h-0`}>
                            {l.t}
                          </button>
                        )}
                        {l.badge && <span className={BADGE}>{l.badge}</span>}
                      </li>
                    ))}
                  </ul>
                  {col.contact && <ContactBlock />}
                  </div>
                </nav>
              );
            })}
          </div>
        )}

        {minimal ? (
          /* Minimal (booking/profile): the quiet faint wordmark, so nothing
             competes with the booking flow. */
          <p
            aria-hidden
            className="pointer-events-none mt-3 select-none text-center font-display text-[clamp(2.75rem,10vw,7.5rem)] font-extrabold leading-[0.85] tracking-tight text-white/[0.05]"
          >
            Meeticulous
          </p>
        ) : (
          /* Full footer bar: © in the left corner, socials in the middle, the
             operator credit in the right corner. Back to top on phone/tablet only. */
          <div className="mt-8 flex flex-col gap-3 border-t border-white/10 pt-4 text-xs text-white/70 sm:mt-10 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:items-center lg:gap-6">
            <div className="lg:order-2">
              <Socials only={BAR_SOCIALS} strong />
            </div>
            <span className="lg:order-1">© {year} Meeticulous. All rights reserved.</span>
            {/* Visible site-wide: part of the Google OAuth verification checklist. */}
            <span className="lg:order-3 lg:text-right">
              <OperatorCredit />
            </span>
            <BackToTop className="lg:hidden" />
          </div>
        )}

        {minimal && (
          /* Bottom row, under the wordmark: © left · operator credit · back to top */
          <div className="mt-3 flex flex-col gap-1.5 border-t border-white/10 pt-4 text-xs text-white/70 sm:mt-4 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
            <BottomLine year={year} />
          </div>
        )}
      </div>

      {/* Brand signature: the chalk "Meeticulous" with the doodle crew on it,
          set large and cut by the footer's bottom edge. */}
      {!minimal && (
        <div className="ft-name -mx-5 mt-6 sm:-mx-8 sm:mt-8">
          <DoodleWordmark />
        </div>
      )}
    </footer>
  );
}

// Minimal footer's bottom row: © · operator credit (visible site-wide: part of
// the Google OAuth verification checklist, the homepage must identify the
// operator) · back to top.
function BottomLine({ year }) {
  return (
    <>
      <span>© {year} Meeticulous. All rights reserved.</span>
      <OperatorCredit />
      <BackToTop />
    </>
  );
}

function BackToTop({ className = '' }) {
  return (
    <button
      type="button"
      onClick={scrollTop}
      className={`inline-flex w-fit items-center gap-1.5 text-white/70 transition-colors hover:text-white ${className}`}
    >
      Back to top <ArrowUp size={14} />
    </button>
  );
}
