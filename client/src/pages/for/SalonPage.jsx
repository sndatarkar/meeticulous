// Below the hero — the vanity, drawn lightly: services in arched mirrors · steps along a fine comb · figures in small bulb-lit mirrors · swing-tag testimonials · tangled against smooth hair · a waved gift-card edge on pricing.
// (Where the older notes below differ, this line wins.)
//
// /for/salon — bespoke, conversion-focused landing page for salons, beauticians
// & beauty studios in India. (Sept release rebuild.)
//
// STANDALONE page (not the data-driven ProfessionLanding template). This bespoke
// route PRECEDES /for/:profession in App.jsx. /for/salon is already in
// prerender.mjs and sitemapService.js and linked from Navbar/Solutions, so the
// wiring the main thread owns stays as-is; this file only redesigns the page.
//
// DESIGN — a chic fashion LOOKBOOK: big black display type on warm cream paper,
// with a single electric fuchsia accent. Deliberately unlike every sibling
// (cyan/rose derm, charcoal consultants, blue GP, teal/lime physio). Mechanics
// unique to this page: an oversized fashion-magazine hero with a rotated
// overlapping ImgSlot collage + fuchsia frame · a numbered LOOKBOOK service grid
// (big index numerals, uppercase labels, hover-reveal fuchsia underline) · big
// editorial testimonial quote blocks with ALTERNATING alignment · big-number
// horizontal steps split by fuchsia hairlines · a monochrome tool-logo row that
// colourises on hover · a fuchsia impact band with black numerals · two stacked
// before/after lists · a black+fuchsia two-card pricing · an editorial about with
// ruled trust rows · and a black final CTA with a fuchsia mix-blend-screen glow.
// Only nav/hero shell/footer (shared) may resemble siblings.
//
// IMAGES: intentional EMPTY ImgSlot placeholders with descriptive alt text — swap
// real salon photography in later. (Favicon + tool logos are the only real imgs.)
//
// HONESTY: salons are NOT medical. Meeticulous is a scheduling + payment tool;
// testimonials are real, consented Meeticulous hosts (data/testimonials.js) — never client
// appearance/results. Trust facts are verifiable only; JSON-LD has NO
// aggregateRating.
//
// A11Y: single <h1>, ordered headings, real <button>/<a>, aria-labels on the
// accordion + billing switch, AA-contrast palette (near-black text; fuchsia used
// large/bold on white or as a fill with white text), visible focus, NO hover
// uplift (color/shadow/underline/opacity/width only), Reveal guards its motion.
//
// Legacy --ca-* CSS var names are kept (shared classNames depend on them); only
// the VALUES change to the black + fuchsia editorial palette.

import { useState } from 'react';
import { Scissors as ScissorsIcon } from 'lucide-react';
import IconArt from '../../components/common/IconArt';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight, Check, 
  CalendarCheck, LayoutDashboard, BellRing,
  Lock, Landmark, FileText, BadgePercent,
} from 'lucide-react';
import Reveal from '../../components/home/Reveal';
import Seo from '../../components/common/Seo';
import { ogCard } from '../../config/ogImages';
import useLenis from '../../hooks/useLenis';
import { SITE_URL, professionGraphJsonLd } from '../../utils/seo';
import {
  FREE_PLAN, PREMIUM_PLAN,
  PREMIUM_ANNUAL_SAVE_PCT, PREMIUM_YEARLY_PER_MONTH } from '../../data/plans';
import razorpayLogo from '../enterprise-v2/assets/logo/razorpay.png';
import PageGuides from '../../components/common/PageGuides';
import PageByline from '../../components/common/PageByline';
import ForFaqIntro from '../../components/common/ForFaqIntro';
import { pickTestimonials } from '../../data/testimonials';
import './forTheme.css';
import { HAIR, ServiceCards, StepScene, StatRow, ComparePair, ToolMark, Person } from './handParts';
import { FEES_LINE } from './planFacts';

const START = '/become-a-host';      // real host signup funnel
const START_PRO = '/become-a-host?plan=premium'; // Go Pro carries plan intent (B9)

/* ─────────────────────────────  CONTENT  ────────────────────────────── */

const SLOT_ICON = ScissorsIcon; // stands in for the removed mascot art
const HERO_TRUST = ['No credit card required', 'Setup in minutes', 'Built for Indian salons'];

// LOOKBOOK service grid — number + uppercase label + desc (no icons, by design).
const SERVICES = [
  { label: 'Haircut & Styling', desc: 'Cuts, blow-dry and styling appointments.' },
  { label: 'Hair Colour & Treatment', desc: 'Colour, highlights, keratin and spa.' },
  { label: 'Facials & Skincare', desc: 'Clean-ups, facials and skin treatments.' },
  { label: 'Manicure & Pedicure', desc: 'Nail care, gel and nail art sessions.' },
  { label: 'Makeup & Bridal', desc: 'Party, bridal and occasion makeup.' },
  { label: 'Spa, Waxing & Threading', desc: 'Massage, waxing and grooming.' },
];

