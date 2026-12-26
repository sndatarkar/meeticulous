// /for/gynecologists — bespoke, conversion-focused landing page for gynecologists
// & OB-GYN clinics in India. (Design brief #13.)
//
// STANDALONE page (not the data-driven ProfessionLanding template). Bespoke route
// PRECEDES /for/:profession in App.jsx. Keep in sync: App.jsx, prerender.mjs,
// sitemapService.js, Navbar "Who it's for" menu.
//
// Section ORDER follows CharteredAccountants; each section is its OWN design in a
// calm, caring EMERALD system (women's health = private + reassuring) — distinct
// from the blue/cyan medical pages, physio (lime) and consultants (charcoal).
// Plain cards and two clinic drawings: a cycle ring that fills over the four
// steps, and an appointment month that is patchy by hand and full with
// Meeticulous. Services are one divided panel with women's-health line icons.
// Only nav/hero/footer (shared shell) may resemble sibling pages.
//
// IMAGES: intentional EMPTY ImgSlot placeholders with descriptive aria-label.
//
// HONESTY (medical): scheduling + payment tool, not a medical-records or advice
// product. No treatment/outcome claims; testimonials are
// real, consented Meeticulous hosts (data/testimonials.js); trust facts emphasise privacy + payment security + India
// data residency + DPDP; JSON-LD has NO aggregateRating.
//
// A11Y: single <h1>, ordered headings, real <button>/<a>, aria-labels on the
// accordion/toggle, AA-contrast palette, visible focus, no hover uplift.

import { useState } from 'react';
import { HeartPulse as HeartPulseIcon } from 'lucide-react';
import IconArt from '../../components/common/IconArt';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight, Check, X, 
  Landmark,
  ShieldCheck, MoonStar, Video, Plus,
  ClipboardList, Share2, CalendarCheck, BellRing,
  BadgePercent, Lock,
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

const START = '/become-a-host';
const START_PRO = '/become-a-host?plan=premium'; // Go Pro carries plan intent (B9)

/* ─────────────────────────────  CONTENT  ────────────────────────────── */

const SLOT_ICON = HeartPulseIcon; // stands in for the removed mascot art
const HERO_TRUST = ['No credit card required', 'Private by design', 'Built for Indian clinics'];

/* Women's-health line icons Lucide does not have, drawn on its 24px / 2px grid. */
const line = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };
const UterusIcon = ({ size = 24, ...rest }) => (
  <svg {...line} width={size} height={size} {...rest}><path d="M10 21v-4.5C10 14.5 8 13.5 8 10c0-2 1.5-3 4-3s4 1 4 3c0 3.5-2 4.5-2 6.5V21" /><path d="M8 9C6.5 5.5 3.5 5.5 3.5 8.5M16 9c1.5-3.5 4.5-3.5 4.5-.5" /><circle cx="3.5" cy="11" r="1.5" /><circle cx="20.5" cy="11" r="1.5" /></svg>
);
const PregnancyIcon = ({ size = 24, ...rest }) => (
  <svg {...line} width={size} height={size} {...rest}><circle cx="10" cy="4.5" r="2.5" /><path d="M8.5 10C7 13 7 15.5 7.5 18l.5 3.5M11.5 10c.5 1.5 1.5 2 3 3 2.5 1.700 2 6-1.5 6.5l-.5 2" /><path d="M11 15.5h.01" /></svg>
);
const FertilityIcon = ({ size = 24, ...rest }) => (
  <svg {...line} width={size} height={size} {...rest}><path d="M8 2.5v4M16 2.5v4M3 10h18" /><rect x="3" y="4.5" width="18" height="17" rx="3" /><path d="M12 18.5c-2-1.300-3-2.300-3-3.5a1.5 1.5 0 0 1 3-.4 1.5 1.5 0 0 1 3 .4c0 1.200-1 2.200-3 3.5Z" /></svg>
);
const CycleIcon = ({ size = 24, ...rest }) => (
  <svg {...line} width={size} height={size} {...rest}><path d="M20.5 9A9 9 0 1 0 21 12" /><path d="M21 4.5V9h-4.5" /><path d="M12 8c1.700 2 2.5 3.300 2.5 4.700a2.5 2.5 0 0 1-5 0C9.5 11.300 10.300 10 12 8Z" /></svg>
);

