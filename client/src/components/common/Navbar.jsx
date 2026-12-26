import { backdropAt } from '../../utils/navBackdrop';
import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import DashboardAccount from './DashboardAccount';
import { createPortal } from 'react-dom';
import { EditorialMenuIcon } from './NavbarEditorialIcons';
import './exploreNavbarLogo.css';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import useAppearance from '../../hooks/useAppearance';
import useSwipeClose from '../../hooks/useSwipeClose';
import useLiveNotifications from '../../hooks/useLiveNotifications';
import { OPEN_TYPES, TYPES } from '../../config/exploreTypes';
import { isHost, routeRole } from '../../utils/roleRoutes';
import { getNotifications, markAllNotificationsRead, markNotificationRead, getGuestBookings } from '../../services/api';
import { getPlanBorderLabel, normalizePlan, GIFTED_PRO_LABEL } from '../../utils/themeUtils';
import {
  Tag,
  CalendarCheck, MessageCircle, Bookmark, BarChart2,
  Briefcase, Bell, X, Menu, ChevronDown, ChevronRight,
  Search, Settings, LogOut, TrendingUp,
  Clock, Wallet, LayoutDashboard, ExternalLink,
  Gift, Star, Info, Cpu, HeartPulse,
  Sparkles, Mail, Award, Layers, Headset,
  BookOpen,
  Users, Scale, Scissors, Heart, HelpCircle,
  // "Who it's for" profession-menu icons
  Calculator, Compass, Smile, Sun, Baby, Ear, Eye,
  Stethoscope, Activity, Apple, Flower2, Target, PawPrint,
  // Venues & Experiences + Creators column icons
  Trophy, Car, Presentation, Building2, Camera, Plus,
  Video, GraduationCap, Music, Languages, Laptop, Crown,
} from 'lucide-react';

// ── Nav item configs (config-driven, no hardcoded HTML) ──────────────────────

// ── Mega-menu configs (Calendly/Cal.com-style: grouped columns, icon + subtext) ─
// Hardcoded (not derived from featureData) to keep the marketing data out of the
// site-wide nav bundle. Every href points at a route that renders — dead nav
// links are soft-404s, and the mega-nav is now the site-wide crawl anchor (the
// footer went minimal), so these lists ARE the internal-linking surface.

// `tone` pins each tile's colour to that feature page's own accent (featureData
// accent → nearest TILE_MAP tone) so the mega-menu matches the page it opens.
const PRODUCT_MENU = [
  { header: 'Products', items: [
    { label: 'Online scheduling', href: '/features/online-scheduling', desc: 'Clients pick a time — no back-and-forth',   icon: CalendarCheck,    tone: 'blue' },
    { label: 'Booking pages',     href: '/features/booking-pages',     desc: 'A clean public page for every service',     icon: LayoutDashboard,  tone: 'orange' },
    { label: 'Payments',          href: '/features/payments',          desc: 'Get paid up front and kill no-shows',       icon: Wallet,           tone: 'emerald' },
    { label: 'Client management', href: '/features/client-management', desc: 'Clients, bookings and notes in one place',  icon: Users,            tone: 'orange' },
    { label: 'Digital products',  href: '/features/digital-products',  desc: 'Sell guides & templates, no live call',     icon: Layers,           tone: 'blue' },
    { label: 'Video courses',     href: '/features/courses',           desc: 'Sell video lessons with free previews',     icon: GraduationCap,    tone: 'violet' },
    { label: 'Memberships',       href: '/features/memberships',       desc: 'Free and paid tiers that renew themselves', icon: Crown,            tone: 'pink' },
  ] },
  { header: 'Platform', items: [
    { label: 'Google Calendar',   href: '/features/google-calendar',   desc: 'Busy times blocked, bookings added',         icon: CalendarCheck,    tone: 'pink' },
    { label: 'Notifications',     href: '/features/notifications',     desc: 'Automatic WhatsApp + email reminders',      icon: Bell,             tone: 'amber' },
    { label: 'Availability',      href: '/features/availability',      desc: 'Buffers, limits and hours that fit you',    icon: Clock,            tone: 'violet' },
    { label: 'Reviews & ratings', href: '/features/reviews',           desc: 'Collect reviews that win more bookings',    icon: Star,             tone: 'pink' },
    { label: 'Analytics',         href: '/features/analytics',         desc: 'See earnings, bookings and repeat clients', icon: TrendingUp,       tone: 'orange' },
    { label: 'Explore',           href: '/explore',                    desc: 'Get discovered in the marketplace',         icon: Search,           tone: 'teal' },
  ] },
];

// "Who it's for" — profession mega-menu, 3 columns. A link points at a real
// /for/<slug> ONLY when that page exists on this branch (professionLandingV2Data
// or a bespoke route) — an unknown /for/<slug> hard-404s (ProfessionLanding).
// Every profession without its own page yet points at a filtered /explore?q=
// (a real, no-404 page; noindex, so interim only). When a /for/ page ships,
// swap that one href to /for/<slug> — see the `// →` note on each interim link.
// tone omitted on purpose: MegaMenu auto-rotates the tile colour by index.
const WHOFOR_MENU = [
  { header: 'Professional Services', items: [
    { label: 'Chartered Accountants', href: '/for/chartered-accountants', desc: 'Book paid consults instantly', icon: Calculator, tone: 'blue' },
    { label: 'Architects',            href: '/for/architects',          desc: 'Win design clients faster',    icon: Compass, tone: 'amber' },
    { label: 'Astrologers',           href: '/for/astrologers',         desc: 'Fill your reading calendar',   icon: Sparkles, tone: 'violet' },
    { label: 'Business Consultants',  href: '/for/business-consultant', desc: 'Book advisory calls that pay', icon: Briefcase, tone: 'amber' },
    { label: 'Lawyers',               href: '/for/lawyers',             desc: 'Book paid legal consults',     icon: Scale, tone: 'red' },
    { label: 'Beauticians',           href: '/for/salon',               desc: 'Fill your chair all week',     icon: Scissors, tone: 'fuchsia' },
    { label: 'Agencies', href: '/for/agencies', desc: 'Book paid discovery calls', icon: Building2, tone: 'indigo' },
  ] },
  { header: 'Medical Specialists', items: [
    { label: 'Dentists',          href: '/for/dentists',             desc: 'Cut no-shows, fill chairs',   icon: Smile, tone: 'sky' },
    { label: 'Dermatologists',    href: '/for/dermatologists',       desc: 'Book skin consults 24/7',     icon: Sun, tone: 'cyan' },
    { label: 'Gynecologists',     href: '/for/gynecologists',        desc: 'Book visits around the clock',icon: HeartPulse, tone: 'emerald' },
    { label: 'Pediatricians',     href: '/for/pediatricians',        desc: 'Fill your clinic, skip calls',icon: Baby, tone: 'blue' },
    { label: 'ENT Specialists',   href: '/for/ent-specialists',      desc: 'Book consults, end phone tag',icon: Ear, tone: 'indigo' },
    { label: 'Ophthalmologists',  href: '/for/ophthalmologists',     desc: 'Book eye exams online',       icon: Eye, tone: 'sky' },
  ] },
  { header: 'Health & Wellness', items: [
    { label: 'General Physicians', href: '/for/doctors',              desc: 'Fill your clinic, cut no-shows', icon: Stethoscope, tone: 'blue' },
    { label: 'Physiotherapists',   href: '/for/physiotherapists',     desc: 'Get paid before sessions',       icon: Activity, tone: 'teal' },
    { label: 'Nutritionists',      href: '/for/nutritionists',        desc: 'Book diet consults that pay',    icon: Apple, tone: 'emerald' },
    { label: 'Spas',               href: '/for/spa',                  desc: 'Fill slots, kill no-shows',      icon: Flower2, tone: 'teal' },
    { label: 'Life Coaches',       href: '/for/life-coaches',         desc: 'Book paid coaching sessions',    icon: Target, tone: 'emerald' },
    { label: 'Veterinarians',      href: '/for/veterinarians',        desc: 'Book pet visits online',         icon: PawPrint, tone: 'teal' },
    { label: 'Therapists', href: '/for/therapists', desc: 'Book private sessions online', icon: MessageCircle, tone: 'blue' },
    { label: 'Fitness Trainers', href: '/for/fitness', desc: 'Get paid before the workout', icon: Activity, tone: 'emerald' },
    { label: 'Yoga Instructors', href: '/for/yoga-instructors', desc: 'Fill every class', icon: Flower2, tone: 'teal' },
  ] },
  { header: 'Creators', items: [
    { label: 'Coaches',          href: '/for/coaches',            desc: 'Book paid coaching sessions',    icon: Target, tone: 'emerald' },
    { label: 'Content Creators', href: '/for/content-creators',  desc: 'Monetise 1:1s & collabs',        icon: Video, tone: 'pink' },
    { label: 'Educators',        href: '/for/educators',         desc: 'Fill classes & demo calls',      icon: GraduationCap, tone: 'blue' },
    { label: 'Musicians',        href: '/for/musicians',         desc: 'Book lessons & gigs',            icon: Music, tone: 'violet' },
    { label: 'Language Teachers',href: '/for/language-teachers', desc: 'Fill your lesson calendar',      icon: Languages, tone: 'cyan' },
    { label: 'Freelancers',      href: '/for/freelancers',            desc: 'Book paid discovery calls',      icon: Laptop, tone: 'teal' },
    { label: 'Tutors', href: '/for/tutors', desc: 'Book demo classes and lessons', icon: BookOpen, tone: 'blue' },
    { label: 'Photographers', href: '/for/photographers', desc: 'Book shoots, paid upfront', icon: Camera, tone: 'fuchsia' },
  ] },
  { header: 'Venues & Experiences', items: [
    { label: 'Sports Arena',    href: '/for/sports-turf',             desc: 'Book courts & turf by the hour', icon: Trophy, tone: 'lime' },
    { label: 'Driving School',  href: '/for/driving-schools',    desc: 'Fill every lesson slot',         icon: Car, tone: 'amber' },
    { label: 'Conference Halls',href: '/for/conference-halls',   desc: 'Book your hall online',          icon: Presentation, tone: 'indigo' },
    { label: 'Coworking Space', href: '/for/coworking-spaces',         desc: 'Book desks & meeting rooms',     icon: Building2, tone: 'sky' },
    { label: 'Photo Studio',    href: '/for/photo-studios',      desc: 'Book studio time & shoots',      icon: Camera, tone: 'fuchsia' },
    { label: 'Event Planners', href: '/for/events', desc: 'Book paid consultations', icon: Gift, tone: 'pink' },
    { label: 'Coming More',     href: '/solutions',                   desc: 'More industries soon',           icon: Plus, tone: 'violet' },
  ] },
];

