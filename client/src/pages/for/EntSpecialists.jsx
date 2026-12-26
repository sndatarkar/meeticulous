// /for/ent-specialists — bespoke, conversion-focused landing page for ENT
// specialists & surgeons in India.
//
// STANDALONE page (not the data-driven ProfessionLanding template). Bespoke route
// PRECEDES /for/:profession in App.jsx. Keep in sync: App.jsx route, prerender.mjs,
// sitemapService.js, Navbar "For professionals" menu.
//
// THEME: the sound lab — indigo + cyan, exact and trustworthy. Hearing-test console
// with the service tabs as dials · four steps riding a sound wave · tool sockets ·
// round level meters · a spotlight quote with its waveform · noise against a clean
// tone above the row-by-row table · volume-slider pricing · sound bars per FAQ.
// Only nav/hero shell/footer may resemble sibling pages.
//
// IMAGES: intentional EMPTY ImgSlot placeholders with descriptive alt.
//
// HONESTY (medical, strict): scheduling + payment tool, NOT medical records / advice
// / treatment. No clinical outcome claims. Testimonials are
// real, consented Meeticulous hosts (data/testimonials.js) — never patients about treatment. Trust facts emphasise payment security + India data
// residency + DPDP. JSON-LD has NO aggregateRating.
//
// Legacy --ca-* CSS var names are kept (shared classNames depend on them); only the
// VALUES change per palette.

import { useState } from 'react';
import { Ear as EarIcon } from 'lucide-react';
import IconArt from '../../components/common/IconArt';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight, Check, X, 
  CalendarCheck, LayoutDashboard, BellRing, Share2,
  Ear, Stethoscope, Wind, Volume2, Mic, Activity,
  Landmark, Lock, ShieldCheck, BadgePercent, 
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
import { HAIR, TINT, PALE, MIDTONE, StepScene, StatRow, ToolMark } from './handParts';
import { tabKeys } from './tabKeys';
import { FEES_LINE } from './planFacts';

const START = '/become-a-host';      // real host signup funnel
const START_PRO = '/become-a-host?plan=premium'; // Go Pro carries plan intent (B9)

/* ─────────────────────────────  CONTENT  ────────────────────────────── */

const SLOT_ICON = EarIcon; // stands in for the removed mascot art
const HERO_TRUST = ['No credit card required', 'Setup in minutes', 'Built for Indian clinics'];

// Services grouped for the segmented-tab switcher (Ear / Nose & Throat / Consult & Surgery).
const SERVICE_GROUPS = [
  {
    id: 'ear', label: 'Ear & Hearing', icon: Ear,
    items: [
      { icon: Volume2, label: 'Hearing & Audiology', desc: 'Hearing tests and audiology appointments.' },
      { icon: Ear, label: 'Ear & Snoring Care', desc: 'Ear infections, snoring and sleep consults.' },
    ],
  },
  {
    id: 'nose', label: 'Nose & Throat', icon: Wind,
    items: [
      { icon: Wind, label: 'Sinus & Allergy Care', desc: 'Sinus, allergy and nasal consultations.' },
      { icon: Mic, label: 'Voice & Throat', desc: 'Voice, throat and swallowing consultations.' },
    ],
  },
  {
    id: 'consult', label: 'Consult & Surgery', icon: Stethoscope,
    items: [
      { icon: Stethoscope, label: 'ENT Consultation', desc: 'General ear, nose and throat consultations and reviews.' },
      { icon: Activity, label: 'Surgery Consultation', desc: 'Pre- and post-operative surgical consultations.' },
    ],
  },
];

// Node-rail steps (4).
const STEPS = [
  { title: 'Set up your consultations', icon: LayoutDashboard, desc: 'Add your services, fees and clinic hours in minutes.' },
  { title: 'Share your booking link', icon: Share2, desc: 'Put it on Google, your website or WhatsApp — one link.' },
  { title: 'Patients book & pay', icon: CalendarCheck, desc: 'A patient picks a service and a time, and pays upfront.' },
  { title: 'Everyone gets reminded', icon: BellRing, desc: 'Confirmations and reminders before every consultation.' },
];

