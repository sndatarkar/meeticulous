// /for/physiotherapists — bespoke, conversion-focused landing page for
// physiotherapists & rehab centres in India.
//
// STANDALONE page (not the data-driven ProfessionLanding template). Bespoke
// route PRECEDES /for/:profession in App.jsx. URL /for/physiotherapists — keep in
// sync: App.jsx route, prerender.mjs, sitemapService.js, and the Navbar
// "Who it's for" menu.
//
// Section ORDER follows the CharteredAccountants page (nav → hero → use-cases →
// how-it-works → integrations → impact → testimonials → difference → pricing →
// about → faq → footer). The movement room: resistance-band services with movement
// figures · one joint bending through four steps · two-row logo marquee (pausable) ·
// figures on exercise balls · a taped quote wall (pausable) · a spine out of line
// against an aligned one · exercise-card pricing · a joint per FAQ. Only
// nav/hero/footer (shared shell) may resemble sibling pages.
//
// IMAGES: every photo slot is an intentional EMPTY placeholder (ImgSlot) with a
// descriptive aria-label — drop real photography in later without touching layout.
//
// HONESTY: scheduling + payment tool, not a medical-records or advice product.
// No treatment/outcome claims; testimonials are real, consented Meeticulous hosts (data/testimonials.js)
// about the SOFTWARE's admin benefit, never a patient's recovery; trust facts emphasise
// payment security + India data residency + DPDP; JSON-LD has NO self-serving
// aggregateRating.
//
// A11Y: single <h1>, ordered headings, real <button>/<a>, aria-labels on the
// marquees/accordion/toggle, AA-contrast palette (dark text on lime, never lime
// body text on white), visible focus, and prefers-reduced-motion disables every
// marquee + float. Style H (Light + Lime/teal).

import { useState } from 'react';
import { Activity as ActivityIcon } from 'lucide-react';
import IconArt from '../../components/common/IconArt';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight, Check, 
  CalendarCheck, Wallet, BellRing, Activity,
  Landmark,
  Dumbbell, Bone, PersonStanding, Footprints, Video,
  BadgePercent, Lock, ShieldCheck, 
} from 'lucide-react';
import Reveal from '../../components/home/Reveal';
import Seo from '../../components/common/Seo';
import { ogCard } from '../../config/ogImages';
import useLenis from '../../hooks/useLenis';
import { SITE_URL, professionGraphJsonLd } from '../../utils/seo';
import {
  FREE_PLAN, PREMIUM_PLAN,
  PREMIUM_ANNUAL_SAVE_PCT, PREMIUM_YEARLY_PER_MONTH } from '../../data/plans';
import ToolLogo from './toolLogos';
import razorpayLogo from '../enterprise-v2/assets/logo/razorpay.png';
import PageGuides from '../../components/common/PageGuides';
import PageByline from '../../components/common/PageByline';
import ForFaqIntro from '../../components/common/ForFaqIntro';
import { pickTestimonials } from '../../data/testimonials';
import './forTheme.css';
import { HAIR, ServiceCards, StepScene, StatRow, ComparePair } from './handParts';
import MotionToggle from './MotionToggle';
import { FEES_LINE } from './planFacts';

const START = '/become-a-host';      // real host signup funnel
const START_PRO = '/become-a-host?plan=premium'; // Go Pro carries plan intent (B9)

/* ─────────────────────────────  CONTENT  ────────────────────────────── */

const SLOT_ICON = ActivityIcon; // stands in for the removed mascot art
const HERO_TRUST = ['No credit card required', 'Setup in minutes', 'Built for Indian clinics'];

// Treatment index rows.
const SERVICES = [
  { icon: Activity, label: 'Physiotherapy Consultation', desc: 'Assessment and treatment-plan appointments.' },
  { icon: Dumbbell, label: 'Sports Injury Rehab', desc: 'Recovery programmes for sports injuries.' },
  { icon: Bone, label: 'Post-Surgery Rehab', desc: 'Structured rehabilitation after surgery.' },
  { icon: PersonStanding, label: 'Back & Neck Pain', desc: 'Relief and mobility for spine-related pain.' },
  { icon: Footprints, label: 'Posture & Ergonomics', desc: 'Posture correction and movement coaching.' },
  { icon: Video, label: 'Home & Online Sessions', desc: 'Tele-rehab and home-visit sessions.' },
];

// Recovery journey track (4-step).
const STEPS = [
  { title: 'Book an assessment', icon: CalendarCheck, desc: 'The patient picks a service and a time that suits them.' },
  { title: 'Pay upfront', icon: Wallet, desc: 'The session fee is collected securely at booking.' },
  { title: 'Get a reminder', icon: BellRing, desc: 'A WhatsApp reminder goes out before the session.' },
  { title: 'The session', icon: Activity, desc: 'They arrive on time — at the centre or online.' },
];

