// Below the hero — The night sky: services on reading cards · steps through the moon’s phases · figures joined as a constellation · hosts on a zodiac wheel · clouded against clear sky · star-chart pricing.
// (Where the older notes below differ, this line wins.)
//
// /for/astrologers — bespoke, conversion-focused landing page for astrologers,
// Vedic astrologers, tarot readers & numerologists in India. (Sept-release rebuild.)
//
// STANDALONE page (not the data-driven ProfessionLanding template). Bespoke route
// PRECEDES /for/:profession in App.jsx. Keep in sync: App.jsx, prerender.mjs,
// sitemapService.js, Navbar "Who it's for" menu — the main thread wires those.
//
// Section ORDER follows CharteredAccountants; each section is its OWN design in a
// CELESTIAL cosmic-violet + gold system — mystical but clean, never gaudy. Distinct
// from every sibling page. Signature mechanics unique to this page: a circular
// "celestial" hero image in a thin gold ring with a violet mix-blend-multiply blob
// and an SVG constellation · a ZODIAC-RING radial service layout orbiting a gold
// emblem · a deep night-sky impact band with gold numerals joined by a constellation
// line. Other sections fresh: lunar-phase step path · constellation-of-tools panel ·
// interactive avatar-picker testimonials · night→dawn "sunrise" comparison · two
// starlit pricing cards · editorial about with a real image. Only nav/hero-shell/
// footer (shared shell) resemble sibling pages.
//
// IMAGES: the six real integration logos and the two astrologer avatar SVGs
// (initial-disc fallback for the rest). Hero + about use icon art (no mascot
// illustrations). Descriptive alt on each; no empty placeholders.
//
// HONESTY: Meeticulous is a scheduling + payment tool. NO prediction-accuracy or
// outcome claims. Testimonials are real, consented Meeticulous hosts (data/testimonials.js),
// about ADMIN relief (bookings, no-shows, upfront fees). Trust facts are
// verifiable only. JSON-LD carries NO aggregateRating / review.
//
// A11Y: single <h1>, ordered headings, real <button>/<a>, aria-labels on icon-only
// controls + the testimonial picker (tablist), accordion aria-expanded, AA-contrast
// palette (violet #4C1D95 ≈ 10:1 on white; gold used as fill / on-dark only), visible
// focus, NO hover uplift, all motion guarded by prefers-reduced-motion, Reveal guards
// its own.

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight, Check, X, Star, Moon, Sparkles,
  CalendarCheck, LayoutDashboard, MessageCircle, 
  BellRing, MapPin, Users, Lock, Receipt, BadgePercent,
  Heart, Briefcase, Compass, Hash, Flame, HandHeart,
} from 'lucide-react';
import Reveal from '../../components/home/Reveal';
import Seo from '../../components/common/Seo';
import { ogCard } from '../../config/ogImages';
import IconArt from '../../components/common/IconArt';
import useLenis from '../../hooks/useLenis';
import { SITE_URL, professionGraphJsonLd } from '../../utils/seo';
import { FREE_PLAN, PREMIUM_PLAN, PREMIUM_ANNUAL_SAVE_PCT, PREMIUM_YEARLY_PER_MONTH } from '../../data/plans';
import razorpayLogo from '../enterprise-v2/assets/logo/razorpay.png';
import meetLogo from '../enterprise-v2/assets/logo/meet.svg';
import calendarLogo from '../enterprise-v2/assets/logo/calendar.svg';
import PageGuides from '../../components/common/PageGuides';
import PageByline from '../../components/common/PageByline';
import ForFaqIntro from '../../components/common/ForFaqIntro';
import { pickTestimonials } from '../../data/testimonials';
import firstNameOf from '../../utils/firstName';
import './forTheme.css';
import { ServiceCards, StepScene } from './handParts';
import { tabKeys } from './tabKeys';
import { FEES_LINE } from './planFacts';

const WHATSAPP_LOGO = '/for/astrologers/whatsapp.svg'; // green WhatsApp mark (public asset)

const START = '/become-a-host';      // real host signup funnel
const START_PRO = '/become-a-host?plan=premium'; // Go Pro carries plan intent (B9)

/* ─────────────────────────────  CONTENT  ────────────────────────────── */

const HERO_TRUST = ['No credit card required', 'Setup in minutes', 'Built for Indian astrologers'];


// Zodiac-ring services — the consultations an astrologer sells on Meeticulous.
const SERVICES = [
  { icon: Moon, label: 'Horoscope Reading', desc: 'Birth-chart readings, by slot.' },
  { icon: Heart, label: 'Love & Relationship', desc: 'Compatibility and guidance.' },
  { icon: Briefcase, label: 'Career & Finance', desc: 'Timing and direction calls.' },
  { icon: HandHeart, label: 'Health & Wellness', desc: 'Remedial well-being guidance.' },
  { icon: Compass, label: 'Vastu Consultation', desc: 'Home and workplace alignment.' },
  { icon: Hash, label: 'Numerology', desc: 'Name and number analysis.' },
  { icon: Flame, label: 'Puja & Remedies', desc: 'Ritual guidance and remedies.' },
  { icon: Sparkles, label: 'Life Guidance', desc: "Open sessions for life's questions." },
];

// Lunar-phase step path (3-step).
const STEPS = [
  { title: 'Create & share your page', icon: LayoutDashboard, desc: 'Set up your practice, your services and your available hours, then share your booking link anywhere.' },
  { title: 'Seekers book & pay', icon: CalendarCheck, desc: 'Clients pick a reading and a time, and pay your fee upfront — no DMs, no back-and-forth.' },
  { title: 'Everyone gets reminded', icon: BellRing, desc: 'You and your client get automatic confirmations and WhatsApp reminders before the session.' },
];

