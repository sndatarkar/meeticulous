// /for/dermatologists — bespoke, conversion-focused landing page for
// dermatologists & skin clinics in India. (Design brief #12.)
//
// STANDALONE page (not the data-driven ProfessionLanding template). Bespoke route
// PRECEDES /for/:profession in App.jsx. Keep in sync: App.jsx, prerender.mjs,
// sitemapService.js, Navbar "Who it's for" menu.
//
// Section ORDER follows CharteredAccountants; each section is its OWN design in a
// clinical CYAN + rose system (skin = clinical meets beauty) — distinct from GP
// (blue, single-image hero, vertical timeline), physio (lime, arched, marquees)
// and consultants (charcoal). The skin studio: a clinic drawing per service ·
// a four-product routine on a shelf · tool swatches · figures in water droplets ·
// plain testimonials with a drop mark · a hand mirror that clears (toggle) ·
// a drop seal on pricing · a droplet that fills per FAQ. Only nav/hero/footer (shared
// shell) may resemble sibling pages.
//
// IMAGES: intentional EMPTY ImgSlot placeholders with descriptive aria-label.
//
// HONESTY (medical): scheduling + payment tool, not a medical-records or advice
// product. No treatment/outcome claims; testimonials are
// real, consented Meeticulous hosts (data/testimonials.js); trust facts emphasise payment security + India data
// residency + DPDP; JSON-LD has NO aggregateRating.
//
// A11Y: single <h1>, ordered headings, real <button>/<a>, aria-labels on the
// accordion/toggle/segmented control, AA-contrast palette, visible focus, no hover
// uplift, Reveal guards motion.

import { useState } from 'react';
import { Sparkles as SparklesIcon } from 'lucide-react';
import IconArt from '../../components/common/IconArt';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight, Check, X, 
  CalendarCheck, LayoutDashboard, BellRing, Stethoscope,
  Landmark,Droplet, Syringe, Zap, Sparkles, Video,
  BadgePercent, Lock, ShieldCheck, Share2,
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
import { tabKeys } from './tabKeys';
import { FEES_LINE } from './planFacts';

const START = '/become-a-host';
const START_PRO = '/become-a-host?plan=premium'; // Go Pro carries plan intent (B9)

/* ─────────────────────────────  CONTENT  ────────────────────────────── */

const SLOT_ICON = SparklesIcon; // stands in for the removed mascot art
const HERO_TRUST = ['No credit card required', 'Setup in minutes', 'Built for Indian clinics'];

// Service bento (asymmetric). `wide` tiles span two columns.
const SERVICES = [
  { icon: Stethoscope, label: 'Skin Consultation', desc: 'General dermatology and diagnosis appointments.', wide: true },
  { icon: Droplet, label: 'Acne & Pigmentation', desc: 'Acne, scars, melasma and pigmentation care.' },
  { icon: Syringe, label: 'Anti-Ageing & Injectables', desc: 'Consults for injectables and skin rejuvenation.' },
  { icon: Zap, label: 'Laser & Hair Removal', desc: 'Book laser sessions and follow-ups.' },
  { icon: Sparkles, label: 'Cosmetic Dermatology', desc: 'Aesthetic and cosmetic skin procedures.' },
  { icon: Video, label: 'Teledermatology', desc: 'Online skin consultations from anywhere.', wide: true },
];

// Watermark-number step cards (4-step).
const STEPS = [
  { title: 'Set up your consultations', icon: LayoutDashboard, desc: 'Add your services, fees and clinic hours in minutes.' },
  { title: 'Share your booking link', icon: Share2, desc: 'Put it on Google, your website or WhatsApp — one link.' },
  { title: 'Patients book & pay', icon: CalendarCheck, desc: 'A patient picks a service and a time, and pays upfront.' },
  { title: 'Everyone gets reminded', icon: BellRing, desc: 'Automatic confirmations and reminders before every visit.' },
];

// Integration chips — REAL BAS integrations only.
const TOOLS = [
  { name: 'Google Calendar', icon: 'google-calendar' },
  { name: 'Google Meet', logo: '/images/logos/google-meet.svg' },
  { name: 'WhatsApp', logo: '/images/logos/whatsapp.svg' },
  { name: 'Razorpay', logo: razorpayLogo },
  { name: 'PhonePe (UPI)', logo: '/images/logos/phonepe.svg' },
  { name: 'Email', logo: '/images/logos/email.svg' },
];

// Big-number impact row.
const METRICS = [
  { v: '24/7', l: 'Appointments, day or night' },
  { v: '0%', l: 'Appointment commission on Pro' },
  { v: '₹0', l: 'To get started' },
  { v: 'GST', l: 'Clear on fees' },
];