const SERVICES = [
  { icon: UterusIcon, label: 'Gynaecology Consultation', desc: 'Routine and specialist women’s-health visits.' },
  { icon: PregnancyIcon, label: 'Pregnancy & Antenatal Care', desc: 'Antenatal check-ups and pregnancy consultations.' },
  { icon: FertilityIcon, label: 'Fertility Consultation', desc: 'Fertility and family-planning appointments.' },
  { icon: CycleIcon, label: 'Menstrual & Hormonal Health', desc: 'PCOS, hormonal and cycle-related care.' },
  { icon: MoonStar, label: 'Menopause Care', desc: 'Support and consultations through menopause.' },
  { icon: Video, label: 'Online Consultation', desc: 'Private video consultations from home.' },
];

const STEPS = [
  { title: 'Set up your consultations', icon: ClipboardList, desc: 'Add your services, fees and clinic hours in minutes.' },
  { title: 'Share your booking link', icon: Share2, desc: 'Put it on Google, your website or WhatsApp — one link.' },
  { title: 'Patients book & pay', icon: CalendarCheck, desc: 'A patient picks a service and a time, and pays upfront — privately.' },
  { title: 'Everyone gets reminded', icon: BellRing, desc: 'Gentle confirmations and reminders before every visit.' },
];

const TOOLS = [
  { name: 'Google Calendar', icon: 'google-calendar', sub: 'Busy times blocked, appointments added to your calendar' },
  { name: 'Google Meet', logo: '/images/logos/google-meet.svg', sub: 'Private video link per consult' },
  { name: 'WhatsApp', logo: '/images/logos/whatsapp.svg', sub: 'Gentle reminders on autopilot' },
  { name: 'Razorpay', logo: razorpayLogo, sub: 'Payments and refunds' },
  { name: 'PhonePe (UPI)', logo: '/images/logos/phonepe.svg', sub: 'UPI payments, through Razorpay' },
  { name: 'Email', logo: '/images/logos/email.svg', sub: 'Automatic confirmation emails' },
];

