// /for/doctors — bespoke, conversion-focused landing page for general physicians
// & clinics in India. (Design brief #10.) Served at the pre-existing /for/doctors
// slug (Navbar, footer, prerender.mjs, sitemapService.js already point at it).
//
// STANDALONE page (not the data-driven ProfessionLanding template). Bespoke route
// PRECEDES /for/:profession in App.jsx.
//
// Section ORDER follows CharteredAccountants; each section is its OWN design in the
// Trust-Blue system (clinical, squared corners, real-photo placeholders) — distinct
// from the physiotherapists page (rounded + lime marquees) and consultants
// (charcoal). The consulting room: patient folders · one heartbeat through four
// steps · medicine-cabinet drawers · clip-on monitors · clipboards · a prescription
// pad (old → new) · clinic ID cards on lanyards · a stethoscope per FAQ. Only
// nav/hero/footer (shared shell) may resemble sibling pages.
//
// IMAGES: every photo slot is an intentional EMPTY placeholder (ImgSlot) with a
// descriptive aria-label — drop real photography in later without touching layout.
//
// HONESTY (medical): scheduling + payment tool, not a medical-records or advice
// product. No treatment/outcome claims; testimonials are
// real, consented Meeticulous hosts (data/testimonials.js), never patients about treatment; trust facts emphasise
// payment security + India data residency + DPDP; JSON-LD has NO aggregateRating.
//
// A11Y: single <h1>, ordered headings, real <button>/<a>, aria-labels on the
// accordion/toggle, AA-contrast palette, visible focus, prefers-reduced-motion is
// respected (no marquees on this page; Reveal already guards motion).

import { useState } from 'react';
import { Stethoscope as StethoscopeIcon } from 'lucide-react';
import IconArt from '../../components/common/IconArt';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight, Check, X, 
  CalendarCheck, LayoutDashboard, BellRing, 
  Landmark,
  Stethoscope,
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
import { FEES_LINE } from './planFacts';

const START = '/become-a-host';      // real host signup funnel
const START_PRO = '/become-a-host?plan=premium'; // Go Pro carries plan intent (B9)

/* ─────────────────────────────  CONTENT  ────────────────────────────── */

const SLOT_ICON = StethoscopeIcon; // stands in for the removed mascot art
const HERO_TRUST = ['No credit card required', 'Setup in minutes', 'Built for Indian clinics'];

// Service cards.
const SERVICES = [
  { label: 'General Consultation', desc: 'Everyday consultations and health advice.' },
  { label: 'Fever & Common Illness', desc: 'Same-day slots for fever, cough and colds.' },
  { label: 'Health Check-up', desc: 'Routine check-ups and preventive care.' },
  { label: 'Chronic Care (BP & Diabetes)', desc: 'Follow-ups for blood pressure and diabetes.' },
  { label: 'Vaccination', desc: 'Adult and travel vaccinations, booked online.' },
  { label: 'Online Consultation', desc: 'Video consults for quick follow-ups from home.' },
];

// Vertical step timeline.
const STEPS = [
  { title: 'Set up your consultations', icon: LayoutDashboard, desc: 'Add your services, fees and clinic hours in minutes.' },
  { title: 'Share your booking link', icon: Share2, desc: 'Put it on Google, your website or WhatsApp — one link.' },
  { title: 'Patients book & pay', icon: CalendarCheck, desc: 'A patient picks a service and a time, and pays upfront.' },
  { title: 'Everyone gets reminded', icon: BellRing, desc: 'Confirmations and reminders before every consultation.' },
];

// Logo grid — REAL BAS integrations only.
const TOOLS = [
  { name: 'Google Calendar', icon: 'google-calendar', sub: 'Busy times blocked, appointments added to your calendar' },
  { name: 'Google Meet', logo: '/images/logos/google-meet.svg', sub: 'Video link on every tele-consult' },
  { name: 'WhatsApp', logo: '/images/logos/whatsapp.svg', sub: 'Reminders on autopilot' },
  { name: 'Razorpay', logo: razorpayLogo, sub: 'Payments and refunds' },
  { name: 'PhonePe (UPI)', logo: '/images/logos/phonepe.svg', sub: 'UPI payments, through Razorpay' },
  { name: 'Email', logo: '/images/logos/email.svg', sub: 'Automatic confirmation emails' },
];