// Big-number horizontal steps.
const STEPS = [
  { title: 'Set up your services', icon: LayoutDashboard, desc: 'Add your treatments, prices and slots, then share your booking link.' },
  { title: 'Clients book & pay', icon: CalendarCheck, desc: 'A client picks a service and a time, and pays upfront.' },
  { title: 'Everyone gets reminded', icon: BellRing, desc: 'You and your client get automatic confirmations and WhatsApp reminders.' },
];

// Monochrome tool-logo row — REAL BAS integrations only.
const TOOLS = [
  { name: 'Google Calendar', icon: 'google-calendar' },
  { name: 'WhatsApp', logo: '/images/logos/whatsapp.svg' },
  { name: 'Razorpay', logo: razorpayLogo },
  { name: 'PhonePe (UPI)', logo: '/images/logos/phonepe.svg' },
  { name: 'Email', logo: '/images/logos/email.svg' },
  { name: 'Client Records', logo: '/favicon.svg' },
];

// Fuchsia impact band — black numerals.
const METRICS = [
  { v: '24/7', l: 'Appointments, day or night', note: 'Your booking page never sleeps — clients reserve slots any time.' },
  { v: '0%', l: 'Appointment commission on Pro', note: 'On appointments. Gateway charges and TDS/TCS apply separately.' },
  { v: '₹0', l: 'To get started', note: 'Free forever plan — no card, no lock-in.' },
  { v: 'GST', l: 'Clear on fees', note: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service.' },
];

// Real, consented hosts only (data/testimonials.js). Invented quotes removed 2026-12-10.
const TESTIMONIALS = pickTestimonials(['Creative Lead'], 6);

// Two stacked before/after lists.
const OLD_WAY = [
  { title: 'Phone rings all day', desc: 'The front desk juggles calls to fix appointment times.' },
  { title: 'No-shows leave chairs empty', desc: 'A missed appointment is a slot you cannot fill.' },
  { title: 'Chasing advances', desc: 'You follow up for payment or take the risk of walk-outs.' },
  { title: 'A messy paper diary', desc: 'Appointments scribbled across a book and sticky notes.' },
  { title: 'Double-booked chairs', desc: 'Two clients booked into the same stylist by hand.' },
];
const NEW_WAY = [
  { title: 'A booking link that never rings', desc: 'Clients pick a slot themselves, 24/7 — the desk stays calm.' },
  { title: 'Prepaid means fewer no-shows', desc: 'Payment at booking keeps your chairs full.' },
  { title: 'Paid upfront', desc: 'The full price is taken online, over UPI or card.' },
  { title: 'One neat calendar', desc: 'Every appointment in a single view.' },
  { title: 'Conflict-free slots', desc: 'Availability stays accurate — no double-booked appointments.' },
];

// Trust facts — verifiable only.
const TRUST_STRIP = [
  { icon: Lock, value: 'Razorpay', label: 'Every payment signature-verified on our servers' },
  { icon: Landmark, value: 'Encrypted', label: 'In transit and at rest, under India’s DPDP Act 2023' },
  { icon: FileText, value: 'DPDP 2023', label: 'Operated under India’s data protection law' },
  { icon: BadgePercent, value: '0%', label: 'Meeticulous platform commission on Pro appointments' },
];

const FAQ = [
  { q: 'Is Meeticulous suitable for salons and beauty studios?', a: 'Yes, for one stylist’s calendar per account. If your salon has several stylists, each one runs their own account and link for now. Meeticulous manages your services, availability, client appointments and communication from one place — so your front desk runs without the constant phone calls.' },
  { q: 'Can clients book appointments online?', a: 'Yes. A client opens your booking link, chooses a service such as a haircut, facial or colour, picks a convenient time and confirms — no calls or waiting for the desk to reply.' },
  { q: 'Can I take an advance payment to cut no-shows?', a: 'Clients pay the full price upfront through Razorpay — UPI, cards or netbanking — when they book, which is the simplest way to reduce no-shows. To take only an advance, list a service priced at the advance amount and collect the rest at the salon.' },
  { q: 'Can I share my booking link on Instagram?', a: 'Yes. Your link works anywhere — put it in your Instagram bio, on WhatsApp, on Google or on your storefront. One link handles all your appointment requests.' },
  { q: 'Can I manage multiple stylists and services?', a: 'Not in parallel yet. Meeticulous is built for one bookable calendar per account: services on one account share a single calendar, so two stylists cannot be booked for the same slot, and bookings are not assigned to a team member. You can create as many services as you need — hair, skin, nails, makeup, spa — each with its own duration, fee and availability. Until team scheduling ships, each stylist can run their own account and booking link.' },
  { q: 'Do I need any technical knowledge?', a: 'No. Setup takes minutes and needs no technical skills. You add your services and slots, and your booking page is ready to share — your clients need nothing more than the link.' },
  { q: 'Does every appointment get a GST invoice?', a: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service. Payouts go to your bank once KYC is complete.' },
  { q: 'Is there a free plan?', a: 'Yes. The Starter plan is free forever — an online booking page, unlimited paid services and bookings, UPI payments, and 24-hour and 1-hour reminders — with a 9% commission per paid appointment. Pro takes appointment commission to 0% and adds WhatsApp automation and growth tools.' },
];

/* ─────────────────────────────  PRIMITIVES  ────────────────────────────── */

const BLUSHER = 'color-mix(in srgb, var(--ca-accent) 14%, white)';
/* Two-tone drawings, one per service, in SERVICES order: ink line, soft fuchsia fill. */
const TONE = { fill: 'color-mix(in srgb, var(--ca-accent) 55%, white)' };
const SERVICE_ART = [
  // haircut: scissors and a comb
  <><circle cx="17" cy="60" r="8" {...TONE} /><circle cx="39" cy="60" r="8" {...TONE} /><path d="M21 53 41 12M35 53 15 12" /><circle cx="28" cy="39" r="1.5" /><path d="M58 10v56h7V10zM65 16h7M65 23h7M65 30h7M65 37h7M65 44h7M65 51h7M65 58h7" /></>,
  // colour: tint brush over a bowl
  <><path d="M12 42h42q0 22-21 22T12 42Z" {...TONE} /><path d="M24 64h18v5H24zM8 42h50" /><path d="m46 36 14-22M56 8l12 8-5 8-12-8zM60 5l3-3M66 9l3-3M71 12l3-3" /></>,
  // facial: a face under a towel wrap, with cream
  <><path d="M20 30q0-24 20-24t20 24q-20-9-40 0Z" {...TONE} /><path d="M22 30v11q0 24 18 24t18-24V30M32 41q3 3 6 0M44 41q3 3 6 0M34 53q6 5 12 0" /><path d="M40 6q8-6 12 1" /></>,
  // manicure and pedicure: a hand resting on a towel (no varnish)
  <><path d="M28 42V18a5 5 0 0 1 10 0v16V11a5 5 0 0 1 10 0v23V16a5 5 0 0 1 10 0v22V25a5 5 0 0 1 10 0v21q0 12-6 16H34q-4-3-6-7L18 47a5 5 0 0 1 8-6Z" /><path d="M14 62h56q4 0 4 5t-4 5H14q-4 0-4-5t4-5Z" {...TONE} /></>,
  // makeup: lipstick and a powder brush
  <><path d="M17 34V19q0-3 16-11v26" {...TONE} /><path d="M14 34h22v13H14zM11 47h28v22H11z" /><path d="M52 32q-6-15 7-25 13 10 7 25z" {...TONE} /><path d="M52 32h14v9H52zM55 41h8l-1 28h-6z" /></>,
  // spa, waxing and threading: a leaf sprig and tweezers
  <><path d="M30 70V26" /><path d="M30 28q-14-6-6-22 14 6 6 22Z" {...TONE} /><path d="M30 44q-16 2-19-13 15-3 19 13ZM30 44q1-15 15-15 0 14-15 15Z" /><path d="M30 60q-14 1-17-11 14-2 17 11Z" {...TONE} /><path d="M56 10q-3 26 2 58M70 10q3 26-2 58M56 10q7-5 14 0" /></>,
];
/* An arched salon mirror standing on its shelf. */
function ServiceMirror({ i }) {
  return (
    <span aria-hidden="true" className="flex w-full flex-col items-center">
      <span className="relative flex h-[164px] w-full max-w-[136px] sm:h-[196px] sm:max-w-[164px] items-center justify-center overflow-hidden rounded-t-full border-2 border-b-0 pt-5 transition-colors duration-200 group-hover:bg-white" style={{ background: BLUSHER, borderColor: 'var(--ca-accent)' }}>
        <svg viewBox="0 0 156 188" preserveAspectRatio="xMinYMin meet" className="absolute inset-0 h-full w-full" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round"><path d="M22 84q2-34 27-51" /><path d="M22 100v1" /></svg>
        <svg viewBox="0 0 80 74" className="relative h-[88px] w-[96px] sm:h-[108px] sm:w-[117px]" fill="none" stroke="var(--ca-primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{SERVICE_ART[i]}</svg>
      </span>
      <span className="h-1.5 w-full max-w-[168px] rounded-full sm:max-w-[208px]" style={{ background: 'var(--ca-primary)' }} />
    </span>
  );
}
/* A round mirror ringed with bulbs. */
function BulbMirror({ children }) {
  return (
    <div className="relative mx-auto h-[148px] w-[148px]">
      <svg aria-hidden="true" viewBox="0 0 148 148" className="absolute inset-0 h-full w-full"><circle cx="74" cy="74" r="58" fill="#fff" /><path d="M40 58q7-17 24-22" fill="none" stroke={BLUSHER} strokeWidth="6" strokeLinecap="round" />{Array.from({ length: 16 }, (_, n) => <circle key={n} cx={74 + 69 * Math.cos((n * Math.PI) / 8)} cy={74 + 69 * Math.sin((n * Math.PI) / 8)} r="4" fill="#fff" />)}</svg>
      <span className="absolute inset-0 flex items-center justify-center font-heading text-[28px] font-black tracking-tight" style={{ color: 'var(--ca-primary)' }}>{children}</span>
    </div>
  );
}
/* Hair: knotted, or brushed through. */
function Strands({ good }) {
  const smooth = [0, 1, 2, 3, 4, 5].map((n) => `M${6 + n * 3} ${14 + n * 17}c50-26 70 26 118 0s70-26 104-4`);
  const knots = ['M8 90c40-90 90-70 70-20s-60 30-30-10 100-60 90-6-70 50-50 4 80-60 130-18', 'M12 30c60-20 40 80 90 60S90 0 140 20s-20 90 40 80 30-60 56-70', 'M20 110c30-20 20-90 70-80s10 90 60 80S130 10 190 24s20 70 40 80', 'M4 62c50 30 90-60 120-10s60 60 110-20'];
  return <svg viewBox="-4 -12 256 144" className="h-28 w-52" fill="none" strokeWidth={good ? 5 : 3.5} strokeLinecap="round">{(good ? smooth : knots).map((d, n) => <path key={d} d={d} stroke={good ? (n % 2 ? 'var(--ca-primary)' : 'var(--ca-accent)') : ['#94a3b8', '#b6c0cd', '#8492a6', '#cbd5e1'][n]} />)}</svg>;
}
/* The waved edge of a gift card. */
function GiftTop({ pro }) {
  return <span aria-hidden="true" className="-mx-7 -mt-7 mb-6 block h-14 overflow-hidden" style={{ background: pro ? 'var(--ca-accent)' : BLUSHER }}><svg viewBox="0 0 400 56" preserveAspectRatio="none" className="h-full w-full" fill="none" stroke={pro ? '#fff' : 'var(--ca-accent)'} strokeWidth="1.5" opacity=".5"><path d="M0 18q50-18 100 0t100 0 100 0 100 0M0 32q50-18 100 0t100 0 100 0 100 0M0 46q50-18 100 0t100 0 100 0 100 0" /></svg></span>;
}

function CtaButton({ to, children, variant = 'solid', className = '' }) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition-all hover:no-underline';
  const styles = {
    solid: 'text-white shadow-[0_4px_14px_rgba(17,17,17,0.25)] hover:shadow-[0_8px_22px_rgba(17,17,17,0.34)]',
    ghost: 'border-2 border-[color:var(--ca-ink)]/15 bg-white text-[color:var(--ca-ink)] hover:border-[color:var(--ca-ink)]/35',
  };
  return (
    <Link to={to} className={`${base} ${styles[variant]} ${className}`} style={variant === 'solid' ? { background: 'var(--ca-primary)' } : undefined}>
      {children}
    </Link>
  );
}

/* Empty image placeholder — warm cream → fuchsia-tint. */
function ImgSlot({ alt, className = '', rounded = 'rounded-[16px]' }) {
  const layout = className
    .replace(/shadow-\[[^\]]*\]/g, '')
    .replace(/shadow-\w+/g, '')
    .replace(/rounded-\[[^\]]*\]/g, '')
    .replace(/\bborder\b(-[^\s]+)?/g, '')
    .replace(/bg-\[[^\]]*\]/g, '');
  const pos = /\b(absolute|fixed)\b/.test(layout) ? '' : 'relative';
  return <IconArt icon={SLOT_ICON} label={alt} rounded={rounded} className={`${pos} z-40 ${layout}`} />;
}

