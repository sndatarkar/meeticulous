// /for/veterinarians — bespoke, conversion-focused landing page for
// veterinarians & pet clinics in India. (Design brief #15.)
//
// STANDALONE page (not the data-driven ProfessionLanding template). Bespoke route
// PRECEDES /for/:profession in App.jsx. Keep in sync: App.jsx, prerender.mjs,
// sitemapService.js, Navbar "Who it's for" menu.
//
// Section ORDER follows CharteredAccountants; each section is its OWN design in a
// friendly TEAL + warm CORAL system. The pet clinic: services on pet ID tags · paw
// prints along a trail · tools hanging from a collar · figures in food bowls ·
// kennel-card testimonials · a tangled lead against a coiled one · pet-passport
// pricing · a paw per FAQ. Only nav/hero shell/footer may resemble sibling pages.
//
// IMAGES: intentional EMPTY ImgSlot placeholders with descriptive alt.
//
// HONESTY (medical-adjacent): scheduling + payment tool, NOT a medical-records or
// advice product. No treatment/outcome claims; testimonials are
// real, consented Meeticulous hosts (data/testimonials.js) — never pet parents about an animal's care.
// Trust facts emphasise payment security + India data residency + DPDP; JSON-LD
// has NO aggregateRating.
//
// A11Y: single <h1>, ordered headings, real <button>/<a>, aria-labels on the
// accordion + billing toggle, AA-contrast palette, visible focus, NO hover uplift,
// Reveal guards its own motion.

import { useState } from 'react';
import { PawPrint as PawPrintIcon } from 'lucide-react';
import IconArt from '../../components/common/IconArt';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight, Check, PawPrint,
  CalendarCheck, LayoutDashboard, BellRing,
  Stethoscope, Syringe, Scissors, Bone, Heart, Video,
  ShieldCheck, Lock, Landmark, BadgePercent,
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
import { HAIR, TINT, ServiceCards, StepScene, StatRow, ComparePair, ToolMark, Person } from './handParts';
import { FEES_LINE } from './planFacts';

const START = '/become-a-host';      // real host signup funnel
const START_PRO = '/become-a-host?plan=premium'; // Go Pro carries plan intent (B9)

/* ─────────────────────────────  CONTENT  ────────────────────────────── */

const SLOT_ICON = PawPrintIcon; // stands in for the removed mascot art
const HERO_TRUST = ['No credit card required', 'Setup in minutes', 'Pay upfront, no chasing'];

// Signature #2 — white service cards, filled-teal icon circle + coral tag.
const SERVICES = [
  { icon: Stethoscope, label: 'Vet Consultation', desc: 'General check-ups and health consultations.', tag: 'Consult' },
  { icon: Syringe, label: 'Vaccination', desc: 'Book vaccination visits in a clear slot.', tag: 'Preventive' },
  { icon: Scissors, label: 'Grooming', desc: 'Grooming, bathing and nail-care sessions.', tag: 'Care' },
  { icon: Bone, label: 'Dental & Nutrition', desc: 'Dental care and diet consultations.', tag: 'Wellness' },
  { icon: Heart, label: 'Surgery Consultation', desc: 'Pre- and post-operative consultations.', tag: 'Consult' },
  { icon: Video, label: 'Online Consultation', desc: 'Video consults for quick follow-ups from home.', tag: 'Remote' },
];

// Signature #3 — winding dotted paw-trail steps.
const STEPS = [
  { title: 'Set up your clinic', icon: LayoutDashboard, desc: 'Add your services, fees and clinic hours, then share your link.' },
  { title: 'Pet parents book & pay', icon: CalendarCheck, desc: 'They pick a slot and pay the fee upfront — in under a minute.' },
  { title: 'Everyone gets reminded', icon: BellRing, desc: 'Confirmations and WhatsApp reminders go out before every visit.' },
  { title: 'A calmer clinic', icon: PawPrint, desc: 'Your reception runs without the constant phone calls.' },
];
// Desktop offsets so markers sit along the winding trail (gentle wave, not zig-zag).