// Impact stat cards (middle one dark-highlighted).
const METRICS = [
  { v: '24/7', l: 'Appointments, day or night', note: 'Your booking page never sleeps — patients reserve slots any time.' },
  { v: '0%', l: 'Appointment commission on Pro', note: 'No Meeticulous platform commission on your consult fees.' },
  { v: '₹0', l: 'To get started', note: 'Free forever plan — no card, no lock-in.' },
  { v: 'GST', l: 'Clear on fees', note: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service.' },
];

// Real, consented hosts only (data/testimonials.js). Invented quotes removed 2026-12-10.
const TESTIMONIALS = pickTestimonials(['Physiotherapist'], 3);

// Old → new transformation rows.
const TRANSFORM = [
  { old: 'Phone tag for every appointment', now: 'One booking link — patients self-serve 24/7' },
  { old: 'No-shows waste clinic hours', now: 'Automatic WhatsApp reminders cut no-shows' },
  { old: 'Chasing consultation fees at the desk', now: 'Fees collected upfront over UPI or card' },
  { old: 'A paper appointment register', now: 'One clean, calendar-synced clinic view' },
  { old: 'Two patients in one slot', now: 'Conflict-free slots — no double-booked appointments' },
];

// Trust bar — verifiable facts only.
const TRUST_STRIP = [
  { icon: Lock, value: 'Razorpay', label: 'Every payment signature-verified on our servers' },
  { icon: Landmark, value: 'Encrypted', label: 'In transit and at rest, under India’s DPDP Act 2023' },
  { icon: ShieldCheck, value: 'DPDP 2023', label: "Operated under India's data protection law" },
  { icon: BadgePercent, value: '0%', label: 'Meeticulous platform commission on Pro appointments' },
];

const FAQ = [
  { q: 'Is Meeticulous suitable for general physicians and clinics?', a: 'Yes, for one doctor’s calendar per account. If your clinic has several doctors, each one runs their own account and link for now. Meeticulous manages your services, availability, patient appointments and communication from one place — so your reception runs without constant phone calls. It is a scheduling and payment tool, not a medical-records system.' },
  { q: 'Can patients book consultations online?', a: 'Yes. A patient opens your booking link, chooses a service such as a general consultation or health check-up, picks a convenient time and confirms — no calls or waiting for the desk to reply.' },
  { q: 'Can I offer online (tele-medicine) consultations?', a: 'Yes. Offer online consults with automatic Google Meet links, or mark a service as in-clinic — or both. The patient picks the mode that suits them.' },
  { q: 'Can I collect the consultation fee online?', a: 'Yes. Collect the fee upfront through Razorpay — UPI, cards or netbanking — before the appointment.' },
  { q: 'Can I manage multiple doctors and services?', a: 'Not in parallel yet. Meeticulous is built for one bookable calendar per account: services on one account share a single calendar, so two doctors cannot be booked for the same slot, and bookings are not assigned to a team member. You can create as many services as you need — consultation, health check-up, chronic care, vaccination — each with its own duration, fee and availability. Until team scheduling ships, each doctor can run their own account and booking link.' },
  { q: 'Is our clinic and patient information kept private?', a: 'Meeticulous stores appointment and contact details for booking only — it is not a medical-records system. Your data is encrypted in transit and at rest, and the platform operates under India’s DPDP Act 2023.' },
  { q: 'Do we need any technical setup?', a: 'No. Setup takes minutes and needs no technical skills. You add your services and clinic hours, and your booking page is ready to share — your patients need nothing more than the link.' },
  { q: 'Is there a free plan?', a: 'Yes. The Starter plan is free forever — an online booking page, unlimited paid services and bookings, UPI payments, and 24-hour and 1-hour reminders — with a 9% commission per paid appointment. Pro takes appointment commission to 0% and adds WhatsApp automation and growth tools.' },
];


/* ─────────────────────────────  PRIMITIVES  ────────────────────────────── */

const HAIR = 'color-mix(in srgb, var(--ca-ink) 13%, transparent)';
const TINT = 'color-mix(in srgb, var(--ca-primary) 14%, white)';
const PALE = 'color-mix(in srgb, var(--ca-primary) 7%, white)';

/* One heartbeat, centred at x on a 1000-wide trace. */
const beat = (x) => `H${x - 46}l12-12 12 12h6l8-38 14 72 12-34h8l10-10 10 10`;
const TRACE = `M0 44${[125, 375, 625, 875].map(beat).join('')}H1000`;
function Pulse({ className = '', stroke = 'var(--ca-primary)' }) {
  return <svg aria-hidden="true" viewBox="0 0 200 88" className={className} fill="none" stroke={stroke} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d={`M4 44${beat(100)}H196`} /></svg>;
}
/* The sprung clip on a clipboard. */
function BoardClip() {
  return <span aria-hidden="true" className="absolute left-1/2 top-0 flex h-7 w-24 -translate-x-1/2 -translate-y-2 items-center justify-center rounded-lg" style={{ background: 'color-mix(in srgb, var(--ca-ink) 30%, white)' }}><span className="h-2.5 w-2.5 rounded-full bg-white" /></span>;
}
/* Lanyard and slot above a clinic ID card. */
function Lanyard() {
  return (
    <span aria-hidden="true" className="absolute left-1/2 top-0 z-10 flex -translate-x-1/2 -translate-y-14 flex-col items-center">
      <span className="h-14 w-6" style={{ background: 'var(--ca-primary)' }} /><span className="h-4 w-9 rounded-full border-[3px] bg-white" style={{ borderColor: 'var(--ca-ink)' }} />
    </span>
  );
}

function CtaButton({ to, children, variant = 'solid', className = '' }) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition-all hover:no-underline';
  const styles = {
    solid: 'text-white shadow-[0_4px_14px_rgba(29,78,216,0.22)] hover:brightness-110',
    ghost: 'border-2 border-[color:var(--ca-ink)]/12 bg-white text-[color:var(--ca-ink)] hover:border-[color:var(--ca-ink)]/25',
  };
  return (
    <Link to={to} className={`${base} ${styles[variant]} ${className}`} style={variant === 'solid' ? { background: 'var(--ca-primary)' } : undefined}>
      {children}
    </Link>
  );
}