// REAL Meeticulous integrations only.
const TOOLS = [
  { name: 'Google Calendar', logo: calendarLogo, sub: 'Busy times blocked, bookings added to your calendar' },
  { name: 'WhatsApp', logo: WHATSAPP_LOGO, sub: 'Send reminders and updates' },
  { name: 'Google Meet', logo: meetLogo, sub: 'Auto-add a video link to every reading' },
  { name: 'Razorpay', logo: razorpayLogo, sub: 'Payments and refunds' },
];

// Night-sky impact band — honest, verifiable (no fabricated client counts).
const IMPACT_STATS = [
  { value: '0%', desc: 'Meeticulous platform commission on paid appointments, on Pro.', icon: BadgePercent },
  { value: '< 5 min', desc: 'To set up your services and go live with your own page.', icon: Sparkles },
  { value: '24/7', desc: 'Seekers book a reading any time — no phone, no waiting.', icon: CalendarCheck },
];

// Real, consented hosts only (data/testimonials.js). Invented quotes removed 2026-12-10.
const TESTIMONIALS = pickTestimonials(['Performance Marketer', 'Salesforce Developer'], 6);

// Sunrise comparison — night (without) → dawn (with).
const WITHOUT = ['Endless DMs just to fix a time', 'No-shows quietly waste your day', 'Chasing the fee after the reading', 'Reminders sent by hand, one by one'];
const WITH_BAS = ['Seekers pick a slot themselves', 'Paid upfront — fewer no-shows', 'Fee collected before you begin', 'Automatic WhatsApp reminders'];

// Why choose — supporting points in the About section.
const WHY = [
  { icon: MapPin, title: 'Built for India', desc: 'Designed around Indian astrologers, UPI payments, GST and the way seekers already reach you.' },
  { icon: Users, title: 'Easy for Your Seekers', desc: 'No signup or app to install — clients open your link, pick a slot and pay in seconds.' },
  { icon: MessageCircle, title: 'WhatsApp First', desc: 'Confirmations and reminders go out on the channel your clients already live on.' },
  { icon: Lock, title: 'Private & Secure', desc: 'Sessions and client details stay confidential; payments are Razorpay-secured.' },
];

// Honest trust strip — verifiable facts only, NOT fabricated reading counts.
const TRUST_STRIP = [
  { icon: BadgePercent, value: '0%', label: 'Meeticulous platform commission on Pro appointments' },
  { icon: Receipt, value: 'Clear GST', label: 'GST invoice for the Meeticulous platform fee' },
  { icon: Lock, value: 'UPI + Cards', label: 'Razorpay signature-verified payments' },
  { icon: MapPin, value: 'Made in India', label: 'Encrypted in transit and at rest · DPDP Act 2023' },
];

const FAQ = [
  { q: 'Is Meeticulous suitable for astrologers and tarot readers?', a: 'Yes. Whether you read birth charts, tarot or numbers, Meeticulous manages your services, availability, client bookings, payments and reminders from one place — so you can run sessions without the manual coordination. It works for one astrologer’s calendar per account. It is a scheduling and payment tool.' },
  { q: 'Can seekers book a reading online?', a: 'Yes. Clients open your booking link, choose a service such as a horoscope reading or a Vastu consultation, pick a convenient slot and confirm — no DMs or waiting for a reply.' },
  { q: 'Can I share my booking link on Instagram and WhatsApp?', a: 'Yes. Your booking link works anywhere — put it in your Instagram bio, share it on WhatsApp status, in your email signature or on your website. One link handles every booking request.' },
  { q: 'Can I send WhatsApp reminders?', a: 'Yes. Meeticulous sends automatic booking confirmations and reminders over WhatsApp and email before each session, which cuts no-shows. WhatsApp reminders are included on the Pro plan (and free for your first 14 days of bookings on the Starter plan, then reminders go by email).' },
  { q: 'Can I collect the consultation fee upfront?', a: 'Yes. Collect your fee before the session through Razorpay — UPI, cards or netbanking. Upfront payment cuts no-shows.' },
  { q: 'Can I offer readings online and in person?', a: 'Yes. Offer online sessions with automatic Google Meet links, or mark a service as in-person at your space — or both. Seekers pick the mode that suits them.' },
  { q: 'Can I manage multiple services?', a: 'Yes. Create as many services as you need — horoscope readings, love and career guidance, Vastu, numerology, puja and remedies — each with its own duration, price and availability.' },
  { q: 'Do I need any technical knowledge?', a: 'No. Setup takes minutes and needs no technical skills. You add your services and hours, and your booking page is ready to share — your clients need nothing more than the link.' },
  { q: 'Can I manage more than one astrologer?', a: 'Not in parallel yet. Meeticulous is built for one bookable calendar per account: services on one account share a single calendar, so two astrologers cannot be booked for the same slot, and bookings are not assigned to a team member. Until team scheduling ships, each astrologer can run their own account and booking link.' },
  { q: 'Is there a free plan?', a: 'Yes. The Starter plan is free forever — an online booking page, unlimited paid services and bookings, UPI payments, and 24-hour and 1-hour reminders — with a 9% commission per paid appointment. Pro takes appointment commission to 0% and adds WhatsApp automation and growth tools.' },
];


/* ─────────────────────────────  PRIMITIVES  ────────────────────────────── */