// Integration logo strip — REAL BAS integrations only.
const TOOLS = [
  { name: 'Google Calendar', icon: 'google-calendar', sub: 'Busy times blocked, appointments added to your calendar' },
  { name: 'Google Meet', logo: '/images/logos/google-meet.svg', sub: 'Auto-add a video link to every tele-consult' },
  { name: 'WhatsApp Automation', logo: '/images/logos/whatsapp.svg', sub: 'Reminders and updates on autopilot' },
  { name: 'Razorpay', logo: razorpayLogo, sub: 'Secure payments and refunds' },
  { name: 'PhonePe (UPI)', logo: '/images/logos/phonepe.svg', sub: 'UPI payments, through Razorpay' },
  { name: 'Email', logo: '/images/logos/email.svg', sub: 'Booking confirmation emails, automatic' },
];

// Indigo stat band.
const METRICS = [
  { v: '24/7', l: 'Appointments, day or night', note: 'Your booking page never sleeps.' },
  { v: '0%', l: 'Appointment commission on Pro', note: 'On appointments. Gateway charges and TDS/TCS apply separately.' },
  { v: '₹0', l: 'To get started', note: 'Free forever plan — no card, no lock-in.' },
  { v: 'GST', l: 'Clear on fees', note: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service.' },
];

// Real, consented hosts only (data/testimonials.js). Invented quotes removed 2026-12-10.
const TESTIMONIALS = pickTestimonials(['Physiotherapist'], 3);

// Row-by-row comparison.
const COMPARE_ROWS = [
  { old: { t: 'Phone tag for every appointment', d: 'The desk calls patients back to fix consultation times.' }, now: { t: 'One booking link', d: 'Patients pick a slot themselves, 24/7 — no calls needed.' } },
  { old: { t: 'No-shows waste clinic hours', d: 'A missed appointment is a slot the surgeon cannot bill.' }, now: { t: 'Automatic reminders', d: 'WhatsApp and email reminders cut no-shows.' } },
  { old: { t: 'Chasing consultation fees', d: 'Payment is collected at the desk, or not at all.' }, now: { t: 'Fees collected upfront', d: 'Consultation fee taken at booking, over UPI or card.' } },
  { old: { t: 'A paper appointment register', d: 'Visits scattered across a book and phone notes.' }, now: { t: 'One clean clinic calendar', d: 'Every appointment in a single view.' } },
  { old: { t: 'Double-booked slots', d: 'Two patients booked into the same slot by hand.' }, now: { t: 'Conflict-free slots', d: 'Availability stays accurate — no double-booked appointments.' } },
];

// Trust facts — verifiable only.
const TRUST_STRIP = [
  { icon: Lock, value: 'Razorpay', label: 'Every payment signature-verified on our servers' },
  { icon: Landmark, value: 'Encrypted', label: 'In transit and at rest, under India’s DPDP Act 2023' },
  { icon: ShieldCheck, value: 'DPDP 2023', label: "Operated under India's data protection law" },
  { icon: BadgePercent, value: '0%', label: 'Meeticulous platform commission on Pro appointments' },
];

const FAQ = [
  { q: 'Is Meeticulous suitable for ENT specialists and surgeons?', a: 'Yes, for one specialist’s calendar per account. If your clinic has several surgeons, each one runs their own account and link for now. Meeticulous manages your services, availability, patient appointments and communication from one place — so your reception runs without constant phone calls. It is a scheduling and payment tool, not a medical-records system.' },
  { q: 'Can patients book consultations online?', a: 'Yes. A patient opens your booking link, chooses a service such as an ENT consultation or hearing test, picks a convenient time and confirms — no calls or waiting for the desk to reply.' },
  { q: 'Can I offer online (tele-ENT) consultations?', a: 'Yes. Offer online consults with automatic Google Meet links, or mark a service as in-clinic — or both. The patient picks the mode that suits them.' },
  { q: 'Can I collect the consultation fee online?', a: 'Yes. Collect the fee upfront through Razorpay — UPI, cards or netbanking — before the appointment.' },
  { q: 'Can I manage multiple surgeons and services?', a: 'Not in parallel yet. Meeticulous is built for one bookable calendar per account: services on one account share a single calendar, so two surgeons cannot be booked for the same slot, and bookings are not assigned to a team member. You can create as many services as you need — consultation, audiology, sinus care, surgical reviews — each with its own duration, fee and availability. Until team scheduling ships, each surgeon can run their own account and booking link.' },
  { q: 'Is our clinic and patient information kept private?', a: 'Meeticulous stores appointment and contact details for booking only — it is not a medical-records system. Your data is encrypted in transit and at rest, and the platform operates under India’s DPDP Act 2023.' },
  { q: 'Do we need any technical setup?', a: 'No. Setup takes minutes and needs no technical skills. You add your services and clinic hours, and your booking page is ready to share — your patients need nothing more than the link.' },
  { q: 'Is there a free plan?', a: 'Yes. The Starter plan is free forever — an online booking page, unlimited paid services and bookings, UPI payments, and 24-hour and 1-hour reminders — with a 9% commission per paid appointment. Pro takes appointment commission to 0% and adds WhatsApp automation and growth tools.' },
];


/* ─────────────────────────────  PRIMITIVES  ────────────────────────────── */

/* Signals: a clean tone, or noise. Points are fixed so every render matches. */
const TONE = `M0 30${Array.from({ length: 12 }, (_, n) => `q12.5 ${n % 2 ? 44 : -44} 25 0`).join('')}`;
const NOISE = `M0 30${[14, -22, 9, 25, -18, -6, 21, -25, 12, 17, -20, 6, 24, -14, -23, 11, 19, -9, 22, -19, 8, -24, 15, 20, -12, -17, 23, 5, -21, 13].map((y, n) => `L${(n + 1) * 10 - 5} ${30 + y}`).join('')}L300 30`;
function Signal({ clear, className = 'h-12 w-full', stroke }) {
  return <svg aria-hidden="true" viewBox="0 0 300 60" preserveAspectRatio="none" className={className} fill="none"><path d={clear ? TONE : NOISE} stroke={stroke || (clear ? 'var(--ca-primary)' : 'color-mix(in srgb, var(--ca-ink) 42%, white)')} strokeWidth="3" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /></svg>;
}
/* A rotary knob; `turn` is where its pointer sits, in degrees. */
function Knob({ turn = 0, size = 44, on = true }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" width={size} height={size} className="flex-shrink-0">
      <circle cx="24" cy="24" r="21" fill="none" stroke={on ? 'var(--ca-accent)' : 'color-mix(in srgb, var(--mt-white) 45%, transparent)'} strokeWidth="3.5" strokeDasharray="2 4.6" />
      <circle cx="24" cy="24" r="15" fill={on ? 'var(--mt-white)' : 'color-mix(in srgb, var(--mt-white) 75%, transparent)'} /><path d="M24 12v8" stroke="var(--ca-ink)" strokeWidth="3.6" strokeLinecap="round" transform={`rotate(${turn} 24 24)`} />
    </svg>
  );
}
/* Fixed-height sound bars. */
function Bars({ heights, tone = 'currentColor', className = 'h-8' }) {
  return <span aria-hidden="true" className={`flex items-center gap-[3px] ${className}`}>{heights.map((h, n) => <span key={n} className="w-1 rounded-full transition-[height] duration-200 motion-reduce:transition-none" style={{ height: `${h}%`, background: tone }} />)}</span>;
}
const VOICE = [20, 45, 80, 55, 95, 60, 30, 70, 100, 65, 40, 85, 50, 25, 60, 90, 45, 70, 35, 15];