/* Intentional EMPTY image placeholder. Empty alt = decorative (aria-hidden). */
function ImgSlot({ alt, className = '', rounded = 'rounded-[14px]' }) {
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
      <div key={f.q} className="overflow-hidden rounded-[16px] border bg-white transition-colors" style={{ borderColor: isOpen ? 'var(--ca-primary)' : 'rgba(17,17,17,0.08)' }}>
        <button
          type="button"
          onClick={() => setOpen(isOpen ? -1 : i)}
          aria-expanded={isOpen}
          className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-semibold text-[color:var(--ca-ink)]"
        >
          {f.q}
          <span aria-hidden="true" className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full transition-colors duration-200" style={isOpen ? { background: 'var(--ca-primary)', color: '#fff' } : { background: TINT, color: 'var(--ca-primary)' }}><Stethoscope size={18} /></span>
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

export default function GeneralPhysicians() {
  useLenis();
  const [yearly, setYearly] = useState(true);

  const canonical = `${SITE_URL}/for/doctors`;
  const seo = {
    title: 'Appointment Booking for Doctors & Clinics | Meeticulous',
    description: 'Appointment booking software for doctors, general physicians and clinics in India. Patients book online, fees upfront. 0% appointment commission on Pro.',
    keywords: 'appointment booking software for doctors, clinic scheduling software india, book doctor appointment online, general physician booking page, tele-medicine appointment booking, clinic appointment system india',
    ogTitle: 'Book More Consultations — Appointment Software for Clinics',
    ogDescription: 'Patients book consultations, pay upfront over UPI and get WhatsApp reminders — automatically. A clean booking page for doctors and clinics in India. Free forever, no card required.',
  };

  // One @graph (WebSite · Organization · WebPage · SoftwareApplication · Service ·
  // HowTo · FAQPage · BreadcrumbList), cross-linked by @id. See seo.js. No
  // aggregateRating by design — a profession page has no reviews of its own.
  const jsonLd = professionGraphJsonLd({
    canonical,
    name: seo.title,
    description: seo.description,
    breadcrumbName: 'For Doctors & Clinics',
    serviceType: 'Appointment booking software for general physicians and clinics',
    steps: STEPS,
    faqs: FAQ,
    appOffers: [
      { price: 0, name: `${FREE_PLAN.name} plan` },
      { price: PREMIUM_PLAN.yearly, name: `${PREMIUM_PLAN.name} plan (yearly)` },
    ],
  });

  // Trust-Blue system — clinical medical blue + cyan. Legacy --ca-* names kept.
  const styleVars = {
    '--ca-primary': '#1D4ED8', // blue-700 — text/links/fills, AA on white (~5.9:1)
    '--ca-accent': '#0E7490',  // cyan-700 — secondary accent, AA on white
    '--ca-ink': '#0F1E3D',     // deep navy text
    '--ca-cream': '#EFF4FF',   // blue-50 section bg
    '--ca-grey': '#F1F5F9',    // slate-50 section bg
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
        themeColor="#1D4ED8"
        ogTitle={seo.ogTitle}
        ogDescription={seo.ogDescription}
        image={ogCard('for-doctors')}
        jsonLd={jsonLd}
      />

      {/* ═══════════════ 2 · HERO (framed wide scene + text over white left half) ═══════════════ */}
      <section id="top" className="relative nav-bleed lg:flex lg:flex-col lg:min-h-[calc(100svh_-_var(--public-nav-h))]" style={{ background: "linear-gradient(135deg, #DBEAFE 0%, #EFF4FF 45%, var(--mt-white) 100%)" }}>
        {/* DESKTOP — wide scene as the hero background; the photo's white left half holds the text. */}
        <img
          src="/images/hero/doctor-hero-wide.webp"
          alt="A doctor consulting a patient across a clinic desk, discussing a consultation on a tablet."
          width={1920}
          height={819}
          className="pointer-events-none absolute inset-0 z-0 hidden h-full w-full object-cover object-center lg:block"
        />
        {/* TEXT — left-aligned, over the white area on desktop (image kept sharp). */}
        <div className="relative z-10 flex items-center px-5 sm:px-8 lg:flex-1 lg:py-16 lg:pl-[max(2rem,calc((100vw_-_80rem)/2))] lg:pr-8">
          <div className="w-full py-14 text-center sm:py-16 lg:max-w-[38rem] lg:py-0 lg:text-left">
            <Reveal as="h1" instant className="font-heading text-[clamp(1.5rem,3.6vw,2.5rem)] font-extrabold leading-[1.1] tracking-[-0.02em] text-[color:var(--ca-ink)]">
              Appointment booking software for{' '}
              <span style={{ color: 'var(--ca-primary)' }}>doctors.</span> Patients book and pay before the visit.
            </Reveal>
            <Reveal as="p" instant delay={0.05} className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg lg:mx-0">
              Meeticulous is appointment booking software for doctors — patients book consultations online, pay upfront, and get reminders, so your clinic runs smoothly and reception answers fewer calls. Pro takes 0% commission on appointments.
            </Reveal>
            <Reveal instant delay={0.1} className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:gap-4 lg:justify-start">
              <CtaButton to={START} className="w-full sm:w-auto">Create Your Booking Page <ArrowRight size={16} /></CtaButton>
              <Link to="/team/book-a-demo-for-meeticulous" className="group inline-flex items-center gap-1.5 text-sm font-semibold text-[color:var(--ca-ink)] transition-colors hover:text-[color:var(--ca-primary)] hover:no-underline">
                Book A Demo <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
              </Link>
            </Reveal>
            <Reveal instant delay={0.14} className="mt-8 hidden lg:max-w-[28rem] xl:max-w-none lg:flex flex-wrap items-center justify-center gap-x-5 gap-y-2 lg:justify-start">
              {HERO_TRUST.map((t) => (
                <span key={t} className="flex items-center gap-1.5 text-[13px] font-medium text-slate-600">
                  <Check size={14} style={{ color: 'var(--ca-primary)' }} /> {t}
                </span>
              ))}
            </Reveal>
          </div>
        </div>

      </section>

      {/* ═══════════════ 3 · SERVICES (left-stripe cards) ═══════════════ */}
      <section id="usecases" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Appointment booking software for doctors, <span style={{ color: 'var(--ca-ink)' }}>built around how you work.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-4 text-base text-slate-600">
              From everyday consults to check-ups, chronic care and tele-medicine — patients book any service in seconds.
            </Reveal>
          </div>
          <div className="mt-12 grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {SERVICES.map((s, i) => (
              <Reveal key={s.label} delay={(i % 3) * 0.05} className="h-full">
                {/* a patient folder: index tab, cover, the sheet inside */}
                <Link to={START} aria-label={`${s.label} — create your page`} className="group flex h-full flex-col text-[color:var(--ca-ink)] hover:no-underline">
                  <span aria-hidden="true" className={`block h-6 w-24 rounded-t-lg ${['ml-4', 'ml-[34%]', 'ml-auto mr-4'][i % 3]}`} style={{ background: TINT }} />
                  <span className="flex-1 rounded-lg p-3 pt-5" style={{ background: TINT }}>
                    <span className="block h-full rounded-md bg-white p-5 transition-colors duration-200 group-hover:bg-[color:var(--ca-cream)]">
                      <span className="block font-heading text-[16px] font-bold">{s.label}</span>
                      <span className="mt-1.5 block text-[13.5px] leading-relaxed text-slate-600">{s.desc}</span>
                      <span aria-hidden="true" className="mt-4 block h-0.5 w-2/3" style={{ background: HAIR }} />
                    </span>
                  </span>
                </Link>
              </Reveal>
            ))}
          </div>
          <Reveal delay={0.1} className="mt-12 text-center">
            <CtaButton to={START}>Create your page <ArrowRight size={15} /></CtaButton>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 4 · HOW IT WORKS (vertical timeline) ═══════════════ */}
      <section id="how" className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-grey)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Live in minutes, <span style={{ color: 'var(--ca-ink)' }}>booked in seconds.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-slate-600">From setup to a confirmed, paid consultation — four simple steps.</Reveal>
          </div>
          <div className="relative mt-12">
            <svg aria-hidden="true" viewBox="0 0 1000 88" preserveAspectRatio="none" className="hidden h-24 w-full lg:block" fill="none">
              <path d={TRACE} stroke="var(--ca-primary)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </svg>
            <ol className="grid gap-10 sm:grid-cols-2 lg:mt-5 lg:grid-cols-4 lg:gap-6" style={{ listStyle: 'none', marginBottom: 0, paddingLeft: 0 }}>
              {STEPS.map((s, i) => (
                <Reveal as="li" key={s.title} delay={i * 0.08} className="flex flex-col items-center text-center">
                  <Pulse className="mb-2 h-16 w-40 lg:hidden" />
                  <span className="flex h-14 w-14 items-center justify-center rounded-full text-white" style={{ background: 'var(--ca-primary)' }}><s.icon size={22} aria-hidden="true" /></span>
                  <h3 className="mt-4 font-heading text-[17px] font-bold text-[color:var(--ca-ink)]">{i + 1}. {s.title}</h3>
                  <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-slate-600">{s.desc}</p>
                </Reveal>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* ═══════════════ 5 · INTEGRATIONS (static logo grid) ═══════════════ */}
      <section id="features" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Works with the tools your clinic <span style={{ color: 'var(--ca-ink)' }}>already uses.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-slate-600">
              Calendar, payments and WhatsApp — Meeticulous fits your workflow, no rewiring.
            </Reveal>
          </div>
          {/* the medicine cabinet: one labelled drawer per tool */}
          <div className="mt-12 rounded-2xl p-4 sm:p-5" style={{ background: 'color-mix(in srgb, var(--ca-primary) 24%, white)' }}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {TOOLS.map((t, i) => (
                <Reveal key={t.name} delay={(i % 3) * 0.05} className="relative h-full rounded-md bg-white px-4 pb-9 pt-5">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-[color:var(--ca-cream)]">
                      {t.logo ? <img src={t.logo} alt={t.name} loading="lazy" className="h-6 w-6 object-contain" /> : <ToolLogo name={t.icon} size={24} className="h-6 w-6" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold leading-tight text-[color:var(--ca-ink)]">{t.name}</span>
                      <span className="mt-0.5 block text-[12.5px] leading-snug text-slate-600">{t.sub}</span>
                    </span>
                  </div>
                  <span aria-hidden="true" className="absolute bottom-3.5 left-1/2 h-2 w-16 -translate-x-1/2 rounded-full" style={{ background: 'color-mix(in srgb, var(--ca-ink) 28%, white)' }} />
                </Reveal>
              ))}
            </div>
          </div>
          <Reveal delay={0.1} className="mt-10 text-center">
            <Link to="/appointment-booking-software" className="inline-flex items-center gap-2 text-sm font-semibold hover:no-underline" style={{ color: 'var(--ca-primary)' }}>
              Explore All Features <ArrowRight size={16} />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 6 · IMPACT (stat cards, one dark-highlighted) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Less admin at the desk. <span style={{ color: 'var(--ca-ink)' }}>More time for patients.</span>
            </Reveal>
          </div>
          <div className="mt-14 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {METRICS.map((m, i) => (
              <Reveal key={m.l} delay={(i % 4) * 0.06} className="text-center">
                {/* a clip-on monitor */}
                <div className="relative rounded-2xl p-3" style={{ background: 'color-mix(in srgb, var(--ca-ink) 22%, white)' }}>
                  <span aria-hidden="true" className="absolute left-1/2 top-0 h-5 w-14 -translate-x-1/2 -translate-y-3 rounded-t-lg" style={{ background: 'color-mix(in srgb, var(--ca-ink) 45%, white)' }} />
                  <div className="rounded-lg px-4 pb-3 pt-6" style={{ background: 'var(--ca-ink)' }}>
                    <div className="font-heading text-4xl font-extrabold tracking-tight text-white">{m.v}</div>
                    <Pulse className="mx-auto mt-1 h-12 w-full" stroke="color-mix(in srgb, var(--ca-accent) 55%, white)" />
                  </div>
                </div>
                <div className="mt-4 font-heading text-[15px] font-bold text-[color:var(--ca-ink)]">{m.l}</div>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">{m.note}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════ 7 · TESTIMONIALS (featured quote + mini cards) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Hosts who swapped the <span style={{ color: 'var(--ca-ink)' }}>ringing phone for a link.</span>
            </Reveal>
          </div>
          <div className="mt-14 grid gap-x-6 gap-y-10 md:grid-cols-3">
            {TESTIMONIALS.map((t, i) => (
              <Reveal key={t.name} delay={i * 0.06} className="relative h-full rounded-2xl p-3.5 pt-9" style={{ background: ['var(--ca-primary)', 'var(--ca-ink)', 'var(--ca-accent)'][i % 3] }}>
                <BoardClip />
                <figure className="flex h-full flex-col rounded-md bg-white p-6">
                  <blockquote className="flex-1 text-[15.5px] font-medium leading-relaxed text-[color:var(--ca-ink)]">&ldquo;{t.quote}&rdquo;</blockquote>
                  <figcaption className="mt-6 border-t-2 pt-4" style={{ borderColor: HAIR }}><div className="text-[14px] font-bold text-[color:var(--ca-ink)]">{t.name}</div><div className="text-[12.5px] text-slate-600">{t.role} · {t.company}</div></figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════ 8 · DIFFERENCE (old → new transformation rows) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-grey)' }}>
        <div className="mx-auto max-w-4xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              From busy desk to <span style={{ color: 'var(--ca-ink)' }}>calm clinic.</span>
            </Reveal>
          </div>
          {/* the prescription pad, with two more sheets under it */}
          <div className="relative mt-12">
            <span aria-hidden="true" className="absolute inset-x-6 -bottom-4 h-16 rounded-lg" style={{ background: 'color-mix(in srgb, var(--ca-primary) 22%, white)' }} />
            <span aria-hidden="true" className="absolute inset-x-3 -bottom-2 h-16 rounded-lg" style={{ background: 'color-mix(in srgb, var(--ca-primary) 34%, white)' }} />
            <div className="relative overflow-hidden rounded-lg border-2 bg-white" style={{ borderColor: HAIR }}>
              <div aria-hidden="true" className="flex items-center gap-4 border-b-2 border-dashed px-5 py-4 sm:px-7" style={{ borderColor: HAIR, background: PALE }}>
                <span className="font-heading text-4xl font-extrabold leading-none" style={{ color: 'var(--ca-primary)' }}>℞</span>
                <span className="flex-1 space-y-2"><span className="block h-0.5 w-1/2" style={{ background: HAIR }} /><span className="block h-0.5 w-1/3" style={{ background: HAIR }} /></span>
              </div>
              {TRANSFORM.map((r, i) => (
                <Reveal key={r.old} delay={(i % 5) * 0.05}>
                  <div className={`grid items-center gap-3 px-5 py-5 sm:grid-cols-[1fr_auto_1fr] sm:px-7 ${i > 0 ? 'border-t-2' : ''}`} style={{ borderColor: HAIR }}>
                    <div className="flex items-center gap-2.5 text-sm text-slate-600">
                      <X size={16} className="flex-shrink-0 text-slate-500" /> <span className="line-through decoration-slate-300">{r.old}</span>
                    </div>
                    <ArrowRight size={18} className="mx-auto hidden flex-shrink-0 sm:block" style={{ color: 'var(--ca-primary)' }} />
                    <div className="flex items-center gap-2.5 text-sm font-semibold text-[color:var(--ca-ink)]">
                      <Check size={16} className="flex-shrink-0" style={{ color: 'var(--ca-primary)' }} /> <span>{r.now}</span>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════ 10 · PRICING (vertical two-card) ═══════════════ */}
      <section id="pricing" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Start free. <span style={{ color: 'var(--ca-ink)' }}>Upgrade as your clinic grows.</span>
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
          <div className="mx-auto mt-24 grid auto-rows-fr max-w-3xl gap-x-6 gap-y-20 sm:grid-cols-2">
            <Reveal className="relative">
              <Lanyard />
              <div className="flex h-full min-h-[32rem] flex-col rounded-2xl border-2 bg-white p-7 pt-14" style={{ borderColor: HAIR }}>
                <div className="font-heading text-lg font-bold">{FREE_PLAN.name}</div>
                <p className="mt-1 text-sm text-slate-600">Everything you need to get booked.</p>
                <div className="mt-6 flex items-end gap-1">
                  <span className="pb-1.5 text-2xl font-bold">₹</span>
                  <span className="font-heading text-5xl font-extrabold tracking-tight">0</span>
                  <span className="pb-2 text-sm text-slate-600">/month</span>
                </div>
                <p className="mt-1.5 text-xs font-semibold text-slate-600">Free forever · 9% per booking</p>
                <ul className="mt-6 flex flex-col gap-3 flex-1">
                  {FREE_PLAN.features.slice(0, 5).map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-slate-600">
                      <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-primary)' }} /> <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <CtaButton to={START} variant="ghost" className="mt-7 w-full">Start on the Free Plan</CtaButton>
              </div>
            </Reveal>
            <Reveal delay={0.08} className="relative">
              <Lanyard />
              <div className="relative flex h-full min-h-[32rem] flex-col overflow-hidden rounded-2xl border-2 bg-white p-7 pt-14" style={{ borderColor: 'var(--ca-primary)' }}>
                <div className="flex items-center gap-2">
                  <div className="font-heading text-lg font-bold">{PREMIUM_PLAN.name}</div>
                  <span className="rounded-full px-2 py-0.5 text-[12px] font-bold text-white" style={{ background: 'var(--ca-primary)' }}>Recommended</span>
                </div>
                <p className="mt-1 text-sm text-slate-600">0% Meeticulous platform commission on Pro appointments. Automate the rest.</p>
                <div className="mt-6 flex items-end gap-1">
                  <span className="pb-1.5 text-2xl font-bold" style={{ color: 'var(--ca-primary)' }}>₹</span>
                  <span className="font-heading text-5xl font-extrabold tracking-tight" style={{ color: 'var(--ca-primary)' }}>{yearly ? PREMIUM_YEARLY_PER_MONTH : PREMIUM_PLAN.monthly}</span>
                  <span className="pb-2 text-sm text-slate-600">/month</span>
                  {yearly && <span className="pb-2 ml-1 text-sm text-slate-600 line-through">₹{PREMIUM_PLAN.monthly}</span>}
                </div>
                <p className="mt-1.5 text-xs font-semibold text-slate-600">{yearly ? `Billed ₹${PREMIUM_PLAN.yearly.toLocaleString('en-IN')}/year · GST included` : 'Billed monthly · GST included'}</p>
                <ul className="mt-6 flex flex-col gap-3 flex-1">
                  <li className="flex items-start gap-2.5 text-sm font-semibold text-[color:var(--ca-ink)]">
                    <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-primary)' }} /> <span>Everything in Starter</span>
                  </li>
                  {PREMIUM_PLAN.features.slice(0, 4).map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-slate-600">
                      <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-primary)' }} /> <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <CtaButton to={START_PRO} className="mt-7 w-full">Go Pro</CtaButton>
              </div>
            </Reveal>
          </div>
          <Reveal delay={0.12} className="mt-8 flex flex-col items-center gap-2 text-center">
            <span className="flex items-center gap-1.5 text-sm text-slate-600"><Lock size={14} style={{ color: 'var(--ca-primary)' }} /> {FEES_LINE}</span>
            <Link to="/pricing" className="text-sm font-semibold text-slate-600 underline-offset-4 hover:text-[color:var(--ca-ink)] hover:underline">
              Compare every feature on the full pricing page
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 11 · ABOUT (image + overlapping card) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <Reveal className="relative order-2 mx-auto w-full max-w-xl lg:order-1 lg:mx-0 lg:max-w-none">
            <img src="/images/ca-about.png" alt="Meeticulous mascots with a laptop, booking calendar and checklist" loading="lazy" width={588} height={425} className="mx-auto h-auto w-full max-w-xl object-contain" />
          </Reveal>
          <div className="order-1 text-center lg:order-2 lg:text-left">
            <Reveal as="h2" delay={0.04} className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Modern clinics deserve <span style={{ color: 'var(--ca-ink)' }}>better tools.</span>
            </Reveal>
            <Reveal as="p" delay={0.08} className="mt-5 text-base leading-relaxed text-slate-600">
              Instead of a ringing phone, a paper register and payments at the desk, clinics manage appointments, patients and money from one platform — built for the way modern Indian practices actually work.
            </Reveal>
            <Reveal delay={0.12} className="mt-8 grid gap-x-6 gap-y-5 text-left sm:grid-cols-2">
              {TRUST_STRIP.map((it) => (
                <div key={it.value} className="flex items-start gap-3">
                  <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg text-white" style={{ background: 'var(--ca-primary)' }}>
                    <it.icon size={17} />
                  </span>
                  <div className="min-w-0">
                    <div className="font-heading text-sm font-bold text-[color:var(--ca-ink)]">{it.value}</div>
                    <p className="mt-0.5 text-xs leading-snug text-slate-600">{it.label}</p>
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

      <section id="faq" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto grid max-w-6xl items-start gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <div className="text-center lg:sticky lg:top-28 lg:text-left lg:[&_.text-center]:text-left lg:[&_.mx-auto]:mx-0">
            <Reveal as="h2" className="text-center font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Questions? <span style={{ color: 'var(--ca-ink)' }}>We&apos;ve got answers.</span>
            </Reveal>
            <ForFaqIntro accent="var(--ca-primary)" />
          </div>
          <div className="min-w-0"><FaqAccordion /></div>
        </div>
      </section>
    </div>
  );
}