const RESOURCES_MENU = [
  { header: 'Get started', items: [
    { label: 'How it works',        href: '/how-it-works',        desc: 'The 3-minute setup',  icon: Sparkles },
    { label: 'Earnings calculator', href: '/earnings-calculator', desc: 'See what you keep',    icon: TrendingUp },
    { label: 'Message templates',   href: '/templates',           desc: 'Copy, edit and send', icon: MessageCircle },
    { label: 'Documentation',       href: '/help/docs',           desc: 'Guides & how-tos',    icon: BookOpen },
  ] },
  { header: 'Discover', items: [
    { label: 'Blog',         href: '/blog',         desc: 'Tips & playbooks',   icon: BookOpen },
    { label: 'Wall of Love', href: '/wall-of-love', desc: 'What hosts say',     icon: Heart },
    { label: 'About',        href: '/about',        desc: 'Our mission',        icon: Info },
    { label: 'Careers',      href: '/careers',      desc: 'Join the team',      icon: Award },
  ] },
  { header: 'Support', items: [
    { label: 'Help center', href: '/help',    desc: 'Articles & FAQs',   icon: HelpCircle },
    { label: 'FAQ',         href: '/#faq',    desc: 'Quick answers',     icon: MessageCircle },
    { label: 'Contact',     href: '/contact', desc: 'Talk to a human',   icon: Mail },
  ] },
];

const YOUTUBE = 'https://www.youtube.com/@Meeticulous';
const SOCIALS = [
  ['Instagram', 'https://www.instagram.com/meeticulousapp/'],
  ['LinkedIn', 'https://www.linkedin.com/company/meeticulous/'],
  ['Twitter', 'https://x.com/meeticulous'],
  ['Facebook', 'https://www.facebook.com/meeticulousapp'],
];

// Public navbar groups mirror the supplied prototype. Keep links on real routes.
export const PUBLIC_MENUS = {
  product: { width: 1080, columns: [
    { header: 'Sell', items: [
      { label: '1:1 Bookings', href: '/features/online-scheduling', icon: CalendarCheck },
      { label: 'Digital Products', href: '/features/digital-products' },
      { label: 'Courses', href: '/features/courses' },
      { label: 'Memberships', href: '/features/memberships' },
    ] },
    { header: 'Payments & Automation', items: [
      { label: 'UPI & Cards', href: '/features/payments', icon: Wallet },
      { label: 'WhatsApp Reminders', href: '/features/notifications', icon: MessageCircle },
      { label: 'Google Calendar', href: '/features/google-calendar', icon: CalendarCheck },
      { label: 'Availability Rules', href: '/features/availability', icon: Clock },
    ] },
    { header: 'Growth', items: [
      { label: 'Booking Pages', href: '/features/booking-pages', icon: LayoutDashboard },
      { label: 'Client CRM', href: '/features/client-management', icon: Users },
      { label: 'Reviews & Ratings', href: '/features/reviews', icon: Star },
      { label: 'Analytics', href: '/features/analytics', icon: TrendingUp },
    ] },
  ], featured: { label: 'See how your booking page works', href: '/how-it-works', illo: 'illo-product-booking-preview.svg' } },
  solutions: { width: 1120, columns: [
    { header: 'Healthcare & Clinics', items: [
      { label: 'Dentists', href: '/for/dentists', icon: Smile }, { label: 'Doctors', href: '/for/doctors', icon: Stethoscope },
      { label: 'Dermatologists', href: '/for/dermatologists', icon: Sun }, { label: 'Therapists', href: '/for/therapists', icon: MessageCircle },
      { label: 'All Healthcare', href: '/solutions', icon: HeartPulse },
    ] },
    { header: 'Advisory & Professional', items: [
      { label: 'Chartered Accountants', href: '/for/chartered-accountants', icon: Calculator }, { label: 'Lawyers', href: '/for/lawyers', icon: Scale },
      { label: 'Astrologers', href: '/for/astrologers', icon: Sparkles }, { label: 'Agencies', href: '/for/agencies', icon: Building2 },
      { label: 'Event Planners', href: '/for/events', icon: Gift }, { label: 'All Advisory', href: '/solutions', icon: Briefcase },
    ] },
    { header: 'Coaching, Beauty & Creators', items: [
      { label: 'Salons', href: '/for/salon', icon: Scissors }, { label: 'Life Coaches', href: '/for/life-coaches', icon: Target },
      { label: 'Spas', href: '/for/spa', icon: Flower2 }, { label: 'Fitness Trainers', href: '/for/fitness', icon: Activity },
      { label: 'Yoga Instructors', href: '/for/yoga-instructors', icon: Flower2 }, { label: 'All Wellness & Creators', href: '/solutions', icon: Users },
    ] },
    { header: 'Miscellaneous', items: [
      { label: 'Educators & Coaches', href: '/for/educators', icon: GraduationCap }, { label: 'Engineers & Managers', href: '/for/business-consultant', icon: Briefcase },
      { label: 'Turfs & Arena', href: '/for/sports-turf', icon: Trophy }, { label: 'Tutors', href: '/for/tutors', icon: BookOpen },
      { label: 'Photographers', href: '/for/photographers', icon: Camera }, { label: 'Explore all 30+ industries', href: '/solutions', icon: Plus },
    ] },
  ] },
  resources: { width: 880, columns: [
    { header: 'Learn', items: [
      { label: 'How it Works', href: '/how-it-works', icon: Sparkles }, { label: 'Blogs', href: '/blog', icon: BookOpen },
      { label: 'How to Guides', href: '/help/docs', icon: BookOpen }, { label: 'YouTube Channel', href: YOUTUBE },
    ] },
    { header: 'Free Tools', items: [
      { label: 'No-Show Cost Calculator', href: '/tools/no-show-cost-calculator', icon: Calculator }, { label: 'Earnings Calculator', href: '/earnings-calculator', icon: TrendingUp },
      { label: 'GST Calculator', href: '/tools/gst-calculator', icon: Calculator }, { label: 'Message Templates', href: '/templates', icon: MessageCircle },
    ] },
  ], featured: { label: 'See what missed slots cost you yearly', href: '/tools/no-show-cost-calculator', illo: 'illo-resources-savings-calculator.svg' } },
  company: { width: 960, columns: [
    { header: 'Our Company', items: [
      { label: 'About', href: '/about', icon: Info }, { label: 'Careers', href: '/careers', icon: Briefcase },
      { label: 'Wall of Love', href: '/wall-of-love', icon: Heart }, { label: 'Community', href: '/community', icon: Users },
    ] },
    { header: 'Get in Touch', items: [
      { label: 'Contact', href: '/contact', icon: Mail }, { label: 'Enterprise', href: '/enterprise', icon: Building2 },
      { label: 'Help & Support', href: '/help', icon: Headset }, { label: 'FAQ', href: '/#faq', icon: HelpCircle },
    ] },
    { header: 'Socials', items: SOCIALS.map(([label, href]) => ({ label, href })) },
  ], featured: { label: 'See how we compare to Calendly, Topmate & more', href: '/compare', illo: 'illo-company-compare-meeticulous.svg' } },
};

// The mobile sheet is curated for a phone, as in the public navbar prototype.
const PUBLIC_MOBILE_MENUS = {
  product: [
    { title: 'What you sell', items: [
      ['1:1 Bookings', '/features/online-scheduling'], ['Digital Products', '/features/digital-products'],
      ['Courses', '/features/courses'], ['Memberships', '/features/memberships'],
    ] },
    { title: 'Built-in', items: [
      ['UPI & Cards', '/features/payments'], ['WhatsApp Reminders', '/features/notifications'],
      ['Google Calendar', '/features/google-calendar'],
    ] },
  ],
  solutions: [
    { title: 'Top industries', cards: [
      ['Dentists', '/for/dentists'], ['Doctors', '/for/doctors'],
      ['CA & Tax', '/for/chartered-accountants', 'Chartered Accountants'], ['Lawyers', '/for/lawyers'],
      ['Astrologers', '/for/astrologers'], ['Salons', '/for/salon'],
      ['Life Coaches', '/for/life-coaches'], ['Physios', '/for/physiotherapists', 'Physiotherapists'],
    ] },
    { title: 'More categories', pills: [
      ['Creators', '/for/content-creators'], ['Educators', '/for/educators'],
      ['Architects', '/for/architects'], ['Sports Turf', '/for/sports-turf'],
      ['Coworking', '/for/coworking-spaces'], ['Pet Care', '/for/veterinarians'],
      ['Therapists', '/for/therapists'], ['Tutors', '/for/tutors'],
      ['Fitness', '/for/fitness'], ['Yoga', '/for/yoga-instructors'],
      ['Photographers', '/for/photographers'], ['Events', '/for/events'],
      ['Agencies', '/for/agencies'],
    ] },
    { featured: ['Explore all 30+ industries', '/solutions'] },
  ],
  resources: [
    { title: 'Learn', items: [
      ['How it Works', '/how-it-works'], ['Blogs', '/blog'], ['How to Guides', '/help/docs'], ['YouTube Channel', YOUTUBE],
    ] },
    { title: 'Free Tools', items: [
      ['No-Show Cost Calculator', '/tools/no-show-cost-calculator'], ['Earnings Calculator', '/earnings-calculator'],
      ['GST Calculator', '/tools/gst-calculator'], ['Message Templates', '/templates'],
    ] },
  ],
  company: [
    { items: [
      ['About', '/about'], ['Community', '/community'], ['Wall of Love', '/wall-of-love'],
      ['Careers', '/careers'], ['Contact', '/contact'], ['Enterprise', '/enterprise'],
    ] },
    { title: 'Socials', cards: SOCIALS },
    { featured: ['Compare Meeticulous', '/compare'] },
  ],
};

// Flat lists derived from the mega configs — reused by the mobile accordions.
const flat = (cols) => cols.flatMap((c) => c.items);

// Mobile drawer: the same menus as collapsible accordions (flat, no columns).
const MOBILE_SECTIONS = [
  { label: 'Features', icon: Sparkles, items: flat(PRODUCT_MENU) },
  { label: 'Industries', icon: Award, items: flat(WHOFOR_MENU) },
  { label: 'Resources', icon: Layers, items: flat(RESOURCES_MENU) },
];