// Real, consented hosts only (data/testimonials.js). Invented quotes removed 2026-12-10.
const TESTIMONIALS = pickTestimonials(['Physiotherapist'], 4);

// Before/after toggle content.
const COMPARE = {
  old: {
    label: 'The manual way',
    points: [
      'Phone tag to fix every appointment',
      'No-shows waste clinic hours',
      'Consultation fees chased at the desk',
      'A paper appointment register',
      'Two patients booked in one slot',
    ],
  },
  now: {
    label: 'With Meeticulous',
    points: [
      'One booking link — patients self-serve 24/7',
      'Automatic WhatsApp reminders cut no-shows',
      'Fees collected upfront over UPI or card',
      'One clean, calendar-synced clinic view',
      'Conflict-free slots — no double-booked appointments',
    ],
  },
};

// Trust facts — verifiable only.
const TRUST_STRIP = [
  { icon: Lock, value: 'Razorpay', label: 'Every payment signature-verified on our servers' },
  { icon: Landmark, value: 'Encrypted', label: 'In transit and at rest, under India’s DPDP Act 2023' },
  { icon: ShieldCheck, value: 'DPDP 2023', label: "Operated under India's data protection law" },
  { icon: BadgePercent, value: '0%', label: 'Meeticulous platform commission on Pro appointments' },
];

const FAQ = [
  { q: 'Is Meeticulous suitable for dermatologists and skin clinics?', a: 'Yes, for one dermatologist’s calendar per account. If your clinic has several doctors, each one runs their own account and link for now. Meeticulous manages your services, availability, patient appointments and communication from one place — so your front desk runs without constant phone calls. It is a scheduling and payment tool, not a medical-records system.' },
  { q: 'Can patients book consultations online?', a: 'Yes. A patient opens your booking link, chooses a service such as a skin consultation or laser follow-up, picks a convenient time and confirms — no calls or waiting for the desk to reply.' },
  { q: 'Can I offer online (teledermatology) consultations?', a: 'Yes. Offer online consults with automatic Google Meet links, or mark a service as in-clinic — or both. The patient picks the mode that suits them.' },
  { q: 'Can I collect the consultation fee online?', a: 'Yes. Collect the fee upfront through Razorpay — UPI, cards or netbanking — before the appointment.' },
  { q: 'Can I manage multiple doctors and services?', a: 'Not in parallel yet. Meeticulous is built for one bookable calendar per account: services on one account share a single calendar, so two doctors cannot be booked for the same slot, and bookings are not assigned to a team member. You can create as many services as you need — consultation, acne care, laser, cosmetic procedures — each with its own duration, fee and availability. Until team scheduling ships, each doctor can run their own account and booking link.' },
  { q: 'Is our clinic and patient information kept private?', a: 'Your data is encrypted in transit and at rest, and the platform operates under India’s DPDP Act 2023. Meeticulous stores appointment and contact details for booking — it is not a medical-records system, and you control what a patient provides when booking.' },
  { q: 'Do we need any technical setup?', a: 'No. Setup takes minutes and needs no technical skills. You add your services and clinic hours, and your booking page is ready to share — your patients need nothing more than the link.' },
  { q: 'Is there a free plan?', a: 'Yes. The Starter plan is free forever — an online booking page, unlimited paid services and bookings, UPI payments, and 24-hour and 1-hour reminders — with a 9% commission per paid appointment. Pro takes appointment commission to 0% and adds WhatsApp automation and growth tools.' },
];


/* ─────────────────────────────  PRIMITIVES  ────────────────────────────── */

const HAIR = 'color-mix(in srgb, var(--ca-ink) 13%, transparent)';
const TINT = 'color-mix(in srgb, var(--ca-primary) 14%, white)';
const PALE = 'color-mix(in srgb, var(--ca-primary) 7%, white)';
const MIDTONE = 'color-mix(in srgb, var(--ca-primary) 45%, white)';

