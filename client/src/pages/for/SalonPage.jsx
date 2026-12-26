// Below the hero — the vanity, drawn lightly: services in arched mirrors · steps along a fine comb · figures in small bulb-lit mirrors · a lead testimonial in an oval mirror · tangled against smooth hair · a waved gift-card edge on pricing.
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
// DESIGN — bright and simple, in the colours of its hero photo: raspberry with orchid on
// soft blush and lilac. One salon touch per section at most: arched mirrors for the
// services · a single strand of hair through the steps · tangled against brushed hair ·
// scissors that open per FAQ. Everything else is plain. No nail polish, no product
// pictures, no props (founder's team, 2026-12-25).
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
// accordion + billing switch, AA-contrast palette (raspberry and orchid on white 5:1+), visible focus, NO hover
// uplift (color/shadow/underline/opacity/width only), Reveal guards its motion.
//
// Legacy --ca-* CSS var names are kept (shared classNames depend on them); only
// the VALUES are the salon palette.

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
import { ServiceCards, StepScene, StatRow, ComparePair, ToolMark, Person } from './handParts';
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

// Impact band.
const METRICS = [
  { v: '24/7', l: 'Appointments, day or night', note: 'Your booking page never sleeps — clients reserve slots any time.' },
  { v: '0%', l: 'Appointment commission on Pro', note: 'On appointments. Gateway charges and TDS/TCS apply separately.' },
  { v: '₹0', l: 'To get started', note: 'Free forever plan — no card, no lock-in.' },
  { v: 'GST', l: 'Clear on fees', note: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service.' },
];

// Real, consented hosts only (data/testimonials.js). Invented quotes removed 2026-12-10.
// The Instagram-bio quote leads: it is how most salons share their link.
const [REMINDER_QUOTE, LEAD_QUOTE, ...MORE_QUOTES] = pickTestimonials(['Creative Lead', 'Physiotherapist'], 5);
const SIDE_QUOTES = [REMINDER_QUOTE, ...MORE_QUOTES];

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

/* Blush and lilac, in turn. */
const PASTEL = ['color-mix(in srgb, var(--ca-primary) 10%, white)', 'color-mix(in srgb, var(--ca-accent) 12%, white)'];
/* Two-tone drawings, one per service, in SERVICES order: ink line, pink fill. */
const TONE = { fill: 'color-mix(in srgb, var(--ca-primary) 62%, white)' };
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
/* A plain arched mirror with the service in the glass. */
function Mirror({ i }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 112 124" className="block h-[106px] w-[96px] flex-shrink-0 sm:h-[124px] sm:w-[112px]" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 126V56a54 54 0 0 1 108 0v70Z" fill="var(--mt-white)" stroke={i % 2 ? 'var(--ca-accent)' : 'var(--ca-primary)'} strokeWidth="3" />
      <g transform="translate(18 42) scale(.96)" stroke="var(--ca-ink)" strokeWidth="2.2">{SERVICE_ART[i]}</g>
    </svg>
  );
}
/* Hair: knotted, or brushed through. */
function Strands({ good }) {
  const smooth = [0, 1, 2, 3, 4, 5].map((n) => `M${6 + n * 3} ${14 + n * 17}c50-26 70 26 118 0s70-26 104-4`);
  const knots = ['M8 90c40-90 90-70 70-20s-60 30-30-10 100-60 90-6-70 50-50 4 80-60 130-18', 'M12 30c60-20 40 80 90 60S90 0 140 20s-20 90 40 80 30-60 56-70', 'M20 110c30-20 20-90 70-80s10 90 60 80S130 10 190 24s20 70 40 80', 'M4 62c50 30 90-60 120-10s60 60 110-20'];
  return <svg viewBox="-4 -12 256 144" className="h-[56px] w-[100px] flex-shrink-0" fill="none" strokeWidth={good ? 7 : 5} strokeLinecap="round">{(good ? smooth : knots).map((d, n) => <path key={d} d={d} stroke={good ? (n % 2 ? 'var(--ca-primary)' : 'var(--ca-accent)') : ['color-mix(in srgb, var(--ca-ink) 42%, white)', 'color-mix(in srgb, var(--ca-ink) 32%, white)', 'color-mix(in srgb, var(--ca-ink) 50%, white)', 'color-mix(in srgb, var(--ca-ink) 22%, white)'][n]} />)}</svg>;
}
/* A host's photo, or their initial if it does not load. */
function Face({ t, className = '' }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className={`flex flex-shrink-0 items-center justify-center overflow-hidden bg-white font-heading text-lg font-bold text-[color:var(--ca-primary)] ${className}`}>
      {failed
        ? <span aria-hidden="true">{t.name.replace(/^(Ar|Dr)\. /, '').charAt(0)}</span>
        : <img src={t.avatar} alt={t.name} loading="lazy" width={112} height={112} onError={() => setFailed(true)} className="h-full w-full object-cover" />}
    </span>
  );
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