/* The moon at each step: crescent, half, full. */
function BigMoon({ i }) {
  return (
    <svg viewBox="0 0 140 140" className="h-36 w-36">
      <circle cx="70" cy="70" r="66" fill="none" stroke="var(--ca-accent)" strokeWidth="2" strokeDasharray="2 9" strokeLinecap="round" /><circle cx="70" cy="70" r="52" fill="var(--ca-primary)" />
      {i === 0 && <path d="M70 18a52 52 0 0 1 0 104 62 62 0 0 0 0-104Z" fill="var(--ca-accent)" />}
      {i === 1 && <path d="M70 18a52 52 0 0 1 0 104Z" fill="var(--ca-accent)" />}
      {i === 2 && <><circle cx="70" cy="70" r="52" fill="var(--ca-accent)" /><g fill="rgba(76,29,149,.16)"><circle cx="54" cy="56" r="10" /><circle cx="86" cy="78" r="13" /><circle cx="60" cy="92" r="7" /></g></>}
    </svg>
  );
}
/* Rays behind the emblem of a reading card. */
function Sunburst() {
  return <svg aria-hidden="true" viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" stroke="var(--ca-accent)" strokeWidth="2" strokeLinecap="round">{Array.from({ length: 24 }, (_, n) => <path key={n} d={`M50 ${n % 2 ? 9 : 3}v${n % 2 ? 7 : 13}`} transform={`rotate(${n * 15} 50 50)`} />)}</svg>;
}
/* Clouds across the sky; gone on a clear night. */
function Clouds() {
  return <svg aria-hidden="true" viewBox="0 0 640 120" preserveAspectRatio="xMidYMid slice" className="absolute inset-x-0 top-0 h-28 w-full" fill="rgba(255,255,255,0.13)"><path d="M-10 70c0-24 34-32 48-14 12-28 60-24 64 6 26-6 40 24 18 34H-10ZM250 52c0-26 38-34 52-14 14-30 68-24 70 8 30-6 42 28 18 36H264c-18 0-22-22-14-30ZM500 78c0-22 34-30 46-12 14-26 58-20 62 8 26-6 40 24 22 34H512c-16 0-20-22-12-30Z" /></svg>;
}
/* A chart of the heavens across the top of a plan. */
function StarChart({ pro }) {
  const c = pro ? 'var(--ca-accent)' : 'var(--ca-primary)';
  return (
    <svg aria-hidden="true" viewBox="0 0 300 110" className="relative mx-auto mb-5 block h-28 w-full" fill="none" stroke={c}>
      <circle cx="150" cy="55" r="52" strokeWidth="2.5" /><circle cx="150" cy="55" r="36" strokeWidth="1.5" strokeDasharray="2 5" /><path d="M150 3v104M98 55h104M113 18l74 74M187 18l-74 74" strokeWidth="1" opacity=".5" />
      <path d="m126 36 20 14 26-16 8 34-34 20" strokeWidth="2" /><g fill={c} stroke="none">{[[126, 36], [146, 50], [172, 34], [180, 68], [146, 88], [40, 30], [66, 78], [246, 24], [266, 76]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="4" />)}</g>
    </svg>
  );
}

function CtaButton({ to, children, variant = 'solid', className = '' }) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition-all hover:no-underline';
  const styles = {
    solid: 'text-white shadow-[0_6px_20px_-6px_rgba(76,29,149,0.55)] hover:brightness-110',
    ghost: 'border-2 border-[color:var(--ca-ink)]/12 bg-white text-[color:var(--ca-ink)] hover:border-[color:var(--ca-primary)]/40',
  };
  return (
    <Link
      to={to}
      className={`${base} ${styles[variant]} ${className}`}
      style={variant === 'solid' ? { background: 'linear-gradient(120deg, var(--ca-deep), var(--ca-primary))' } : undefined}
    >
      {children}
    </Link>
  );
}

// A small, decorative SVG constellation — dots joined by faint gold lines.
function Constellation({ className = '', stroke = 'rgba(234,179,8,0.55)', dot = '#EAB308' }) {
  return (
    <svg aria-hidden viewBox="0 0 200 140" className={`pointer-events-none ${className}`}>
      <polyline points="16,120 54,64 96,88 132,34 184,60" fill="none" stroke={stroke} strokeWidth="1" />
      {[[16, 120], [54, 64], [96, 88], [132, 34], [184, 60]].map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r={i === 3 ? 3.4 : 2.2} fill={dot} />
      ))}
    </svg>
  );
}

// Lunar-phase glyph for the step path (crescent → half → full).

// One zodiac-ring / grid service card (shared by the desktop ring + mobile grid).