/* One skin-clinic drawing per service, in SERVICES order. */
const SOFT = { fill: MIDTONE };
const CLINIC = [
  // skin consultation: a dermatoscope over a mole
  <><path d="M8 62q16-8 32 0t32 0" /><circle cx="36" cy="30" r="20" fill="var(--mt-white)" /><circle cx="36" cy="30" r="13" {...SOFT} /><circle cx="33" cy="31" r="4" fill="var(--ca-primary)" stroke="none" /><circle cx="41" cy="26" r="2" fill="var(--ca-primary)" stroke="none" /><path d="m51 44 15 15" strokeWidth="5" /></>,
  // acne and pigmentation: a skin patch with spots and a drop of serum
  <><path d="M10 40h44v12H10z" fill="var(--mt-white)" /><path d="M10 52h44v14H10z" {...SOFT} /><path d="M16 40q4-7 8 0M36 40q4-7 8 0" fill="var(--mt-white)" /><path d="M62 10q9 12 9 18a9 9 0 0 1-18 0q0-6 9-18Z" {...SOFT} /><path d="M22 59h.1M34 61h.1M45 58h.1" strokeWidth="4" /></>,
  // anti-ageing and injectables: a fine syringe
  <><path d="m24 40 20-20 14 14-20 20z" fill="var(--mt-white)" /><path d="m31 33 14 14-7 7-14-14z" {...SOFT} /><path d="m51 27 12-12M57 9l12 12M31 47 12 66M21 37l20 20" /></>,
  // laser and hair removal: a handpiece firing at a hair
  <><path d="m40 8 22 12-9 17-22-12z" fill="var(--mt-white)" /><path d="m31 25 22 12-5 8-20-11z" {...SOFT} /><path d="m34 42-7 13M41 46l-6 11" strokeDasharray="1 5" /><path d="M8 66h64M20 66q-1-9 5-14M52 66q0-8 6-12" /></>,
  // cosmetic dermatology: a face with a glow
  <><path d="M22 28q0-20 18-20t18 20v10q0 24-18 24T22 38Z" fill="var(--mt-white)" /><path d="M22 30q12-1 18-12 6 11 18 12V26Q56 8 40 8T22 26Z" {...SOFT} /><path d="M31 37q2.5 2 5 0M44 37q2.5 2 5 0M34 48q6 5 12 0" /><path d="m68 8 2 5 5 2-5 2-2 5-2-5-5-2 5-2zM11 44l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z" fill="var(--ca-primary)" stroke="none" /></>,
  // teledermatology: the doctor on a phone
  <><rect x="21" y="5" width="38" height="64" rx="8" fill="var(--mt-white)" /><path d="M27 58q2-15 13-15t13 15z" {...SOFT} /><circle cx="40" cy="31" r="9" {...SOFT} /><path d="M37 63h6M36 11h8" /></>,
];

/* The four products of the routine, in step order. */
const ROUTINE = [
  <><path d="M44 18h22v8H44Z" /><path d="M30 14h24v8H30Z" /><path d="M48 26h14v14H48Z" fill={MIDTONE} /><rect x="28" y="40" width="54" height="96" rx="14" fill={TINT} /><rect x="38" y="66" width="34" height="44" rx="6" fill="var(--mt-white)" /></>, // cleanser pump
  <><path d="M49 8c0-10 12-10 12 0v18H49Z" fill={MIDTONE} /><path d="M42 26h26v12H42Z" /><path d="M46 38h18v10H46Z" fill={TINT} /><rect x="30" y="48" width="50" height="88" rx="16" fill={TINT} /><rect x="38" y="72" width="34" height="40" rx="6" fill="var(--mt-white)" /></>, // serum dropper
  <><path d="M32 22h46l-6 90H38Z" fill={TINT} strokeLinejoin="round" /><path d="M30 14h50v10H30Z" fill={MIDTONE} /><rect x="38" y="112" width="34" height="24" rx="5" /><rect x="44" y="48" width="22" height="40" rx="6" fill="var(--mt-white)" /></>, // tube
  <><rect x="18" y="66" width="74" height="22" rx="7" /><rect x="14" y="86" width="82" height="50" rx="16" fill={TINT} /><rect x="32" y="98" width="46" height="24" rx="6" fill="var(--mt-white)" /></>, // jar
];
const DROP = 'M60 6C84 42 104 66 104 94a44 44 0 0 1-88 0C16 66 36 42 60 6Z';

function CtaButton({ to, children, variant = 'solid', className = '' }) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition-all hover:no-underline';
  const styles = {
    solid: 'text-white shadow-[0_4px_14px_rgba(14,116,144,0.22)] hover:brightness-110',
    ghost: 'border-2 border-[color:var(--ca-ink)]/12 bg-white text-[color:var(--ca-ink)] hover:border-[color:var(--ca-ink)]/25',
  };
  return (
    <Link to={to} className={`${base} ${styles[variant]} ${className}`} style={variant === 'solid' ? { background: 'var(--ca-primary)' } : undefined}>
      {children}
    </Link>
  );
}