// Slim guest profile menu (logged-in guests). The navbar carries nothing but the
// profile dropdown — these are the only two destinations a guest needs.
const GUEST_MENU = [
  { label: 'All Bookings', href: '/user/my-bookings', icon: CalendarCheck },
  { label: 'Review',       href: '/user/reviews',     icon: Star },
];

// Slim host profile menu (logged-in hosts). A single flat list — the dashboard
// sidebar/bottom-bar owns full navigation, so the navbar only carries the few
// high-frequency host shortcuts. `__profile__` resolves to the public username
// route; `external: true` opens in a new tab. Account Manager → Bolt's BAS page.
const VENDOR_MENU = [
  { label: 'Upcoming Bookings',     href: '/dashboard/bookings',     icon: CalendarCheck },
  { label: 'Availability',          href: '/dashboard/availability', icon: Clock },
  { label: 'View Public Profile',   href: '__profile__',             icon: ExternalLink, external: true },
  { label: 'Talk to Account Manager', href: '/bolt958',              icon: Headset,      external: true },
  { label: 'Settings',              href: '/dashboard/profile',      icon: Settings },
];

// ── Brand logo (admin-managed: icon_text | image | festive) ───────────────────
// Falls back to the text wordmark whenever the active mode's image is missing,
// so the header never renders empty even if the appearance API is unreachable.

const wordmarkText = (always = false) => (
  <span className={`${always ? '' : 'hidden sm:block '}text-[13.2px] font-bold text-ink tracking-tight`}>
    Meeticulous
  </span>
);

// Bundled mark — always same-origin, used when an admin/cached logo URL is dead.
const WORDMARK = '/brand/ds/01-logo/wordmark/mt-wordmark-full-color.svg';

const NavbarLogo = ({ appearance }) => {
  const mode = appearance?.navbar_logo_mode || 'icon_text';
  // A configured URL can die (stale localStorage cache, retired CDN host): step
  // down to the bundled mark, then to text, instead of a broken-image box.
  const [failed, setFailed] = useState({});
  useEffect(() => { setFailed({}); }, [appearance?.icon_url, appearance?.logo_image_url, appearance?.festive_logo_url]);
  const markFailed = (src) => setFailed((f) => ({ ...f, [src]: true }));

  const img = (src) => (
    <img src={src} alt="Meeticulous" onError={() => markFailed(src)} className="h-[24.5px] w-auto block" />
  );

  if (mode === 'image'   && appearance?.logo_image_url   && !failed[appearance.logo_image_url])   return img(appearance.logo_image_url);
  if (mode === 'festive' && appearance?.festive_logo_url && !failed[appearance.festive_logo_url]) return img(appearance.festive_logo_url);
  // Default (icon_text): the official design-system wordmark is the header sign-off
  // (design-system/BRAND_RULES.md → Logo). Bundled, same-origin, never recoloured.
  if (!failed[WORDMARK]) {
    return (
      <img src={WORDMARK} alt="Meeticulous" width={157} height={25} decoding="async"
           onError={() => markFailed(WORDMARK)} className="h-[24.5px] w-auto block" />
    );
  }
  return wordmarkText(true); // fallback: text only, always visible
};

// ── Community lockup suffix ──────────────────────────────────────────────────
// On /community routes the logo reads "Meeticulous <word>" as one lockup, so the
// section needs no separate "Community" nav item. The wordmark stays the official
// mark; only this suffix word cycles. Held still for reduced-motion.
const COMMUNITY_WORDS = ['Community', 'Tribe', 'Crew', 'Circle', 'Gang', 'Regulars'];
const CommunitySuffix = () => {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return undefined;
    const t = setInterval(() => setI((n) => (n + 1) % COMMUNITY_WORDS.length), 2200);
    return () => clearInterval(t);
  }, []);
  return (
    <span className="text-[13.2px] font-bold tracking-tight text-primary leading-none translate-y-[2px]" aria-label="Community">
      <span key={i} className="mt-wordrot inline-block">{COMMUNITY_WORDS[i]}</span>
    </span>
  );
};

// ── Photo avatar (host) — real profile photo with initials fallback ──────────
// Literal size classes (never interpolated) so Tailwind's JIT emits them.
const PhotoAvatar = ({ user, className = 'h-11 w-11' }) => {
  const [failedPhoto, setFailedPhoto] = useState(null);
  return user?.profile_image && failedPhoto !== user.profile_image ? (
    <img
      src={user.profile_image}
      onError={() => setFailedPhoto(user.profile_image)}
      alt={user?.name || 'Profile'}
      className={`${className} rounded-full object-cover flex-shrink-0`}
    />
  ) : (
    <span
      className={`${className} inline-flex items-center justify-center rounded-full bg-primary text-white font-bold flex-shrink-0 select-none`}
      aria-hidden="true"
    >
      {user?.name ? user.name[0].toUpperCase() : 'U'}
    </span>
  );
};

const GuestAvatar = ({ user, name, className = 'h-9 w-9' }) => {
  const [failedPhoto, setFailedPhoto] = useState(null);
  return user?.profile_image && failedPhoto !== user.profile_image ? (
    <img src={user.profile_image} alt={name || 'Guest profile'} onError={() => setFailedPhoto(user.profile_image)} className={`${className} shrink-0 rounded-full object-cover`} />
  ) : (
    <span aria-hidden="true" className={`${className} grid shrink-0 place-items-center rounded-full bg-blush font-extrabold text-primary`}>
      {(name || 'Guest').charAt(0).toUpperCase()}
    </span>
  );
};

// ── Brand avatar (guest) — always the brand mark, never initials/photo ───────
// Guests have no profile image; the spec calls for the brand mark every time.
// Uses the admin-managed icon, falling back to the bundled favicon (also the brand mark).
// The fallback is favicon-96x96.png, not favicon.svg — the SVG is a 126 KiB
// traced export, far heavier than the raster for a 44px avatar.
const BrandAvatar = ({ appearance, className = 'h-11 w-11' }) => (
  <img
    src={appearance?.icon_url || '/favicon-96x96.png'}
    alt="Meeticulous"
    className={`${className} rounded-full object-contain bg-primary/10 p-1 flex-shrink-0`}
  />
);

// ── Profile dropdown pieces (shared desktop + mobile) ────────────────────────
const VendorProfileHeader = ({ user }) => (
  <div className="flex items-center gap-3">
    <PhotoAvatar user={user} />
    <div className="min-w-0 flex-1">
      <p className="text-[14px] font-semibold text-ink truncate">{user?.name || 'Host'}</p>
      {user?.username && <p className="text-[12px] text-gray-400 truncate">@{user.username}</p>}
    </div>
  </div>
);

// Guest header: brand mark + "Hello," + the name from their most recent booking.
const GuestProfileHeader = ({ appearance, name }) => (
  <div className="flex items-center gap-3">
    <BrandAvatar appearance={appearance} />
    <div className="min-w-0 flex-1">
      <p className="text-[12px] text-gray-400 leading-tight">Hello,</p>
      <p className="text-[14px] font-semibold text-ink truncate">{name || 'there'}</p>
    </div>
  </div>
);

const MembershipButton = ({ user, onClick }) => (
  <Link
    to="/dashboard/upgrade"
    onClick={onClick}
    className="mt-3 flex items-center justify-center gap-1.5 rounded-lg bg-primary/10 px-3 py-2 text-[12.5px] font-semibold text-primary transition-colors hover:bg-primary/15 hover:no-underline"
  >
    <Sparkles size={14} className="flex-shrink-0" />
    You are a {user?.gift ? GIFTED_PRO_LABEL : getPlanBorderLabel(normalizePlan(user?.plan))} Member
  </Link>
);

// Flat profile-menu renderer (host VENDOR_MENU or guest GUEST_MENU). Handles the
// `__profile__` username token and `external` (new-tab) links.
const MenuLinks = ({ items, user, onNavigate }) =>
  items.map((item) => {
    const Icon = item.icon;
    const href = item.href === '__profile__'
      ? (user?.username ? `/${user.username}` : '/dashboard/profile')
      : item.href;
    const cls =
      'flex items-center gap-3 px-4 py-2.5 text-[13px] text-gray-600 hover:bg-primary/5 hover:text-primary transition-colors duration-150 hover:no-underline outline-none focus-visible:bg-primary/5 focus-visible:text-primary';
    return item.external ? (
      <a key={item.label} href={href} target="_blank" rel="noreferrer" role="menuitem" onClick={onNavigate} className={cls}>
        <Icon size={15} className="flex-shrink-0 text-gray-400" /> {item.label}
      </a>
    ) : (
      <Link key={item.label} to={href} role="menuitem" onClick={onNavigate} className={cls}>
        <Icon size={15} className="flex-shrink-0 text-gray-400" /> {item.label}
      </Link>
    );
  });

// ── Badge pill ────────────────────────────────────────────────────────────────

const BadgePill = ({ count, place = '-top-1.5 -right-2' }) =>
  count > 0 ? (
    <span className={`absolute ${place} min-w-[15px] h-[15px] px-0.5 rounded-full bg-primary text-white text-[9px] font-bold flex items-center justify-center leading-none pointer-events-none`}>
      {count > 99 ? '99+' : count}
    </span>
  ) : null;

// ── Static label tag (e.g. "Soon") — distinct from numeric BadgePill ──────────
const TagPill = ({ text }) =>
  text ? (
    <span className="absolute -top-2 -right-5 px-1 py-px rounded-full bg-amber-400 text-ink text-[8px] font-bold uppercase tracking-wide leading-none pointer-events-none">
      {text}
    </span>
  ) : null;

// One mega-menu trigger. Open state and the shared card live in PublicCenterNav.
const NavTrigger = ({ id, label, open, onOpen, onClose, onEnterMenu }) => (
  <div data-navmenu className="relative flex items-stretch" onMouseEnter={() => onOpen(id)} onMouseLeave={() => onClose(false)}>
    <button
      type="button"
      data-navtrigger={id}
      onClick={() => (open ? onClose(true) : onOpen(id))}
      onKeyDown={(e) => {
        // The card sits after every trigger in the DOM, so Tab has to be sent into it.
        if (e.key === 'ArrowDown' || (e.key === 'Tab' && !e.shiftKey && open)) { e.preventDefault(); onEnterMenu(id); }
      }}
      aria-expanded={open}
      aria-haspopup="menu"
      className={`my-2 flex items-center whitespace-nowrap rounded-sm px-3 text-[13.5px] font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-rose ${open ? 'text-primary' : 'text-ink hover:text-primary'}`}
    >
      {label}
    </button>
  </div>
);