// Interactive testimonial "avatar picker" — a constellation of hosts; click a
// face to reveal that quote. Real avatar image, else an initial disc.
function TestimonialPicker() {
  const [active, setActive] = useState(0);
  const t = TESTIMONIALS[active];
  return (
    <div className="mt-12 grid items-center gap-10 lg:grid-cols-[1fr_1fr] lg:min-h-[480px]">
      <div role="tabpanel" id="host-panel" aria-labelledby={`host-tab-${active}`}>
        <AnimatePresence mode="wait">
          <motion.figure
            key={active}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="relative rounded-3xl border-2 bg-white p-8 sm:p-10" style={{ borderColor: 'var(--ca-accent)' }}
          >
            <span aria-hidden className="font-heading text-5xl leading-none" style={{ color: 'color-mix(in srgb, var(--ca-accent) 60%, white)' }}>&ldquo;</span>
            <blockquote className="mt-2 text-lg leading-relaxed text-[color:var(--ca-ink)] sm:text-xl">{t.quote}</blockquote>
            <figcaption className="mt-4 border-t border-black/[0.06] pt-4">
              <div className="font-heading text-[15px] font-bold text-[color:var(--ca-ink)]">{t.name}</div>
              <div className="text-[13px] text-slate-600">{t.role}</div>
            </figcaption>
          </motion.figure>
        </AnimatePresence>
      </div>

      <div role="tablist" aria-label="Choose a host to read their words" className="relative mx-auto grid grid-cols-3 gap-4 sm:max-w-[460px] sm:p-16">
        {/* the zodiac wheel they sit on */}
        <svg aria-hidden="true" viewBox="0 0 460 460" className="pointer-events-none absolute left-1/2 top-1/2 hidden h-[460px] w-[460px] -translate-x-1/2 -translate-y-1/2 sm:block" fill="none" stroke="var(--ca-primary)"><circle cx="230" cy="230" r="226" strokeWidth="3" /><circle cx="230" cy="230" r="192" strokeWidth="1.5" />{Array.from({ length: 12 }, (_, n) => <g key={n} transform={`rotate(${n * 30} 230 230)`}><path d="M230 4v34" strokeWidth="2" /><circle cx="230" cy="21" r="5" transform="rotate(15 230 230)" fill="var(--ca-accent)" stroke="none" /></g>)}</svg>
        {TESTIMONIALS.map((p, i) => {
          const on = i === active;
          return (
            <button
              key={p.name}
              type="button"
              role="tab"
              id={`host-tab-${i}`}
              aria-selected={on}
              aria-controls="host-panel"
              {...tabKeys(i, active, TESTIMONIALS.length, setActive)}
              aria-label={`${p.name}, ${p.role}`}
              onClick={() => setActive(i)}
              className="group flex flex-col items-center gap-2 rounded-2xl p-2 transition-colors hover:bg-[color:var(--ca-cream)]"
            >
              {p.avatar ? (
                <img
                  src={p.avatar}
                  alt={p.name}
                  loading="lazy"
                  width={56}
                  height={56}
                  className="h-14 w-14 rounded-full object-cover ring-2 transition-all"
                  style={{ boxShadow: on ? '0 0 0 3px var(--ca-accent)' : 'none', outlineColor: 'transparent' }}
                />
              ) : (
                <span
                  className="flex h-14 w-14 items-center justify-center rounded-full text-lg font-bold text-white transition-all"
                  style={{ background: 'var(--ca-primary)', boxShadow: on ? '0 0 0 3px var(--ca-accent)' : 'none' }}
                >
                  {p.name.charAt(0)}
                </span>
              )}
              <span className={`text-[11px] font-semibold leading-tight ${on ? 'text-[color:var(--ca-primary)]' : 'text-slate-600'}`}>{firstNameOf(p.name)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function FaqAccordion() {
  const [open, setOpen] = useState(0);
  const renderItem = (f, i) => {
    const isOpen = open === i;
    return (
      <div key={f.q} className="overflow-hidden rounded-[16px] border bg-white transition-colors" style={{ borderColor: isOpen ? 'var(--ca-primary)' : 'rgba(17,17,17,0.08)' }}>
        <button
          type="button"
          onClick={() => setOpen(isOpen ? -1 : i)}
          aria-expanded={isOpen}
          className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-semibold text-[color:var(--ca-ink)]"
        >
          {f.q}
          <Star size={26} aria-hidden="true" className="flex-shrink-0 transition-colors duration-200" style={{ color: 'var(--ca-primary)' }} fill={isOpen ? 'var(--ca-accent)' : 'transparent'} />
        </button>
        <AnimatePresence initial={false}>
          {isOpen && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
              <p className="px-5 pb-4 text-[14.5px] leading-relaxed text-slate-600">{f.a}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };
  return (
    <div className="space-y-3">{FAQ.map((f, i) => renderItem(f, i))}</div>
  );
}

/* ─────────────────────────────  PAGE  ────────────────────────────── */

export default function Astrologers() {
  useLenis();
  const [yearly, setYearly] = useState(true);

  const canonical = `${SITE_URL}/for/astrologers`;
  const seo = {
    title: 'Appointment Booking Software for Astrologers | Meeticulous',
    description: 'Appointment booking software for astrologers and tarot readers in India. Seekers book readings online, fees upfront. 0% appointment commission on Pro.',
    keywords: 'appointment booking software for astrologers, astrology consultation booking, book astrology reading online, tarot booking software, numerology appointment scheduling, Vedic astrologer booking page India, astrologer scheduling software',
    ogTitle: 'Your astrology practice runs on readings. Let Meeticulous run the bookings.',
    ogDescription: 'Seekers book readings, pay upfront and get WhatsApp reminders — automatically. The booking page every astrologer in India should already have.',
  };

  // One @graph (WebSite · Organization · WebPage · SoftwareApplication · Service ·
  // HowTo · FAQPage · BreadcrumbList), cross-linked by @id. See seo.js. No
  // aggregateRating by design — a profession page has no reviews of its own.
  const jsonLd = professionGraphJsonLd({
    canonical,
    name: seo.title,
    description: seo.description,
    breadcrumbName: 'For Astrologers & Vedic Consultants',
    serviceType: 'Appointment booking software for astrologers and Vedic consultants',
    steps: STEPS,
    faqs: FAQ,
    appOffers: [
      { price: 0, name: `${FREE_PLAN.name} plan` },
      { price: PREMIUM_PLAN.yearly, name: `${PREMIUM_PLAN.name} plan (yearly)` },
    ],
  });

  // Celestial cosmic-violet + gold. Legacy --ca-* names kept (shared classNames depend on them).
  const styleVars = {
    '--ca-primary': '#4C1D95', // cosmic violet — text/links/fills, ~10:1 on white
    '--ca-accent': '#EAB308',  // gold / star — fills & on-dark accents (not body text on white)
    '--ca-ink': '#1E1633',     // deep indigo-slate text
    '--ca-cream': '#F5F3FF',   // violet-50 section bg
    '--ca-grey': '#F3F1F8',    // light section bg
    '--ca-deep': '#170F33',    // night-sky base
  };

  return (
    <div className="for-theme astro-cosmic overflow-x-clip bg-white text-[color:var(--ca-ink)]" style={styleVars}>
      <style>{`
        .astro-cosmic .cosmic-stars{position:absolute;inset:0;overflow:hidden;pointer-events:none}
        .astro-cosmic .cosmic-stars::before,.astro-cosmic .cosmic-stars::after{content:'';position:absolute;inset:-12%;background-repeat:no-repeat}
        .astro-cosmic .cosmic-stars::before{
          background-image:
            radial-gradient(1.6px 1.6px at 12% 22%, #fff, transparent),
            radial-gradient(1.4px 1.4px at 78% 14%, #EAB308, transparent),
            radial-gradient(2px 2px at 32% 68%, #fff, transparent),
            radial-gradient(1.2px 1.2px at 60% 40%, #C4B5FD, transparent),
            radial-gradient(1.6px 1.6px at 88% 60%, #fff, transparent),
            radial-gradient(1.2px 1.2px at 46% 86%, #EAB308, transparent);
          animation: cosmic-twinkle 4s ease-in-out infinite, cosmic-drift 9s ease-in-out infinite alternate;
        }
        .astro-cosmic .cosmic-stars::after{
          background-image:
            radial-gradient(1.2px 1.2px at 22% 48%, #C4B5FD, transparent),
            radial-gradient(1.6px 1.6px at 68% 78%, #fff, transparent),
            radial-gradient(1.2px 1.2px at 92% 30%, #fff, transparent),
            radial-gradient(2px 2px at 8% 80%, #EAB308, transparent),
            radial-gradient(1.2px 1.2px at 54% 12%, #fff, transparent);
          animation: cosmic-twinkle 5.5s ease-in-out infinite 1s, cosmic-drift 11s ease-in-out infinite alternate-reverse;
        }
        @keyframes cosmic-twinkle{0%,100%{opacity:.35}50%{opacity:1}}
        @keyframes cosmic-drift{from{transform:translateY(0)}to{transform:translateY(-12px)}}
        .astro-cosmic .zodiac-spin{animation: zodiac-rot 100s linear infinite}
        @keyframes zodiac-rot{to{transform:rotate(360deg)}}
        @media (prefers-reduced-motion: reduce){
          .astro-cosmic .cosmic-stars::before,.astro-cosmic .cosmic-stars::after,.astro-cosmic .zodiac-spin{animation:none!important}
        }
      `}</style>

      <Seo
        title={seo.title}
        description={seo.description}
        keywords={seo.keywords}
        canonical={canonical}
        robots="index, follow, max-image-preview:large, max-snippet:-1"
        siteName="Meeticulous"
        locale="en_IN"
        themeColor="#4C1D95"
        ogTitle={seo.ogTitle}
        ogDescription={seo.ogDescription}
        image={ogCard('for-astrologers')}
        jsonLd={jsonLd}
      />

      {/* ═══════════════ 2 · HERO (celestial circular image + constellation) ═══════════════ */}
      <section id="top" className="relative nav-bleed bg-white">
        {/* HERO BAND — full-width wide scene as the background; the photo's white
            left half holds the text, and the band fills the fold. */}
        <div className="relative lg:flex lg:flex-col lg:min-h-[calc(100svh_-_var(--public-nav-h))]">
          {/* DESKTOP — background photo (kept sharp) */}
          <img
            src="/images/hero/astro-hero-wide.webp"
            alt="An astrologer at a desk with a laptop, a zodiac wheel and Vedic astrology books, counting a consultation fee."
            width={1842}
            height={854}
            className="pointer-events-none absolute inset-0 z-0 hidden h-full w-full object-contain object-right lg:block"
          />

          {/* TEXT — aligned to the page content edge, over the white area */}
          <div className="relative z-10 flex items-center px-5 sm:px-8 lg:flex-1 lg:py-16 lg:pl-[max(2rem,calc((100vw_-_80rem)/2))] lg:pr-8">
            <div className="w-full py-14 text-center sm:py-16 lg:max-w-[38rem] lg:py-0 lg:text-left">
              <Reveal as="h1" instant className="font-heading text-[clamp(1.5rem,3.6vw,2.5rem)] font-extrabold leading-[1.1] tracking-[-0.02em] text-[color:var(--ca-ink)]">
                Appointment booking software for{' '}
                <span style={{ color: 'var(--ca-primary)' }}>astrologers.</span> Paid before the reading.
              </Reveal>
              <Reveal as="p" instant delay={0.05} className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg lg:mx-0">
                Meeticulous is appointment booking software for astrologers — seekers book and pay for readings online, while WhatsApp reminders and one calm dashboard handle the rest.
              </Reveal>
              <Reveal instant delay={0.1} className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:gap-4 lg:justify-start">
                <CtaButton to={START} className="w-full sm:w-auto">Create Your Booking Page <ArrowRight size={16} /></CtaButton>
                <Link to="/team/book-a-demo-for-meeticulous" className="group inline-flex items-center gap-1.5 text-sm font-semibold text-[color:var(--ca-ink)] transition-colors hover:text-[color:var(--ca-primary)] hover:no-underline">
                  Book A Demo <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
                </Link>
              </Reveal>
              <Reveal instant delay={0.14} className="lg:max-w-[28rem] mt-8 hidden lg:flex flex-wrap items-center justify-center gap-x-5 gap-y-2 lg:justify-start">
                {HERO_TRUST.map((t) => (
                  <span key={t} className="flex items-center gap-1.5 text-[13px] font-medium text-slate-600">
                    <Check size={14} style={{ color: 'var(--ca-primary)' }} /> {t}
                  </span>
                ))}
              </Reveal>
            </div>
          </div>

        </div>

      </section>

      {/* ═══════════════ 3 · SERVICES (zodiac ring) ═══════════════ */}
      <section id="usecases" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Appointment booking software for astrologers, <span style={{ color: 'var(--ca-primary)' }}>built around how you work.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-4 text-base text-slate-600">
              From birth-chart readings to Vastu, numerology and remedies — set up every service, each with its own price, duration and availability.
            </Reveal>
          </div>

          <ServiceCards items={SERVICES} cols={4} grid="gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {(s) => (
              // a reading card: gold keyline, emblem in its rays
              <span className="flex h-full flex-col rounded-2xl p-3 text-center text-white transition-[filter] duration-200 group-hover:brightness-125" style={{ background: 'var(--ca-deep)' }}>
                <span className="relative flex flex-1 flex-col items-center rounded-lg border-2 px-4 pb-8 pt-7" style={{ borderColor: 'var(--ca-accent)' }}>
                  {['left-2 top-2', 'right-2 top-2', 'bottom-2 left-2', 'bottom-2 right-2'].map((c) => <Star key={c} size={12} aria-hidden="true" className={`absolute ${c}`} style={{ color: 'var(--ca-accent)' }} fill="currentColor" />)}
                  <span className="relative flex h-28 w-28 items-center justify-center"><Sunburst /><span className="flex h-16 w-16 items-center justify-center rounded-full" style={{ background: 'var(--ca-accent)', color: 'var(--ca-deep)' }}><s.icon size={28} aria-hidden="true" /></span></span>
                  <span className="mt-5 block font-heading text-[17px] font-bold">{s.label}</span>
                  <span className="mt-1.5 block text-[13.5px] leading-relaxed text-white/80">{s.desc}</span>
                </span>
              </span>
            )}
          </ServiceCards>
        </div>
      </section>

      {/* ═══════════════ 4 · HOW IT WORKS (lunar-phase path) ═══════════════ */}
      <section id="how" className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              From &ldquo;when are you free?&rdquo; to <span style={{ color: 'var(--ca-primary)' }}>booked in minutes.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-slate-600">No DMs, no back-and-forth. Your seekers book themselves.</Reveal>
          </div>
          <div className="relative">
            {/* the moon's path across the night */}
            <svg aria-hidden="true" viewBox="0 0 900 150" preserveAspectRatio="none" className="absolute inset-x-0 top-0 hidden h-[150px] w-full sm:block" fill="none"><path d="M0 130Q450-20 900 130" stroke="var(--ca-accent)" strokeWidth="2" strokeDasharray="2 9" strokeLinecap="round" vectorEffect="non-scaling-stroke" /></svg>
            <StepScene steps={STEPS} cols="sm:grid-cols-3" artClass="h-[150px]" art={(i) => <BigMoon i={i} />} />
          </div>
          <Reveal delay={0.1} className="mt-12 text-center">
            <CtaButton to={START}>Claim Your Booking Link <ArrowRight size={16} /></CtaButton>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 5 · INTEGRATIONS (constellation of tools) ═══════════════ */}
      <section id="features" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Works with the tools you <span style={{ color: 'var(--ca-primary)' }}>already use.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-slate-600">
              Connect your calendar, video meetings, payments and WhatsApp — Meeticulous fits your workflow, no rewiring.
            </Reveal>
          </div>
          <Reveal delay={0.08} className="relative mt-12 overflow-hidden rounded-[24px] p-6 sm:p-8" style={{ background: "linear-gradient(160deg, var(--ca-cream), var(--mt-white))", border: '1px solid rgba(76,29,149,0.08)' }}>
            <Constellation aria-hidden className="absolute -right-4 -top-2 w-44 opacity-50" stroke="rgba(76,29,149,0.35)" dot="#4C1D95" />
            <div className="relative grid gap-4 sm:grid-cols-2">
              {TOOLS.map((t, i) => (
                <Reveal key={t.name} delay={(i % 3) * 0.06}>
                  <div className="flex items-center gap-3.5 rounded-2xl border border-black/[0.07] bg-white px-4 py-3.5 transition-colors hover:border-[color:var(--ca-primary)]/30">
                    <img src={t.logo} alt={`${t.name} logo`} loading="lazy" width={36} height={36} className="h-9 w-9 flex-shrink-0 object-contain" />
                    <div className="min-w-0">
                      <div className="text-sm font-bold leading-tight text-[color:var(--ca-ink)]">{t.name}</div>
                      <div className="mt-0.5 text-xs leading-snug text-slate-600">{t.sub}</div>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </Reveal>
          <Reveal delay={0.1} className="mt-10 text-center">
            <Link to="/appointment-booking-software" className="inline-flex items-center gap-2 text-sm font-semibold hover:no-underline" style={{ color: 'var(--ca-primary)' }}>
              Explore All Features <ArrowRight size={16} />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 6 · IMPACT (night-sky constellation band) ═══════════════ */}
      <section className="relative overflow-hidden px-5 py-20 sm:px-8 lg:py-24" style={{ background: 'radial-gradient(120% 120% at 50% 0%, #2c2166 0%, var(--ca-deep) 60%)' }}>
        <div className="cosmic-stars" aria-hidden />
        <div className="relative mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
              Real impact, <span style={{ color: 'var(--ca-accent)' }}>real numbers.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mx-auto mt-4 max-w-xl text-base text-white/70">
              Small stats, big difference — what actually changes when you go live with Meeticulous. See bookings, revenue and repeat seekers in one place.
            </Reveal>
          </div>
          <div className="relative mt-14">
            {/* three bright stars, one constellation */}
            <svg aria-hidden="true" viewBox="0 0 900 200" preserveAspectRatio="none" className="absolute inset-x-0 top-0 hidden h-[200px] w-full sm:block" fill="none"><path d="M0 40 150 100 300 170 450 100 600 30 750 100 900 150" stroke="var(--ca-accent)" strokeWidth="1.5" strokeDasharray="4 6" vectorEffect="non-scaling-stroke" /></svg>
            <div className="relative grid gap-10 sm:grid-cols-3">
              {IMPACT_STATS.map((s, i) => (
                <Reveal key={s.value} delay={i * 0.08} className="text-center">
                  <div className="relative mx-auto flex h-[200px] w-[200px] items-center justify-center">
                    <svg aria-hidden="true" viewBox="0 0 200 200" className="absolute inset-0 h-full w-full"><path d="M100 0 116 62 171 29 138 84 200 100 138 116 171 171 116 138 100 200 84 138 29 171 62 116 0 100 62 84 29 29 84 62Z" fill="var(--ca-accent)" /><circle cx="100" cy="100" r="58" fill="var(--ca-deep)" stroke="var(--ca-accent)" strokeWidth="3" /></svg>
                    <span className="relative whitespace-nowrap font-heading text-[26px] font-extrabold tracking-tight text-white">{s.value}</span>
                  </div>
                  <p className="mx-auto mt-4 max-w-[16rem] text-[14.5px] leading-relaxed text-white/85">{s.desc}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════ 7 · TESTIMONIALS (avatar picker) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" delay={0.05} className="mt-3 font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Hosts who swapped the <span style={{ color: 'var(--ca-primary)' }}>DMs for a link.</span>
            </Reveal>
            <Reveal as="p" delay={0.08} className="mt-3 text-sm text-slate-600">Real Meeticulous hosts on the admin — not the charts.</Reveal>
          </div>
          <Reveal delay={0.1}><TestimonialPicker /></Reveal>
        </div>
      </section>

      {/* ═══════════════ 8 · COMPARISON (night → dawn) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-grey)' }}>
        <div className="mx-auto max-w-3xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              The <span style={{ color: 'var(--ca-primary)' }}>Meeticulous</span> difference.
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-slate-600">See how a consultation changes from the manual night to a booked dawn.</Reveal>
          </div>
          <Reveal delay={0.08} className="mt-12 overflow-hidden rounded-[22px] border border-black/[0.07] shadow-[0_28px_70px_-40px_rgba(76,29,149,0.4)]">
            {/* night band — without */}
            <div className="relative overflow-hidden px-7 py-8 sm:px-10" style={{ background: 'radial-gradient(120% 140% at 50% 0%, #2c2166, var(--ca-deep))' }}>
              <Clouds />
              <div className="relative">
                <div className="text-xs font-bold text-white/70">Without Meeticulous · the long night</div>
                <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                  {WITHOUT.map((w) => (
                    <li key={w} className="flex items-start gap-3 text-sm text-white/70">
                      <span className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-white/10 text-white/60"><X size={12} /></span>{w}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            {/* horizon — the dawn line */}
            <div aria-hidden className="h-1.5 w-full" style={{ background: "linear-gradient(90deg, var(--ca-primary), var(--ca-accent), var(--ca-primary))" }} />
            {/* dawn band — with */}
            <div className="relative overflow-hidden bg-white px-7 py-8 sm:px-10">
              <svg aria-hidden="true" viewBox="0 0 160 120" className="absolute right-0 top-0 hidden h-24 w-32 sm:block" fill="var(--ca-accent)"><circle cx="112" cy="42" r="24" /><path d="m30 20 4 11 11 4-11 4-4 11-4-11-11-4 11-4ZM56 70l3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" /></svg>
              <div className="text-xs font-bold" style={{ color: 'var(--ca-primary)' }}>With Meeticulous · a booked dawn</div>
              <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                {WITH_BAS.map((w) => (
                  <li key={w} className="flex items-start gap-3 text-sm font-medium text-[color:var(--ca-ink)]">
                    <span className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full text-white" style={{ background: 'var(--ca-primary)' }}><Check size={12} /></span>{w}
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 9 · PRICING (two starlit cards + toggle) ═══════════════ */}
      <section id="pricing" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-4xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Start free. Upgrade to Pro for <span style={{ color: 'var(--ca-primary)' }}>0% appointment commission</span> when you are ready.
            </Reveal>
            <Reveal as="p" delay={0.06} className="mx-auto mt-4 max-w-xl text-base text-slate-600">Choose a plan that fits your practice today. Upgrade when you need more.</Reveal>
          </div>
          <Reveal delay={0.08} className="mt-8 flex items-center justify-center gap-3">
            <button type="button" onClick={() => setYearly(false)} className={`text-sm font-semibold transition-colors ${!yearly ? 'text-[color:var(--ca-ink)]' : 'text-slate-600'}`}>Monthly</button>
            <button type="button" role="switch" aria-checked={yearly} aria-label="Toggle monthly or yearly billing" onClick={() => setYearly((v) => !v)} className="relative h-6 w-11 rounded-full transition-colors" style={{ background: yearly ? 'var(--ca-primary)' : '#cbd5e1', minHeight: 0 }}>
              <span className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all" style={{ left: yearly ? '22px' : '2px' }} />
            </button>
            <button type="button" onClick={() => setYearly(true)} className={`text-sm font-semibold transition-colors ${yearly ? 'text-[color:var(--ca-ink)]' : 'text-slate-600'}`}>
              Yearly <span className="ml-1 rounded-full px-2 py-0.5 text-xs font-bold" style={{ background: 'color-mix(in srgb, var(--ca-primary) 12%, transparent)', color: 'var(--ca-ink)' }}>Save {PREMIUM_ANNUAL_SAVE_PCT}%</span>
            </button>
          </Reveal>
          <div className="mx-auto mt-10 grid auto-rows-fr max-w-3xl gap-x-6 gap-y-6 sm:grid-cols-2">
            {/* Free — light card */}
            <Reveal className="relative">
              <div className="relative flex h-full min-h-[32rem] flex-col overflow-hidden rounded-2xl border-2 border-black/10 bg-white p-7 sm:p-8">
                <StarChart />
                <div className="font-heading text-lg font-bold text-[color:var(--ca-ink)]">{FREE_PLAN.name}</div>
                <p className="mt-1 text-sm text-slate-600">Everything you need to get booked.</p>
                <div className="mt-6 flex items-end gap-1">
                  <span className="pb-1.5 text-2xl font-bold">₹</span>
                  <span className="font-heading text-5xl font-extrabold tracking-tight">0</span>
                  <span className="pb-2 text-sm text-slate-600">/month</span>
                </div>
                <p className="mt-1.5 text-xs font-semibold text-slate-600">Free forever · 9% per booking</p>
                <ul className="mt-6 flex flex-col gap-3 flex-1">
                  {FREE_PLAN.features.slice(0, 5).map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-slate-600"><Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-primary)' }} /><span>{f}</span></li>
                  ))}
                </ul>
                <CtaButton to={START} variant="ghost" className="mt-7 w-full">Start on the Free Plan</CtaButton>
              </div>
            </Reveal>
            {/* Pro — starlit night card */}
            <Reveal delay={0.08} className="relative">
              <div className="relative flex h-full min-h-[32rem] flex-col overflow-hidden rounded-2xl p-7 text-white sm:p-8" style={{ background: "radial-gradient(120% 120% at 80% 0%, var(--ca-primary) 0%, var(--ca-deep) 70%)" }}>
                <StarChart pro />
                <div className="cosmic-stars" aria-hidden />
                <div className="relative flex items-center justify-between">
                  <div className="font-heading text-lg font-bold">{PREMIUM_PLAN.name}</div>
                  <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12px] font-bold" style={{ background: 'var(--ca-accent)', color: '#3d2a00' }}><Star size={10} style={{ fill: '#3d2a00' }} /> Recommended</span>
                </div>
                <p className="relative mt-1 text-sm text-white/75">0% Meeticulous platform commission on Pro appointments. Automate the rest.</p>
                <div className="relative mt-6 flex items-end gap-1">
                  <span className="pb-1.5 text-2xl font-bold" style={{ color: 'var(--ca-accent)' }}>₹</span>
                  <span className="font-heading text-5xl font-extrabold tracking-tight" style={{ color: 'var(--ca-accent)' }}>{yearly ? PREMIUM_YEARLY_PER_MONTH : PREMIUM_PLAN.monthly}</span>
                  <span className="pb-2 text-sm text-white/70">/month</span>
                  {yearly && <span className="pb-2 ml-1 text-sm text-white/70 line-through">₹{PREMIUM_PLAN.monthly}</span>}
                </div>
                <p className="relative mt-1.5 text-xs font-semibold text-white/70">{yearly ? `Billed ₹${PREMIUM_PLAN.yearly.toLocaleString('en-IN')}/year · GST included` : 'Billed monthly · GST included'}</p>
                <ul className="relative mt-6 flex flex-col gap-3 flex-1">
                  <li className="flex items-start gap-2.5 text-sm font-semibold text-white"><Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-accent)' }} /><span>Everything in Starter</span></li>
                  {PREMIUM_PLAN.features.slice(0, 4).map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-white/90"><Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-accent)' }} /><span>{f}</span></li>
                  ))}
                </ul>
                <Link to={START_PRO} className="relative mt-7 inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-6 py-3.5 text-sm font-bold transition-shadow hover:shadow-[0_18px_44px_-10px_rgba(0,0,0,0.5)] hover:no-underline" style={{ color: 'var(--ca-primary)' }}>Go Pro <ArrowRight size={16} /></Link>
              </div>
            </Reveal>
          </div>
          <Reveal delay={0.12} className="mt-8 text-center">
            <p className="mb-2 text-sm text-muted">{FEES_LINE}</p>
            <Link to="/pricing" className="text-sm font-semibold text-slate-600 underline-offset-4 hover:text-[color:var(--ca-ink)] hover:underline">Compare every feature on the full pricing page</Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 10 · ABOUT (editorial + trust facts + real image) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-12" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="grid items-center gap-8 lg:grid-cols-2">
            {/* real image */}
            <Reveal className="relative mx-auto w-full max-w-xl lg:mx-0">
            <img src="/images/ca-about.png" alt="Meeticulous mascots with a laptop, booking calendar and checklist" loading="lazy" width={588} height={425} className="mx-auto h-auto w-full max-w-xl object-contain" />
          </Reveal>
            {/* editorial + facts */}
            <div>
              <Reveal as="h2" delay={0.04} className="font-heading text-2xl font-extrabold leading-snug tracking-tight sm:text-3xl lg:text-2xl">
                More than a booking link. Meeticulous turns endless DMs, missed calls and chased fees into <span style={{ color: 'var(--ca-primary)' }}>one calm way to practise</span> — built for the way Indian astrologers actually work.
              </Reveal>
              <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:mt-5 lg:gap-3">
                {WHY.map((w, i) => (
                  <Reveal key={w.title} delay={0.06 + (i % 2) * 0.05}>
                    <div className="flex items-start gap-3 rounded-[14px] border border-black/[0.06] bg-white p-4 lg:p-3">
                      <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg" style={{ background: 'color-mix(in srgb, var(--ca-primary) 9%, transparent)', color: 'var(--ca-primary)' }}><w.icon size={17} /></span>
                      <div>
                        <h3 className="text-sm font-bold text-[color:var(--ca-ink)]">{w.title}</h3>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">{w.desc}</p>
                      </div>
                    </div>
                  </Reveal>
                ))}
              </div>
              <Reveal delay={0.12} className="mt-6 flex flex-wrap gap-2.5 lg:mt-4 lg:flex-nowrap">
                {TRUST_STRIP.map((it) => (
                  <span key={it.value} className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-black/[0.08] bg-white px-3.5 py-2 text-xs lg:gap-1.5 lg:px-2 font-semibold text-[color:var(--ca-ink)]">
                    <it.icon size={14} style={{ color: 'var(--ca-primary)' }} /> {it.value}
                  </span>
                ))}
              </Reveal>
              <Reveal delay={0.16} className="mt-8 lg:mt-5">
                <Link to="/about" className="inline-flex items-center gap-2 text-sm font-semibold hover:no-underline" style={{ color: 'var(--ca-primary)' }}>
                  Know More About Us <ArrowRight size={16} />
                </Link>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════ 11 · FAQ (two-column) ═══════════════ */}
      <PageByline />
      <PageGuides />

      <section id="faq" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto grid max-w-6xl items-start gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <div className="text-center lg:sticky lg:top-28 lg:text-left lg:[&_.text-center]:text-left lg:[&_.mx-auto]:mx-0">
            <Reveal as="h2" className="text-center font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Questions? <span style={{ color: 'var(--ca-primary)' }}>Answered.</span>
            </Reveal>
            <ForFaqIntro accent="var(--ca-primary)" />
          </div>
          <div className="min-w-0"><FaqAccordion /></div>
        </div>
      </section>
    </div>
  );
}