// Logo row — REAL BAS integrations only.
const TOOLS = [
  { name: 'Google Calendar', icon: 'google-calendar' },
  { name: 'Google Meet', logo: '/images/logos/google-meet.svg' },
  { name: 'WhatsApp', logo: '/images/logos/whatsapp.svg' },
  { name: 'Razorpay', logo: razorpayLogo },
  { name: 'PhonePe (UPI)', logo: '/images/logos/phonepe.svg' },
  { name: 'Email', logo: '/images/logos/email.svg' },
];

// Teal impact band.
const METRICS = [
  { v: '24/7', l: 'Appointments, day or night' },
  { v: '0%', l: 'Appointment commission on Pro' },
  { v: '₹0', l: 'To get started' },
  { v: 'GST', l: 'Clear on fees' },
];

// Real, consented hosts only (data/testimonials.js). Invented quotes removed 2026-12-10.
const TESTIMONIALS = pickTestimonials(['Physiotherapist'], 4);

// Two-card comparison — manual reception vs an automated clinic workflow.
const OLD_WAY = [
  { title: 'Phone tag for every appointment', desc: 'The desk calls pet parents back to fix visit times.' },
  { title: 'Forgotten visits', desc: 'No reminder means a booked visit slips through.' },
  { title: 'Chasing consultation fees', desc: 'Payment is collected at the desk, or not at all.' },
  { title: 'A paper appointment book', desc: 'Visits scattered across a register and phone notes.' },
  { title: 'Double-booked slots', desc: 'Two pets booked into the same slot by hand.' },
];
const NEW_WAY = [
  { title: 'One friendly booking link', desc: 'Pet parents pick a slot themselves, 24/7 — no calls needed.' },
  { title: 'Automatic visit reminders', desc: 'Reminders 24 hours and 1 hour before every booked visit.' },
  { title: 'Fees collected upfront', desc: 'Consultation fee taken at booking, over UPI or card.' },
  { title: 'One clean clinic calendar', desc: 'Every appointment in a single view.' },
  { title: 'Conflict-free slots', desc: 'Availability stays accurate — no double-booked appointments.' },
];

// Trust facts — verifiable only.
const TRUST_STRIP = [
  { icon: Lock, value: 'Razorpay', label: 'Every payment signature-verified on our servers' },
  { icon: Landmark, value: 'Encrypted', label: 'In transit and at rest, under India’s DPDP Act 2023' },
  { icon: ShieldCheck, value: 'DPDP 2023', label: 'Operated under India’s data protection law' },
  { icon: BadgePercent, value: '0%', label: 'Meeticulous platform commission on Pro appointments' },
];

const FAQ = [
  { q: 'Is Meeticulous suitable for veterinarians and pet clinics?', a: 'Yes, for one vet’s calendar per account. If your clinic has several vets, each one runs their own account and link for now. Meeticulous manages your services, availability, appointments and communication from one place — so pet parents can book without calling and your reception stays calm. It is a scheduling and payment tool, not a medical-records system.' },
  { q: 'Can pet parents book appointments online?', a: 'Yes. A pet parent opens your booking link, chooses a service such as a consultation or vaccination, picks a convenient time and confirms — in under a minute, no calls needed.' },
  { q: 'Can I send vaccination reminders?', a: 'Meeticulous reminds pet parents 24 hours and 1 hour before a booked visit, by email and WhatsApp (WhatsApp on every Pro booking, and for your first 14 days of bookings on Starter). It does not track when the next dose is due.' },
  { q: 'Can I offer grooming, dental and online consultations?', a: 'Yes. Create as many services as you need — consultation, vaccination, grooming, dental care — and offer online consults with automatic Google Meet links for quick follow-ups.' },
  { q: 'Can I collect the consultation fee online?', a: 'Yes. Collect the fee upfront through Razorpay — UPI, cards or netbanking — before the appointment.' },
  { q: 'Is our clinic and client information kept private?', a: 'Meeticulous stores appointment and contact details for booking only — it is not a medical-records system. Your data is encrypted in transit and at rest, and the platform operates under India’s DPDP Act 2023.' },
  { q: 'Do we need any technical setup?', a: 'No. Setup takes minutes and needs no technical skills. You add your services and clinic hours, and your booking page is ready to share — pet parents need nothing more than the link.' },
  { q: 'Can I manage multiple vets?', a: 'Not in parallel yet. Meeticulous is built for one bookable calendar per account: services on one account share a single calendar, so two vets cannot be booked for the same slot, and bookings are not assigned to a team member. Until team scheduling ships, each vet can run their own account and booking link.' },
  { q: 'Is there a free plan?', a: 'Yes. The Starter plan is free forever — an online booking page, unlimited paid services and bookings, UPI payments, and 24-hour and 1-hour reminders — with a 9% commission per paid appointment. Pro takes appointment commission to 0% and adds WhatsApp automation and growth tools.' },
];