// ── Mega-menu pieces (grouped columns, colored icon tile + label + subtext) ──
// Per-item colored tiles + a two-layer "curtain" that wipes in left→right on
// hover (and reverses out). Classes are literal (Tailwind JIT can't see
// interpolated names), keyed by a tone that cycles per column:
//   tile  — idle icon square (pastel bg + colored glyph)
//   solid — group-hover: solid square + white glyph
//   c1/c2 — the two curtain layers (front lighter, back deeper)
// Wide palette so hues keep changing down and across the menu (the tone index
// runs continuously across columns — see MegaMenu — instead of resetting).
const TILE_TONES = ['pink', 'blue', 'emerald', 'orange', 'violet', 'amber', 'teal', 'rose', 'sky', 'indigo', 'fuchsia', 'lime', 'cyan', 'red'];
const TILE_MAP = {
  pink:    { tile: 'bg-pink-100 text-pink-500',       solid: 'group-hover/mi:bg-pink-500 group-hover/mi:text-white',       txt: 'group-hover/mi:text-pink-600',    c1: 'bg-pink-50',    c2: 'bg-pink-100' },
  blue:    { tile: 'bg-blue-100 text-blue-500',       solid: 'group-hover/mi:bg-blue-500 group-hover/mi:text-white',       txt: 'group-hover/mi:text-blue-600',    c1: 'bg-blue-50',    c2: 'bg-blue-100' },
  emerald: { tile: 'bg-emerald-100 text-emerald-500', solid: 'group-hover/mi:bg-emerald-500 group-hover/mi:text-white',    txt: 'group-hover/mi:text-emerald-600', c1: 'bg-emerald-50', c2: 'bg-emerald-100' },
  orange:  { tile: 'bg-orange-100 text-orange-500',   solid: 'group-hover/mi:bg-orange-500 group-hover/mi:text-white',     txt: 'group-hover/mi:text-orange-600',  c1: 'bg-orange-50',  c2: 'bg-orange-100' },
  violet:  { tile: 'bg-violet-100 text-violet-500',   solid: 'group-hover/mi:bg-violet-500 group-hover/mi:text-white',     txt: 'group-hover/mi:text-violet-600',  c1: 'bg-violet-50',  c2: 'bg-violet-100' },
  amber:   { tile: 'bg-amber-100 text-amber-500',     solid: 'group-hover/mi:bg-amber-500 group-hover/mi:text-white',      txt: 'group-hover/mi:text-amber-600',   c1: 'bg-amber-50',   c2: 'bg-amber-100' },
  teal:    { tile: 'bg-teal/10 text-teal-ink',        solid: 'group-hover/mi:bg-teal group-hover/mi:text-white',           txt: 'group-hover/mi:text-teal-ink',    c1: 'bg-teal/5',     c2: 'bg-teal/10' },
  rose:    { tile: 'bg-rose-100 text-rose-500',       solid: 'group-hover/mi:bg-rose-500 group-hover/mi:text-white',       txt: 'group-hover/mi:text-rose-600',    c1: 'bg-rose-50',    c2: 'bg-rose-100' },
  sky:     { tile: 'bg-sky-100 text-sky-500',         solid: 'group-hover/mi:bg-sky-500 group-hover/mi:text-white',        txt: 'group-hover/mi:text-sky-600',     c1: 'bg-sky-50',     c2: 'bg-sky-100' },
  indigo:  { tile: 'bg-indigo-100 text-indigo-500',   solid: 'group-hover/mi:bg-indigo-500 group-hover/mi:text-white',     txt: 'group-hover/mi:text-indigo-600',  c1: 'bg-indigo-50',  c2: 'bg-indigo-100' },
  fuchsia: { tile: 'bg-fuchsia-100 text-fuchsia-500', solid: 'group-hover/mi:bg-fuchsia-500 group-hover/mi:text-white',    txt: 'group-hover/mi:text-fuchsia-600', c1: 'bg-fuchsia-50', c2: 'bg-fuchsia-100' },
  lime:    { tile: 'bg-lime-100 text-lime-600',       solid: 'group-hover/mi:bg-lime-500 group-hover/mi:text-white',       txt: 'group-hover/mi:text-lime-700',    c1: 'bg-lime-50',    c2: 'bg-lime-100' },
  cyan:    { tile: 'bg-cyan-100 text-cyan-500',       solid: 'group-hover/mi:bg-cyan-500 group-hover/mi:text-white',       txt: 'group-hover/mi:text-cyan-600',    c1: 'bg-cyan-50',    c2: 'bg-cyan-100' },
  red:     { tile: 'bg-red-100 text-red-500',         solid: 'group-hover/mi:bg-red-500 group-hover/mi:text-white',        txt: 'group-hover/mi:text-red-600',     c1: 'bg-red-50',     c2: 'bg-red-100' },
};

// PNG icons for the Product / Resources menu items — drop files in
// client/public/nav/. Keyed by item label; a missing file
// falls back to the lucide glyph behind it (see MegaItem onError).
// "Who it's for" deliberately keeps the coloured lucide tiles.
const NAV_PNG = {
  'Online scheduling': '/nav/online-scheduling.png', 'Booking pages': '/nav/booking-pages.png', 'Payments': '/nav/payments.png', 'Client management': '/nav/client-management.png', 'Digital products': '/nav/digital-products.png', 'Google Calendar': '/nav/google-calendar.png', 'Notifications': '/nav/notifications.png', 'Availability': '/nav/availability.png', 'Reviews & ratings': '/nav/reviews.png', 'Explore': '/nav/explore.png',
  'How it works': '/nav/how-it-works.png', 'Earnings calculator': '/nav/earnings-calculator.png', 'Documentation': '/nav/documentation.png', 'Blog': '/nav/blog.png', 'Wall of Love': '/nav/wall-of-love.png', 'About': '/nav/about.png', 'Careers': '/nav/careers.png', 'Help center': '/nav/help-center.png', 'FAQ': '/nav/faq.png', 'Contact': '/nav/contact.png',
};

const MegaItem = ({ item, tone, compact }) => {
  const Icon = item.icon;
  const c = TILE_MAP[tone] || TILE_MAP.orange;
  return (
    <Link
      to={item.href}
      role="menuitem"
      className="group/mi flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 hover:no-underline"
    >
      {/* No background on hover — only the label changes to the icon's hue. */}
      <span className={`relative flex h-8 w-8 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg ${c.tile}`}>
        <Icon size={16} strokeWidth={2} />
        {NAV_PNG[item.label] && (
          <img src={NAV_PNG[item.label]} alt="" aria-hidden="true" width="20" height="20" loading="lazy" onError={(e) => e.currentTarget.remove()} className="absolute inset-0 m-auto h-5 w-5 object-contain" />
        )}
      </span>
      <span className="min-w-0">
        <span className={`block text-[13px] font-semibold text-ink transition-colors duration-150 ${c.txt}`}>{item.label}</span>
        {item.desc && !compact && <span className="block text-[12px] leading-snug text-gray-400">{item.desc}</span>}
      </span>
    </Link>
  );
};

// One consistent grid system for every mega-menu: fixed equal-width columns,
// same gap + padding everywhere; the panel auto-sizes to fit. The promo tile
// uses the same MENU_COL width so nothing feels off-rhythm.
const MENU_COL = 'w-60'; // 15rem — every column and the promo tile

// Renders grouped columns + an optional promo tile on the right. `colClass` lets
// a menu widen its columns (Product uses fewer, wider columns).
const MegaMenu = ({ sections, promo, colClass = MENU_COL, compact }) => (
  <div className="flex gap-4 p-4">
    {sections.map((col, ci) => {
      // Tone index continues across columns so hues keep rotating (never resets).
      const offset = sections.slice(0, ci).reduce((n, s) => n + s.items.length, 0);
      return (
        <div key={col.header} className={colClass}>
          <p className="mb-1 px-2.5 text-[10.5px] font-semibold uppercase tracking-wider text-gray-400">{col.header}</p>
          <div className="space-y-0.5">
            {col.items.map((it, i) => <MegaItem key={it.href} item={it} compact={compact} tone={it.tone || TILE_TONES[(offset + i) % TILE_TONES.length]} />)}
          </div>
        </div>
      );
    })}
    {promo && (
      <Link
        to={promo.href}
        className={`flex ${MENU_COL} flex-col justify-end rounded-xl bg-primary p-4 text-white transition-colors hover:bg-primary-dark hover:no-underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose`}
      >
        <p className="text-[14px] font-bold leading-tight">{promo.title}</p>
        <p className="mt-1.5 text-[12.5px] leading-snug text-[var(--fg-on-brand-2)]">{promo.desc}</p>
        <span className="mt-4 inline-flex items-center gap-1 text-[13px] font-semibold">
          {promo.cta} <ChevronRight size={15} />
        </span>
      </Link>
    )}
  </div>
);

// ── Public center nav (logged-out): mega-menus + Pricing ─────────────────────
const PublicMegaItem = ({ item }) => {
  const cls = 'group -mx-2.5 flex items-center gap-2.5 rounded-sm px-2.5 py-[5px] text-[13.5px] font-medium text-ink transition-colors hover:bg-pink-50 hover:text-primary hover:no-underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-rose';
  const body = <>
    <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-sm border border-pink-200 bg-pink-50 transition-colors group-hover:bg-blush"><EditorialMenuIcon label={item.label} size={21} /></span>
    <span className="min-w-0 flex-1 whitespace-nowrap">{item.label}</span>
    <ChevronRight size={13} aria-hidden="true" className="opacity-0 transition-opacity group-hover:opacity-100" />
  </>;
  return item.href.startsWith('https://')
    ? <a href={item.href} target="_blank" rel="noopener noreferrer" role="menuitem" className={cls}>{body}</a>
    : <Link to={item.href} role="menuitem" className={cls}>{body}</Link>;
};