function CtaButton({ to, children, variant = 'solid', className = '' }) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition-all hover:no-underline';
  const styles = {
    solid: 'text-white shadow-[0_4px_14px_rgba(67,56,202,0.24)] hover:brightness-110',
    ghost: 'border-2 border-[color:var(--ca-ink)]/12 bg-white text-[color:var(--ca-ink)] hover:border-[color:var(--ca-ink)]/25',
  };
  return (
    <Link to={to} className={`${base} ${styles[variant]} ${className}`} style={variant === 'solid' ? { background: 'var(--ca-primary)' } : undefined}>
      {children}
    </Link>
  );
}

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

/* Decorative audiogram / frequency readout — the hero's "instrument panel" motif. */

/* Bento-free service tile (no hover uplift). */
function ServiceCard({ s, turn }) {
  return (
    <Link to={START} aria-label={`${s.label} — create your page`} className="group flex h-full items-start gap-4 rounded-lg bg-white p-6 text-[color:var(--ca-ink)] transition-colors hover:bg-[color:var(--ca-cream)] hover:no-underline">
      <span className="rounded-full p-1.5" style={{ background: 'var(--ca-ink)' }}><Knob turn={turn} /></span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 font-heading text-[16px] font-bold"><s.icon size={18} aria-hidden="true" style={{ color: 'var(--ca-primary)' }} />{s.label}</span>
        <span className="mt-1.5 block text-[13.5px] leading-relaxed text-slate-600">{s.desc}</span>
      </span>
    </Link>
  );
}