// Decorative paw + dot scatter positions (signature paw-dot motif).
const PAW_LAYOUT = [
  { x: '5%', y: '20%', size: 30, rot: -18, op: 0.11 },
  { x: '15%', y: '70%', size: 22, rot: 14, op: 0.09 },
  { x: '39%', y: '10%', size: 18, rot: 26, op: 0.08 },
  { x: '74%', y: '74%', size: 34, rot: -12, op: 0.10 },
  { x: '89%', y: '24%', size: 24, rot: 18, op: 0.11 },
  { x: '60%', y: '86%', size: 20, rot: -24, op: 0.08 },
];
const PAW_DOTS = [
  { x: '24%', y: '32%', s: 8, op: 0.14 },
  { x: '48%', y: '66%', s: 6, op: 0.12 },
  { x: '82%', y: '54%', s: 9, op: 0.13 },
  { x: '11%', y: '46%', s: 6, op: 0.12 },
];

/* ─────────────────────────────  PRIMITIVES  ────────────────────────────── */

const WARM = 'color-mix(in srgb, var(--ca-accent) 30%, white)';
/* A lead: in a knot, or coiled on its hook. */
function Lead({ good }) {
  return (
    <svg viewBox="0 0 190 124" className="h-32 w-48" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {good
        ? <><g stroke="var(--ca-primary)" strokeWidth="8"><ellipse cx="78" cy="70" rx="58" ry="46" /><ellipse cx="78" cy="70" rx="42" ry="32" /><ellipse cx="78" cy="70" rx="25" ry="18" /></g><path d="M134 78q22 6 30-12" stroke="var(--ca-primary)" strokeWidth="8" /></>
        : <path d="M10 92c30-60 66-84 82-52s-52 74-62 44 74-66 96-34-36 74-58 48 40-92 88-62" stroke="#94a3b8" strokeWidth="8" />}
      <g stroke={good ? 'var(--ca-accent)' : '#64748b'} strokeWidth="6"><circle cx={good ? 166 : 160} cy={good ? 56 : 32} r="7" /><path d={good ? 'M166 49V36q0-10 9-10t9 10v6' : 'M166 28l12-8q8-4 11 4'} /></g>
    </svg>
  );
}
/* A food bowl carrying the figure. */
function Bowl({ i, children }) {
  return (
    <div className="relative mx-auto h-[138px] w-[212px]">
      <svg aria-hidden="true" viewBox="0 0 212 138" className="absolute inset-0 h-full w-full">
        <g fill="color-mix(in srgb, var(--ca-accent) 75%, white)">{[[62, 34], [80, 24], [98, 32], [116, 22], [134, 33], [150, 30], [88, 40], [124, 40]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="10" />)}</g>
        <path d="M34 42h144l28 82q3 12-10 12H16q-13 0-10-12Z" fill={i % 2 ? 'var(--ca-ink)' : '#fff'} /><path d="M30 38h152" stroke="var(--ca-accent)" strokeWidth="9" strokeLinecap="round" />
      </svg>
      <span className="absolute inset-x-0 bottom-0 flex h-[96px] items-center justify-center font-heading text-4xl font-extrabold tracking-tight" style={{ color: i % 2 ? '#fff' : 'var(--ca-primary)' }}>{children}</span>
    </div>
  );
}