const PublicMegaMenu = ({ menu }) => (
  <div className="flex items-stretch gap-6 p-6">
    {menu.columns.map((column, index) => (
      <div key={column.header} className={`min-w-0 flex-1 ${index ? 'border-l border-[var(--border-1)] pl-6' : ''}`}>
        <p className="mb-2.5 whitespace-nowrap text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">{column.header}</p>
        <div className="space-y-1">
          {column.items.map((item) => <PublicMegaItem key={`${item.label}-${item.href}`} item={item} />)}
        </div>
      </div>
    ))}
    {menu.featured && <Link to={menu.featured.href} role="menuitem" className="flex w-[236px] shrink-0 flex-col rounded-lg bg-cream p-4 text-ink transition-colors hover:bg-blush hover:no-underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-rose">
      <img src={`/nav/illustrations/${menu.featured.illo}`} alt="" aria-hidden="true" loading="lazy" className="mb-3 block h-auto w-full rounded-sm" />
      <span className="block text-[13.5px] font-medium leading-snug">{menu.featured.label}</span>
    </Link>}
  </div>
);

const MENU_ORDER = ['product', 'solutions', 'resources', 'company'];
const MENU_LABEL = { product: 'Product', solutions: "Who it's for", resources: 'Resources', company: 'Company' };

// Owns the single "which menu is open" state. All four menus share ONE card under the bar:
// moving between triggers slides the notch and resizes the card while the panes glide past
// each other (motion in index.css, .mt-mega*). A short timer bridges the gap from a trigger
// to the card; Escape / outside-click / route change close it.
// Every pane renders ALWAYS so its links are in the prerendered HTML — crawlers follow them,
// and landing pages reachable only from here otherwise read as orphaned in the SEO audit.
// Closed panes are `inert`, so the keyboard never lands on a link nobody can see.
export const PublicCenterNav = () => {
  const [activeKey, setActiveKey] = useState(null);
  const [lastKey, setLastKey] = useState('product'); // keeps the card's shape while it fades out
  const [box, setBox] = useState({ height: 0, notch: 0 });
  const [behind, setBehind] = useState('var(--mt-white)'); // the colour showing under the notch
  const timer = useRef(null);
  const card = useRef(null);
  const { pathname } = useLocation();

  const openMenu = (k) => { clearTimeout(timer.current); setActiveKey(k); setLastKey(k); };
  const closeMenu = (immediate) => {
    clearTimeout(timer.current);
    if (immediate) setActiveKey(null);
    else timer.current = setTimeout(() => setActiveKey(null), 140);
  };
  const enterMenu = (k) => {
    openMenu(k);
    requestAnimationFrame(() => card.current?.querySelector(`[data-pane="${k}"] a`)?.focus());
  };
  // Inside the open card: arrows, Home and End move between links; Tab past either end
  // goes back to the bar (next trigger, or the one that opened it) and closes the card.
  const onCardKeyDown = (e) => {
    if (!activeKey) return;
    const links = [...card.current.querySelectorAll(`[data-pane="${activeKey}"] a`)];
    const i = links.indexOf(document.activeElement);
    if (i < 0) return;
    const step = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: links.length - 1 }[e.key];
    if (step !== undefined) {
      e.preventDefault();
      links[(step + links.length) % links.length].focus();
    } else if (e.key === 'Tab' && i === (e.shiftKey ? 0 : links.length - 1)) {
      e.preventDefault();
      const next = e.shiftKey ? activeKey : MENU_ORDER[MENU_ORDER.indexOf(activeKey) + 1] || 'pricing';
      document.querySelector(`[data-navtrigger="${next}"]`)?.focus();
      closeMenu(true);
    }
  };

  useLayoutEffect(() => {
    if (!activeKey || !card.current) return undefined;
    const measure = () => {
      const pane = card.current?.querySelector(`[data-pane="${activeKey}"]`);
      const trigger = document.querySelector(`[data-navtrigger="${activeKey}"]`);
      const bar = card.current?.offsetParent;
      if (!pane || !trigger || !bar) return;
      const t = trigger.getBoundingClientRect();
      setBox({ height: pane.offsetHeight, notch: t.left - bar.getBoundingClientRect().left + t.width / 2 });
    };
    const tint = () => {
      const bar = card.current?.offsetParent;
      const t = document.querySelector(`[data-navtrigger="${activeKey}"]`)?.getBoundingClientRect();
      const found = bar && t && backdropAt(bar.getBoundingClientRect().bottom + 2, t.left + t.width / 2);
      if (found) setBehind(found.color);
    };
    measure();
    tint();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', tint, { passive: true });
    return () => { window.removeEventListener('resize', measure); window.removeEventListener('scroll', tint); };
  }, [activeKey]);

  useEffect(() => { setActiveKey(null); }, [pathname]);
  useEffect(() => {
    if (!activeKey) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (card.current?.contains(document.activeElement)) document.querySelector(`[data-navtrigger="${activeKey}"]`)?.focus();
      setActiveKey(null);
    };
    const onPointer = (e) => { if (!e.target.closest?.('[data-navmenu]')) setActiveKey(null); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onPointer); };
  }, [activeKey]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const at = MENU_ORDER.indexOf(lastKey);
  return (
    <>
      {MENU_ORDER.map((k) => <NavTrigger key={k} id={k} label={MENU_LABEL[k]} open={activeKey === k} onOpen={openMenu} onClose={closeMenu} onEnterMenu={enterMenu} />)}
      <Link to="/pricing" data-navtrigger="pricing" className="my-2 flex items-center rounded-sm px-3 text-[13.5px] font-medium text-ink transition-colors hover:text-primary hover:no-underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-rose">
        Pricing
      </Link>

      {/* The notch cut into the bar's bottom edge, filled with whatever is behind the bar.
          No stroke and no bar shadow: the open tab runs straight into the gap and the card, with no line under the bar. */}
      <svg aria-hidden="true" viewBox="0 0 46 12" data-open={!!activeKey} style={{ left: box.notch, color: behind }}
        className="mt-mega-notch">
        <path d="M0 12 C12 12 16 1 23 1 C30 1 34 12 46 12" fill="currentColor" />
        {/* the same dimming the page gets while a menu is open (index.css) */}
        <path d="M0 12 C12 12 16 1 23 1 C30 1 34 12 46 12" style={{ fill: 'var(--mega-scrim)' }} />
      </svg>
      <div data-navmenu ref={card} data-open={!!activeKey} className="mt-mega mt-nav-overlay"
        style={{ width: `min(${PUBLIC_MENUS[lastKey].width}px, 100%)`, height: box.height || undefined }}
        onKeyDown={onCardKeyDown} onMouseEnter={() => clearTimeout(timer.current)} onMouseLeave={() => closeMenu(false)}>
        {MENU_ORDER.map((k, i) => {
          const open = activeKey === k;
          return (
            <div key={k} role="menu" aria-label={MENU_LABEL[k]} aria-hidden={!open} inert={open ? undefined : ''}
              data-pane={k} data-pos={k === lastKey ? 'active' : i < at ? 'left' : 'right'}
              onClick={(e) => { if (e.target.closest('a')) closeMenu(true); }} className="mt-mega__pane">
              <PublicMegaMenu menu={PUBLIC_MENUS[k]} />
            </div>
          );
        })}
      </div>
    </>
  );
};

// ── Main component ────────────────────────────────────────────────────────────