// Integration logos — REAL BAS integrations only.
const TOOLS = [
  { name: 'Google Calendar', icon: 'google-calendar', sub: 'Busy times blocked, sessions added to your calendar' },
  { name: 'Google Meet', logo: '/images/logos/google-meet.svg', sub: 'Video link on every online session' },
  { name: 'WhatsApp', logo: '/images/logos/whatsapp.svg', sub: 'Reminders on autopilot' },
  { name: 'Razorpay', logo: razorpayLogo, sub: 'Payments and refunds' },
  { name: 'PhonePe (UPI)', logo: '/images/logos/phonepe.svg', sub: 'UPI payments, through Razorpay' },
  { name: 'Email', logo: '/images/logos/email.svg', sub: 'Automatic confirmation emails' },
];

// Bento impact metrics.
const METRICS = [
  { v: '24/7', l: 'Sessions, day or night', note: 'Your booking page never sleeps — patients reserve sessions any time.' },
  { v: '0%', l: 'Appointment commission on Pro', note: 'On appointments. Gateway charges and TDS/TCS apply separately.' },
  { v: '₹0', l: 'To get started', note: 'Free forever plan — no card, no lock-in.' },
  { v: 'GST', l: 'Clear on fees', note: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service.' },
];

// Real, consented hosts only (data/testimonials.js). Invented quotes removed 2026-12-10.
const TESTIMONIALS = pickTestimonials(['Physiotherapist'], 4);

// Split old-vs-new comparison.
const OLD_WAY = [
  'Phone tag to fix every session time',
  'No-shows waste billable slots',
  'Chasing session fees at the desk',
  'A paper appointment register',
  'Two patients in the same slot',
];
const NEW_WAY = [
  'One booking link, patients self-serve 24/7',
  'Automatic WhatsApp reminders cut no-shows',
  'Fees collected upfront over UPI or card',
  'One clean, calendar-synced clinic view',
  'Conflict-free slots — no double-booked sessions',
];

// Trust facts — verifiable only.
const TRUST_STRIP = [
  { icon: Lock, value: 'Razorpay', label: 'Every payment signature-verified on our servers' },
  { icon: Landmark, value: 'Encrypted', label: 'In transit and at rest, under India’s DPDP Act 2023' },
  { icon: ShieldCheck, value: 'DPDP 2023', label: "Operated under India's data protection law" },
  { icon: BadgePercent, value: '0%', label: 'Meeticulous platform commission on Pro appointments' },
];

const FAQ = [
  { q: 'Is Meeticulous suitable for physiotherapists and rehab centres?', a: 'Yes, for one physiotherapist’s calendar per account. If your centre has several physios, each one runs their own account and link for now. Meeticulous manages your services, availability, patient sessions and communication from one place — so your reception runs without constant phone calls. It is a scheduling and payment tool, not a medical-records system.' },
  { q: 'Can patients book sessions online?', a: 'Yes. A patient opens your booking link, chooses a service such as a physiotherapy assessment or rehab session, picks a convenient time and confirms — no calls or waiting for the desk to reply.' },
  { q: 'Can I offer recurring sessions or packages?', a: 'Not yet. Multi-session packages and automatic repeating bookings are not available today; patients rebook their next session from your link and pay for each one upfront.' },
  { q: 'Can I offer home visits or online sessions?', a: 'Yes. Offer online tele-rehab with automatic Google Meet links, or mark a service as an in-centre or home visit — the patient picks the mode that suits them.' },
  { q: 'Can I collect the session fee online?', a: 'Yes. Collect the fee upfront through Razorpay — UPI, cards or netbanking — before the session.' },
  { q: 'Is our clinic and patient information kept private?', a: 'Meeticulous stores appointment and contact details for booking only — it is not a medical-records system. Your data is encrypted in transit and at rest, and the platform operates under India’s DPDP Act 2023.' },
  { q: 'Do we need any technical setup?', a: 'No. Setup takes minutes and needs no technical skills. You add your services and centre hours, and your booking page is ready to share — your patients need nothing more than the link.' },
  { q: 'Can I manage multiple physiotherapists?', a: 'Not in parallel yet. Meeticulous is built for one bookable calendar per account: services on one account share a single calendar, so two physiotherapists cannot be booked for the same slot, and bookings are not assigned to a team member. Until team scheduling ships, each physiotherapist can run their own account and booking link.' },
  { q: 'Is there a free plan?', a: 'Yes. The Starter plan is free forever — an online booking page, unlimited paid services and bookings, UPI payments, and 24-hour and 1-hour reminders — with a 9% commission per paid appointment. Pro takes appointment commission to 0% and adds WhatsApp automation and growth tools.' },
];


/* ─────────────────────────────  PRIMITIVES  ────────────────────────────── */

/* Movement figures: a head and a few strokes, one per treatment. */
const MOVES = [
  { h: [32, 11], d: 'M32 19v20M32 25l15 3M32 25 20 37M32 39l-8 19M32 39l9 19' }, // assessment
  { h: [38, 10], d: 'M35 18 30 37M34 23l12 7 7-8M34 23l-13 4-4 10M30 37l13 7-3 14M30 37 19 47 7 43' }, // running
  { h: [8, 47], d: 'M15 50h20M35 50 55 27M35 50h22M18 58h38' }, // leg raise
  { h: [47, 21], d: 'M28 58V42q0-14 13-17M39 27l2 15M28 58h10' }, // bending
  { h: [32, 11], d: 'M32 19v21M32 25l-10 14M32 25l10 14M32 40v18M25 58h14' }, // upright
  { h: [18, 15], d: 'M18 23v17h16v18M18 29l13 5M18 40l-4 18M42 20h14v14H42ZM49 34v8' }, // online
];
function Move({ i, className = 'h-20 w-20' }) {
  const m = MOVES[i % MOVES.length];
  return <svg aria-hidden="true" viewBox="0 0 64 64" className={`flex-shrink-0 ${className}`} fill="none" stroke="var(--ca-primary)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d={m.d} /><circle cx={m.h[0]} cy={m.h[1]} r="5.4" fill="var(--ca-ink)" stroke="none" /></svg>;
}
/* One joint bent to `deg`. */
function Joint({ deg, className = 'h-[150px] w-[150px]' }) {
  const r = (deg * Math.PI) / 180;
  const x = 62 + 60 * Math.sin(r);
  const y = 74 + 60 * Math.cos(r);
  return (
    <svg aria-hidden="true" viewBox="0 0 150 146" className={className} fill="none" strokeLinecap="round">
      <path d="M62 16v58" stroke="var(--ca-primary)" strokeWidth="22" /><path d={`M62 74 ${x} ${y}`} stroke="color-mix(in srgb, var(--ca-primary) 55%, white)" strokeWidth="20" />
      {deg > 0 && <path d={`M62 108A34 34 0 0 0 ${62 + 34 * Math.sin(r)} ${74 + 34 * Math.cos(r)}`} stroke="var(--ca-accent)" strokeWidth="3.5" strokeDasharray="1 7" />}
      <circle cx="62" cy="74" r="15" fill="var(--ca-lime)" stroke="var(--ca-ink)" strokeWidth="3.5" />
    </svg>
  );
}
/* Vertebrae: out of line, or stacked. */
function Spine({ good }) {
  const off = good ? [0, 0, 0, 0, 0, 0] : [0, 13, 24, 9, -9, 7];
  return <svg viewBox="24 0 96 126" className="h-[64px] w-[49px]">{off.map((o, n) => <g key={n} transform={`rotate(${good ? 0 : [-6, 10, 4, -14, 8, -5][n]} ${62 + o} ${12 + n * 20})`}><rect x={40 + o} y={4 + n * 20} width="44" height="15" rx="6" fill={good ? (n % 2 ? 'var(--ca-lime)' : 'var(--ca-primary)') : '#cbd5e1'} /><path d={`M${84 + o} ${11 + n * 20}h16`} stroke={good ? 'var(--ca-ink)' : '#94a3b8'} strokeWidth="5" strokeLinecap="round" /></g>)}</svg>;
}

function CtaButton({ to, children, variant = 'solid', className = '' }) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition-all hover:no-underline';
  const styles = {
    solid: 'text-white shadow-[0_4px_14px_rgba(15,118,110,0.25)] hover:brightness-110',
    ghost: 'border-2 border-[color:var(--ca-ink)]/12 bg-white text-[color:var(--ca-ink)] hover:border-[color:var(--ca-ink)]/25',
  };
  return (
    <Link to={to} className={`${base} ${styles[variant]} ${className}`} style={variant === 'solid' ? { background: 'var(--ca-primary)' } : undefined}>
      {children}
    </Link>
  );
}