/* Segmented-tab service switcher. */
function ServicesTabs() {
  const [tab, setTab] = useState(0);
  const group = SERVICE_GROUPS[tab];
  return (
    <div className="mx-auto mt-10 max-w-4xl rounded-3xl p-4 sm:p-6" style={{ background: 'var(--ca-ink)' }}>
      <div role="tablist" aria-label="ENT service categories" className="grid gap-2 sm:grid-cols-3">
        {SERVICE_GROUPS.map((g, i) => {
          const active = tab === i;
          return (
            <button
              key={g.id}
              type="button"
              role="tab"
              id={`svtab-${g.id}`}
              aria-selected={active}
              aria-controls={active ? `svpanel-${g.id}` : undefined}
              {...tabKeys(i, tab, SERVICE_GROUPS.length, setTab)}
              onClick={() => setTab(i)}
              className="flex items-center justify-center gap-3 rounded-full px-3 py-2 text-[14px] font-bold text-white transition-colors"
              style={{ background: active ? 'var(--ca-primary)' : 'color-mix(in srgb, var(--mt-white) 10%, transparent)' }}
            >
              <Knob size={34} on={active} turn={active ? 40 : -110} /> {g.label}
            </button>
          );
        })}
      </div>
      <AnimatePresence mode="wait">
        <motion.div
          key={group.id}
          role="tabpanel"
          id={`svpanel-${group.id}`}
          aria-labelledby={`svtab-${group.id}`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.28 }}
          className="mt-4 grid gap-3 sm:grid-cols-2"
        >
          {group.items.map((s, n) => <ServiceCard key={s.label} s={s} turn={[-60, 75][n]} />)}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/* Four steps riding one sound wave. */
function StepsRail() {
  return (
    <div className="relative">
      <svg aria-hidden="true" viewBox="0 0 1200 120" preserveAspectRatio="none" className="absolute inset-x-0 top-0 hidden h-[120px] w-full lg:block" fill="none">
        <path d="M0 60q75-110 150 0t150 0 150 0 150 0 150 0 150 0 150 0 150 0" stroke="var(--ca-accent)" strokeWidth="3" vectorEffect="non-scaling-stroke" />
      </svg>
      <StepScene steps={STEPS} artClass="h-[120px] !items-center" art={(i, s) => (
        <span className="relative flex h-20 w-20 items-center justify-center rounded-full border-[6px]" style={{ background: 'var(--ca-primary)', borderColor: 'var(--ca-grey)', color: 'var(--mt-white)' }}><s.icon size={28} /></span>
      )} />
    </div>
  );
}

/* One bordered-panel integration item. */
function ToolItem({ t }) {
  return (
    <div className="flex h-full items-center gap-3 rounded-lg p-4" style={{ background: PALE }}>
      <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-white"><ToolMark t={t} /></span>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-bold leading-tight text-[color:var(--ca-ink)]">{t.name}</div>
        <div className="mt-0.5 break-words text-[12.5px] leading-snug text-slate-600">{t.sub}</div>
      </div>
      {/* the socket it plugs into */}
      <span aria-hidden="true" className="h-7 w-7 flex-shrink-0 rounded-full border-[7px]" style={{ borderColor: MIDTONE, background: 'var(--ca-ink)' }} />
    </div>
  );
}

/* Single spotlight testimonial with an avatar-thumbnail switcher. */
function TestimonialSpotlight() {
  const [i, setI] = useState(0);
  const t = TESTIMONIALS[i];
  return (
    <div className="mx-auto mt-12 max-w-3xl">
      <AnimatePresence mode="wait">
        <motion.figure
          key={i}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.3 }}
          className="rounded-3xl border-2 bg-white p-8 text-center sm:p-10" style={{ borderColor: HAIR }}
        >
          <Bars heights={VOICE} tone="var(--ca-accent)" className="h-12 justify-center" />
          <blockquote className="mt-5 font-heading text-xl font-semibold leading-snug text-[color:var(--ca-ink)] sm:text-2xl">&ldquo;{t.quote}&rdquo;</blockquote>
          <figcaption className="mt-6 text-sm">
            <span className="font-bold text-[color:var(--ca-ink)]">{t.name}</span>
            <span className="text-slate-600"> · {t.role} · {t.company}</span>
          </figcaption>
        </motion.figure>
      </AnimatePresence>
      <div className="mt-6 flex items-center justify-center gap-3">
        {TESTIMONIALS.map((tt, idx) => {
          const active = i === idx;
          return (
            <button
              key={tt.name}
              type="button"
              onClick={() => setI(idx)}
              aria-label={`Show quote from ${tt.name}`}
              aria-pressed={active}
              className="flex h-11 w-11 items-center justify-center rounded-full text-sm font-bold transition-all"
              style={active
                ? { background: 'var(--ca-primary)', color: 'var(--mt-white)', boxShadow: '0 0 0 3px color-mix(in srgb, var(--ca-primary) 25%, transparent)' }
                : { background: 'var(--ca-grey)', color: 'var(--ca-ink)' }}
            >
              {tt.name.replace('Dr. ', '').charAt(0)}
            </button>
          );
        })}
      </div>
      <p className="mt-5 text-center text-xs text-slate-600">Real Meeticulous hosts on scheduling and admin — not patients, and not about treatment.</p>
    </div>
  );
}