function ImgSlot({ alt, className = '', rounded = 'rounded-[18px]' }) {
  const layout = className
    .replace(/shadow-\[[^\]]*\]/g, '')
    .replace(/shadow-\w+/g, '')
    .replace(/rounded-\[[^\]]*\]/g, '')
    .replace(/\bborder\b(-[^\s]+)?/g, '')
    .replace(/bg-\[[^\]]*\]/g, '');
  const pos = /\b(absolute|fixed)\b/.test(layout) ? '' : 'relative';
  return <IconArt icon={SLOT_ICON} label={alt} rounded={rounded} className={`${pos} z-40 ${layout}`} />;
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
          <span aria-hidden="true" className="flex-shrink-0 transition-colors duration-200" style={{ color: 'var(--ca-primary)' }}><Droplet size={26} fill={isOpen ? 'currentColor' : 'transparent'} /></span>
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

/* Before/after segmented toggle for the difference section. */
function BeforeAfter() {
  const [view, setView] = useState('now');
  const data = COMPARE[view];
  const isNow = view === 'now';
  return (
    <div className="mx-auto mt-10 max-w-2xl">
      <div className="mx-auto flex w-full max-w-xs rounded-full border border-black/10 bg-white p-1" role="tablist" aria-label="Compare the manual way and Meeticulous">
        {['old', 'now'].map((k, i, keys) => (
          <button
            key={k}
            type="button"
            role="tab"
            id={`compare-tab-${k}`}
            aria-selected={view === k}
            aria-controls="compare-panel"
            {...tabKeys(i, keys.indexOf(view), keys.length, (n) => setView(keys[n]))}
            onClick={() => setView(k)}
            className="flex-1 rounded-full px-3 py-2 text-[13px] font-bold transition-colors"
            style={view === k ? { background: k === 'now' ? 'var(--ca-primary)' : 'var(--ca-ink)', color: 'var(--mt-white)' } : { color: '#64748b' }}
          >
            {COMPARE[k].label}
          </button>
        ))}
      </div>
      {/* a hand mirror: fogged for the manual way, clear for Meeticulous */}
      <div role="tabpanel" id="compare-panel" aria-labelledby={`compare-tab-${view}`} className="relative mt-8 overflow-hidden rounded-[72px] border-[6px] px-8 py-11 transition-colors duration-200 sm:rounded-[140px] sm:px-24 sm:py-11" style={{ borderColor: isNow ? 'var(--ca-primary)' : 'color-mix(in srgb, var(--ca-ink) 38%, white)', background: isNow ? 'var(--mt-white)' : 'color-mix(in srgb, var(--ca-ink) 9%, white)' }}>
        <svg aria-hidden="true" viewBox="0 0 600 300" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          {isNow
            ? <path d="M-20 90 90-20h60L-20 150ZM-20 190 190-20h22L-20 212Z" fill={PALE} />
            : <g fill="var(--mt-white)" opacity="0.55"><ellipse cx="110" cy="70" rx="150" ry="52" /><ellipse cx="470" cy="130" rx="180" ry="58" /><ellipse cx="200" cy="250" rx="190" ry="50" /></g>}
        </svg>
        <AnimatePresence mode="wait">
          <motion.ul
            key={view}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28 }}
            className="relative space-y-4"
          >
            {data.points.map((p) => (
              <li key={p} className="flex items-start gap-3 text-[15px] leading-relaxed">
                {isNow
                  ? <Check size={17} className="mt-0.5 flex-shrink-0" style={{ color: 'var(--ca-primary)' }} />
                  : <X size={17} className="mt-0.5 flex-shrink-0 text-slate-500" />}
                <span className={isNow ? 'font-medium text-[color:var(--ca-ink)]' : 'text-slate-600'}>{p}</span>
              </li>
            ))}
          </motion.ul>
        </AnimatePresence>
      </div>
      <span aria-hidden="true" className="mx-auto -mt-0.5 block h-2.5 w-11 transition-colors duration-200" style={{ background: isNow ? 'var(--ca-accent)' : 'color-mix(in srgb, var(--ca-ink) 50%, white)' }} />
      <span aria-hidden="true" className="mx-auto block h-14 w-6 rounded-b-full transition-colors duration-200" style={{ background: isNow ? 'var(--ca-primary)' : 'color-mix(in srgb, var(--ca-ink) 38%, white)' }} />
    </div>
  );
}

/* ─────────────────────────────  PAGE  ────────────────────────────── */