/* Empty image placeholder. */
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

/* Two-column single-open FAQ accordion . */
function FaqAccordion() {
  const [open, setOpen] = useState(0);
  const renderItem = (f, i) => {
    const isOpen = open === i;
    return (
      <div key={f.q} className="overflow-hidden rounded-[16px] border bg-white transition-colors" style={{ borderColor: isOpen ? 'var(--ca-primary)' : 'rgba(17,17,17,0.1)' }}>
        <button
          type="button"
          onClick={() => setOpen(isOpen ? -1 : i)}
          aria-expanded={isOpen}
          className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-3 text-left text-[15px] font-semibold text-[color:var(--ca-ink)]"
        >
          {f.q}
          <ScissorsIcon size={20} aria-hidden="true" className="flex-shrink-0 transition-transform duration-200 motion-reduce:transition-none" style={{ color: isOpen ? 'var(--ca-primary)' : 'var(--ca-primary)', transform: isOpen ? 'rotate(-90deg)' : 'none' }} />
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
    <div className="space-y-2">{FAQ.map((f, i) => renderItem(f, i))}</div>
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

  // Taken from the hero photo. Legacy --ca-* names kept.
  const styleVars = {
    '--ca-primary': '#C2296B', // raspberry — buttons, headings, links; 5.5:1 on white
    '--ca-accent': '#8E4EC6',  // orchid — second colour; 5.2:1 on white
    '--ca-ink': '#3A1233',     // deep berry text and drawing lines
    '--ca-cream': '#FFF3F6',   // blush section bg
    '--ca-grey': '#F8F1FE',    // lilac section bg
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
        themeColor="#C2296B"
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
                <span style={{ color: 'var(--ca-primary)' }}>salons and beauticians.</span> Clients pay when they book.
              </Reveal>
              <Reveal as="p" instant delay={0.05} className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-neutral-600 sm:text-lg lg:mx-0">
                Meeticulous is appointment booking software for salons — clients book haircuts, facials and bridal appointments, pay upfront, and get reminders, so your chairs stay booked and no-shows drop.
              </Reveal>
              <Reveal instant delay={0.1} className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:gap-4 lg:justify-start">
                <CtaButton to={START} className="w-full sm:w-auto">Create Your Booking Page <ArrowRight size={16} /></CtaButton>
                <Link to="/team/book-a-demo-for-meeticulous" className="group inline-flex items-center gap-1.5 text-sm font-semibold text-[color:var(--ca-ink)] transition-colors hover:text-[color:var(--ca-primary)] hover:no-underline">
                  Book A Demo <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
                </Link>
              </Reveal>
              <Reveal instant delay={0.14} className="mt-8 hidden lg:max-w-[28rem] xl:max-w-none lg:flex flex-wrap items-center justify-center gap-x-5 gap-y-2 lg:justify-start">
                {HERO_TRUST.map((t) => (
                  <span key={t} className="flex items-center gap-1.5 text-[13px] font-medium text-neutral-500">
                    <Check size={14} style={{ color: 'var(--ca-primary)' }} /> {t}
                  </span>
                ))}
              </Reveal>
            </div>
          </div>

        </div>
      </section>

      {/* ═══════════════ 3 · SERVICES (numbered LOOKBOOK grid) ═══════════════ */}
      <section id="usecases" className="px-5 py-12 sm:px-8 lg:py-16">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-3xl text-center">
            <Reveal as="h2" delay={0.04} className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Appointment booking software for salons, <span style={{ color: 'var(--ca-primary)' }}>built around how you work.</span>
            </Reveal>
            <Reveal as="p" delay={0.08} className="mx-auto mt-4 text-base text-neutral-500" style={{ maxWidth: '34rem' }}>
              From haircuts to facials, colour, nails and bridal makeup — let clients book any treatment in seconds.
            </Reveal>
          </div>
          <ServiceCards items={SERVICES} grid="auto-rows-fr grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            {(s, i) => (
              <span className="flex flex-1 flex-col items-center justify-between gap-3 overflow-hidden rounded-3xl px-3 pt-5 text-center transition-[filter] duration-200 group-hover:brightness-[0.97] sm:flex-row sm:items-end sm:gap-2 sm:pl-6 sm:pr-8 sm:text-left" style={{ background: PASTEL[i % 2] }}>
                <span className="block sm:self-center sm:pb-5">
                  <span className="block font-heading text-[15.5px] font-bold leading-snug sm:text-[18px]">{s.label}</span>
                  <span className="mt-1.5 block text-[13px] leading-relaxed text-[color:var(--ca-ink)]/80 sm:text-[13.5px]">{s.desc}</span>
                </span>
                <Mirror i={i} />
              </span>
            )}
          </ServiceCards>
        </div>
      </section>

      {/* ═══════════════ 4 · HOW IT WORKS (big-number horizontal steps) ═══════════════ */}
      <section id="how" className="px-5 py-12 sm:px-8 lg:py-16" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-4xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              From a ringing phone to a <span style={{ color: 'var(--ca-primary)' }}>confirmed appointment.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-neutral-500">
              How Meeticulous helps salons — in three simple steps.
            </Reveal>
          </div>
          <div className="relative">
            {/* a single strand of hair behind the steps */}
            <svg aria-hidden="true" viewBox="0 0 1000 40" preserveAspectRatio="none" className="absolute inset-x-0 top-[14px] hidden h-10 w-full sm:block" fill="none" stroke="var(--ca-primary)" strokeWidth="2" strokeLinecap="round" opacity=".45"><path d="M4 20c80-24 160 24 240 0s160 24 240 0 160 24 240 0 180 20 272 0" vectorEffect="non-scaling-stroke" /></svg>
            <StepScene steps={STEPS} cols="sm:grid-cols-3" artClass="h-[68px] pb-1" art={(i, st) => <span className="relative flex h-14 w-14 items-center justify-center rounded-full border border-black/[0.06] bg-white" style={{ color: 'var(--ca-primary)' }}><st.icon size={22} /></span>} />
          </div>
        </div>
      </section>

      {/* ═══════════════ 5 · INTEGRATIONS (monochrome logo row) ═══════════════ */}
      <section id="features" className="px-5 py-12 sm:px-8 lg:py-16">
        <div className="mx-auto max-w-4xl text-center">
          <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            Works with the tools you <span style={{ color: 'var(--ca-primary)' }}>already use.</span>
          </Reveal>
          <Reveal as="p" delay={0.06} className="mt-3 text-base text-neutral-500">
            Connect your calendar, payments and WhatsApp — Meeticulous fits your salon, no rewiring.
          </Reveal>
          <div className="mx-auto mt-7 grid max-w-3xl grid-cols-3 gap-x-2 gap-y-6 rounded-3xl px-4 py-6 sm:grid-cols-6" style={{ background: 'var(--ca-cream)' }}>
            {TOOLS.map((t, i) => (
              <Reveal key={t.name} delay={(i % 6) * 0.04} className="flex flex-col items-center gap-2.5">
                <ToolMark t={t} size={26} />
                <span className="text-center text-[13px] leading-tight font-semibold text-[color:var(--ca-ink)]">{t.name}</span>
              </Reveal>
            ))}
          </div>
          <Reveal delay={0.1} className="mt-6">
            <Link to="/appointment-booking-software" className="group inline-flex items-center gap-2 text-sm font-semibold hover:no-underline" style={{ color: 'var(--ca-primary)' }}>
              Explore All Features <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 6 · IMPACT (plain raspberry band) ═══════════════ */}
      <section className="px-5 py-10 sm:px-8 lg:py-12" style={{ background: 'var(--ca-primary)' }}>
        <div className="mx-auto max-w-6xl">
          <StatRow dark className="grid-cols-2 [&_p]:text-white" metrics={METRICS} figure={(v) => <span className="block font-heading text-[40px] font-extrabold leading-none tracking-tight text-white">{v}</span>} />
        </div>
      </section>

      {/* ═══════════════ 7 · TESTIMONIALS (one lead quote, four beside it) ═══════════════ */}
      <section className="px-5 py-12 sm:px-8 lg:py-16">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-4xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Hosts who swapped the <span style={{ color: 'var(--ca-primary)' }}>phone for a link.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-neutral-500">
              How hosts book more appointments and cut the admin with Meeticulous.
            </Reveal>
          </div>
          <div className="mt-8 grid gap-3 sm:gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]">
            <Reveal className="h-full">
              {/* the lead host, in an oval mirror */}
              <figure className="flex h-full flex-col items-center justify-center rounded-3xl p-6 text-center sm:p-7" style={{ background: PASTEL[0] }}>
                <Face t={LEAD_QUOTE} className="h-32 w-24 rounded-full border-[3px] border-[color:var(--ca-primary)]" />
                <blockquote className="mt-5 text-[19px] font-semibold leading-snug text-[color:var(--ca-ink)] sm:text-[21px]">&ldquo;{LEAD_QUOTE.quote}&rdquo;</blockquote>
                <Person t={LEAD_QUOTE} className="mt-4" />
              </figure>
            </Reveal>
            <div className="grid gap-3 sm:auto-rows-fr sm:grid-cols-2 sm:gap-4">
              {SIDE_QUOTES.map((t, i) => (
                <Reveal key={t.name} delay={0.05 + (i % 2) * 0.05} className="h-full">
                  <figure className="flex h-full flex-col rounded-3xl p-5" style={{ background: 'var(--ca-grey)' }}>
                    <blockquote className="flex-1 text-[15px] leading-relaxed text-[color:var(--ca-ink)]">&ldquo;{t.quote}&rdquo;</blockquote>
                    <div className="mt-4 flex items-center gap-3">
                      <Face t={t} className="h-11 w-11 rounded-full" />
                      <figcaption>
                        <span className="block text-[14px] font-bold text-[color:var(--ca-ink)]">{t.name}</span>
                        <span className="block text-[12.5px] text-neutral-600">{t.role}</span>
                      </figcaption>
                    </div>
                  </figure>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════ 8 · COMPARISON (two stacked lists) ═══════════════ */}
      <section className="px-5 py-12 sm:px-8 lg:py-16" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-4xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              The old front desk vs <span style={{ color: 'var(--ca-primary)' }}>a calmer salon day.</span>
            </Reveal>
          </div>
          <ComparePair old={OLD_WAY} now={NEW_WAY} art={(good) => <Strands good={good} />} compact />
        </div>
      </section>

      {/* ═══════════════ 9 · PRICING (two plain cards) ═══════════════ */}
      <section id="pricing" className="px-5 py-12 sm:px-8 lg:py-16">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-4xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Start small. <span style={{ color: 'var(--ca-primary)' }}>Grow as your salon does.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-4 text-base text-neutral-500">
              Choose a plan that fits your salon today. Upgrade when you need more.
            </Reveal>
          </div>

          <Reveal delay={0.1} className="mt-8 flex items-center justify-center gap-3">
            <button type="button" onClick={() => setYearly(false)} className={`text-sm font-semibold transition-colors ${!yearly ? 'text-[color:var(--ca-ink)]' : 'text-neutral-500'}`}>Monthly</button>
            <button type="button" role="switch" aria-checked={yearly} aria-label="Toggle monthly or yearly billing" onClick={() => setYearly((v) => !v)} className="relative h-6 w-11 rounded-full transition-colors" style={{ background: yearly ? 'var(--ca-primary)' : '#d4cfca', minHeight: 0 }}>
              <span className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all" style={{ left: yearly ? '22px' : '2px' }} />
            </button>
            <button type="button" onClick={() => setYearly(true)} className={`text-sm font-semibold transition-colors ${yearly ? 'text-[color:var(--ca-ink)]' : 'text-neutral-500'}`}>
              Yearly <span className="ml-1 rounded-full px-2 py-0.5 text-xs font-bold text-white" style={{ background: 'var(--ca-primary)' }}>Save {PREMIUM_ANNUAL_SAVE_PCT}%</span>
            </button>
          </Reveal>

          <div className="mx-auto mt-7 grid max-w-3xl gap-4 sm:auto-rows-fr sm:grid-cols-2">
            {/* Starter (free) */}
            <Reveal className="relative">
              <div className="relative flex h-full flex-col overflow-hidden rounded-2xl border-2 border-black/10 bg-white p-6">
                <div className="font-heading text-lg font-bold">{FREE_PLAN.name}</div>
                <p className="mt-1 text-sm text-neutral-500">Everything you need to get booked.</p>
                <div className="mt-4 flex items-end gap-1">
                  <span className="pb-1 text-xl font-bold">₹</span>
                  <span className="font-heading text-4xl font-extrabold tracking-tight">0</span>
                  <span className="pb-1.5 text-sm text-neutral-500">/month</span>
                </div>
                <p className="mt-1.5 text-xs font-semibold text-neutral-500">Free forever · 9% per booking</p>
                <ul className="mt-4 flex flex-col gap-2">
                  {FREE_PLAN.features.slice(0, 5).map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-neutral-600">
                      <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-primary)' }} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-5 flex-1" />
                <CtaButton to={START} variant="ghost" className="w-full">Start on the Free Plan</CtaButton>
              </div>
            </Reveal>

            {/* Pro (premium) — raspberry, recommended */}
            <Reveal delay={0.08} className="relative">
              <div className="relative flex h-full flex-col overflow-hidden rounded-2xl p-6 text-white" style={{ background: 'var(--ca-primary)' }}>
                <div className="relative flex items-center gap-2">
                  <div className="font-heading text-lg font-bold">{PREMIUM_PLAN.name}</div>
                  <span className="rounded-full px-2 py-0.5 text-[12px] font-bold text-[color:var(--ca-primary)]" style={{ background: 'var(--mt-white)' }}>Recommended</span>
                </div>
                <p className="relative mt-1 text-sm text-white">0% Meeticulous platform commission on Pro appointments. Automate the rest.</p>
                <div className="relative mt-4 flex items-end gap-1">
                  <span className="pb-1 text-xl font-bold" style={{ color: 'var(--mt-white)' }}>₹</span>
                  <span className="font-heading text-4xl font-extrabold tracking-tight" style={{ color: 'var(--mt-white)' }}>{yearly ? PREMIUM_YEARLY_PER_MONTH : PREMIUM_PLAN.monthly}</span>
                  <span className="pb-1.5 text-sm text-white">/month</span>
                  {yearly && <span className="relative pb-1.5 ml-1 text-sm text-white/70 line-through">₹{PREMIUM_PLAN.monthly}</span>}
                </div>
                <p className="relative mt-1.5 text-xs font-semibold text-white">{yearly ? `Billed ₹${PREMIUM_PLAN.yearly.toLocaleString('en-IN')}/year · GST included` : 'Billed monthly · GST included'}</p>
                <ul className="relative mt-4 flex flex-col gap-2">
                  <li className="flex items-start gap-2.5 text-sm font-semibold text-white">
                    <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--mt-white)' }} />
                    <span>Everything in Starter</span>
                  </li>
                  {PREMIUM_PLAN.features.slice(0, 4).map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-white">
                      <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--mt-white)' }} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <div className="relative mt-5 flex-1" />
                <Link to={START_PRO} className="relative inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold text-[color:var(--ca-primary)] transition-[filter] hover:no-underline hover:brightness-95" style={{ background: 'var(--mt-white)' }}>
                  Go Pro <ArrowRight size={15} />
                </Link>
              </div>
            </Reveal>
          </div>

          <Reveal delay={0.12} className="mt-8 flex flex-col items-center gap-2 text-center">
            <span className="flex items-center gap-1.5 text-sm text-neutral-500"><Lock size={14} className="flex-shrink-0" style={{ color: 'var(--ca-primary)' }} /> {FEES_LINE}</span>
            <Link to="/pricing" className="text-sm font-semibold text-neutral-500 underline-offset-4 hover:text-[color:var(--ca-ink)] hover:underline">
              Compare every feature on the full pricing page
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 10 · ABOUT (editorial statement + ruled trust rows) ═══════════════ */}
      <section className="px-5 py-12 sm:px-8 lg:py-16" style={{ background: 'var(--ca-grey)' }}>
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <Reveal className="order-2 lg:order-1">
            <img src="/images/ca-about.png" alt="Meeticulous mascots with a laptop, booking calendar and checklist" loading="lazy" width={588} height={425} className="mx-auto h-auto w-full max-w-xl object-contain" />
          </Reveal>
          <div className="order-1 lg:order-2">
            <Reveal as="h2" delay={0.04} className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Small salons deserve better tools.
            </Reveal>
            <Reveal as="p" delay={0.08} className="mt-5 text-base leading-relaxed text-neutral-600">
              Meeticulous was built to make appointment-based businesses easier to run. Instead of a ringing phone, a paper diary and scattered payments, salons can manage their appointments, clients and money from one pretty platform.
            </Reveal>
            <Reveal as="p" delay={0.1} className="mt-4 text-[15px] font-medium text-neutral-500">
              Built for Indian professionals. Designed for the way modern salons actually work.
            </Reveal>
            <Reveal delay={0.14} className="mt-5 border-t border-black/10">
              {TRUST_STRIP.map((it) => (
                <div key={it.value} className="flex items-center gap-3 border-b border-black/10 py-2.5">
                  <it.icon size={18} className="flex-shrink-0" style={{ color: 'var(--ca-primary)' }} />
                  <div className="text-sm">
                    <span className="font-bold text-[color:var(--ca-ink)]">{it.value}</span>
                    <span className="text-neutral-500"> — {it.label}</span>
                  </div>
                </div>
              ))}
            </Reveal>
            <Reveal delay={0.16} className="mt-5">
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

      <section id="faq" className="px-5 py-12 sm:px-8 lg:py-16">
        <div className="mx-auto grid max-w-6xl items-start gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <div className="text-center lg:sticky lg:top-28 lg:text-left lg:[&_.text-center]:text-left lg:[&_.mx-auto]:mx-0">
            <Reveal as="h2" className="text-center font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Questions? <span style={{ color: 'var(--ca-primary)' }}>We&apos;ve got answers.</span>
            </Reveal>
            <ForFaqIntro accent="var(--ca-primary)" />
          </div>
          <div className="min-w-0"><FaqAccordion /></div>
        </div>
      </section>
    </div>
  );
}