/* Two-column single-open FAQ accordion (restyled — fuchsia on open). */
function FaqAccordion() {
  const [open, setOpen] = useState(0);
  const renderItem = (f, i) => {
    const isOpen = open === i;
    return (
      <div key={f.q} className="overflow-hidden rounded-[16px] border bg-white transition-colors" style={{ borderColor: isOpen ? 'var(--ca-accent)' : 'rgba(17,17,17,0.1)' }}>
        <button
          type="button"
          onClick={() => setOpen(isOpen ? -1 : i)}
          aria-expanded={isOpen}
          className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-semibold text-[color:var(--ca-ink)]"
        >
          {f.q}
          <ScissorsIcon size={24} aria-hidden="true" className="flex-shrink-0 transition-transform duration-200 motion-reduce:transition-none" style={{ color: isOpen ? 'var(--ca-accent)' : 'var(--ca-primary)', transform: isOpen ? 'rotate(-90deg)' : 'none' }} />
        </button>
        <AnimatePresence initial={false}>
          {isOpen && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
              <p className="px-5 pb-4 text-[14.5px] leading-relaxed text-neutral-500">{f.a}</p>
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

export default function SalonPage() {
  useLenis();
  const [yearly, setYearly] = useState(true);

  const canonical = `${SITE_URL}/for/salon`;
  const seo = {
    title: 'Appointment Booking for Salons & Beauticians | Meeticulous',
    description: 'Appointment booking software for salons, spas and beauticians in India. Clients book haircuts, facials and bridal slots online. Free to start.',
    keywords: 'salon appointment booking software, beauty parlour booking system india, book salon appointment online, spa scheduling software, beautician booking page, salon booking app india, hair salon scheduling',
    ogTitle: 'Your salon runs on appointments. Let Meeticulous book them.',
    ogDescription: 'Clients book haircuts, facials and bridal appointments, pay upfront and get WhatsApp reminders — automatically. The booking page every salon in India should have.',
  };

  // One @graph (WebSite · Organization · WebPage · SoftwareApplication · Service ·
  // HowTo · FAQPage · BreadcrumbList), cross-linked by @id. See seo.js. No
  // aggregateRating by design — a profession page has no reviews of its own.
  const jsonLd = professionGraphJsonLd({
    canonical,
    name: seo.title,
    description: seo.description,
    breadcrumbName: 'For Salons & Beauticians',
    serviceType: 'Appointment booking software for salons and beauticians',
    steps: STEPS,
    faqs: FAQ,
    appOffers: [
      { price: 0, name: `${FREE_PLAN.name} plan` },
      { price: PREMIUM_PLAN.yearly, name: `${PREMIUM_PLAN.name} plan (yearly)` },
    ],
  });

  // Chic editorial: near-black + electric fuchsia on warm cream. Legacy --ca-* names kept.
  const styleVars = {
    '--ca-primary': '#111111', // near-black — display type + fills with white text (~19:1 on white)
    '--ca-accent': '#D6009A',  // electric fuchsia — AA on white (~4.8:1); as fill uses white text
    '--ca-ink': '#171717',     // near-black body text
    '--ca-cream': '#FBF7F4',   // warm cream section bg
    '--ca-grey': '#F3EEEA',    // soft warm grey section bg
  };

  return (
    <div className="for-theme overflow-x-clip bg-white text-[color:var(--ca-ink)]" style={styleVars}>
      <Seo
        title={seo.title}
        description={seo.description}
        keywords={seo.keywords}
        canonical={canonical}
        robots="index, follow, max-image-preview:large, max-snippet:-1"
        siteName="Meeticulous"
        locale="en_IN"
        themeColor="#111111"
        ogTitle={seo.ogTitle}
        ogDescription={seo.ogDescription}
        image={ogCard('for-salon')}
        jsonLd={jsonLd}
      />

      {/* ═══════════════ 2 · HERO (fashion-magazine headline + rotated collage) ═══════════════ */}
      <section id="top" className="relative nav-bleed bg-white lg:flex lg:flex-col lg:min-h-[calc(100svh_-_var(--public-nav-h))]">
        {/* HERO BAND — full-width wide scene as the background; the photo's white
            left half holds the text, and the hero fills the fold. */}
        <div className="relative lg:flex lg:flex-1 lg:flex-col">
          {/* DESKTOP — background photo (kept sharp) */}
          <img
            src="/images/hero/salon-hero-wide.webp"
            alt="A beautician applying makeup to a smiling client at a salon vanity with brushes and products."
            width={1844}
            height={853}
            className="pointer-events-none absolute inset-0 z-0 hidden h-full w-full object-cover object-center lg:block"
          />

          {/* TEXT — aligned to the page content edge, over the white area */}
          <div className="relative z-10 flex items-center px-5 sm:px-8 lg:flex-1 lg:py-16 lg:pl-[max(2rem,calc((100vw_-_80rem)/2))] lg:pr-8">
            <div className="w-full py-14 text-center sm:py-16 lg:max-w-[38rem] lg:py-0 lg:text-left">
              <Reveal as="h1" instant className="font-heading text-[clamp(1.5rem,3.6vw,2.5rem)] font-black leading-[1.1] tracking-[-0.03em] text-[color:var(--ca-ink)]">
                Appointment booking software for{' '}
                <span style={{ color: 'var(--ca-accent)' }}>salons and beauticians.</span> Clients pay when they book.
              </Reveal>
              <Reveal as="p" instant delay={0.05} className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-neutral-600 sm:text-lg lg:mx-0">
                Meeticulous is appointment booking software for salons — clients book haircuts, facials and bridal appointments, pay upfront, and get reminders, so your chairs stay booked and no-shows drop.
              </Reveal>
              <Reveal instant delay={0.1} className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:gap-4 lg:justify-start">
                <CtaButton to={START} className="w-full sm:w-auto">Create Your Booking Page <ArrowRight size={16} /></CtaButton>
                <Link to="/team/book-a-demo-for-meeticulous" className="group inline-flex items-center gap-1.5 text-sm font-semibold text-[color:var(--ca-ink)] transition-colors hover:text-[color:var(--ca-accent)] hover:no-underline">
                  Book A Demo <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
                </Link>
              </Reveal>
              <Reveal instant delay={0.14} className="mt-8 hidden lg:max-w-[28rem] xl:max-w-none lg:flex flex-wrap items-center justify-center gap-x-5 gap-y-2 lg:justify-start">
                {HERO_TRUST.map((t) => (
                  <span key={t} className="flex items-center gap-1.5 text-[13px] font-medium text-neutral-500">
                    <Check size={14} style={{ color: 'var(--ca-accent)' }} /> {t}
                  </span>
                ))}
              </Reveal>
            </div>
          </div>

        </div>
      </section>

      {/* ═══════════════ 3 · SERVICES (numbered LOOKBOOK grid) ═══════════════ */}
      <section id="usecases" className="px-5 py-16 sm:px-8 lg:py-20">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-4xl text-center">
            <Reveal as="h2" delay={0.04} className="font-heading text-3xl font-black leading-tight tracking-tight sm:text-5xl">
              Appointment booking software for salons, <span style={{ color: 'var(--ca-accent)' }}>built around how you work.</span>
            </Reveal>
            <Reveal as="p" delay={0.08} className="mt-4 text-base text-neutral-500">
              From haircuts to facials, colour, nails and bridal makeup — let clients book any treatment in seconds.
            </Reveal>
          </div>
          <ServiceCards items={SERVICES} grid="grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 sm:gap-y-12 lg:grid-cols-3" linkClass="items-center text-center">
            {(s, i) => (
              <>
                <ServiceMirror i={i} />
                <span className="mt-5 block font-heading text-[16.5px] font-bold leading-tight sm:text-[19px]">{s.label}</span>
                <span className="mt-1.5 block max-w-[17rem] text-[14.5px] leading-relaxed text-slate-600">{s.desc}</span>
              </>
            )}
          </ServiceCards>
        </div>
      </section>

      {/* ═══════════════ 4 · HOW IT WORKS (big-number horizontal steps) ═══════════════ */}
      <section id="how" className="px-5 py-16 sm:px-8 lg:py-20" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-black leading-tight tracking-tight sm:text-5xl">
              From a ringing phone to a <span style={{ color: 'var(--ca-accent)' }}>confirmed appointment.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-neutral-500">
              How Meeticulous helps salons — in three simple steps.
            </Reveal>
          </div>
          <StepScene steps={STEPS} cols="sm:grid-cols-3" grid="gap-x-0" artClass="h-[72px] pb-4" art={(i, st) => <span className="flex h-14 w-14 items-center justify-center rounded-full" style={{ background: BLUSHER, color: 'var(--ca-accent)' }}><st.icon size={24} /></span>}
            base={<><span aria-hidden="true" className="block h-2.5" style={{ background: 'var(--ca-primary)' }} /><span aria-hidden="true" className="block h-7" style={{ backgroundImage: 'repeating-linear-gradient(90deg, var(--ca-primary) 0 2px, transparent 2px 9px)' }} /></>} />
        </div>
      </section>

      {/* ═══════════════ 5 · INTEGRATIONS (monochrome logo row) ═══════════════ */}
      <section id="features" className="px-5 py-16 sm:px-8 lg:py-20">
        <div className="mx-auto max-w-4xl text-center">
          <Reveal as="h2" className="font-heading text-3xl font-black leading-tight tracking-tight sm:text-4xl">
            Works with the tools you <span style={{ color: 'var(--ca-accent)' }}>already use.</span>
          </Reveal>
          <Reveal as="p" delay={0.06} className="mt-3 text-base text-neutral-500">
            Connect your calendar, payments and WhatsApp — Meeticulous fits your salon, no rewiring.
          </Reveal>
          <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-8 rounded-3xl px-6 py-9 sm:grid-cols-3 lg:grid-cols-6" style={{ background: 'var(--ca-cream)' }}>
            {TOOLS.map((t, i) => (
              <Reveal key={t.name} delay={(i % 6) * 0.04} className="flex flex-col items-center gap-3">
                <ToolMark t={t} size={30} />
                <span className="text-sm font-semibold text-[color:var(--ca-ink)]">{t.name}</span>
              </Reveal>
            ))}
          </div>
          <Reveal delay={0.1} className="mt-12">
            <Link to="/appointment-booking-software" className="group inline-flex items-center gap-2 text-sm font-semibold hover:no-underline" style={{ color: 'var(--ca-accent)' }}>
              Explore All Features <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 6 · IMPACT (fuchsia band, black numerals) ═══════════════ */}
      <section className="px-5 py-16 sm:px-8" style={{ background: 'var(--ca-accent)' }}>
        <div className="mx-auto max-w-6xl"><StatRow dark className="" metrics={METRICS} figure={(v) => <BulbMirror>{v}</BulbMirror>} /></div>
      </section>

      {/* ═══════════════ 7 · TESTIMONIALS (editorial quote blocks, alternating) ═══════════════ */}
      <section className="px-5 py-16 sm:px-8 lg:py-20">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-black leading-tight tracking-tight sm:text-5xl">
              Hosts who swapped the <span style={{ color: 'var(--ca-accent)' }}>phone for a link.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-neutral-500">
              How hosts book more appointments and cut the admin with Meeticulous.
            </Reveal>
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TESTIMONIALS.map((t, i) => (
              <Reveal key={t.name} delay={(i % 3) * 0.05} className="flex h-full flex-col items-center">
                {/* a swing tag on its loop */}
                <span aria-hidden="true" className="h-9 w-5 rounded-t-full border-2 border-b-0" style={{ borderColor: 'var(--ca-accent)' }} />
                <figure className="relative -mt-2 flex w-full flex-1 flex-col rounded-3xl border bg-white px-6 pb-6 pt-9 text-center" style={{ borderColor: HAIR }}>
                  <span aria-hidden="true" className="absolute left-1/2 top-3 h-3 w-3 -translate-x-1/2 rounded-full border-2" style={{ borderColor: 'var(--ca-accent)' }} />
                  <blockquote className="flex-1 text-[15.5px] leading-relaxed text-[color:var(--ca-ink)]">&ldquo;{t.quote}&rdquo;</blockquote>
                  <Person t={t} className="mt-5" />
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════ 8 · COMPARISON (two stacked lists) ═══════════════ */}
      <section className="px-5 py-16 sm:px-8 lg:py-20" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-black leading-tight tracking-tight sm:text-5xl">
              The old front desk vs <span style={{ color: 'var(--ca-accent)' }}>a calmer salon day.</span>
            </Reveal>
          </div>
          <ComparePair old={OLD_WAY} now={NEW_WAY} art={(good) => <Strands good={good} />} />
        </div>
      </section>

      {/* ═══════════════ 9 · PRICING (black + fuchsia two-card) ═══════════════ */}
      <section id="pricing" className="px-5 py-16 sm:px-8 lg:py-20">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-black leading-tight tracking-tight sm:text-5xl">
              Start small. <span style={{ color: 'var(--ca-accent)' }}>Grow as your salon does.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-4 text-base text-neutral-500">
              Choose a plan that fits your salon today. Upgrade when you need more.
            </Reveal>
          </div>

          <Reveal delay={0.1} className="mt-8 flex items-center justify-center gap-3">
            <button type="button" onClick={() => setYearly(false)} className={`text-sm font-semibold transition-colors ${!yearly ? 'text-[color:var(--ca-ink)]' : 'text-neutral-500'}`}>Monthly</button>
            <button type="button" role="switch" aria-checked={yearly} aria-label="Toggle monthly or yearly billing" onClick={() => setYearly((v) => !v)} className="relative h-6 w-11 rounded-full transition-colors" style={{ background: yearly ? 'var(--ca-accent)' : '#d4cfca', minHeight: 0 }}>
              <span className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all" style={{ left: yearly ? '22px' : '2px' }} />
            </button>
            <button type="button" onClick={() => setYearly(true)} className={`text-sm font-semibold transition-colors ${yearly ? 'text-[color:var(--ca-ink)]' : 'text-neutral-500'}`}>
              Yearly <span className="ml-1 rounded-full px-2 py-0.5 text-xs font-bold text-white" style={{ background: 'var(--ca-accent)' }}>Save {PREMIUM_ANNUAL_SAVE_PCT}%</span>
            </button>
          </Reveal>

          <div className="mx-auto mt-10 grid auto-rows-fr max-w-3xl gap-x-6 gap-y-6 sm:grid-cols-2">
            {/* Starter (free) */}
            <Reveal className="relative">
              <div className="relative flex h-full min-h-[32rem] flex-col overflow-hidden rounded-2xl border-2 border-black/10 bg-white p-7">
                <GiftTop />
                <div className="font-heading text-lg font-bold">{FREE_PLAN.name}</div>
                <p className="mt-1 text-sm text-neutral-500">Everything you need to get booked.</p>
                <div className="mt-6 flex items-end gap-1">
                  <span className="pb-1.5 text-2xl font-bold">₹</span>
                  <span className="font-heading text-5xl font-black tracking-tight">0</span>
                  <span className="pb-2 text-sm text-neutral-500">/month</span>
                </div>
                <p className="mt-1.5 text-xs font-semibold text-neutral-500">Free forever · 9% per booking</p>
                <ul className="mt-6 flex flex-col gap-3">
                  {FREE_PLAN.features.slice(0, 5).map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-neutral-600">
                      <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-accent)' }} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-7 flex-1" />
                <CtaButton to={START} variant="ghost" className="w-full">Start on the Free Plan</CtaButton>
              </div>
            </Reveal>

            {/* Pro (premium) — black, recommended */}
            <Reveal delay={0.08} className="relative">
              <div className="relative flex h-full min-h-[32rem] flex-col overflow-hidden rounded-2xl p-7 text-white" style={{ background: 'var(--ca-primary)' }}>
                <GiftTop pro />
                <span aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full blur-3xl mix-blend-screen" style={{ background: 'radial-gradient(closest-side, rgba(214,0,154,0.6), transparent)' }} />
                <div className="relative flex items-center gap-2">
                  <div className="font-heading text-lg font-bold">{PREMIUM_PLAN.name}</div>
                  <span className="rounded-full px-2 py-0.5 text-[12px] font-bold text-white" style={{ background: 'var(--ca-accent)' }}>Recommended</span>
                </div>
                <p className="relative mt-1 text-sm text-white/60">0% Meeticulous platform commission on Pro appointments. Automate the rest.</p>
                <div className="relative mt-6 flex items-end gap-1">
                  <span className="pb-1.5 text-2xl font-bold" style={{ color: 'var(--ca-accent)' }}>₹</span>
                  <span className="font-heading text-5xl font-black tracking-tight" style={{ color: 'var(--ca-accent)' }}>{yearly ? PREMIUM_YEARLY_PER_MONTH : PREMIUM_PLAN.monthly}</span>
                  <span className="pb-2 text-sm text-white/60">/month</span>
                  {yearly && <span className="relative pb-2 ml-1 text-sm text-white/70 line-through">₹{PREMIUM_PLAN.monthly}</span>}
                </div>
                <p className="relative mt-1.5 text-xs font-semibold text-white/60">{yearly ? `Billed ₹${PREMIUM_PLAN.yearly.toLocaleString('en-IN')}/year · GST included` : 'Billed monthly · GST included'}</p>
                <ul className="relative mt-6 flex flex-col gap-3">
                  <li className="flex items-start gap-2.5 text-sm font-semibold text-white">
                    <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-accent)' }} />
                    <span>Everything in Starter</span>
                  </li>
                  {PREMIUM_PLAN.features.slice(0, 4).map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-white/75">
                      <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-accent)' }} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <div className="relative mt-7 flex-1" />
                <Link to={START_PRO} className="relative inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold text-white transition-all hover:no-underline hover:brightness-110" style={{ background: 'var(--ca-accent)' }}>
                  Go Pro <ArrowRight size={15} />
                </Link>
              </div>
            </Reveal>
          </div>

          <Reveal delay={0.12} className="mt-8 flex flex-col items-center gap-2 text-center">
            <span className="flex items-center gap-1.5 text-sm text-neutral-500"><Lock size={14} style={{ color: 'var(--ca-accent)' }} /> {FEES_LINE}</span>
            <Link to="/pricing" className="text-sm font-semibold text-neutral-500 underline-offset-4 hover:text-[color:var(--ca-ink)] hover:underline">
              Compare every feature on the full pricing page
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 10 · ABOUT (editorial statement + ruled trust rows) ═══════════════ */}
      <section className="px-5 py-16 sm:px-8 lg:py-20" style={{ background: 'var(--ca-grey)' }}>
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <Reveal className="order-2 lg:order-1">
            <img src="/images/ca-about.png" alt="Meeticulous mascots with a laptop, booking calendar and checklist" loading="lazy" width={588} height={425} className="mx-auto h-auto w-full max-w-xl object-contain" />
          </Reveal>
          <div className="order-1 lg:order-2">
            <Reveal as="h2" delay={0.04} className="font-heading text-3xl font-black leading-tight tracking-tight sm:text-4xl">
              Small salons deserve better tools.
            </Reveal>
            <Reveal as="p" delay={0.08} className="mt-5 text-base leading-relaxed text-neutral-600">
              Meeticulous was built to make appointment-based businesses easier to run. Instead of a ringing phone, a paper diary and scattered payments, salons can manage their appointments, clients and money from one pretty platform.
            </Reveal>
            <Reveal as="p" delay={0.1} className="mt-4 text-[15px] font-medium text-neutral-500">
              Built for Indian professionals. Designed for the way modern salons actually work.
            </Reveal>
            <Reveal delay={0.14} className="mt-8 border-t border-black/10">
              {TRUST_STRIP.map((it) => (
                <div key={it.value} className="flex items-center gap-4 border-b border-black/10 py-3.5">
                  <it.icon size={18} className="flex-shrink-0" style={{ color: 'var(--ca-accent)' }} />
                  <div className="text-sm">
                    <span className="font-bold text-[color:var(--ca-ink)]">{it.value}</span>
                    <span className="text-neutral-500"> — {it.label}</span>
                  </div>
                </div>
              ))}
            </Reveal>
            <Reveal delay={0.16} className="mt-8">
              <Link to="/about" className="inline-flex items-center gap-2 text-sm font-semibold hover:no-underline" style={{ color: 'var(--ca-primary)' }}>
                Know More About Us <ArrowRight size={16} />
              </Link>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ═══════════════ 11 · FAQ (two-column accordion) ═══════════════ */}
      <PageByline />
      <PageGuides />

      <section id="faq" className="px-5 py-16 sm:px-8 lg:py-20">
        <div className="mx-auto grid max-w-6xl items-start gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <div className="text-center lg:sticky lg:top-28 lg:text-left lg:[&_.text-center]:text-left lg:[&_.mx-auto]:mx-0">
            <Reveal as="h2" className="text-center font-heading text-3xl font-black leading-tight tracking-tight sm:text-5xl">
              Questions? <span style={{ color: 'var(--ca-accent)' }}>We&apos;ve got answers.</span>
            </Reveal>
            <ForFaqIntro accent="var(--ca-accent, var(--ca-primary))" />
          </div>
          <div className="min-w-0"><FaqAccordion /></div>
        </div>
      </section>
    </div>
  );
}