function CtaButton({ to, children, variant = 'solid', className = '' }) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition-all hover:no-underline';
  const styles = {
    solid: 'text-white shadow-[0_4px_14px_rgba(21,127,118,0.24)] hover:brightness-110',
    ghost: 'border-2 border-[color:var(--ca-ink)]/12 bg-white text-[color:var(--ca-ink)] hover:border-[color:var(--ca-ink)]/25',
  };
  return (
    <Link to={to} className={`${base} ${styles[variant]} ${className}`} style={variant === 'solid' ? { background: 'var(--ca-primary)' } : undefined}>
      {children}
    </Link>
  );
}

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

/* Scattered paw + dot texture — purely decorative. `color` tints paws & dots. */
function PawField({ color = 'var(--ca-primary)', className = '' }) {
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {PAW_LAYOUT.map((p, i) => (
        <PawPrint
          key={`p${i}`}
          size={p.size}
          strokeWidth={1.6}
          className="absolute"
          style={{ left: p.x, top: p.y, color, opacity: p.op, transform: `rotate(${p.rot}deg)` }}
        />
      ))}
      {PAW_DOTS.map((d, i) => (
        <span
          key={`d${i}`}
          className="absolute rounded-full"
          style={{ left: d.x, top: d.y, width: d.s, height: d.s, background: color, opacity: d.op }}
        />
      ))}
    </div>
  );
}

/* Single-open accordion FAQ, two columns. */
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
          <PawPrint size={26} aria-hidden="true" className="flex-shrink-0 transition-colors duration-200" style={{ color: isOpen ? 'var(--ca-accent)' : 'var(--ca-primary)' }} fill={isOpen ? 'currentColor' : 'transparent'} />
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