const METRICS = [
  { v: '24/7', l: 'Appointments, day or night', note: 'Patients book privately, any time — no call to the desk.' },
  { v: '0%', l: 'Appointment commission on Pro', note: 'No Meeticulous platform commission on paid appointments.' },
  { v: '₹0', l: 'To get started', note: 'Free forever plan — no card, no lock-in.' },
  { v: 'GST', l: 'Clear on fees', note: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service.' },
];

// Real, consented hosts only (data/testimonials.js). Invented quotes removed 2026-12-10.
const TESTIMONIALS = pickTestimonials(['Physiotherapist'], 3);

const OLD_WAY = [
  'Patients call the desk to book',
  'No-shows leave gaps in the day',
  'Fees collected at reception',
  'A paper appointment register',
  'Double-booked slots by hand',
];
const NEW_WAY = [
  'A private booking link, used any time',
  'Gentle reminders cut no-shows',
  'Fees paid upfront, over UPI or card',
  'One calm, calendar-synced view',
  'Conflict-free slots, always accurate',
];

const TRUST_STRIP = [
  { icon: Lock, value: 'Razorpay', label: 'Every payment signature-verified on our servers' },
  { icon: Landmark, value: 'Encrypted', label: 'In transit and at rest, under India’s DPDP Act 2023' },
  { icon: ShieldCheck, value: 'DPDP 2023', label: "Operated under India's data protection law" },
  { icon: BadgePercent, value: '0%', label: 'Meeticulous platform commission on Pro appointments' },
];

const FAQ = [
  { q: 'Is Meeticulous suitable for gynecologists and OB-GYN clinics?', a: 'Yes, for one gynaecologist’s calendar per account. If your clinic has several doctors, each one runs their own account and link for now. Meeticulous manages your services, availability, patient appointments and communication from one place — so your reception runs calmly without constant phone calls. It is a scheduling and payment tool, not a medical-records system.' },
  { q: 'Can patients book appointments online?', a: 'Yes. A patient opens your booking link, chooses a service such as a consultation or antenatal visit, picks a convenient time and confirms — privately, no calls needed.' },
  { q: 'Is patient information kept private?', a: 'Meeticulous stores appointment and contact details for booking only — it is not a medical-records system. Your data is encrypted in transit and at rest, the platform operates under India’s DPDP Act 2023, and you control what a patient provides when booking.' },
  { q: 'Can I offer online consultations?', a: 'Yes. Offer private online consultations with automatic Google Meet links, or mark a service as in-clinic — or both. The patient picks the mode she is comfortable with.' },
  { q: 'Can I collect the consultation fee online?', a: 'Yes. Collect the fee upfront through Razorpay — UPI, cards or netbanking — before the appointment.' },
  { q: 'Can I manage multiple doctors and services?', a: 'Not in parallel yet. Meeticulous is built for one bookable calendar per account: services on one account share a single calendar, so two doctors cannot be booked for the same slot, and bookings are not assigned to a team member. You can create as many services as you need — consultation, antenatal care, fertility, menopause care — each with its own duration, fee and availability. Until team scheduling ships, each doctor can run their own account and booking link.' },
  { q: 'Do we need any technical setup?', a: 'No. Setup takes minutes and needs no technical skills. You add your services and clinic hours, and your booking page is ready to share — your patients need nothing more than the link.' },
  { q: 'Is there a free plan?', a: 'Yes. The Starter plan is free forever — an online booking page, unlimited paid services and bookings, UPI payments, and 24-hour and 1-hour reminders — with a 9% commission per paid appointment. Pro takes appointment commission to 0% and adds WhatsApp automation and growth tools.' },
];


/* ─────────────────────────────  PRIMITIVES  ────────────────────────────── */

const HAIR = 'color-mix(in srgb, var(--ca-ink) 13%, transparent)';
const TINT = 'color-mix(in srgb, var(--ca-primary) 14%, white)';
const PALE = 'color-mix(in srgb, var(--ca-primary) 7%, white)';

/* The cycle ring: a quarter more is filled at each of the four steps. */
function CycleRing({ step, icon: Icon }) {
  return (
    <span className="relative flex h-24 w-24 flex-shrink-0 items-center justify-center" style={{ color: 'var(--ca-primary)' }}>
      <svg aria-hidden="true" viewBox="0 0 96 96" className="absolute inset-0 h-full w-full -rotate-90" fill="none" strokeWidth="7" strokeLinecap="round">
        <circle cx="48" cy="48" r="42" fill="var(--mt-white)" stroke={TINT} />
        <circle cx="48" cy="48" r="42" stroke="currentColor" pathLength="100" strokeDasharray={`${step * 25} 100`} />
      </svg>
      <Icon size={30} aria-hidden="true" className="relative" />
    </span>
  );
}

/* Three weeks of the register: patchy by hand, full with Meeticulous. */
const GAPS = [1, 4, 8, 9, 13, 16, 19];
const CLASHES = [6, 11];
function MonthDots({ calm }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 108 44" className="h-11 w-[108px] flex-shrink-0">
      {Array.from({ length: 21 }, (_, i) => {
        const x = 6 + (i % 7) * 16; const y = 6 + Math.floor(i / 7) * 16;
        if (calm) return <circle key={i} cx={x} cy={y} r="5" fill="var(--ca-primary)" />;
        if (GAPS.includes(i)) return <circle key={i} cx={x} cy={y} r="4" fill="none" stroke={HAIR} strokeWidth="2" />;
        const grey = 'color-mix(in srgb, var(--ca-ink) 42%, white)';
        return CLASHES.includes(i)
          ? <g key={i} fill="none" stroke={grey} strokeWidth="2"><circle cx={x - 2} cy={y} r="4" /><circle cx={x + 2} cy={y} r="4" /></g>
          : <circle key={i} cx={x} cy={y} r="5" fill={grey} />;
      })}
    </svg>
  );
}