export default function Dermatologists() {
  useLenis();
  const [yearly, setYearly] = useState(true);

  const canonical = `${SITE_URL}/for/dermatologists`;
  const seo = {
    title: 'Appointment Booking for Dermatologists | Meeticulous',
    description: 'Appointment booking software for dermatologists and skin clinics in India. Patients book skin and laser visits online. 0% appointment commission on Pro.',
    keywords: 'appointment booking software for dermatologists, skin clinic scheduling software india, book dermatology consultation online, teledermatology booking, skin clinic appointment system, dermatologist booking page',
    ogTitle: 'Fill Your Skin Clinic — Booking Software for Dermatologists',
    ogDescription: 'Patients book skin consultations, pay upfront over UPI and get WhatsApp reminders — automatically. A clean booking page for dermatologists and skin clinics in India. Free forever, no card required.',
  };

  // One @graph (WebSite · Organization · WebPage · SoftwareApplication · Service ·
  // HowTo · FAQPage · BreadcrumbList), cross-linked by @id. See seo.js. No
  // aggregateRating by design — a profession page has no reviews of its own.
  const jsonLd = professionGraphJsonLd({
    canonical,
    name: seo.title,
    description: seo.description,
    breadcrumbName: 'For Dermatologists & Skin Clinics',
    serviceType: 'Appointment booking software for dermatologists and skin clinics',
    steps: STEPS,
    faqs: FAQ,
    appOffers: [
      { price: 0, name: `${FREE_PLAN.name} plan` },
      { price: PREMIUM_PLAN.yearly, name: `${PREMIUM_PLAN.name} plan (yearly)` },
    ],
  });

  // Clinical cyan + rose. Legacy --ca-* names kept.
  const styleVars = {
    '--ca-primary': '#0E7490', // cyan-700 — text/links/fills, AA on white (~4.7:1)
    '--ca-accent': '#155E75',  // cyan-800 — a deeper shade of the primary
    '--ca-ink': '#12232B',     // dark teal-slate text
    '--ca-cream': '#ECFEFF',   // cyan-50 section bg
    '--ca-grey': '#F1F6F7',    // light section bg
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
        themeColor="#0E7490"
        ogTitle={seo.ogTitle}
        ogDescription={seo.ogDescription}
        image={ogCard('for-dermatologists')}
        jsonLd={jsonLd}
      />

      {/* ═══════════════ 2 · HERO (2-tile image collage + rose glow) ═══════════════ */}
      <section id="top" className="relative nav-bleed bg-white lg:flex lg:flex-col lg:min-h-[calc(100svh_-_var(--public-nav-h))]">
        {/* HERO BAND — full-width scene as the background; the photo's white left
            half holds the text, and the band fills the fold. */}
        <div className="relative lg:flex lg:flex-1 lg:flex-col">
          {/* DESKTOP — background photo (kept sharp) */}
          <img
            src="/images/hero/dermat-hero-wide.webp"
            alt="A dermatologist examining a patient's skin at a clinic, with a skin-analysis screen and products on a shelf."
            width={1672}
            height={941}
            className="pointer-events-none absolute inset-0 z-0 hidden h-full w-full object-cover object-bottom lg:block"
          />

          {/* TEXT — aligned to the page content edge, over the white area */}
          <div className="relative z-10 flex items-center px-5 sm:px-8 lg:flex-1 lg:py-8 lg:pl-[max(2rem,calc((100vw_-_80rem)/2))] lg:pr-8">
            <div className="w-full py-14 text-center sm:py-16 lg:max-w-[38rem] lg:py-0 lg:text-left">
              <Reveal as="h1" instant className="font-heading text-[clamp(1.5rem,3.6vw,2.5rem)] font-extrabold leading-[1.1] tracking-[-0.02em] text-[color:var(--ca-ink)]">
                Appointment booking software for{' '}
                <span style={{ color: 'var(--ca-primary)' }}>dermatologists.</span> Consultations paid before the visit.
              </Reveal>
              <Reveal as="p" instant delay={0.05} className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg lg:mx-0">
                Meeticulous is appointment booking software for dermatologists — patients book skin consultations and laser follow-ups, pay upfront, and get reminded, so your clinic fills without the call log.
              </Reveal>
              <Reveal instant delay={0.1} className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:gap-4 lg:justify-start">
                <CtaButton to={START} className="w-full sm:w-auto">Create Your Booking Page <ArrowRight size={16} /></CtaButton>
                <Link to="/team/book-a-demo-for-meeticulous" className="group inline-flex items-center gap-1.5 text-sm font-semibold text-[color:var(--ca-ink)] transition-colors hover:text-[color:var(--ca-primary)] hover:no-underline">
                  Book A Demo <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
                </Link>
              </Reveal>
              <Reveal instant delay={0.14} className="mt-8 hidden lg:max-w-[28rem] lg:flex flex-wrap items-center justify-center gap-x-5 gap-y-2 lg:justify-start">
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

      {/* ═══════════════ 3 · SERVICES (asymmetric bento) ═══════════════ */}
      <section id="usecases" className="px-5 py-16 sm:px-8 lg:py-20">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-3xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Appointment booking software for dermatologists, <span style={{ color: 'var(--ca-primary)' }}>built around how you work.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mx-auto mt-4 text-base text-slate-600" style={{ maxWidth: '32rem' }}>
              From consultations to acne care, laser and teledermatology — patients book any service in seconds.
            </Reveal>
          </div>
          <div className="mt-10 grid auto-rows-fr grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            {SERVICES.map((s, i) => (
              <Reveal key={s.label} delay={(i % 3) * 0.05} className="h-full">
                <Link to={START} aria-label={`${s.label} — create your page`} className="flex h-full flex-col items-center rounded-3xl border bg-white px-3 py-7 text-center text-[color:var(--ca-ink)] transition-colors duration-200 hover:bg-[color:var(--ca-cream)] hover:no-underline sm:px-6 sm:py-8" style={{ borderColor: HAIR }}>
                  <span className="flex h-[104px] w-[104px] items-center justify-center rounded-full" style={{ background: PALE }}>
                    <svg aria-hidden="true" viewBox="0 0 80 74" className="h-[66px] w-[72px]" fill="none" stroke="var(--ca-primary)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">{CLINIC[i]}</svg>
                  </span>
                  <span className="mt-4 block font-heading text-[15.5px] font-bold leading-snug sm:text-[17px]">{s.label}</span>
                  <span className="mt-1.5 block text-[13px] leading-relaxed text-slate-600 sm:text-[14px]">{s.desc}</span>
                </Link>
              </Reveal>
            ))}
          </div>
          <Reveal delay={0.1} className="mt-9 text-center">
            <CtaButton to={START}>Create your page <ArrowRight size={15} /></CtaButton>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 4 · HOW IT WORKS (watermark-number cards) ═══════════════ */}
      <section id="how" className="px-5 py-16 sm:px-8 lg:py-20" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Live in minutes, <span style={{ color: 'var(--ca-primary)' }}>booked in seconds.</span>
            </Reveal>
          </div>
          <ol className="mt-10 grid gap-y-10 sm:grid-cols-2 lg:grid-cols-4" style={{ listStyle: 'none', marginBottom: 0, paddingLeft: 0 }}>
            {STEPS.map((s, i) => (
              <Reveal as="li" key={s.title} delay={i * 0.08} className="text-center">
                <svg aria-hidden="true" viewBox="0 0 110 136" className="mx-auto block h-[116px] w-24" fill="var(--ca-primary)">{ROUTINE[i]}<text x="55" y={[96, 99, 74, 117][i]} textAnchor="middle" fontSize="19" fontWeight="800" className="font-heading">{i + 1}</text></svg>
                {/* the shelf */}
                <span aria-hidden="true" className="block h-1.5" style={{ background: MIDTONE }} />
                <h3 className="mt-5 px-4 font-heading text-[17px] font-bold text-[color:var(--ca-ink)]">{s.title}</h3>
                <p className="mx-auto mt-1.5 max-w-xs px-4 text-sm leading-relaxed text-slate-600">{s.desc}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ═══════════════ 5 · INTEGRATIONS (chip cloud) ═══════════════ */}
      <section id="features" className="px-5 py-16 sm:px-8 lg:py-20">
        <div className="mx-auto max-w-3xl text-center">
          <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            Works with the tools you <span style={{ color: 'var(--ca-primary)' }}>already use.</span>
          </Reveal>
          <Reveal as="p" delay={0.06} className="mt-3 text-base text-slate-600">
            Calendar, payments and WhatsApp — Meeticulous fits your clinic, no rewiring.
          </Reveal>
          {/* a palette of swatches */}
          <div className="mt-9 grid grid-cols-3 gap-x-3 gap-y-7 sm:grid-cols-6">
            {TOOLS.map((t, i) => (
              <Reveal key={t.name} delay={(i % 6) * 0.04} className="flex flex-col items-center gap-3">
                <span className="flex h-20 w-20 items-center justify-center rounded-full" style={{ background: `color-mix(in srgb, var(--ca-primary) ${[10, 18, 26, 34, 42, 50][i]}%, white)` }}>
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white">
                    {t.logo ? <img src={t.logo} alt="" loading="lazy" className="h-6 w-6 object-contain" /> : <ToolLogo name={t.icon} size={24} className="h-6 w-6" />}
                  </span>
                </span>
                <span className="text-[13.5px] font-semibold text-[color:var(--ca-ink)]">{t.name}</span>
              </Reveal>
            ))}
          </div>
          <Reveal delay={0.1} className="mt-10 text-center">
            <Link to="/appointment-booking-software" className="inline-flex items-center gap-2 text-sm font-semibold hover:no-underline" style={{ color: 'var(--ca-primary)' }}>
              Explore All Features <ArrowRight size={16} />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 6 · IMPACT (big-number row) ═══════════════ */}
      <section className="px-5 py-11 sm:px-8 lg:py-12" style={{ background: 'var(--ca-ink)' }}>
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-6">
          {METRICS.map((m, i) => (
            <Reveal key={m.l} delay={i * 0.06} className="text-center">
              <div className="relative mx-auto h-[128px] w-[112px]">
                <svg aria-hidden="true" viewBox="8 0 104 142" className="absolute inset-0 h-full w-full" fill="var(--ca-primary)">
                  <path d={DROP} stroke="color-mix(in srgb, var(--ca-primary) 40%, white)" strokeWidth="2.5" /><path d="M30 92a30 30 0 0 0 14 28" fill="none" stroke="color-mix(in srgb, var(--mt-white) 55%, transparent)" strokeWidth="4" strokeLinecap="round" />
                </svg>
                <span className="absolute inset-x-0 top-[50px] flex h-[62px] items-center justify-center font-heading text-[23px] font-extrabold tracking-tight text-white">{m.v}</span>
              </div>
              <div className="mt-3 text-[14.5px] font-semibold text-white/85">{m.l}</div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ═══════════════ 7 · TESTIMONIALS ═══════════════ */}
      <section className="px-5 py-16 sm:px-8 lg:py-20">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-3xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Hosts who swapped the <span style={{ color: 'var(--ca-primary)' }}>phone for a link.</span>
            </Reveal>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {TESTIMONIALS.map((t, i) => (
              <Reveal key={t.name} delay={(i % 2) * 0.06} className="h-full">
                <figure className="flex h-full gap-4 rounded-3xl border bg-white p-6 sm:p-7" style={{ borderColor: HAIR }}>
                  <Droplet size={26} aria-hidden="true" className="mt-0.5 flex-shrink-0 self-start" style={{ color: 'var(--ca-primary)' }} fill={TINT} />
                  <div className="flex flex-col">
                    <blockquote className="flex-1 text-[15.5px] leading-relaxed text-[color:var(--ca-ink)]">&ldquo;{t.quote}&rdquo;</blockquote>
                    <figcaption className="mt-4"><div className="text-[14px] font-bold text-[color:var(--ca-ink)]">{t.name}</div><div className="text-[12.5px] text-slate-600">{t.role} · {t.company}</div></figcaption>
                  </div>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════ 8 · DIFFERENCE (before/after toggle) ═══════════════ */}
      <section className="px-5 py-16 sm:px-8 lg:py-20" style={{ background: 'var(--ca-grey)' }}>
        <div className="mx-auto max-w-4xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              See the difference for <span style={{ color: 'var(--ca-primary)' }}>your front desk.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-slate-600">Toggle to compare a manual clinic day with Meeticulous.</Reveal>
          </div>
          <Reveal delay={0.08}><BeforeAfter /></Reveal>
        </div>
      </section>

      {/* ═══════════════ 10 · PRICING (unified split card) ═══════════════ */}
      <section id="pricing" className="px-5 py-16 sm:px-8 lg:py-20">
        <div className="mx-auto max-w-4xl">
          <div className="mx-auto max-w-3xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Start free. <span style={{ color: 'var(--ca-primary)' }}>Upgrade as your clinic grows.</span>
            </Reveal>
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
          <Reveal delay={0.1} className="mt-10">
            <div className="grid auto-rows-fr gap-6 md:grid-cols-2">
              {/* Free */}
              <div className="relative flex min-h-[32rem] flex-col overflow-hidden rounded-3xl border bg-white p-7 pt-14 sm:p-8 sm:pt-14" style={{ borderColor: HAIR }}>
                <span aria-hidden="true" className="absolute inset-x-0 top-0 h-5" style={{ background: TINT }} /><span aria-hidden="true" className="absolute left-1/2 top-0.5 flex h-9 w-9 -translate-x-1/2 items-center justify-center rounded-full border-[3px] border-white text-white" style={{ background: 'var(--ca-accent)' }}><Droplet size={15} fill="currentColor" /></span>
                <div className="font-heading text-lg font-bold">{FREE_PLAN.name}</div>
                <p className="mt-1 text-sm text-slate-600">Everything you need to get booked.</p>
                <div className="mt-5 flex items-end gap-1">
                  <span className="pb-1 text-xl font-bold">₹</span>
                  <span className="font-heading text-4xl font-extrabold tracking-tight">0</span>
                  <span className="pb-1.5 text-sm text-slate-600">/mo · 9% per booking</span>
                </div>
                <ul className="mt-6 flex flex-col gap-2.5 flex-1">
                  {FREE_PLAN.features.slice(0, 5).map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-slate-600">
                      <Check size={15} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-primary)' }} /> <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <CtaButton to={START} variant="ghost" className="mt-7 w-full">Start on the Free Plan</CtaButton>
              </div>
              {/* Pro */}
              <div className="relative flex min-h-[32rem] flex-col overflow-hidden rounded-3xl border-2 p-7 pt-14 sm:p-8 sm:pt-14" style={{ background: 'var(--ca-cream)', borderColor: 'var(--ca-primary)' }}>
                <span aria-hidden="true" className="absolute inset-x-0 top-0 h-5" style={{ background: 'var(--ca-primary)' }} /><span aria-hidden="true" className="absolute left-1/2 top-0.5 flex h-9 w-9 -translate-x-1/2 items-center justify-center rounded-full border-[3px] border-white text-white" style={{ background: 'var(--ca-accent)' }}><Droplet size={15} fill="currentColor" /></span>
                <div className="flex items-center gap-2">
                  <div className="font-heading text-lg font-bold">{PREMIUM_PLAN.name}</div>
                  <span className="rounded-full px-2 py-0.5 text-[12px] font-bold text-white" style={{ background: 'var(--ca-primary)' }}>Recommended</span>
                </div>
                <p className="mt-1 text-sm text-slate-600">0% Meeticulous platform commission on Pro appointments. Automate the rest.</p>
                <div className="mt-5 flex items-end gap-1">
                  <span className="pb-1 text-xl font-bold" style={{ color: 'var(--ca-primary)' }}>₹</span>
                  <span className="font-heading text-4xl font-extrabold tracking-tight" style={{ color: 'var(--ca-primary)' }}>{yearly ? PREMIUM_YEARLY_PER_MONTH : PREMIUM_PLAN.monthly}</span>
                  <span className="pb-1.5 text-sm text-slate-600">/mo</span>
                  {yearly && <span className="pb-1.5 ml-1 text-sm text-slate-600 line-through">₹{PREMIUM_PLAN.monthly}</span>}
                </div>
                <p className="mt-1 text-xs font-semibold text-slate-600">{yearly ? `Billed ₹${PREMIUM_PLAN.yearly.toLocaleString('en-IN')}/year · GST incl.` : 'Billed monthly · GST included'}</p>
                <ul className="mt-6 flex flex-col gap-2.5 flex-1">
                  <li className="flex items-start gap-2.5 text-sm font-semibold text-[color:var(--ca-ink)]">
                    <Check size={15} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-primary)' }} /> <span>Everything in Starter</span>
                  </li>
                  {PREMIUM_PLAN.features.slice(0, 4).map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-slate-600">
                      <Check size={15} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-primary)' }} /> <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <CtaButton to={START_PRO} className="mt-7 w-full">Go Pro</CtaButton>
              </div>
            </div>
          </Reveal>
          <Reveal delay={0.12} className="mt-6 text-center">
            <p className="mb-2 text-sm text-muted">{FEES_LINE}</p>
            <Link to="/pricing" className="text-sm font-semibold text-slate-600 underline-offset-4 hover:text-[color:var(--ca-ink)] hover:underline">
              Compare every feature on the full pricing page
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 11 · ABOUT (editorial statement + trust pills) ═══════════════ */}
      <section className="px-5 py-16 sm:px-8 lg:py-20" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2">
          <Reveal><img src="/images/ca-about.png" alt="Meeticulous mascots with a laptop, booking calendar and checklist" loading="lazy" width={588} height={425} className="mx-auto h-auto w-full max-w-xl object-contain" /></Reveal>

        <div className="mx-auto max-w-none text-left">
          <Reveal as="h2" delay={0.04} className="font-heading text-2xl font-extrabold leading-snug tracking-tight sm:text-3xl">
            Modern skin clinics deserve tools that feel as considered as their care. Meeticulous turns a ringing phone, a paper register and desk payments into <span style={{ color: 'var(--ca-primary)' }}>one calm booking platform</span> — built for the way Indian practices actually work.
          </Reveal>
          <Reveal delay={0.1} className="mt-8 flex flex-wrap items-center justify-start gap-3 lg:flex-nowrap">
            {TRUST_STRIP.map((it) => (
              <span key={it.value} className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-black/[0.08] bg-white px-4 py-2 text-sm font-semibold text-[color:var(--ca-ink)] lg:gap-1.5 lg:px-2 lg:text-xs">
                <it.icon size={15} style={{ color: 'var(--ca-primary)' }} /> {it.value}
              </span>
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

      <section id="faq" className="px-5 py-16 sm:px-8 lg:py-20">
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