/* Intentional EMPTY image placeholder — layout-final, drop real photos in later.
   Empty alt = decorative (aria-hidden); otherwise exposed as role="img". */
function ImgSlot({ alt, className = '', rounded = 'rounded-[20px]' }) {
  const layout = className
    .replace(/shadow-\[[^\]]*\]/g, '')
    .replace(/shadow-\w+/g, '')
    .replace(/rounded-\[[^\]]*\]/g, '')
    .replace(/\bborder\b(-[^\s]+)?/g, '')
    .replace(/bg-\[[^\]]*\]/g, '');
  const pos = /\b(absolute|fixed)\b/.test(layout) ? '' : 'relative';
  return <IconArt icon={SLOT_ICON} label={alt} rounded={rounded} className={`${pos} z-40 ${layout}`} />;
}

/* Two-column single-open FAQ accordion. */
function FaqAccordion() {
  const [open, setOpen] = useState(0);
  const renderItem = (f, i) => {
    const isOpen = open === i;
    return (
      <div key={f.q} className="overflow-hidden rounded-[14px] border bg-white transition-colors" style={{ borderColor: isOpen ? 'var(--ca-primary)' : 'rgba(17,17,17,0.08)' }}>
        <button
          type="button"
          onClick={() => setOpen(isOpen ? -1 : i)}
          aria-expanded={isOpen}
          className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-3 text-left text-[15px] font-semibold text-[color:var(--ca-ink)]"
        >
          {f.q}
          <Joint deg={isOpen ? 85 : 0} className="h-7 w-7 flex-shrink-0" />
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

export default function Physiotherapists() {
  useLenis();
  const [yearly, setYearly] = useState(true);
  const [paused, setPaused] = useState(false); // both moving strips, one switch

  const canonical = `${SITE_URL}/for/physiotherapists`;
  const seo = {
    title: 'Appointment Booking for Physiotherapists | Meeticulous',
    description: 'Appointment booking software for physiotherapists and rehab centres in India. Patients book sessions online, fees upfront. 0% appointment commission on Pro.',
    keywords: 'appointment booking software for physiotherapists, physiotherapy clinic scheduling software india, book physio session online, rehab centre appointment booking, physiotherapist booking page, tele-rehab scheduling',
    ogTitle: 'Keep Patients Moving — Booking Software for Physiotherapists',
    ogDescription: 'Patients book physiotherapy sessions, pay upfront over UPI and get WhatsApp reminders — automatically. A clean booking page for physiotherapists and rehab centres in India. Free forever, no card required.',
  };

  // One @graph (WebSite · Organization · WebPage · SoftwareApplication · Service ·
  // HowTo · FAQPage · BreadcrumbList), cross-linked by @id. See seo.js. No
  // aggregateRating by design — a profession page has no reviews of its own.
  const jsonLd = professionGraphJsonLd({
    canonical,
    name: seo.title,
    description: seo.description,
    breadcrumbName: 'For Physiotherapists & Rehab Centres',
    serviceType: 'Appointment booking software for physiotherapists and rehab centres',
    steps: STEPS,
    faqs: FAQ,
    appOffers: [
      { price: 0, name: `${FREE_PLAN.name} plan` },
      { price: PREMIUM_PLAN.yearly, name: `${PREMIUM_PLAN.name} plan (yearly)` },
    ],
  });

  // Style H — Light + Lime/teal. Legacy --ca-* var names kept so shared classNames
  // stay valid. All text-bearing tokens are AA on white.
  const styleVars = {
    '--ca-primary': '#0F766E', // teal-700 — text/links/fills, AA on white (~5.3:1)
    '--ca-accent': '#4D7C0F',  // lime-700 — secondary accent text, AA on white (~5:1)
    '--ca-lime': '#BEF264',    // lime-300 — bright highlight fill (dark text only)
    '--ca-ink': '#14261F',     // deep green-slate text
    '--ca-cream': '#F7FEE7',   // lime-50 section bg
    '--ca-grey': '#F1F5F3',    // light section bg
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
        themeColor="#0F766E"
        ogTitle={seo.ogTitle}
        ogDescription={seo.ogDescription}
        image={ogCard('for-physiotherapists')}
        jsonLd={jsonLd}
      />

      {/* keyframes for the marquees + reduced-motion guard (page-scoped) */}
      <style>{`
        @keyframes physioMarqueeX { from { transform: translateX(0); } to { transform: translateX(-50%); } }
        @keyframes physioMarqueeXr { from { transform: translateX(-50%); } to { transform: translateX(0); } }
        @keyframes physioMarqueeY { from { transform: translateY(0); } to { transform: translateY(-50%); } }
        .physio-mx { animation: physioMarqueeX 34s linear infinite; }
        .physio-mxr { animation: physioMarqueeXr 34s linear infinite; }
        .physio-my { animation: physioMarqueeY 26s linear infinite; }
        .physio-col:hover .physio-my, .physio-strip:hover .physio-mx, .physio-strip:hover .physio-mxr,
        .physio-paused .physio-mx, .physio-paused .physio-mxr, .physio-paused .physio-my { animation-play-state: paused; }
        @media (prefers-reduced-motion: reduce) {
          .physio-mx, .physio-mxr, .physio-my { animation: none !important; }
        }
      `}</style>

      {/* ═══════════════ 2 · HERO (framed wide scene + text over white left half) ═══════════════ */}
      <section id="top" className="relative nav-bleed lg:flex lg:flex-col lg:min-h-[calc(100svh_-_var(--public-nav-h))]" style={{ background: "linear-gradient(135deg, #ECFCCB 0%, #F7FEE7 45%, var(--mt-white) 100%)" }}>
        {/* DESKTOP — wide scene as the hero background; the photo's white left half holds the text. */}
        <img
          src="/images/hero/physiotherapist-hero-wide.webp"
          alt="A physiotherapist guiding a patient through a shoulder-mobility exercise in a rehab clinic."
          width={1672}
          height={941}
          className="pointer-events-none absolute inset-0 z-0 hidden h-full w-full object-cover object-[50%_85%] lg:block"
        />
        {/* TEXT — left-aligned, over the white area on desktop (image kept sharp). */}
        <div className="relative z-10 flex items-center px-5 sm:px-8 lg:flex-1 lg:py-16 lg:pl-[max(2rem,calc((100vw_-_80rem)/2))] lg:pr-8">
          <div className="w-full py-14 text-center sm:py-16 lg:max-w-[38rem] lg:py-0 lg:text-left">
            <Reveal as="h1" instant className="font-heading text-[clamp(1.5rem,3.6vw,2.5rem)] font-extrabold leading-[1.1] tracking-[-0.02em] text-[color:var(--ca-ink)]">
              Appointment booking software for{' '}
              <span style={{ color: 'var(--ca-primary)' }}>physiotherapists.</span>{' '}
              Follow-ups booked and paid online.
            </Reveal>
            <Reveal as="p" instant delay={0.05} className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-neutral-600 sm:text-lg lg:mx-0">
              Meeticulous is appointment booking software for physiotherapists — patients book and rebook follow-up sessions, pay upfront, and get reminders, so no one drops off mid-recovery. Pro takes 0% commission on appointments.
            </Reveal>
            <Reveal instant delay={0.1} className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:gap-4 lg:justify-start">
              <CtaButton to={START} className="w-full sm:w-auto">Create Your Booking Page <ArrowRight size={16} /></CtaButton>
              <Link to="/team/book-a-demo-for-meeticulous" className="group inline-flex items-center gap-1.5 text-sm font-semibold text-[color:var(--ca-ink)] transition-colors hover:text-[color:var(--ca-primary)] hover:no-underline">
                Book A Demo <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
              </Link>
            </Reveal>
            <Reveal instant delay={0.14} className="mt-8 hidden lg:flex flex-wrap items-center justify-center gap-x-5 gap-y-2 lg:justify-start">
              {HERO_TRUST.map((t) => (
                <span key={t} className="flex items-center gap-1.5 text-[13px] font-medium text-neutral-500">
                  <Check size={14} style={{ color: 'var(--ca-primary)' }} /> {t}
                </span>
              ))}
            </Reveal>
          </div>
        </div>

      </section>

      {/* ═══════════════ 3 · TREATMENTS (numbered index rows) ═══════════════ */}
      <section id="usecases" className="px-5 py-12 sm:px-8 lg:py-16">
        <div className="mx-auto max-w-6xl">
          <div className="max-w-3xl">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Appointment booking software for physiotherapists,{' '}
              <span style={{ color: 'var(--ca-primary)' }}>built around how you work.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-4 text-base text-neutral-500" style={{ maxWidth: '32rem' }}>
              From assessments to sports rehab, post-surgery recovery and tele-rehab — patients book any service in seconds.
            </Reveal>
          </div>
          <ServiceCards items={SERVICES} grid="grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3" linkClass="items-center">
            {(s, i) => (
              // a loop of resistance band stretched round the card
              <span className="flex w-full flex-1 flex-col items-center rounded-3xl border-[6px] bg-white px-2.5 pb-4 pt-3.5 text-center sm:px-4 transition-colors duration-200 group-hover:bg-[color:var(--ca-cream)]" style={{ borderColor: i % 2 ? 'var(--ca-lime)' : 'var(--ca-primary)' }}>
                <Move i={i} className="h-14 w-14" />
                <span className="mt-2 block font-heading text-[15px] font-bold leading-snug sm:text-[16px]">{s.label}</span>
                <span className="mt-1 block text-[13px] leading-relaxed text-neutral-600">{s.desc}</span>
              </span>
            )}
          </ServiceCards>
        </div>
      </section>

      {/* ═══════════════ 4 · HOW IT WORKS (recovery-journey track) ═══════════════ */}
      <section id="how" className="px-5 py-12 sm:px-8 lg:py-16" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-4xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              From first call to <span style={{ color: 'var(--ca-primary)' }}>booked &amp; paid</span> — in four steps.
            </Reveal>
          </div>
          <StepScene steps={STEPS} cols="grid-cols-2 lg:grid-cols-4" artClass="h-[92px]" art={(i) => <Joint deg={[0, 32, 66, 100][i]} className="h-[92px] w-[92px]" />} />
        </div>
      </section>

      {/* ═══════════════ 5 · INTEGRATIONS (two-row logo marquee) ═══════════════ */}
      <section id="features" className="overflow-hidden py-12 lg:py-16">
        <div className="mx-auto max-w-3xl px-5 text-center sm:px-8">
          <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            Works with the tools you <span style={{ color: 'var(--ca-primary)' }}>already use.</span>
          </Reveal>
          <Reveal as="p" delay={0.06} className="mt-3 text-base text-neutral-500">
            Calendar, payments and WhatsApp — Meeticulous fits your workflow, no rewiring.
          </Reveal>
        </div>
        <div className={`physio-strip relative mt-7 ${paused ? 'physio-paused' : ''}`}>
          {/* edge fades */}
          <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-white to-transparent sm:w-28" />
          <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-white to-transparent sm:w-28" />
          {[0, 1].map((row) => (
            // Only the first set is read out; the rest are copies that fill the loop.
            <div key={row} className="flex w-max py-1.5" aria-hidden={row ? true : undefined}>
              <div {...(row ? {} : { role: 'list', 'aria-label': 'Integrations' })} className={`flex gap-3 pr-3 ${row ? 'physio-mxr' : 'physio-mx'}`}>
                {[...TOOLS, ...TOOLS].map((t, idx) => (
                  <div key={`${row}-${t.name}-${idx}`} role="listitem" aria-hidden={idx >= TOOLS.length ? true : undefined} className="flex flex-shrink-0 items-center gap-2.5 rounded-[14px] border border-black/[0.08] bg-white px-3 py-2">
                    <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-[color:var(--ca-grey)]">
                      {t.logo ? <img src={t.logo} alt="" loading="lazy" className="h-5 w-5 object-contain" /> : <ToolLogo name={t.icon} size={20} className="h-5 w-5" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold leading-tight text-[color:var(--ca-ink)]">{t.name}</span>
                      <span className="mt-0.5 block whitespace-nowrap text-xs text-neutral-500">{t.sub}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div className="mt-4 flex justify-center motion-reduce:hidden"><MotionToggle paused={paused} onToggle={() => setPaused((v) => !v)} what="moving cards" /></div>
          <Reveal delay={0.1} className="mt-4 text-center">
            <Link to="/appointment-booking-software" className="inline-flex items-center gap-2 text-sm font-semibold hover:no-underline" style={{ color: 'var(--ca-primary)' }}>
              Explore All Features <ArrowRight size={16} />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 6 · IMPACT (asymmetric bento) ═══════════════ */}
      <section className="px-5 py-12 sm:px-8 lg:py-16" style={{ background: 'var(--ca-grey)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-3xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Real impact for a <span style={{ color: 'var(--ca-primary)' }}>modern rehab centre.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-neutral-500">Less admin at the desk, more time on recovery.</Reveal>
          </div>
          <StatRow metrics={METRICS} className="mt-8 grid-cols-2" figure={(v, i) => (
            <div className="relative mx-auto h-[108px] w-[108px]">
              {/* an exercise ball */}
              <svg aria-hidden="true" viewBox="0 0 172 172" className="absolute inset-0 h-full w-full" fill="none">
                <circle cx="86" cy="86" r="82" fill={i % 2 ? 'var(--ca-lime)' : 'var(--ca-primary)'} />
                <g stroke={i % 2 ? 'rgba(20,38,31,.22)' : 'rgba(255,255,255,.32)'} strokeWidth="3"><path d="M18 40q68 34 136 0M4 86h30M138 86h30M18 132q68-34 136 0" /></g>
                <path d="M44 30q-14 9-20 24" stroke="rgba(255,255,255,.75)" strokeWidth="7" strokeLinecap="round" />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center font-heading text-xl font-extrabold tracking-tight" style={{ color: i % 2 ? 'var(--ca-ink)' : '#fff' }}>{v}</span>
            </div>
          )} />
        </div>
      </section>

      {/* ═══════════════ 7 · TESTIMONIALS (vertical scrolling quote wall) ═══════════════ */}
      <section className="overflow-hidden px-5 py-12 sm:px-8 lg:py-16" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:gap-12">
          <div className="text-center lg:text-left">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Hosts who were <span style={{ color: 'var(--ca-primary)' }}>drowning in admin.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-4 text-base text-neutral-500">
              How hosts book more sessions and cut the phone tag with Meeticulous.
            </Reveal>
            <Reveal delay={0.1} className="mt-6 flex items-center justify-center gap-1 lg:justify-start">
              <span className="ml-2 text-sm font-semibold text-neutral-500">Real hosts, their own words</span>
              <span className="ml-3 motion-reduce:hidden"><MotionToggle paused={paused} onToggle={() => setPaused((v) => !v)} what="testimonials" /></span>
            </Reveal>
          </div>
          {/* two masked columns scrolling in opposite feel; pause on hover */}
          <div className={`relative h-[19rem] overflow-hidden ${paused ? 'physio-paused' : ''}`} style={{ maskImage: 'linear-gradient(180deg, transparent, #000 12%, #000 88%, transparent)', WebkitMaskImage: 'linear-gradient(180deg, transparent, #000 12%, #000 88%, transparent)' }}>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[0, 1].map((col) => (
                <div key={col} className="physio-col" aria-hidden={col ? true : undefined}>
                  <div className="physio-my flex flex-col gap-3" style={col ? { animationDelay: '-13s' } : undefined}>
                    {[...TESTIMONIALS, ...TESTIMONIALS].map((t, idx) => (
                      <figure key={`${col}-${idx}`} aria-hidden={idx >= TESTIMONIALS.length ? true : undefined} className="relative rounded-lg border bg-white p-4 pt-6" style={{ borderColor: HAIR }}>
                        {/* kinesiology tape */}
                        <span aria-hidden className={`absolute left-1/2 top-0 h-3.5 w-16 -translate-x-1/2 ${idx % 2 ? 'rotate-2' : '-rotate-2'}`} style={{ background: idx % 2 ? 'var(--ca-lime)' : 'color-mix(in srgb, var(--ca-primary) 55%, white)' }} />
                        <blockquote className="text-[13.5px] leading-relaxed text-neutral-700">{t.quote}</blockquote>
                        <figcaption className="mt-2.5 flex items-center gap-2.5 border-t border-black/5 pt-2.5">
                          <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: 'var(--ca-primary)' }}>{t.name.charAt(0)}</span>
                          <span className="min-w-0"><span className="block truncate text-[13px] font-bold text-[color:var(--ca-ink)]">{t.name}</span><span className="block truncate text-[11px] text-neutral-500">{t.role} · {t.company}</span></span>
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════ 8 · DIFFERENCE (split old-vs-new panels) ═══════════════ */}
      <section className="px-5 py-12 sm:px-8 lg:py-16">
        <div className="mx-auto max-w-4xl">
          <div className="mx-auto max-w-3xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              The old way vs <span style={{ color: 'var(--ca-primary)' }}>a calmer clinic.</span>
            </Reveal>
          </div>
          <ComparePair old={OLD_WAY} now={NEW_WAY} art={(good) => <Spine good={good} />} compact />
        </div>
      </section>

      {/* ═══════════════ 10 · PRICING (horizontal plan bars) ═══════════════ */}
      <section id="pricing" className="px-5 py-12 sm:px-8 lg:py-16">
        <div className="mx-auto max-w-5xl">
          <div className="flex flex-col items-center gap-4 text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Start small. <span style={{ color: 'var(--ca-primary)' }}>Grow as your centre does.</span>
            </Reveal>
            <Reveal className="flex items-center gap-3">
              <button type="button" onClick={() => setYearly(false)} className={`text-sm font-semibold transition-colors ${!yearly ? 'text-[color:var(--ca-ink)]' : 'text-neutral-500'}`}>Monthly</button>
              <button type="button" role="switch" aria-checked={yearly} aria-label="Toggle monthly or yearly billing" onClick={() => setYearly((v) => !v)} className="relative h-6 w-11 rounded-full transition-colors" style={{ background: yearly ? 'var(--ca-primary)' : '#d4d4d4', minHeight: 0 }}>
                <span className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all" style={{ left: yearly ? '22px' : '2px' }} />
              </button>
              <button type="button" onClick={() => setYearly(true)} className={`text-sm font-semibold transition-colors ${yearly ? 'text-[color:var(--ca-ink)]' : 'text-neutral-500'}`}>
                Yearly <span className="ml-1 rounded-full px-2 py-0.5 text-xs font-bold" style={{ background: 'color-mix(in srgb, var(--ca-primary) 12%, transparent)', color: 'var(--ca-ink)' }}>Save {PREMIUM_ANNUAL_SAVE_PCT}%</span>
              </button>
            </Reveal>
          </div>

          <div className="mt-7 grid gap-3 lg:auto-rows-fr">
            {/* Free — horizontal bar */}
            <Reveal>
              <div className="grid h-full items-center gap-4 rounded-2xl border-2 bg-white p-5 lg:gap-6 lg:grid-cols-[auto_1fr_1.4fr_auto]" style={{ borderColor: HAIR }}>
                <span aria-hidden="true" className="flex items-center gap-3 lg:flex-col"><Move i={4} className="h-14 w-14" /><span className="flex gap-1.5">{[0, 1, 2].map((n) => <span key={n} className="h-2 w-2 rounded-full border-2" style={{ borderColor: 'var(--ca-primary)' }} />)}</span></span>
                <div>
                  <div className="font-heading text-lg font-bold">{FREE_PLAN.name}</div>
                  <p className="mt-1 text-sm text-neutral-500">Everything you need to get booked.</p>
                  <div className="mt-2 flex items-end gap-1">
                    <span className="pb-1 text-xl font-bold">₹</span>
                    <span className="font-heading text-4xl font-extrabold tracking-tight">0</span>
                    <span className="pb-1.5 text-sm text-neutral-500">/mo · 9% per booking</span>
                  </div>
                </div>
                <ul className="grid gap-x-3 gap-y-1.5 sm:grid-cols-2">
                  {FREE_PLAN.features.slice(0, 4).map((f) => (
                    <li key={f} className="flex items-start gap-2 text-[13px] text-neutral-600">
                      <Check size={15} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-primary)' }} /> <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <CtaButton to={START} variant="ghost" className="w-full lg:w-auto">Start on the Free Plan</CtaButton>
              </div>
            </Reveal>
            {/* Premium — horizontal bar, highlighted */}
            <Reveal delay={0.08}>
              <div className="relative grid h-full items-center gap-4 overflow-hidden rounded-2xl border-2 bg-white p-5 lg:gap-6 lg:grid-cols-[auto_1fr_1.4fr_auto]" style={{ borderColor: 'var(--ca-primary)' }}>
                <span aria-hidden="true" className="flex items-center gap-3 lg:flex-col"><Move i={1} className="h-14 w-14" /><span className="flex gap-1.5">{[0, 1, 2].map((n) => <span key={n} className="h-2 w-2 rounded-full" style={{ background: 'var(--ca-primary)' }} />)}</span></span>
                <div>
                  <div className="flex items-center gap-2">
                    <div className="font-heading text-lg font-bold">{PREMIUM_PLAN.name}</div>
                    <span className="rounded-full px-2 py-0.5 text-[12px] font-bold text-[color:var(--ca-ink)]" style={{ background: 'var(--ca-lime)' }}>Recommended</span>
                  </div>
                  <p className="mt-1 text-sm text-neutral-500">0% Meeticulous platform commission on Pro appointments. Automate the rest.</p>
                  <div className="mt-2 flex items-end gap-1">
                    <span className="pb-1 text-xl font-bold" style={{ color: 'var(--ca-primary)' }}>₹</span>
                    <span className="font-heading text-4xl font-extrabold tracking-tight" style={{ color: 'var(--ca-primary)' }}>{yearly ? PREMIUM_YEARLY_PER_MONTH : PREMIUM_PLAN.monthly}</span>
                    <span className="pb-1.5 text-sm text-neutral-500">/mo{yearly ? '' : ''}</span>
                    {yearly && <span className="pb-1.5 ml-1 text-sm text-muted line-through">₹{PREMIUM_PLAN.monthly}</span>}
                  </div>
                  <p className="mt-1 text-xs font-semibold text-neutral-500">{yearly ? `Billed ₹${PREMIUM_PLAN.yearly.toLocaleString('en-IN')}/yr · GST incl.` : 'Billed monthly · GST included'}</p>
                </div>
                <ul className="grid gap-x-3 gap-y-1.5 sm:grid-cols-2">
                  <li className="flex items-start gap-2 text-[13px] font-semibold text-[color:var(--ca-ink)]">
                    <Check size={15} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-primary)' }} /> <span>Everything in Starter</span>
                  </li>
                  {PREMIUM_PLAN.features.slice(0, 3).map((f) => (
                    <li key={f} className="flex items-start gap-2 text-[13px] text-neutral-600">
                      <Check size={15} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-primary)' }} /> <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <CtaButton to={START_PRO} className="w-full lg:w-auto">Go Pro</CtaButton>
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

      {/* ═══════════════ 11 · ABOUT (arched image cluster + trust items) ═══════════════ */}
      <section className="px-5 py-12 sm:px-8 lg:py-16" style={{ background: 'var(--ca-grey)' }}>
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-16">
          {/* arched image cluster (empty placeholders) + years badge */}
          <Reveal className="relative order-2 mx-auto w-full max-w-xl lg:order-1 lg:mx-0 lg:max-w-none">
            <img src="/images/ca-about.png" alt="Meeticulous mascots with a laptop, booking calendar and checklist" loading="lazy" width={588} height={425} className="mx-auto h-auto w-full max-w-xl object-contain" />
          </Reveal>

          <div className="order-1 text-center lg:order-2 lg:text-left">
            <Reveal as="h2" delay={0.04} className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Modern centres deserve <span style={{ color: 'var(--ca-primary)' }}>better tools.</span>
            </Reveal>
            <Reveal as="p" delay={0.08} className="mt-5 text-base leading-relaxed text-neutral-600">
              Instead of a ringing phone, a paper register and payments at the desk, rehab centres manage sessions, patients and money from one platform — built for the way modern Indian practices actually work.
            </Reveal>
            <Reveal delay={0.12} className="mt-8 grid gap-x-6 gap-y-5 text-left sm:grid-cols-2">
              {TRUST_STRIP.map((it) => (
                <div key={it.value} className="flex items-start gap-3">
                  <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg text-white" style={{ background: 'var(--ca-primary)' }}>
                    <it.icon size={17} />
                  </span>
                  <div className="min-w-0">
                    <div className="font-heading text-sm font-bold text-[color:var(--ca-ink)]">{it.value}</div>
                    <p className="mt-0.5 text-xs leading-snug text-neutral-500">{it.label}</p>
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

      {/* ═══════════════ 12 · FAQ (two-column) ═══════════════ */}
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