function CtaButton({ to, children, variant = 'solid', className = '' }) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition-all hover:no-underline';
  const styles = {
    solid: 'text-white shadow-[0_4px_14px_rgba(4,120,87,0.22)] hover:brightness-110',
    ghost: 'border-2 border-[color:var(--ca-ink)]/12 bg-white text-[color:var(--ca-ink)] hover:border-[color:var(--ca-ink)]/25',
  };
  return (
    <Link to={to} className={`${base} ${styles[variant]} ${className}`} style={variant === 'solid' ? { background: 'var(--ca-primary)' } : undefined}>
      {children}
    </Link>
  );
}

function ImgSlot({ alt, className = '', rounded = 'rounded-[24px]' }) {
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
          className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-3.5 text-left text-[15px] font-semibold text-[color:var(--ca-ink)]"
        >
          {f.q}
          <Plus size={20} aria-hidden="true" className="flex-shrink-0 transition-transform duration-200 motion-reduce:transition-none" style={{ color: 'var(--ca-primary)', transform: isOpen ? 'rotate(45deg)' : 'none' }} />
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
    <div className="space-y-2.5">{FAQ.map((f, i) => renderItem(f, i))}</div>
  );
}

/* ─────────────────────────────  PAGE  ────────────────────────────── */

export default function Gynecologists() {
  useLenis();
  const [yearly, setYearly] = useState(true);

  const canonical = `${SITE_URL}/for/gynecologists`;
  const seo = {
    title: 'Appointment Booking for Gynecologists | Meeticulous',
    description: 'Appointment booking software for gynecologists and OB-GYN clinics in India. Patients book consultations and antenatal visits online. Free to start.',
    keywords: 'appointment booking software for gynecologists, OB-GYN clinic scheduling software india, book gynaecologist appointment online, antenatal appointment booking, women health clinic booking page, gynecology appointment system',
    ogTitle: 'A Calm, Private Way to Book Your Women’s-Health Clinic',
    ogDescription: 'Patients book gynaecology and antenatal visits, pay upfront over UPI and get gentle WhatsApp reminders — privately and automatically. A calm booking page for OB-GYN clinics in India. Free forever, no card required.',
  };

  // One @graph (WebSite · Organization · WebPage · SoftwareApplication · Service ·
  // HowTo · FAQPage · BreadcrumbList), cross-linked by @id. See seo.js. No
  // aggregateRating by design — a profession page has no reviews of its own.
  const jsonLd = professionGraphJsonLd({
    canonical,
    name: seo.title,
    description: seo.description,
    breadcrumbName: 'For Gynecologists & OB-GYNs',
    serviceType: 'Appointment booking software for gynecologists and OB-GYN clinics',
    steps: STEPS,
    faqs: FAQ,
    appOffers: [
      { price: 0, name: `${FREE_PLAN.name} plan` },
      { price: PREMIUM_PLAN.yearly, name: `${PREMIUM_PLAN.name} plan (yearly)` },
    ],
  });

  // Calm emerald + rose. Legacy --ca-* names kept.
  const styleVars = {
    '--ca-primary': '#047857', // emerald-700 — text/links/fills, AA on white (~5:1)
    '--ca-accent': '#065F46',  // emerald-800 — a deeper shade of the primary (was rose, too close to the brand maroon)
    '--ca-ink': '#14342A',     // deep green-slate text
    '--ca-cream': '#F0FDF4',   // green-50 section bg
    '--ca-grey': '#F3F7F4',    // light section bg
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
        themeColor="#047857"
        ogTitle={seo.ogTitle}
        ogDescription={seo.ogDescription}
        image={ogCard('for-gynecologists')}
        jsonLd={jsonLd}
      />

      {/* ═══════════════ 2 · HERO (photo-led — mirrors ProfessionLandingV2) ═══════════════ */}
      {/* Desktop: the full clinic scene bleeds behind the whole hero (no wash over it);
          the copy sits in the image's own white left area, left-aligned in a page gutter,
          and the section fills one fold. Mobile: copy in a white block, then an image
          strip below — the same split the language-teachers V2 hero uses. */}
      <section id="top" className="relative nav-bleed bg-white lg:flex lg:flex-col lg:min-h-[calc(100svh_-_var(--public-nav-h))]">
        <div className="relative lg:flex lg:flex-1 lg:flex-col">
          {/* Desktop full-bleed scene — anchored bottom so the scene reads; left stays white */}
          <img
            src="/images/hero/gynaec-hero-wide.webp"
            alt="A gynaecologist talking with a patient in a calm, private clinic"
            fetchpriority="high"
            className="pointer-events-none absolute inset-0 z-0 hidden h-full w-full object-cover object-[72%_bottom] lg:block"
          />
          <div className="relative z-10 flex items-center px-5 sm:px-8 lg:flex-1 lg:py-16 lg:pl-[max(2rem,calc((100vw-80rem)/2))] lg:pr-8">
            <div className="w-full py-14 text-center sm:py-16 lg:max-w-[40rem] lg:py-0 lg:text-left">
              <Reveal as="h1" instant className="font-heading text-[clamp(1.5rem,3.6vw,2.5rem)] font-extrabold leading-[1.1] tracking-[-0.02em] text-[color:var(--ca-ink)]">
                Appointment booking software for{' '}
                <span style={{ color: 'var(--ca-primary)' }}>gynecologists</span> and women's health clinics. Patients book in private.
              </Reveal>
              <Reveal as="p" instant delay={0.05} className="mx-auto mt-5 max-w-md text-base leading-relaxed text-slate-700 sm:text-lg lg:mx-0">
                Meeticulous is appointment booking software for gynecologists — patients book consultations and antenatal visits privately, pay upfront, and get gentle reminders, with discretion built in.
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
          {/* Mobile — image strip below the copy */}

        </div>
      </section>

      {/* ═══════════════ 3 · SERVICES (one divided panel) ═══════════════ */}
      <section id="usecases" className="px-5 py-14 sm:px-8 lg:py-16">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Appointment booking software for gynecologists, <span style={{ color: 'var(--ca-primary)' }}>built around how you work.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-4 text-base text-slate-600">
              From consultations to antenatal care, fertility and menopause support — patients book any service privately.
            </Reveal>
          </div>
          <Reveal delay={0.08} className="mt-8 grid gap-0.5 overflow-hidden rounded-xl sm:grid-cols-2 lg:auto-rows-fr lg:grid-cols-3">
            {SERVICES.map((s) => (
              <Link key={s.label} to={START} aria-label={`${s.label} — create your page`} className="flex items-start gap-4 bg-[color:color-mix(in_srgb,var(--ca-primary)_7%,white)] p-5 text-[color:var(--ca-ink)] transition-colors duration-200 hover:bg-[color:color-mix(in_srgb,var(--ca-primary)_14%,white)] hover:no-underline focus-visible:!shadow-none focus-visible:![outline-offset:-4px] sm:p-6">
                <span aria-hidden="true" className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-white" style={{ color: 'var(--ca-primary)' }}><s.icon size={26} /></span>
                <span><span className="block font-heading text-[16px] font-bold leading-snug">{s.label}</span><span className="mt-1 block text-[14px] leading-relaxed text-neutral-600">{s.desc}</span></span>
              </Link>
            ))}
          </Reveal>
          <Reveal delay={0.1} className="mt-8 text-center">
            <CtaButton to={START}>Create your page <ArrowRight size={15} /></CtaButton>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 4 · HOW IT WORKS (the cycle ring fills) ═══════════════ */}
      <section id="how" className="px-5 py-14 sm:px-8 lg:py-16" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Gentle to set up, <span style={{ color: 'var(--ca-primary)' }}>gentle to book.</span>
            </Reveal>
          </div>
          <ol className="mt-9 grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6" style={{ listStyle: 'none', marginBottom: 0, paddingLeft: 0 }}>
            {STEPS.map((s, i) => (
              <Reveal as="li" key={s.title} delay={i * 0.08} className="flex flex-col items-center text-center">
                <CycleRing step={i + 1} icon={s.icon} />
                <h3 className="font-heading text-[17px] font-bold text-[color:var(--ca-ink)]" style={{ margin: '16px 0 0' }}>{i + 1}. {s.title}</h3>
                <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-neutral-600">{s.desc}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ═══════════════ 5 · INTEGRATIONS (plain cards) ═══════════════ */}
      <section id="features" className="px-5 py-14 sm:px-8 lg:py-16">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Works with the tools your clinic <span style={{ color: 'var(--ca-primary)' }}>already uses.</span>
            </Reveal>
          </div>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TOOLS.map((t, i) => (
              <Reveal key={t.name} delay={(i % 3) * 0.05} className="h-full">
                <div className="flex h-full items-center gap-3.5 rounded-xl border-2 bg-white px-4 py-3.5" style={{ borderColor: HAIR }}>
                  <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full" style={{ background: PALE }}>
                    {t.logo ? <img src={t.logo} alt="" loading="lazy" className="h-6 w-6 object-contain" /> : <ToolLogo name={t.icon} size={24} className="h-6 w-6" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold leading-tight text-[color:var(--ca-ink)]">{t.name}</span>
                    <span className="mt-0.5 block text-[12.5px] leading-snug text-neutral-600">{t.sub}</span>
                  </span>
                </div>
              </Reveal>
            ))}
          </div>
          <Reveal delay={0.1} className="mt-7 text-center">
            <Link to="/appointment-booking-software" className="inline-flex items-center gap-2 text-sm font-semibold hover:no-underline" style={{ color: 'var(--ca-primary)' }}>
              Explore All Features <ArrowRight size={16} />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 6 · IMPACT (one panel, four figures) ═══════════════ */}
      <section className="px-5 pb-14 sm:px-8 lg:pb-16">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              A calmer clinic, <span style={{ color: 'var(--ca-primary)' }}>by the numbers.</span>
            </Reveal>
          </div>
          <Reveal delay={0.06} className="mt-8 grid gap-0.5 overflow-hidden rounded-xl sm:grid-cols-2 lg:grid-cols-4">
            {METRICS.map((m) => (
              <div key={m.l} className="p-6" style={{ background: PALE }}>
                <div className="font-heading text-4xl font-extrabold leading-none tracking-tight" style={{ color: 'var(--ca-primary)' }}>{m.v}</div>
                <div className="mt-3 font-heading text-[15px] font-bold text-[color:var(--ca-ink)]">{m.l}</div>
                <p className="mt-1 text-[13px] leading-relaxed text-neutral-600">{m.note}</p>
              </div>
            ))}
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 7 · TESTIMONIALS (equal soft cards) ═══════════════ */}
      <section className="px-5 py-14 sm:px-8 lg:py-16" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Hosts who made booking <span style={{ color: 'var(--ca-primary)' }}>feel considerate.</span>
            </Reveal>
          </div>
          <div className="mt-8 grid gap-4 lg:grid-cols-3">
            {TESTIMONIALS.map((t, i) => (
              <Reveal key={t.name} delay={(i % 3) * 0.06} className="h-full">
                <figure className="flex h-full flex-col rounded-xl bg-white p-6">
                  <blockquote className="flex-1 text-[15.5px] font-medium leading-relaxed text-[color:var(--ca-ink)]">&ldquo;{t.quote}&rdquo;</blockquote>
                  <figcaption className="mt-5 flex items-center gap-3">
                    <span aria-hidden="true" className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full font-heading text-[15px] font-bold" style={{ background: TINT, color: 'var(--ca-primary)' }}>{t.name.replace(/^(Ar|Dr)\. /, '').charAt(0)}</span>
                    <span><span className="block text-[14px] font-bold text-[color:var(--ca-ink)]">{t.name}</span><span className="block text-[12.5px] text-neutral-600">{t.role} · {t.company}</span></span>
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════ 8 · DIFFERENCE (soft checklist columns) ═══════════════ */}
      <section className="px-5 py-14 sm:px-8 lg:py-16">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              From a busy desk to <span style={{ color: 'var(--ca-primary)' }}>a calm one.</span>
            </Reveal>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <Reveal className="rounded-xl border-2 border-transparent bg-[color:var(--ca-grey)] p-6">
              <div className="flex items-center justify-between gap-4">
                <h3 className="font-heading text-[19px] font-bold text-neutral-600" style={{ margin: 0 }}>The manual way</h3>
                <MonthDots />
              </div>
              <ul className="mt-5 flex flex-col gap-2.5">
                {OLD_WAY.map((t) => (
                  <li key={t} className="flex items-start gap-3 text-sm text-slate-600">
                    <X size={16} className="mt-0.5 shrink-0 text-slate-600" /> <span>{t}</span>
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={0.08} className="rounded-xl border-2 p-6" style={{ borderColor: 'var(--ca-primary)', background: 'var(--ca-cream)' }}>
              <div className="flex items-center justify-between gap-4">
                <h3 className="font-heading text-[19px] font-bold" style={{ margin: 0, color: 'var(--ca-primary)' }}>With Meeticulous</h3>
                <MonthDots calm />
              </div>
              <ul className="mt-5 flex flex-col gap-2.5">
                {NEW_WAY.map((t) => (
                  <li key={t} className="flex items-start gap-3 text-sm font-medium text-[color:var(--ca-ink)]">
                    <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-primary)' }} /> <span>{t}</span>
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ═══════════════ 10 · PRICING (soft two-card) ═══════════════ */}
      <section id="pricing" className="px-5 py-14 sm:px-8 lg:py-16" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Start free. <span style={{ color: 'var(--ca-primary)' }}>Grow gently.</span>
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
          <div className="mx-auto mt-7 grid max-w-3xl gap-4 sm:auto-rows-fr sm:grid-cols-2">
            <Reveal>
              <div className="flex h-full flex-col rounded-xl border-2 border-transparent bg-white p-6">
                <div className="font-heading text-lg font-bold">{FREE_PLAN.name}</div>
                <p className="mt-1 text-sm text-slate-600">Everything you need to get booked.</p>
                <div className="mt-4 flex items-end gap-1">
                  <span className="pb-1.5 text-2xl font-bold">₹</span>
                  <span className="font-heading text-5xl font-extrabold tracking-tight">0</span>
                  <span className="pb-2 text-sm text-slate-600">/month</span>
                </div>
                <p className="mt-1.5 text-xs font-semibold text-slate-600">Free forever · 9% per booking</p>
                <ul className="mt-5 flex flex-col gap-2.5 flex-1">
                  {FREE_PLAN.features.slice(0, 5).map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-slate-600">
                      <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-primary)' }} /> <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <CtaButton to={START} variant="ghost" className="mt-6 w-full">Start on the Free Plan</CtaButton>
              </div>
            </Reveal>
            <Reveal delay={0.08}>
              <div className="flex h-full flex-col rounded-xl border-2 border-transparent bg-white p-6" style={{ borderColor: 'var(--ca-primary)' }}>
                <div className="flex items-center gap-2">
                  <div className="font-heading text-lg font-bold">{PREMIUM_PLAN.name}</div>
                  <span className="rounded-full px-2 py-0.5 text-[12px] font-bold text-white" style={{ background: 'var(--ca-accent)' }}>Recommended</span>
                </div>
                <p className="mt-1 text-sm text-slate-600">0% Meeticulous platform commission on Pro appointments. Automate the rest.</p>
                <div className="mt-4 flex items-end gap-1">
                  <span className="pb-1.5 text-2xl font-bold" style={{ color: 'var(--ca-primary)' }}>₹</span>
                  <span className="font-heading text-5xl font-extrabold tracking-tight" style={{ color: 'var(--ca-primary)' }}>{yearly ? PREMIUM_YEARLY_PER_MONTH : PREMIUM_PLAN.monthly}</span>
                  <span className="pb-2 text-sm text-slate-600">/month</span>
                  {yearly && <span className="pb-2 ml-1 text-sm text-slate-600 line-through">₹{PREMIUM_PLAN.monthly}</span>}
                </div>
                <p className="mt-1.5 text-xs font-semibold text-slate-600">{yearly ? `Billed ₹${PREMIUM_PLAN.yearly.toLocaleString('en-IN')}/year · GST included` : 'Billed monthly · GST included'}</p>
                <ul className="mt-5 flex flex-col gap-2.5 flex-1">
                  <li className="flex items-start gap-2.5 text-sm font-semibold text-[color:var(--ca-ink)]">
                    <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-primary)' }} /> <span>Everything in Starter</span>
                  </li>
                  {PREMIUM_PLAN.features.slice(0, 4).map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-slate-600">
                      <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-primary)' }} /> <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <CtaButton to={START_PRO} className="mt-6 w-full">Go Pro</CtaButton>
              </div>
            </Reveal>
          </div>
          <Reveal delay={0.12} className="mt-8 text-center">
            <p className="mb-2 text-sm text-muted">{FEES_LINE}</p>
            <Link to="/pricing" className="text-sm font-semibold text-slate-600 underline-offset-4 hover:text-[color:var(--ca-ink)] hover:underline">
              Compare every feature on the full pricing page
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 11 · ABOUT (promise editorial + blob image) ═══════════════ */}
      <section className="px-5 py-14 sm:px-8 lg:py-16">
        <div className="mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-2 lg:gap-14">
          <Reveal className="relative order-2 mx-auto w-full max-w-xl lg:order-1 lg:mx-0 lg:max-w-none">
            <img src="/images/ca-about.png" alt="Meeticulous mascots with a laptop, booking calendar and checklist" loading="lazy" width={588} height={425} className="mx-auto h-auto w-full max-w-xl object-contain" />
          </Reveal>
          <div className="order-1 text-center lg:order-2 lg:text-left">
            <Reveal as="h2" delay={0.04} className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Care that feels <span style={{ color: 'var(--ca-primary)' }}>considered — from the first click.</span>
            </Reveal>
            <Reveal as="p" delay={0.08} className="mt-5 text-base leading-relaxed text-slate-600">
              Meeticulous turns a ringing phone, a paper register and payments at the desk into one calm, private booking platform — so your patients feel looked after before they even arrive, and your reception stays quiet.
            </Reveal>
            <Reveal delay={0.12} className="mt-6 grid gap-x-6 gap-y-4 text-left sm:grid-cols-2">
              {TRUST_STRIP.map((it) => (
                <div key={it.value} className="flex items-start gap-3">
                  <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-white" style={{ background: 'var(--ca-primary)' }}>
                    <it.icon size={16} />
                  </span>
                  <div className="min-w-0">
                    <div className="font-heading text-sm font-bold text-[color:var(--ca-ink)]">{it.value}</div>
                    <p className="mt-0.5 text-xs leading-snug text-slate-600">{it.label}</p>
                  </div>
                </div>
              ))}
            </Reveal>
            <Reveal delay={0.16} className="mt-6">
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

      <section id="faq" className="px-5 py-14 sm:px-8 lg:py-16" style={{ background: 'var(--ca-cream)' }}>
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