/* Editorial two-column single-open FAQ accordion. */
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
          <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full" style={isOpen ? { background: 'var(--ca-primary)', color: 'var(--mt-white)' } : { background: TINT, color: 'var(--ca-primary)' }}><Bars heights={isOpen ? [45, 100, 65, 85] : [25, 25, 25, 25]} className="h-4" /></span>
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

export default function EntSpecialists() {
  useLenis();
  const [yearly, setYearly] = useState(true);

  const canonical = `${SITE_URL}/for/ent-specialists`;
  const seo = {
    title: 'Appointment Booking for ENT Specialists | Meeticulous',
    description: 'Appointment booking software for ENT specialists in India. Patients book consultations and hearing tests online, fees upfront. 0% appointment commission on Pro.',
    keywords: 'appointment booking software for ENT specialists, ENT clinic scheduling software india, book ENT consultation online, ear nose throat appointment booking, ENT surgeon booking page, audiology appointment system',
    ogTitle: 'Your clinic runs on appointments. Let Meeticulous schedule them.',
    ogDescription: 'Patients book ENT consultations, pay upfront and get WhatsApp reminders — automatically. A professional booking page for ENT clinics in India.',
  };

  // One @graph (WebSite · Organization · WebPage · SoftwareApplication · Service ·
  // HowTo · FAQPage · BreadcrumbList), cross-linked by @id. See seo.js. No
  // aggregateRating by design — a profession page has no reviews of its own.
  const jsonLd = professionGraphJsonLd({
    canonical,
    name: seo.title,
    description: seo.description,
    breadcrumbName: 'For ENT Specialists & Surgeons',
    serviceType: 'Appointment booking software for ENT specialists and surgeons',
    steps: STEPS,
    faqs: FAQ,
    appOffers: [
      { price: 0, name: `${FREE_PLAN.name} plan` },
      { price: PREMIUM_PLAN.yearly, name: `${PREMIUM_PLAN.name} plan (yearly)` },
    ],
  });

  // Precise clinical instrument palette — indigo + cyan. Legacy --ca-* names kept.
  const styleVars = {
    '--ca-primary': '#4338CA', // indigo-700 — text/links/fills, AA on white (~8.6:1)
    '--ca-accent': '#0891B2',  // cyan-600 — technical accent, AA on white (~4.6:1)
    '--ca-ink': '#1E1B3A',     // deep indigo-charcoal text
    '--ca-cream': '#EEF2FF',   // indigo-50 section bg
    '--ca-grey': '#F1F3FA',    // cool light-grey section bg
  };

  return (
    <div className="for-theme overflow-x-clip bg-white text-[color:var(--ca-ink)]" style={styleVars}>
      <style>{`
        @keyframes ent-eqpulse { 0%,100%{transform:scaleY(0.78)} 50%{transform:scaleY(1)} }
        .eq-bar { transform-box: fill-box; transform-origin: bottom; animation: ent-eqpulse 1.8s ease-in-out infinite; }
        @keyframes ent-livedot { 0%{transform:scale(1);opacity:.55} 70%,100%{transform:scale(2.4);opacity:0} }
        .live-dot { animation: ent-livedot 1.8s cubic-bezier(0,0,0.2,1) infinite; }
        @media (prefers-reduced-motion: reduce){ .eq-bar,.live-dot{ animation:none!important } }
      `}</style>

      <Seo
        title={seo.title}
        description={seo.description}
        keywords={seo.keywords}
        canonical={canonical}
        robots="index, follow, max-image-preview:large, max-snippet:-1"
        siteName="Meeticulous"
        locale="en_IN"
        themeColor="#4338CA"
        ogTitle={seo.ogTitle}
        ogDescription={seo.ogDescription}
        image={ogCard('for-ent-specialists')}
        jsonLd={jsonLd}
      />

      {/* ═══════════════ 2 · HERO (audiogram instrument-panel motif) ═══════════════ */}
      <section id="top" className="relative nav-bleed bg-white lg:flex lg:flex-col lg:min-h-[calc(100svh_-_var(--public-nav-h))]">
        {/* HERO BAND — full-width scene as the background; the photo's white left
            half holds the text, and the band fills the fold. */}
        <div className="relative lg:flex lg:flex-1 lg:flex-col">
          {/* DESKTOP — background photo (kept sharp, wide crop keeps the full scene) */}
          <img
            src="/images/hero/ent-hero-wide.webp"
            alt="An ENT specialist examining a child's ear in a clinic, with an ENT scan on a monitor."
            width={2000}
            height={923}
            className="pointer-events-none absolute inset-0 z-0 hidden h-full w-full object-cover object-center lg:block"
          />

          {/* TEXT — aligned to the page content edge, over the white area */}
          <div className="relative z-10 flex items-center px-5 sm:px-8 lg:flex-1 lg:py-16 lg:pl-[max(2rem,calc((100vw_-_80rem)/2))] lg:pr-8">
            <div className="w-full py-14 text-center sm:py-16 lg:max-w-[38rem] lg:py-0 lg:text-left">
              <Reveal as="h1" instant className="font-heading text-[clamp(1.75rem,4.2vw,3rem)] font-extrabold leading-[1.08] tracking-[-0.02em] text-[color:var(--ca-ink)]">
                Appointment booking software for{' '}
                <span style={{ color: 'var(--ca-primary)' }}>ENT specialists.</span> Visits booked without a phone call.
              </Reveal>
              <Reveal as="p" instant delay={0.05} className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg lg:mx-0">
                Meeticulous is appointment booking software for ENT specialists — patients book consultations and hearing tests, pay upfront, and get reminded, so reception stops drowning in calls.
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
                    <Check size={14} style={{ color: 'var(--ca-accent)' }} /> {t}
                  </span>
                ))}
              </Reveal>
            </div>
          </div>

        </div>
      </section>

      {/* ═══════════════ 3 · SERVICES (segmented tab switcher) ═══════════════ */}
      <section id="usecases" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Appointment booking software for ENT specialists, <span style={{ color: 'var(--ca-primary)' }}>built around how you work.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-4 text-base text-slate-600">
              From ENT consultations to audiology, sinus care and surgical reviews — switch a category to see what patients can book in seconds.
            </Reveal>
          </div>
          <Reveal delay={0.08}><ServicesTabs /></Reveal>
          <Reveal delay={0.1} className="mt-10 text-center"><CtaButton to={START}>Create your page <ArrowRight size={15} /></CtaButton></Reveal>
        </div>
      </section>

      {/* ═══════════════ 4 · HOW IT WORKS (connected node rail) ═══════════════ */}
      <section id="how" className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-grey)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-3xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              From a ringing reception to a <span style={{ color: 'var(--ca-primary)' }}>confirmed, paid consult.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-slate-600">
              Four steps. Live in minutes, booked in seconds.
            </Reveal>
          </div>
          <StepsRail />
        </div>
      </section>

      {/* ═══════════════ 5 · INTEGRATIONS (bordered logo strip) ═══════════════ */}
      <section id="features" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Works with the tools you <span style={{ color: 'var(--ca-primary)' }}>already use.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-slate-600">
              Connect your calendar, payments and WhatsApp — Meeticulous fits your clinic, no rewiring.
            </Reveal>
          </div>
          <Reveal delay={0.08} className="mt-10 rounded-[18px] border border-black/[0.08] bg-white p-6 shadow-[0_20px_50px_-40px_rgba(30,27,58,0.4)] sm:p-8">
            <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
              {TOOLS.map((t) => <ToolItem key={t.name} t={t} />)}
            </div>
          </Reveal>
          <Reveal delay={0.1} className="mt-8 text-center">
            <Link to="/appointment-booking-software" className="inline-flex items-center gap-2 text-sm font-semibold hover:no-underline" style={{ color: 'var(--ca-primary)' }}>
              Explore All Features <ArrowRight size={16} />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 6 · IMPACT (single indigo band, vertical rules) ═══════════════ */}
      <section className="px-5 py-16 sm:px-8" style={{ background: 'var(--ca-primary)' }}>
        <div className="mx-auto max-w-6xl">
          <StatRow dark className="" metrics={METRICS} figure={(v, i) => (
            <div className="relative mx-auto h-[172px] w-[172px]">
              {/* a level meter */}
              <svg aria-hidden="true" viewBox="0 0 172 172" className="absolute inset-0 h-full w-full" fill="none">
                <circle cx="86" cy="86" r="82" fill="var(--ca-ink)" stroke="color-mix(in srgb, var(--mt-white) 35%, transparent)" strokeWidth="3" />
                <circle cx="86" cy="86" r="68" stroke="color-mix(in srgb, var(--mt-white) 55%, transparent)" strokeWidth="9" strokeDasharray="2.5 7.4" pathLength="360" style={{ strokeDasharray: '2 7', strokeDashoffset: 0 }} transform="rotate(135 86 86)" />
                <path d={`M86 86m0-60v14`} stroke="color-mix(in srgb, var(--ca-accent) 60%, white)" strokeWidth="7" strokeLinecap="round" transform={`rotate(${[118, -118, -60, 40][i]} 86 86)`} />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center font-heading text-3xl font-extrabold tracking-tight text-white">{v}</span>
            </div>
          )} />
        </div>
      </section>

      {/* ═══════════════ 7 · TESTIMONIALS (spotlight + avatar switcher) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              What hosts say about <span style={{ color: 'var(--ca-primary)' }}>Meeticulous.</span>
            </Reveal>
          </div>
          <Reveal delay={0.08}><TestimonialSpotlight /></Reveal>
        </div>
      </section>

      {/* ═══════════════ 8 · COMPARISON (row-by-row table) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Manual reception vs <span style={{ color: 'var(--ca-primary)' }}>an automated clinic workflow.</span>
            </Reveal>
          </div>
          <Reveal delay={0.08} className="mx-auto mt-12 max-w-4xl overflow-hidden rounded-2xl border-2 bg-white" style={{ borderColor: HAIR }}>
            <div aria-hidden="true" className="grid grid-cols-2"><div className="px-4 py-5 sm:px-8" style={{ background: 'var(--ca-grey)' }}><Signal /></div><div className="px-4 py-5 sm:px-8" style={{ background: PALE }}><Signal clear /></div></div>
            <div className="grid grid-cols-2 border-b-2" style={{ borderColor: 'var(--ca-primary)' }}>
              <div className="flex items-center gap-2 px-5 py-4 sm:px-6"><X size={16} className="text-slate-600" /><span className="font-heading text-sm font-bold text-slate-600">The manual way</span></div>
              <div className="flex items-center gap-2 border-l border-black/[0.06] px-5 py-4 sm:px-6" style={{ background: 'color-mix(in srgb, var(--ca-primary) 5%, transparent)' }}><Check size={16} style={{ color: 'var(--ca-primary)' }} /><span className="font-heading text-sm font-bold text-[color:var(--ca-ink)]">With Meeticulous</span></div>
            </div>
            {COMPARE_ROWS.map((row, i) => (
              <div key={row.old.t} className={`grid grid-cols-2 ${i % 2 ? '' : 'bg-black/[0.015]'}`}>
                <div className="flex gap-2.5 border-t border-black/[0.06] px-5 py-4 sm:px-6">
                  <X size={16} className="mt-0.5 flex-shrink-0 text-slate-300" />
                  <div>
                    <p className="text-[14px] font-semibold text-slate-600">{row.old.t}</p>
                    <p className="mt-0.5 text-[13px] leading-snug text-slate-600">{row.old.d}</p>
                  </div>
                </div>
                <div className="flex gap-2.5 border-l border-t border-black/[0.06] px-5 py-4 sm:px-6" style={{ background: 'color-mix(in srgb, var(--ca-primary) 4%, transparent)' }}>
                  <Check size={16} className="mt-0.5 flex-shrink-0" style={{ color: 'var(--ca-primary)' }} />
                  <div>
                    <p className="text-[14px] font-semibold text-[color:var(--ca-ink)]">{row.now.t}</p>
                    <p className="mt-0.5 text-[13px] leading-snug text-slate-600">{row.now.d}</p>
                  </div>
                </div>
              </div>
            ))}
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 9 · PRICING (two-card SaaS) ═══════════════ */}
      <section id="pricing" className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-grey)' }}>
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
              Yearly <span className="ml-1 rounded-full px-2 py-0.5 text-xs font-bold" style={{ background: 'color-mix(in srgb, var(--ca-primary) 12%, transparent)', color: 'var(--ca-ink)' }}>Save {PREMIUM_ANNUAL_SAVE_PCT}%</span>
            </button>
          </Reveal>

          <div className="mx-auto mt-12 grid auto-rows-fr max-w-3xl gap-x-6 gap-y-6 sm:grid-cols-2">
            {/* Starter (free) */}
            <Reveal className="relative">
              <div className="relative flex h-full min-h-[32rem] flex-col overflow-hidden rounded-2xl border-2 bg-white p-7 pt-9" style={{ borderColor: HAIR }}>
                <span aria-hidden="true" className="relative mb-7 block h-2.5 rounded-full" style={{ background: TINT }}><span className="absolute inset-y-0 left-0 rounded-full" style={{ width: '30%', background: 'var(--ca-primary)' }} /><span className="absolute top-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-[7px] bg-white" style={{ left: '30%', borderColor: 'var(--ca-primary)' }} /></span>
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
                      <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-accent)' }} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <CtaButton to={START} variant="ghost" className="mt-7 w-full">Start on the Free Plan</CtaButton>
              </div>
            </Reveal>

            {/* Pro (premium) — recommended */}
            <Reveal delay={0.08} className="relative">
              <div className="relative flex h-full min-h-[32rem] flex-col overflow-hidden rounded-2xl border-2 bg-white p-7 pt-9" style={{ borderColor: 'var(--ca-primary)' }}>
                <span aria-hidden="true" className="relative mb-7 block h-2.5 rounded-full" style={{ background: TINT }}><span className="absolute inset-y-0 left-0 rounded-full" style={{ width: '92%', background: 'var(--ca-primary)' }} /><span className="absolute top-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-[7px] bg-white" style={{ left: '92%', borderColor: 'var(--ca-primary)' }} /></span>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="font-heading text-lg font-bold">{PREMIUM_PLAN.name}</div>
                    <span className="rounded-full px-2 py-0.5 text-[12px] font-bold text-white" style={{ background: 'var(--ca-primary)' }}>Recommended</span>
                  </div>
                  {yearly && <span className="rounded-full px-2.5 py-0.5 text-xs font-bold text-white" style={{ background: 'var(--ca-primary)' }}>Save {PREMIUM_ANNUAL_SAVE_PCT}%</span>}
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
            <span className="flex items-center gap-1.5 text-sm text-slate-600"><Lock size={14} style={{ color: 'var(--ca-accent)' }} /> {FEES_LINE}</span>
            <Link to="/pricing" className="text-sm font-semibold text-slate-600 underline-offset-4 hover:text-[color:var(--ca-ink)] hover:underline">
              Compare every feature on the full pricing page
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 10 · ABOUT (split text + stacked ImgSlot + trust facts) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div className="text-center lg:text-left">
            <Reveal as="h2" delay={0.04} className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Modern clinics deserve <span style={{ color: 'var(--ca-primary)' }}>better tools.</span>
            </Reveal>
            <Reveal as="p" delay={0.08} className="mt-5 text-base leading-relaxed text-slate-600">
              Meeticulous was built to make appointment-based practices easier to run. Instead of a ringing phone, a paper register and payments at the desk, clinics can manage their appointments, patients and money from one professional platform — built for Indian professionals, designed for the way modern clinics actually work.
            </Reveal>
            <Reveal delay={0.12} className="mt-8 grid gap-3 sm:grid-cols-2">
              {TRUST_STRIP.map((it) => (
                <div key={it.value} className="flex items-start gap-3 rounded-[16px] border border-black/[0.08] bg-white px-4 py-3.5 text-left">
                  <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg" style={{ background: 'color-mix(in srgb, var(--ca-primary) 9%, transparent)', color: 'var(--ca-primary)' }}>
                    <it.icon size={17} />
                  </span>
                  <div>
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
          <Reveal delay={0.1} className="relative mx-auto w-full max-w-xl">
            <img src="/images/ca-about.png" alt="Meeticulous mascots with a laptop, booking calendar and checklist" loading="lazy" width={588} height={425} className="mx-auto h-auto w-full max-w-xl object-contain" />
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 11 · FAQ (two-column) ═══════════════ */}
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