export default function Veterinarians() {
  useLenis();
  const [yearly, setYearly] = useState(true);

  const canonical = `${SITE_URL}/for/veterinarians`;
  const seo = {
    title: 'Appointment Booking for Vet & Pet Clinics | Meeticulous',
    description: 'Appointment booking software for veterinarians and pet clinics in India. Pet parents book consultations and vaccinations online. Free to start.',
    keywords: 'appointment booking software for veterinarians, pet clinic scheduling software india, book vet appointment online, pet vaccination booking, veterinary appointment app india, veterinary clinic booking page, animal clinic appointment system',
    ogTitle: 'Your clinic runs on appointments. Let Meeticulous schedule them.',
    ogDescription: 'Pet parents book consultations and vaccinations, pay upfront and get WhatsApp reminders — automatically. A friendly booking page for vets and pet clinics in India.',
  };

  // One @graph (WebSite · Organization · WebPage · SoftwareApplication · Service ·
  // HowTo · FAQPage · BreadcrumbList), cross-linked by @id. See seo.js. No
  // aggregateRating by design — a profession page has no reviews of its own.
  const jsonLd = professionGraphJsonLd({
    canonical,
    name: seo.title,
    description: seo.description,
    breadcrumbName: 'For Veterinarians & Pet Clinics',
    serviceType: 'Appointment booking software for veterinarians and pet clinics',
    steps: STEPS,
    faqs: FAQ,
    appOffers: [
      { price: 0, name: `${FREE_PLAN.name} plan` },
      { price: PREMIUM_PLAN.yearly, name: `${PREMIUM_PLAN.name} plan (yearly)` },
    ],
  });

  // Friendly teal + warm coral — legacy --ca-* var names kept (shared classNames).
  const styleVars = {
    '--ca-primary': '#12716A', // warm teal — text/links/fills, AA on white and on the mint bands
    '--ca-accent': '#F97316',  // orange-500 coral — sparing warmth accent
    '--ca-ink': '#1C2B29',     // deep teal-slate text
    '--ca-cream': '#FFF7ED',   // warm orange-50 section bg
    '--ca-grey': '#F1F5F4',    // cool light-grey section bg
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
        themeColor="#157F76"
        ogTitle={seo.ogTitle}
        ogDescription={seo.ogDescription}
        image={ogCard('for-veterinarians')}
        jsonLd={jsonLd}
      />

      {/* ═══════════════ 2 · HERO (framed wide scene + text over white left half) ═══════════════ */}
      <section id="top" className="relative nav-bleed lg:flex lg:flex-col lg:min-h-[calc(100svh_-_var(--public-nav-h))]" style={{ background: "linear-gradient(135deg, #FFF7ED 0%, #FFFAF4 45%, var(--mt-white) 72%)" }}>
        {/* DESKTOP — wide scene as the hero background; the photo's white left half holds the text. */}
        <img
          src="/images/hero/vet-hero-wide.webp"
          alt="A veterinarian listening to a happy golden retriever with a stethoscope at a pet clinic."
          width={1670}
          height={941}
          className="pointer-events-none absolute inset-0 z-0 hidden h-full w-full object-cover object-[50%_88%] lg:block"
        />
        {/* TEXT — left-aligned, over the white area on desktop. */}
        <div className="relative z-10 flex items-center px-5 sm:px-8 lg:flex-1 lg:py-16 lg:pl-[max(2rem,calc((100vw_-_80rem)/2))] lg:pr-8">
          <div className="w-full py-14 text-center sm:py-16 lg:max-w-[34rem] lg:py-0 lg:text-left">
            <Reveal as="h1" instant className="font-heading text-[clamp(1.5rem,3.4vw,2.6rem)] font-extrabold leading-[1.08] tracking-[-0.02em] text-[color:var(--ca-ink)]">
              Appointment booking software for{' '}
              <span style={{ color: 'var(--ca-primary)' }}>veterinarians.</span> Pet parents book without calling.
            </Reveal>
            <Reveal as="p" instant delay={0.05} className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg lg:mx-0">
              Meeticulous is appointment booking software for veterinarians — pet parents book consultations and vaccinations in a minute, pay upfront, and get reminders, for a calmer clinic and waiting room.
            </Reveal>
            <Reveal instant delay={0.1} className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:gap-4 lg:justify-start">
              <CtaButton to={START} className="w-full sm:w-auto">Create Your Booking Page <ArrowRight size={16} /></CtaButton>
              <Link to="/team/book-a-demo-for-meeticulous" className="group inline-flex items-center gap-1.5 text-sm font-semibold text-[color:var(--ca-ink)] transition-colors hover:text-[color:var(--ca-primary)] hover:no-underline">
                Book A Demo <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
              </Link>
            </Reveal>
            <Reveal instant delay={0.14} className="mt-8 hidden lg:flex flex-wrap items-center justify-center gap-x-5 gap-y-2 lg:justify-start">
              {HERO_TRUST.map((t) => (
                <span key={t} className="flex items-center gap-1.5 text-[13px] font-medium text-slate-600">
                  <Check size={14} style={{ color: 'var(--ca-primary)' }} /> {t}
                </span>
              ))}
            </Reveal>
          </div>
        </div>

      </section>

      {/* ═══════════════ 3 · SERVICES (white cards · filled-teal icon · coral tag) ═══════════════ */}
      <section id="usecases" className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-grey)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Appointment booking software for veterinarians, <span style={{ color: 'var(--ca-primary)' }}>built around how you work.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-4 text-base text-slate-600">
              From consultations to vaccinations, grooming and dental care, let pet parents book any visit in seconds.
            </Reveal>
          </div>
          <ServiceCards items={SERVICES} grid="gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3" linkClass="items-center">
            {(s, i) => (
              <>
                {/* a pet ID tag on its split ring */}
                <span aria-hidden="true" className="relative z-10 -mb-7 h-14 w-14 rounded-full border-[6px]" style={{ borderColor: i % 2 ? 'var(--ca-accent)' : 'var(--ca-primary)' }} />
                <span className="flex w-full flex-1 flex-col items-center rounded-3xl border-[6px] bg-white px-6 pb-8 pt-4 text-center transition-colors duration-200 group-hover:bg-[color:var(--ca-cream)]" style={{ borderColor: i % 2 ? WARM : TINT }}>
                  <span aria-hidden="true" className="h-6 w-6 rounded-full" style={{ background: 'var(--ca-grey)' }} />
                  <s.icon size={32} aria-hidden="true" className="mt-5" style={{ color: 'var(--ca-primary)' }} />
                  <span className="mt-3 block font-heading text-[16.5px] font-bold">{s.label}</span>
                  <span className="mt-1.5 block text-[13.5px] leading-relaxed text-slate-600">{s.desc}</span>
                  <span className="mt-4 rounded-full px-3 py-1 text-[12px] font-bold" style={{ background: WARM }}>{s.tag}</span>
                </span>
              </>
            )}
          </ServiceCards>
        </div>
      </section>

      {/* ═══════════════ 4 · HOW IT WORKS (winding dotted paw-trail) ═══════════════ */}
      <section id="how" className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              How Meeticulous helps <span style={{ color: 'var(--ca-primary)' }}>pet clinics.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-slate-600">
              From a ringing phone to a confirmed, paid visit — in four friendly steps.
            </Reveal>
          </div>

          <div className="relative">
            {/* the trail between the prints */}
            <svg aria-hidden="true" viewBox="0 0 1200 150" preserveAspectRatio="none" className="absolute inset-x-0 top-0 hidden h-[150px] w-full lg:block" fill="none"><path d="M0 110C80 110 90 100 150 96S330 46 450 46 640 104 750 104 930 50 1050 50 1150 30 1200 30" stroke="var(--ca-accent)" strokeWidth="4" strokeDasharray="1 14" strokeLinecap="round" vectorEffect="non-scaling-stroke" /></svg>
            <StepScene steps={STEPS} art={(i) => (
              <span className={`relative flex h-24 w-24 items-center justify-center rounded-full ${['lg:mb-1', 'lg:mb-[52px]', 'lg:-mb-0.5', 'lg:mb-12'][i]}`} style={{ background: 'var(--ca-cream)', color: i % 2 ? 'var(--ca-accent)' : 'var(--ca-primary)' }}><PawPrint size={78} fill="currentColor" style={{ transform: `rotate(${[24, -14, 26, 12][i]}deg)` }} /></span>
            )} />
          </div>
        </div>
      </section>

      {/* ═══════════════ 5 · INTEGRATIONS (single-shelf logo row) ═══════════════ */}
      <section id="features" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-4xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Works with the tools you <span style={{ color: 'var(--ca-primary)' }}>already use.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-slate-600">
              Connect your calendar, payments and WhatsApp — Meeticulous fits your clinic, no rewiring.
            </Reveal>
          </div>
          <Reveal delay={0.08} className="mt-12">
            {/* tags hanging from a collar */}
            <span aria-hidden="true" className="relative mx-auto block h-9 rounded-full" style={{ background: 'var(--ca-primary)' }}><span className="absolute left-1/2 top-1/2 h-12 w-16 -translate-x-1/2 -translate-y-1/2 rounded-md border-[6px]" style={{ borderColor: 'var(--ca-accent)' }} /></span>
            <div className="grid grid-cols-2 gap-x-4 gap-y-6 px-4 sm:grid-cols-3 lg:grid-cols-6">
              {TOOLS.map((t, i) => (
                <span key={t.name} className="flex flex-col items-center">
                  <span aria-hidden="true" className="-mt-1 h-7 w-4 rounded-full border-4" style={{ borderColor: 'var(--ca-ink)' }} />
                  <span className="-mt-1.5 flex h-24 w-24 items-center justify-center rounded-full border-[6px] bg-white" style={{ borderColor: i % 2 ? WARM : TINT }}><ToolMark t={t} size={34} /></span>
                  <span className="mt-3 text-center text-[13.5px] font-bold text-[color:var(--ca-ink)]">{t.name}</span>
                </span>
              ))}
            </div>
          </Reveal>
          <Reveal delay={0.1} className="mt-6 text-center text-sm text-slate-600">
            Google Calendar busy-time blocking, auto Google Meet links, WhatsApp reminders, and Razorpay payments.
          </Reveal>
          <Reveal delay={0.12} className="mt-8 text-center">
            <Link to="/appointment-booking-software" className="inline-flex items-center gap-2 text-sm font-semibold hover:no-underline" style={{ color: 'var(--ca-primary)' }}>
              Explore All Features <ArrowRight size={16} />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 6 · IMPACT (warm teal band + paw accents) ═══════════════ */}
      <section className="relative overflow-hidden px-5 py-16 sm:px-8 lg:py-20" style={{ background: 'var(--ca-primary)' }}>
        <PawField color="#ffffff" />
        <div className="relative mx-auto max-w-6xl">
          <Reveal as="h2" className="text-center font-heading text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-3xl">
            Real impact for a modern pet clinic.
          </Reveal>
          <StatRow dark metrics={METRICS} figure={(v, i) => <Bowl i={i}>{v}</Bowl>} />
        </div>
      </section>

      {/* ═══════════════ 7 · TESTIMONIALS (friendly quote cards · 2 rows) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-grey)' }}>
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Hosts who swapped the <span style={{ color: 'var(--ca-primary)' }}>phone for a link.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-slate-600">
              What hosts say about running bookings with Meeticulous.
            </Reveal>
          </div>
          <div className="mt-12 grid gap-x-7 gap-y-10 sm:grid-cols-2">
            {TESTIMONIALS.map((t, i) => (
              <Reveal key={t.name} delay={(i % 2) * 0.06} className="h-full">
                {/* a kennel card: pitched roof, name plate */}
                <figure className="flex h-full flex-col">
                  <span aria-hidden="true" className="relative -mx-2 block h-20" style={{ background: i % 2 ? 'var(--ca-accent)' : 'var(--ca-primary)', clipPath: 'polygon(50% 0, 100% 84%, 100% 100%, 0 100%, 0 84%)' }}><PawPrint size={26} fill="#fff" className="absolute bottom-3 left-1/2 -translate-x-1/2 text-white" /></span>
                  <span className="flex flex-1 flex-col rounded-b-2xl bg-white p-7 text-center">
                    <blockquote className="flex-1 text-[15.5px] font-medium leading-relaxed text-[color:var(--ca-ink)]">&ldquo;{t.quote}&rdquo;</blockquote>
                    <Person t={t} className="mx-auto mt-5 w-full rounded-lg bg-[color:var(--ca-grey)] px-4 py-3" />
                  </span>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════ 8 · COMPARISON (two cards · manual vs Meeticulous) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Manual reception vs <span style={{ color: 'var(--ca-primary)' }}>an automated clinic.</span>
            </Reveal>
          </div>
          <ComparePair old={OLD_WAY} now={NEW_WAY} art={(good) => <Lead good={good} />} />
        </div>
      </section>

      {/* ═══════════════ 9 · PRICING (two friendly cards + toggle) ═══════════════ */}
      <section id="pricing" className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Start small. <span style={{ color: 'var(--ca-primary)' }}>Grow as your clinic does.</span>
            </Reveal>
            <Reveal as="p" delay={0.08} className="mt-4 text-base text-slate-600">
              Choose a plan that fits your clinic today. Upgrade when you need more.
            </Reveal>
          </div>

          <Reveal delay={0.1} className="mt-8 flex items-center justify-center gap-3">
            <button type="button" onClick={() => setYearly(false)} className={`text-sm font-semibold transition-colors ${!yearly ? 'text-[color:var(--ca-ink)]' : 'text-slate-600'}`}>Monthly</button>
            <button type="button" role="switch" aria-checked={yearly} aria-label="Toggle monthly or yearly billing" onClick={() => setYearly((v) => !v)} className="relative h-6 w-11 rounded-full transition-colors" style={{ background: yearly ? 'var(--ca-primary)' : '#cbd5e1', minHeight: 0 }}>
              <span className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all" style={{ left: yearly ? '22px' : '2px' }} />
            </button>
            <button type="button" onClick={() => setYearly(true)} className={`text-sm font-semibold transition-colors ${yearly ? 'text-[color:var(--ca-ink)]' : 'text-slate-600'}`}>
              Yearly <span className="ml-1 rounded-full px-2 py-0.5 text-xs font-bold" style={{ background: 'color-mix(in srgb, var(--ca-primary) 12%, white)', color: 'var(--ca-ink)' }}>Save {PREMIUM_ANNUAL_SAVE_PCT}%</span>
            </button>
          </Reveal>

          <div className="mx-auto mt-10 grid auto-rows-fr max-w-3xl gap-x-6 gap-y-6 sm:grid-cols-2">
            {/* Starter (free) */}
            <Reveal className="relative">
              <div className="relative flex h-full min-h-[32rem] flex-col overflow-hidden rounded-2xl border-2 bg-white p-7" style={{ borderColor: HAIR }}>
                <span aria-hidden="true" className="-mx-7 -mt-7 mb-6 flex h-24 items-center justify-center" style={{ background: TINT, color: 'var(--ca-primary)' }}><span className="flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-current"><PawPrint size={30} fill="currentColor" /></span></span>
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
                      <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-primary)' }} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <CtaButton to={START} variant="ghost" className="mt-7 w-full">Start on the Free Plan</CtaButton>
              </div>
            </Reveal>

            {/* Pro (premium) — recommended */}
            <Reveal delay={0.08} className="relative">
              <div className="relative flex h-full min-h-[32rem] flex-col overflow-hidden rounded-2xl border-2 bg-white p-7" style={{ borderColor: 'var(--ca-primary)' }}>
                <span aria-hidden="true" className="-mx-7 -mt-7 mb-6 flex h-24 items-center justify-center" style={{ background: 'var(--ca-primary)', color: '#fff' }}><span className="flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-current"><PawPrint size={30} fill="currentColor" /></span></span>
                <div className="flex items-center gap-2">
                  <div className="font-heading text-lg font-bold">{PREMIUM_PLAN.name}</div>
                  <span className="rounded-full px-2 py-0.5 text-[12px] font-bold" style={{ background: 'color-mix(in srgb, var(--ca-accent) 18%, white)', color: 'var(--ca-ink)' }}>Recommended</span>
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
                    <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-primary)' }} />
                    <span>Everything in Starter</span>
                  </li>
                  {PREMIUM_PLAN.features.slice(0, 4).map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-slate-600">
                      <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-primary)' }} />
                      <span>{f}</span>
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

      {/* ═══════════════ 10 · ABOUT (split text + ImgSlot + trust grid) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div className="order-2 text-center lg:order-1 lg:text-left">
            <Reveal as="h2" delay={0.04} className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Modern clinics deserve <span style={{ color: 'var(--ca-primary)' }}>better tools.</span>
            </Reveal>
            <Reveal as="p" delay={0.08} className="mt-5 text-base leading-relaxed text-slate-600">
              Meeticulous was built to make appointment-based practices easier to run. Instead of a ringing phone, a paper register and payments at the desk, pet clinics can manage their appointments, clients and money from one friendly platform.
            </Reveal>
            <Reveal delay={0.12} className="mt-8 grid gap-3 sm:grid-cols-2">
              {TRUST_STRIP.map((it) => (
                <div key={it.value} className="flex items-start gap-3 rounded-[16px] border border-black/[0.08] bg-white p-4 text-left">
                  <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg" style={{ background: 'color-mix(in srgb, var(--ca-primary) 10%, transparent)', color: 'var(--ca-primary)' }}>
                    <it.icon size={17} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[color:var(--ca-ink)]">{it.value}</div>
                    <div className="mt-0.5 text-[12px] leading-snug text-slate-600">{it.label}</div>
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
          <Reveal className="order-1 lg:order-2">
            <img src="/images/ca-about.png" alt="Meeticulous mascots with a laptop, booking calendar and checklist" loading="lazy" width={588} height={425} className="mx-auto h-auto w-full max-w-xl object-contain" />
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 11 · FAQ (two-column accordion) ═══════════════ */}
      <PageByline />
      <PageGuides />

      <section id="faq" className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-grey)' }}>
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