const Navbar = () => {
  const { user, logout, mode, setMode } = useAuth();
  const appearance = useAppearance();
  const location = useLocation();
  const onCommunity = location.pathname.startsWith('/community');
  // The Explore hub: its own search docks into this bar (components/explore/ExploreSearch.jsx).
  const onExplore = /^\/explore(\/|$)/.test(location.pathname);
  const onExploreStart = /^\/explore\/?$/.test(location.pathname);
  const [navScrolled, setNavScrolled] = useState(false);
  useEffect(() => {
    const updateShadow = () => setNavScrolled(window.scrollY > 0);
    updateShadow();
    window.addEventListener('scroll', updateShadow, { passive: true });
    return () => window.removeEventListener('scroll', updateShadow);
  }, []);

  const [menuOpen,    setMenuOpen]    = useState(false);
  const [mobileSection, setMobileSection] = useState(null);
  const menuSwipe = useSwipeClose(() => setMenuOpen(false)); // swipe the drawer right to close
  const [notifOpen,   setNotifOpen]   = useState(false);
  const [signInOpen,  setSignInOpen]  = useState(false);
  const [notifs,      setNotifs]      = useState([]);
  const [unread,      setUnread]      = useState(0);
  const [notifStatus, setNotifStatus] = useState('loading'); // 'loading' | 'ready' | 'error'
  const [guestName,   setGuestName]   = useState('');
  const backdropRef = useRef(null);

  const onAccountOpen = useCallback((open) => { if (open) { setMenuOpen(false); setNotifOpen(false); } }, []);
  const notifRef    = useRef(null);
  const signInRef   = useRef(null);

  // Mode-aware view (unified identity): a host sees the host nav only in Hosting
  // mode; in Traveling mode — or as a pure guest — they see the guest nav.
  const canHost     = isHost(user);
  const hostingView = canHost && mode === 'hosting';
  // Logged-in users get a deliberately empty center nav — the profile dropdown is
  // the only navbar surface (hosts navigate via the dashboard; guests only need
  // bookings/reviews). Logged-out users render PublicCenterNav.
  // Logged-in center nav is deliberately empty (profile dropdown is the only surface).
  const navItems     = [];
  // A logged-in visitor on the homepage still gets the marketing nav, plus an
  // "Open App" button into their space (the old HomeGate auto-redirect is gone).
  const onHome        = location.pathname === '/';
  const loggedOutPublic = !user && !onExplore && !onCommunity;
  const hostPublic = hostingView && !onExplore && !onCommunity && !location.pathname.startsWith('/dashboard');
  const guestPublic = Boolean(user) && !hostingView && !onExplore && !onCommunity && !location.pathname.startsWith('/user');
  const publicBar = loggedOutPublic || hostPublic || guestPublic;
  const showPublicNav = !onCommunity && (!user || onHome || hostPublic || guestPublic);
  // The public bar ends at its curves; beside it the page shows through. Scrolled, the
  // section behind does that by itself. At the top nothing is behind the bar, so a strip
  // there copies the first section's background (colour, gradient or pattern).
  useLayoutEffect(() => {
    const strip = backdropRef.current;
    if (!publicBar || !strip) return undefined;
    const paint = () => {
      if (window.scrollY >= strip.offsetHeight) return;
      const found = backdropAt(strip.offsetHeight + 2);
      if (!found) return;
      strip.style.backgroundColor = found.color;
      strip.style.backgroundImage = found.image || 'none';
      strip.style.backgroundSize = found.size || 'auto';
    };
    paint();
    window.addEventListener('scroll', paint, { passive: true });
    window.addEventListener('resize', paint);
    // Pages load lazily: repaint when the content arrives or changes height.
    const main = document.getElementById('content');
    const observer = main && window.ResizeObserver ? new ResizeObserver(paint) : null;
    observer?.observe(main);
    return () => {
      window.removeEventListener('scroll', paint);
      window.removeEventListener('resize', paint);
      observer?.disconnect();
    };
  }, [publicBar, location.pathname]);
  const appHref       = user?.role === 'superadmin' ? '/super-dashboard'
                      : hostingView ? '/dashboard' : '/user';

  // Notification feed — role-filtered (host vs guest), loaded on mount and on panel open
  const notifRole = hostingView ? 'host' : 'guest';
  const loadNotifs = useCallback(() => {
    if (!user) return;
    getNotifications(notifRole)
      .then(({ data }) => {
        setNotifs(data.notifications || []);
        setUnread(data.unreadCount || 0);
        setNotifStatus('ready');
      })
      .catch(() => setNotifStatus((s) => (s === 'loading' ? 'error' : s)));
  }, [user, notifRole]);
  useEffect(() => { loadNotifs(); }, [loadNotifs]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (notifOpen) loadNotifs(); }, [notifOpen]);
  // Live updates — refetch when the server broadcasts a new notification.
  useLiveNotifications(user?.id, loadNotifs);

  // Guest greeting name — sourced from the guest's most recent booking (guests
  // often have no profile name). Falls back to the account name. Hosts skip this.
  useEffect(() => {
    if (!user || hostingView) return;
    getGuestBookings()
      .then(({ data }) => {
        const list = Array.isArray(data) ? data : [];
        const latest = [...list].sort(
          (a, b) => new Date(b.created_at || b.scheduled_at) - new Date(a.created_at || a.scheduled_at),
        )[0];
        setGuestName(latest?.guest_name || user.name || '');
      })
      .catch(() => setGuestName(user.name || ''));
  }, [user, hostingView]);


  const badges = { messages: 0, notifications: unread };

  // Close popups on outside click + ESC
  useEffect(() => {
    const onPointer = (e) => {
      if (notifRef.current   && !notifRef.current.contains(e.target))    setNotifOpen(false);
      if (signInRef.current  && !signInRef.current.contains(e.target))   setSignInOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setSignInOpen(false);
        setMenuOpen(false);
        setMobileSection(null);
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  // The mobile menu is portaled to the end of <body> over a dimmed page, so the keyboard
  // has to be walked into it: focus moves in on open (and with each section), Tab loops
  // between the menu and its button, and Escape hands focus back to the button.
  const menuBtnRef = useRef(null);
  const prevSection = useRef(null);
  useEffect(() => {
    if (!menuOpen) { prevSection.current = null; return; }
    const menu = document.getElementById('mobile-menu');
    const back = !mobileSection && prevSection.current; // "Go back" lands on the row it came from
    prevSection.current = mobileSection;
    const row = back ? menu?.querySelector(`[data-section="${back}"]`) : null;
    (row || menu?.querySelector('a[href], button'))?.focus({ preventScroll: true });
  }, [menuOpen, mobileSection]);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => {
      const menu = document.getElementById('mobile-menu');
      if (!menu || getComputedStyle(menu).display === 'none') return; // hidden at desktop width
      if (e.key === 'Escape') { menuBtnRef.current?.focus(); return; }
      if (e.key !== 'Tab') return;
      const stops = [menuBtnRef.current, ...menu.querySelectorAll('a[href], button:not([disabled])')];
      const i = Math.max(0, stops.indexOf(document.activeElement));
      e.preventDefault();
      stops[(i + (e.shiftKey ? -1 : 1) + stops.length) % stops.length]?.focus();
    };
    // Capture: runs before the Escape handler above unmounts the menu.
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [menuOpen]);

  // Close mobile menu + dropdowns on navigation
  useEffect(() => {
    setMenuOpen(false);
    setMobileSection(null);
    setNotifOpen(false);
    setSignInOpen(false);
  }, [location.pathname]);

  // Keep active role in sync with the route. Browser back/forward changes the
  // URL but not the persisted mode, which previously left the toggle + profile
  // menu showing Hosting on a Traveling page. Only snaps for dual-capability
  // accounts and only on role-specific paths (neutral paths leave mode as-is).
  useEffect(() => {
    if (!canHost) return;
    const role = routeRole(location.pathname);
    if (role && role !== mode) setMode(role);
  }, [location.pathname, canHost, mode, setMode]);

  // Lock the viewport so the sticky navbar stays pinned above the drawer.
  useEffect(() => {
    if (!menuOpen) return;
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => { root.style.overflow = prev; };
  }, [menuOpen]);

  const isActive = ({ href, exact }) =>
    exact ? location.pathname === href : location.pathname.startsWith(href);

  return (
    <>
    {publicBar && (
      <div aria-hidden="true" className="relative h-0">
        <div ref={backdropRef} data-nav-backdrop className={`absolute inset-x-0 top-0 h-[var(--public-nav-h)] ${onHome ? 'bg-primary' : ''}`} />
      </div>
    )}
    {/* <header> carries the sticky positioning: a sticky <nav> inside it would be
        pinned only within the header's own height and scroll away. On the public bar
        it paints nothing and lets clicks through beside the bar. */}
    <header className={`mt-sitenav sticky top-0 z-50 ${publicBar ? 'pointer-events-none [&>*]:pointer-events-auto' : ''}`}>
    {/* First focusable element on every public page: jumps past the nav to the
        single <main id="content"> that App.jsx renders. Hidden until focused. */}
    <a
      href="#content"
      className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-[60] focus:rounded-full focus:bg-maroon focus:px-5 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white"
    >
      Skip to content
    </a>
    <nav
      className={`${publicBar ? 'relative mx-[10px] max-w-[1360px] rounded-b-3xl bg-white [box-shadow:var(--shadow-bar)] sm:mx-auto' : 'border-b-2 border-[var(--border-1)] bg-white'} ${onExplore ? 'explore-nav pb-0.5 pt-px sm:border-transparent sm:bg-[var(--bg-surface)]' : ''} transition-shadow duration-200 ${!publicBar && navScrolled ? 'mt-nav-scrolled' : ''}`}
      data-scrolled={(onExplore && navScrolled) || undefined}
      aria-label="Main navigation"
    >
      <div className={`mx-auto ${onExplore ? 'max-w-7xl px-8 sm:px-12 md:max-w-none' : publicBar ? '' : 'max-w-7xl px-5 sm:px-8'}`}>
        {/* ── Desktop bar — matches the hero container (max-w-7xl) so the logo
            lines up with the hero heading's left edge. ───────────────────────── */}
        <div
          className={`flex items-stretch ${onExplore ? 'h-[66px] pt-2' : publicBar ? 'h-[56px] lg:h-[var(--public-nav-h)] rounded-b-3xl border-x-2 border-[var(--border-1)] bg-white px-3.5 sm:px-12' : 'h-[58px]'}`} // Explore: one height, so scrolling never nudges the page
          data-navbar-main-row
        >

          {/* Logo */}
          <Link
            to={onExplore ? '/explore' : '/'}
            className={`flex items-center gap-2 shrink-0 hover:no-underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose rounded ${publicBar ? 'pr-2 lg:pr-7' : 'pr-4'}`}
            aria-label={onExplore ? 'Explore — start page' : 'Meeticulous — home'}
          >
            {publicBar && !onExplore && <span className="block w-[110px] min-[380px]:w-[137px] lg:hidden [&_img]:h-auto [&_img]:max-w-full">
              <NavbarLogo appearance={appearance} />
            </span>}
            {onExplore ? (
              <svg className="explore-nav-ee" viewBox="-3.4 3.1 161.2 100.9" aria-hidden="true"
                fill="none" strokeWidth="19" strokeLinecap="round" strokeLinejoin="round">
                <defs>
                  <path id="explore-nav-ee-path" pathLength="1" transform="translate(-4.8 0) skewX(5)"
                    d="M14 63 C30 62 55 56 62 44 C68 30 55 18 42 22 C25 27 18 50 22 68 C26 86 50 92 72 78 C90 66 110 58 122 46 C130 34 118 18 104 22 C88 27 80 50 84 68 C88 86 112 92 138 74" />
                </defs>
                <use href="#explore-nav-ee-path" className="explore-nav-ee__base" />
                <use href="#explore-nav-ee-path" className="explore-nav-ee__trace" />
              </svg>
            ) : <span className={publicBar ? 'hidden lg:block' : ''}><NavbarLogo appearance={appearance} /></span>}
            {onCommunity && <CommunitySuffix />}
          </Link>

          {/* Center nav (desktop only) */}
          <div className={`navbar-center-links hidden items-stretch flex-1 justify-start ${publicBar ? 'lg:flex' : 'md:flex'}`}>
            {onExplore ? null : showPublicNav ? <PublicCenterNav /> : navItems.map((item) => {
              const active = isActive(item);
              const Icon   = item.icon;
              return (
                <NavLink
                  key={item.href}
                  to={item.href}
                  aria-current={active ? 'page' : undefined}
                  aria-label={item.badge && badges[item.badge] > 0
                    ? `${item.label}, ${badges[item.badge]} unread`
                    : item.label}
                  className={[
                    'group relative flex flex-col items-center justify-center gap-0.5 px-3.5 text-[12.5px] font-medium',
                    'transition-colors duration-150 outline-none',
                    'focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary',
                    active ? 'text-primary' : 'text-gray-500 hover:text-primary',
                  ].join(' ')}
                >
                  {/* Hover background pill */}
                  <span className={[
                    'absolute inset-x-1 inset-y-1.5 rounded-lg transition-colors duration-150',
                    active ? 'bg-primary/6' : 'group-hover:bg-primary/5',
                  ].join(' ')} aria-hidden="true" />

                  {/* Icon + label */}
                  <span className="relative flex flex-col items-center gap-0.5 z-10">
                    <span className="relative">
                      <Icon
                        size={19}
                        strokeWidth={active ? 2.2 : 1.7}
                        className={`transition-colors duration-150 ${active ? 'text-primary' : 'text-gray-400 group-hover:text-primary/80'}`}
                      />
                      {item.badge && <BadgePill count={badges[item.badge]} />}
                      {item.tag && <TagPill text={item.tag} />}
                    </span>
                    <span className="leading-none">{item.label}</span>
                  </span>

                  {/* Active bottom indicator */}
                  <span
                    className={`absolute bottom-0 left-1 right-1 h-[2.5px] rounded-t-full bg-primary transition-all duration-150 ${active ? 'opacity-100' : 'opacity-0'}`}
                    aria-hidden="true"
                  />
                </NavLink>
              );
            })}
          </div>

          {onExplore && <div id="explore-navbar-filter-trigger" className="min-w-0 flex-1 self-center empty:hidden sm:hidden" />}

          {/* Start page: the way to each list, as small as Google's. They step aside when the search bar arrives. */}
          {onExploreStart && (
            <nav aria-label="Explore pages" className="explore-nav__links ml-auto hidden items-center gap-[var(--space-7)] self-center md:flex">
              {OPEN_TYPES.map(type => (
                <Link key={type} to={`/explore/${type}`} className="inline-flex min-h-[var(--control-m)] items-center text-[length:var(--text-body-s)] !text-[var(--neutral-700)] hover:!text-[var(--fg-brand)]">{TYPES[type].label}</Link>
              ))}
            </nav>
          )}

          {onExplore && !user && (
            <Link
              to="/login"
              className={`${onExploreStart ? 'md:ml-[var(--space-7)]' : ''} ml-auto hidden h-[var(--control-m)] shrink-0 place-items-center self-center rounded-full border-2 border-[var(--border-brand)] bg-[var(--bg-surface)] px-[var(--space-4)] text-[length:var(--text-body-s)] font-semibold text-[var(--fg-brand)] transition-colors hover:bg-[var(--bg-blush)] hover:no-underline sm:grid md:h-[var(--space-9)]`}
            >
              Login
            </Link>
          )}

          {/* Right actions */}
          <div className={`flex items-center gap-2 max-[379px]:gap-1 sm:gap-3 [&>*]:shrink-0 ${onExplore && !user ? 'ml-auto sm:ml-[var(--space-2)]' : onExploreStart ? 'ml-auto md:ml-[var(--space-5)]' : 'ml-auto'}`}>


            {/* Search — always-on creator discovery entry point. Explore has its own search. */}
            {!onExplore && !publicBar && <Link
              to="/explore"
              aria-label="Search creators"
              className="p-2.5 rounded-full text-gray-500 hover:text-primary hover:bg-primary/5 transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 hover:no-underline"
            >
              <Search size={19} strokeWidth={1.7} />
            </Link>}

            {user ? (
              <>
                {/* Desktop only: on a phone the menu already has Open App (founder, 2026-12-24). */}
                {publicBar && (
                  <Link
                    to={appHref}
                    className="btn hidden h-9 items-center whitespace-nowrap rounded-full bg-primary px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-primary-dark hover:no-underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose lg:inline-flex"
                  >
                    Open App
                  </Link>
                )}
                {/* Notifications bell */}
                {/* Phone: not `relative`, so the panel anchors to the full-width nav, not the
                    bell (which sits mid-bar and pushed the panel off the left edge). */}
                {!hostPublic && !guestPublic && <div ref={notifRef} className="sm:relative">
                  <button
                    onClick={() => { setNotifOpen(o => !o); setMenuOpen(false); }}
                    className="relative p-2.5 rounded-full text-gray-500 hover:text-primary hover:bg-primary/5 transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
                    aria-label={`Notifications${badges.notifications > 0 ? `, ${badges.notifications} unread` : ''}`}
                    aria-expanded={notifOpen}
                    aria-haspopup="dialog"
                  >
                    <Bell size={19} strokeWidth={1.7} />
                    {/* On the bell, not on the padded button's corner, where it floated off it. */}
                    <BadgePill count={badges.notifications} place="right-1 top-1" />
                  </button>

                  {/* Notifications panel */}
                  {notifOpen && (
                    <div
                      className="mt-nav-overlay absolute inset-x-3 top-full mt-1.5 sm:left-auto sm:right-0 sm:w-80 bg-white rounded-xl border-2 border-[var(--border-1)] z-50 overflow-hidden"
                      role="dialog"
                      aria-label="Notifications"
                    >
                      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                        <span className="text-sm font-semibold text-ink">Notifications</span>
                        <button
                          className="text-[11px] text-primary font-medium hover:underline focus:outline-none"
                          onClick={() => markAllNotificationsRead(notifRole).then(loadNotifs).catch(() => {})}
                        >
                          Mark all read
                        </button>
                      </div>
                      {notifStatus === 'loading' && notifs.length === 0 ? (
                        <ul className="max-h-96 overflow-y-auto divide-y divide-gray-50" aria-busy="true">
                          {[0, 1, 2].map((i) => (
                            <li key={i} className="flex flex-col gap-2 px-4 py-3.5">
                              <span className="h-3 w-2/5 animate-pulse rounded bg-gray-100" />
                              <span className="h-2.5 w-3/4 animate-pulse rounded bg-gray-100" />
                            </li>
                          ))}
                        </ul>
                      ) : notifStatus === 'error' && notifs.length === 0 ? (
                        <div className="py-10 text-center">
                          <Bell size={28} className="mx-auto text-gray-200 mb-2" />
                          <p className="text-sm text-gray-400">Couldn't load notifications</p>
                          <button
                            type="button"
                            onClick={loadNotifs}
                            className="mt-2 text-[11px] font-medium text-primary hover:underline focus:outline-none"
                          >
                            Try again
                          </button>
                        </div>
                      ) : notifs.length === 0 ? (
                        <div className="py-10 text-center">
                          <Bell size={28} className="mx-auto text-gray-200 mb-2" />
                          <p className="text-sm text-gray-400">No new notifications</p>
                        </div>
                      ) : (
                        <ul className="max-h-96 overflow-y-auto divide-y divide-gray-50">
                          {notifs.map((n) => (
                            <li key={n.id}>
                              <Link
                                to={n.link || '#'}
                                onClick={() => {
                                  if (!n.read_at) setUnread((u) => Math.max(0, u - 1));
                                  setNotifs((list) => list.map((x) => (x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x)));
                                  markNotificationRead(n.id).catch(() => {});
                                  setNotifOpen(false);
                                }}
                                className={`block px-4 py-3 hover:bg-gray-50 hover:no-underline ${n.read_at ? '' : 'bg-primary/4'}`}
                              >
                                <p className="text-sm font-medium text-ink">{n.title}</p>
                                {n.body && <p className="text-xs text-gray-500 mt-0.5">{n.body}</p>}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>}

                {/* Explore: the photo goes straight to the guest dashboard, hosts included
                    (founder, 2026-12-17). Opening it switches a host to the guest view. */}
                {onExplore ? (
                  <Link to="/user" aria-label="Your guest dashboard"
                    className="rounded-full p-1 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 hover:no-underline">
                    <PhotoAvatar user={user} className="h-9 w-9 text-sm" />
                  </Link>
                ) : (
                  <DashboardAccount guest={!hostingView} onOpenChange={onAccountOpen} panelClassName={publicBar ? 'max-lg:-right-12' : ''} />
                )}
              </>
            ) : onExplore ? null : (
              /* Public CTAs */
              <>
                {loggedOutPublic && <Link to="/explore" className="hidden items-center whitespace-nowrap rounded-full bg-cream px-4 py-2.5 text-[12.5px] font-medium text-ink transition-colors hover:bg-blush hover:no-underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose lg:inline-flex">Find Experts</Link>}
                <Link
                  to="/become-a-host"
                  className="btn hidden lg:inline-flex items-center whitespace-nowrap rounded-full px-4 py-2.5 text-[12.5px] font-medium text-white bg-primary hover:bg-primary-dark transition-colors duration-150 outline-none focus-visible:ring-[3px] focus-visible:ring-rose hover:no-underline"
                >
                  Get Started - Free
                </Link>
              </>
            )}

            {/* Mobile hamburger */}
            <button
              ref={menuBtnRef}
              className={`${publicBar ? 'lg:hidden' : 'md:hidden'} ${publicBar ? `grid h-10 w-10 place-items-center p-0 hover:bg-blush ${menuOpen ? 'bg-blush' : 'bg-cream'}` : 'p-2.5 hover:bg-cream'} ml-1 rounded-sm text-ink transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose`}
              onClick={() => { setMenuOpen(o => !o); setMobileSection(null); setNotifOpen(false); setSignInOpen(false); }}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
            >
              {publicBar ? <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M3 5h14" className={`origin-center transition-transform duration-200 ${menuOpen ? 'translate-y-[5px] rotate-45' : ''}`} />
                <path d="M3 10h11" className={`transition-opacity duration-200 ${menuOpen ? 'opacity-0' : ''}`} />
                <path d="M3 15h14" className={`origin-center transition-transform duration-200 ${menuOpen ? '-translate-y-[5px] -rotate-45' : ''}`} />
              </svg> : menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* ── Mobile drawer + backdrop ───────────────────────────────────────── */}
        {/* Portaled to <body>: the nav's backdrop-blur makes it a containing block
            for fixed descendants, which would otherwise clamp the drawer to the
            56px bar height. Portaling resolves `fixed` against the viewport. */}
        {menuOpen && createPortal(
          <>
            {publicBar ? (
              <>
                <div className="fixed inset-0 top-[56px] z-[var(--z-overlay)] bg-ink/45 lg:hidden" onClick={() => setMenuOpen(false)} aria-hidden="true" />
                <div id="mobile-menu" data-lenis-prevent aria-label="Mobile navigation" className="mt-nav-overlay fixed inset-x-[10px] top-[62px] z-[var(--z-overlay)] max-h-[min(680px,calc(100dvh-74px))] overflow-y-auto rounded-xl border-2 border-[var(--border-1)] bg-white p-5 sm:inset-x-5 lg:hidden">
                  {mobileSection ? (
                    <>
                      <div className="mb-4 flex items-center justify-between border-b-2 border-[var(--border-1)] pb-3">
                        <button type="button" onClick={() => setMobileSection(null)} className="flex items-center gap-2 text-sm font-medium text-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose"><ChevronRight size={17} className="rotate-180" /> Go back</button>
                        <span className="text-xs font-semibold text-muted">{{ product: 'Product', solutions: "Who it's for", resources: 'Resources', company: 'Company' }[mobileSection]}</span>
                      </div>
                      <div className="space-y-4">
                        {PUBLIC_MOBILE_MENUS[mobileSection]?.map((group, index) => <div key={group.title || group.featured?.[0] || index} className={index ? 'border-t border-[var(--border-1)] pt-3.5' : ''}>
                          {group.title && <p className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">{group.title}</p>}
                          {group.items && <div className="space-y-1">{group.items.map(([label, href]) => {
                            const rowClass = 'flex min-h-11 items-center gap-3 rounded-sm px-2 text-[13px] font-medium text-ink hover:bg-pink-50 hover:no-underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose';
                            const rowBody = <><span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-sm border border-pink-200 bg-pink-50"><EditorialMenuIcon label={label} size={21} /></span><span className="min-w-0 flex-1 truncate">{label}</span><ChevronRight size={14} className="shrink-0 text-faint" /></>;
                            return href.startsWith('https://') ? <a key={href} href={href} target="_blank" rel="noopener noreferrer" className={rowClass}>{rowBody}</a> : <Link key={href} to={href} onClick={() => setMenuOpen(false)} className={rowClass}>{rowBody}</Link>;
                          })}</div>}
                          {group.cards && <div className="grid grid-cols-2 gap-2">{group.cards.map(([label, href, iconLabel]) => {
                            const cardClass = 'flex min-h-14 min-w-0 items-center gap-2 rounded-sm border border-[var(--border-1)] px-2 text-[12px] font-medium text-ink hover:bg-pink-50 hover:no-underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose';
                            const cardBody = <><span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-sm border border-pink-200 bg-pink-50"><EditorialMenuIcon label={iconLabel || label} size={19} /></span><span className="min-w-0 truncate">{label}</span></>;
                            return href.startsWith('https://') ? <a key={label} href={href} target="_blank" rel="noopener noreferrer" className={cardClass}>{cardBody}</a> : <Link key={href} to={href} onClick={() => setMenuOpen(false)} className={cardClass}>{cardBody}</Link>;
                          })}</div>}
                          {group.pills && <div className="flex flex-wrap gap-1.5">{group.pills.map(([label, href]) => <Link key={href} to={href} onClick={() => setMenuOpen(false)} className="inline-flex items-center rounded-full border border-[var(--border-1)] px-3 py-1.5 text-[12px] font-medium text-ink hover:border-primary hover:text-primary hover:no-underline">{label}</Link>)}</div>}
                          {group.featured && <Link to={group.featured[1]} onClick={() => setMenuOpen(false)} className="flex min-h-11 items-center justify-between rounded-sm bg-cream px-3.5 text-[13px] font-medium text-primary hover:bg-blush hover:no-underline">{group.featured[0]}<span aria-hidden="true">→</span></Link>}
                        </div>)}
                      </div>
                    </>
                  ) : (
                    <>
                      {[
                        ['Product', 'product'], ["Who it's for", 'solutions'], ['Resources', 'resources'], ['Company', 'company'],
                      ].map(([label, key]) => <button key={key} type="button" data-section={key} onClick={() => setMobileSection(key)} className="flex w-full items-center justify-between py-2.5 text-left text-[15.5px] font-medium text-ink hover:text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose">{label}<ChevronRight size={16} /></button>)}
                      <Link to="/pricing" onClick={() => setMenuOpen(false)} className="flex items-center justify-between py-2.5 text-[15.5px] font-medium text-ink hover:no-underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose">Pricing<ChevronRight size={16} /></Link>
                      <div className="mt-5 flex items-center gap-2">
                        {!user && <Link to="/explore" onClick={() => setMenuOpen(false)} className="inline-flex h-11 min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-full bg-cream px-2 text-[12px] font-medium text-ink hover:bg-blush hover:no-underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose min-[360px]:text-[12.5px]">Find Experts</Link>}
                        <Link to={hostPublic || guestPublic ? appHref : '/become-a-host'} onClick={() => setMenuOpen(false)} className="inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-full bg-primary px-2 text-[12px] font-medium text-white hover:bg-primary-dark hover:no-underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose min-[360px]:px-3 min-[360px]:text-[12.5px]">{hostPublic || guestPublic ? 'Open App' : 'Get Started - Free'} <ChevronRight size={15} className="shrink-0" /></Link>
                      </div>
                    </>
                  )}
                </div>
              </>
            ) : <>
            {/* Backdrop: dims + blocks the page behind the drawer (below the bar) */}
            <div
              className="fixed left-0 right-0 top-[59px] bottom-0 z-[var(--z-overlay)] bg-black/40 md:hidden"
              data-lenis-prevent
              onClick={() => setMenuOpen(false)}
              aria-hidden="true"
            />
            {/* Fixed full-height drawer */}
            <div
              id="mobile-menu"
              className="fixed top-[59px] right-0 bottom-0 z-[var(--z-overlay)] flex w-[82%] max-w-xs flex-col overflow-y-auto overscroll-contain bg-white pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] shadow-2xl md:hidden"
              style={menuSwipe.style}
              {...menuSwipe.handlers}
              data-lenis-prevent
              aria-label="Mobile navigation"
            >
            {onExplore && (
              <div className="px-2 pt-2">
                {OPEN_TYPES.map(type => (
                  <Link key={type} to={`/explore/${type}`} className="flex min-h-[var(--control-m)] items-center rounded-lg px-3 text-[13px] font-semibold text-ink hover:bg-primary/5 hover:text-primary hover:no-underline">{TYPES[type].label}</Link>
                ))}
              </div>
            )}
            {/* Nav links */}
            <div className="pt-2 space-y-0.5 px-1">
              {navItems.map((item) => {
                const active = isActive(item);
                const Icon   = item.icon;
                return (
                  <NavLink
                    key={item.href}
                    to={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={[
                      'flex items-center gap-3 px-3 py-3 text-[13px] font-medium rounded-lg transition-colors duration-150',
                      active
                        ? 'text-primary bg-primary/6'
                        : 'text-gray-600 hover:text-primary hover:bg-primary/5',
                    ].join(' ')}
                  >
                    <Icon
                      size={18}
                      strokeWidth={active ? 2.2 : 1.7}
                      className={`flex-shrink-0 ${active ? 'text-primary' : 'text-gray-400'}`}
                    />
                    <span className="flex-1">{item.label}</span>
                    {item.tag && (
                      <span className="px-1.5 h-[16px] rounded-full bg-amber-400 text-ink text-[10px] font-bold uppercase tracking-wide flex items-center">
                        {item.tag}
                      </span>
                    )}
                    {item.badge && badges[item.badge] > 0 && (
                      <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center">
                        {badges[item.badge]}
                      </span>
                    )}
                    {active && (
                      <span className="w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0" aria-hidden="true" />
                    )}
                  </NavLink>
                );
              })}
            </div>

            {/* Public (mobile): How It Works / Pricing / Explore / More, then the
                CTA. Industry + info collapsed so the drawer stays short.
                Hidden on /community — that section has no marketing nav. */}
            {showPublicNav && (
              <div className="px-2 pt-2 space-y-1.5">
                <Link to="/how-it-works" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium text-gray-600 hover:bg-primary/5 hover:text-primary hover:no-underline">
                  <Sparkles size={16} className="flex-shrink-0 text-gray-400" /> How It Works
                </Link>

                <Link to="/pricing" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium text-gray-600 hover:bg-primary/5 hover:text-primary hover:no-underline">
                  <Tag size={16} className="flex-shrink-0 text-gray-400" /> Pricing
                </Link>

                {/* Explore hidden from nav (see PublicCenterNav). /explore still live. */}

                {/* Product / Who it's for / Resources / Compare — collapsed accordions */}
                {MOBILE_SECTIONS.map((sec) => {
                  const SecIcon = sec.icon;
                  return (
                    <details key={sec.label} className="group rounded-lg">
                      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium text-gray-600 hover:bg-primary/5 [&::-webkit-details-marker]:hidden">
                        <SecIcon size={16} className="flex-shrink-0 text-gray-400" />
                        <span className="flex-1">{sec.label}</span>
                        <ChevronDown size={15} className="text-gray-400 transition-transform group-open:rotate-180" />
                      </summary>
                      <div className="space-y-0.5 pl-1 pt-0.5">
                        {sec.items.map((it) => {
                          const ItIcon = it.icon;
                          return (
                            <Link key={it.href} to={it.href} className="flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] text-gray-600 hover:bg-primary/5 hover:text-primary hover:no-underline">
                              {ItIcon && <ItIcon size={15} className="flex-shrink-0 text-gray-400" />}
                              {it.label}
                            </Link>
                          );
                        })}
                      </div>
                    </details>
                  );
                })}

                {/* Primary conversion CTA — last in the sequence */}
                <Link
                  to={user ? appHref : '/become-a-host'}
                  className="btn mt-1 block w-full rounded-lg bg-primary py-2.5 text-center text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-primary-dark hover:no-underline"
                >
                  {user ? 'Open App' : 'Get Started - Free'}
                </Link>
              </div>
            )}

            {/* Logged in: user info + dropdown items + logout */}
            {user && (
              <div className="pt-3 mt-1 border-t border-gray-100 px-1">
                {hostingView ? (
                  <>
                    {/* Host: photo + name + @username + membership */}
                    <div className="px-3 py-2 mb-1">
                      <VendorProfileHeader user={user} />
                      <MembershipButton user={user} onClick={() => setMenuOpen(false)} />
                    </div>
                    <div className="space-y-0.5">
                      <MenuLinks items={VENDOR_MENU} user={user} onNavigate={() => setMenuOpen(false)} />
                    </div>
                  </>
                ) : (
                  <>
                    {/* Guest: brand mark + "Hello," + last-booking name */}
                    <div className="px-3 py-2 mb-1">
                      <GuestProfileHeader appearance={appearance} name={guestName} />
                    </div>
                    <div className="space-y-0.5">
                      <MenuLinks items={GUEST_MENU} user={user} onNavigate={() => setMenuOpen(false)} />
                    </div>
                  </>
                )}

                {/* Logout */}
                <button
                  onClick={logout}
                  className="flex w-full items-center gap-3 px-3 py-2.5 mt-1 text-[13px] text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors duration-150"
                >
                  <LogOut size={16} className="flex-shrink-0" />
                  Logout
                </button>
              </div>
            )}
            </div>
            </>}
          </>,
          document.body
        )}
      </div>
    </nav>
    </header>
    </>
  );
};

export default Navbar;
