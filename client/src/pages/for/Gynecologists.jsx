// /for/gynecologists — bespoke, conversion-focused landing page for gynecologists
// & OB-GYN clinics in India. (Design brief #13.)
//
// STANDALONE page (not the data-driven ProfessionLanding template). Bespoke route
// PRECEDES /for/:profession in App.jsx. Keep in sync: App.jsx, prerender.mjs,
// sitemapService.js, Navbar "Who it's for" menu.
//
// Section ORDER follows CharteredAccountants; each section is its OWN design in a
// calm, caring EMERALD + rose system (women's health = private + reassuring) —
// distinct from the blue/cyan medical pages, physio (lime) and consultants
// (charcoal). The calm garden: leaf-shaped services with pressed-flower drawings ·
// seed to bloom in four steps · tools as leaves on a branch · figures at the heart
// of open flowers · folded letters · a wilting stem against a healthy one ·
// seed-packet pricing · a bud that opens per FAQ. (Yoga owns the lotus and mats.)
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
  Baby, Flower2, ShieldCheck, Stethoscope, Activity, Video,
  BadgePercent, Lock, Sparkles, 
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

const SERVICES = [
  { icon: Stethoscope, label: 'Gynaecology Consultation', desc: 'Routine and specialist women’s-health visits.' },
  { icon: Baby, label: 'Pregnancy & Antenatal Care', desc: 'Antenatal check-ups and pregnancy consultations.' },
  { icon: Sparkles, label: 'Fertility Consultation', desc: 'Fertility and family-planning appointments.' },
  { icon: Activity, label: 'Menstrual & Hormonal Health', desc: 'PCOS, hormonal and cycle-related care.' },
  { icon: Flower2, label: 'Menopause Care', desc: 'Support and consultations through menopause.' },
  { icon: Video, label: 'Online Consultation', desc: 'Private video consultations from home.' },
];

const STEPS = [
  { title: 'Set up your consultations', desc: 'Add your services, fees and clinic hours in minutes.' },
  { title: 'Share your booking link', desc: 'Put it on Google, your website or WhatsApp — one link.' },
  { title: 'Patients book & pay', desc: 'A patient picks a service and a time, and pays upfront — privately.' },
  { title: 'Everyone gets reminded', desc: 'Gentle confirmations and reminders before every visit.' },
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
const LEAF = 'color-mix(in srgb, var(--ca-primary) 48%, white)';

/* Pressed-flower drawings, one per service. `S` is a stem, the rest are fills. */
const SPRIGS = [
  <><path d="M32 60V22" /><path d="M32 40C20 40 14 32 14 24c12 0 18 6 18 16ZM32 48c12 0 18-8 18-16-12 0-18 6-18 16ZM32 24c-8-4-10-12-6-19 9 3 11 11 6 19Z" fill={LEAF} /></>, // sprig
  <><path d="M32 60V34" /><path d="M18 12q0 24 14 24t14-24l-8 8-6-12-6 12Z" fill={LEAF} /><path d="M32 54c10 0 15-6 15-13-10 0-15 5-15 13Z" fill={LEAF} /></>, // tulip
  <><path d="M32 60V30" /><path d="M32 30C22 30 16 22 18 12c10 0 15 8 14 18ZM32 30c10 0 16-8 14-18-10 0-15 8-14 18Z" fill={LEAF} /></>, // seedling
  <><path d="M14 58Q34 48 48 10" /><path d="M22 53c-9-4-11-12-8-18 8 3 11 10 8 18ZM32 44c-8-6-9-14-5-20 8 5 9 13 5 20ZM40 32c-6-6-6-14-1-19 6 5 6 13 1 19ZM30 46c5-7 13-8 19-5-4 7-12 9-19 5ZM39 34c4-6 11-8 17-5-3 6-10 8-17 5Z" fill={LEAF} /></>, // fern
  <><path d="M32 60V34M32 52c-8 0-12-5-12-10" /><g fill={LEAF}>{[0, 60, 120, 180, 240, 300].map((a) => <ellipse key={a} cx="32" cy="12" rx="5.5" ry="9" transform={`rotate(${a} 32 23)`} />)}</g><circle cx="32" cy="23" r="5" fill="var(--ca-accent)" stroke="none" /></>, // daisy
  <><path d="M22 60C18 34 24 12 42 12" /><path d="M20 46c-9 0-13-6-13-12 9 0 13 5 13 12Z" fill={LEAF} /><path d="M42 12c-10 3-13 13-13 23l5-3 4 4 4-4 4 4 4-4 5 3c0-10-3-20-13-23Z" fill={LEAF} /><path d="M42 36v6" /></>, // bellflower
];
function Sprig({ i, className = 'h-20 w-20' }) {
  return <svg aria-hidden="true" viewBox="0 0 64 64" className={`flex-shrink-0 ${className}`} fill="none" stroke="var(--ca-primary)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">{SPRIGS[i % SPRIGS.length]}</svg>;
}

/* Seed, sprout, bud, bloom: each stage stands taller on the same soil line. */
const STAGES = [
  <path key="s" d="M60 168c-9 0-14-6-14-13 0-9 8-15 14-19 6 4 14 10 14 19 0 7-5 13-14 13Z" fill={LEAF} />,
  <g key="p"><path d="M60 168v-46" /><path d="M60 126c-16 0-24-10-24-20 16 0 24 8 24 20ZM60 126c16 0 24-10 24-20-16 0-24 8-24 20Z" fill={LEAF} /></g>,
  <g key="b"><path d="M60 168V74" /><path d="M60 140c-16 0-24-9-24-19 16 0 24 8 24 19ZM60 118c16 0 24-9 24-19-16 0-24 8-24 19Z" fill={LEAF} /><path d="M60 78c-13-8-14-26 0-40 14 14 13 32 0 40Z" fill="var(--ca-primary)" /></g>,
  <g key="f"><path d="M60 168V52" /><path d="M60 146c-16 0-24-9-24-19 16 0 24 8 24 19ZM60 120c16 0 24-9 24-19-16 0-24 8-24 19Z" fill={LEAF} /><g fill={LEAF}>{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <ellipse key={a} cx="60" cy="16" rx="9" ry="15" transform={`rotate(${a} 60 38)`} />)}</g><circle cx="60" cy="38" r="10" fill="var(--ca-accent)" stroke="none" /></g>,
];

/* A bud that opens into a flower. */
function Bloom({ open }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="h-10 w-10 flex-shrink-0" stroke="var(--ca-primary)" strokeWidth="2" strokeLinejoin="round">
      {(open ? [0, 60, 120, 180, 240, 300] : [-16, 16, 0]).map((a) => <ellipse key={a} cx="24" cy={open ? 12 : 19} rx={open ? 6.5 : 7} ry={open ? 10 : 15} fill={open ? LEAF : TINT} transform={`rotate(${a} 24 ${open ? 24 : 36})`} />)}
      {open && <circle cx="24" cy="24" r="6" fill="var(--ca-accent)" stroke="none" />}
    </svg>
  );
}

/* Crimped edge of a seed packet. */
const CRIMP = `polygon(${Array.from({ length: 41 }, (_, i) => `${i * 2.5}% ${i % 2 ? '0' : '100%'}`).join(',')})`;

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
          className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-semibold text-[color:var(--ca-ink)]"
        >
          {f.q}
          <Bloom open={isOpen} />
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

  const tints = ['#ECFDF5', '#DDF7EA', '#ECFDF5', '#DDF7EA']; // two soft shades of the primary

  return (
    <div className="for-theme overflow-x-clip bg-white text-[color:var(--ca-ink)]" style={styleVars}>
      <style>{`
        .gyn-leaf{background:color-mix(in srgb, var(--ca-primary) 7%, white);border-radius:88px 20px 88px 20px;}
        .gyn-leaf:hover{background:color-mix(in srgb, var(--ca-primary) 14%, white);}
        .gyn-leaf-r{border-radius:16px 48px 16px 48px;}
        @media (min-width:768px){.md\\:gyn-leaf-l{border-radius:48px 16px 48px 16px;}}
      `}</style>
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

      {/* ═══════════════ 3 · SERVICES (soft rounded cards) ═══════════════ */}
      <section id="usecases" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Appointment booking software for gynecologists, <span style={{ color: 'var(--ca-primary)' }}>built around how you work.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-4 text-base text-slate-600">
              From consultations to antenatal care, fertility and menopause support — patients book any service privately.
            </Reveal>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {SERVICES.map((s, i) => (
              <Reveal key={s.label} delay={(i % 3) * 0.05} className="h-full">
                <Link to={START} aria-label={`${s.label} — create your page`} className="gyn-leaf flex h-full flex-col items-center px-8 pb-9 pt-7 text-center text-[color:var(--ca-ink)] transition-colors duration-200 hover:no-underline">
                  <Sprig i={i} />
                  <span className="mt-3 block font-heading text-[16px] font-bold">{s.label}</span>
                  <span className="mt-1.5 block text-[13.5px] leading-relaxed text-slate-600">{s.desc}</span>
                </Link>
              </Reveal>
            ))}
          </div>
          <Reveal delay={0.1} className="mt-12 text-center">
            <CtaButton to={START}>Create your page <ArrowRight size={15} /></CtaButton>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 4 · HOW IT WORKS (zig-zag timeline) ═══════════════ */}
      <section id="how" className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Gentle to set up, <span style={{ color: 'var(--ca-primary)' }}>gentle to book.</span>
            </Reveal>
          </div>
          <ol className="relative mt-10 grid gap-9 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6" style={{ listStyle: 'none', marginBottom: 0, paddingLeft: 0 }}>
            {/* soil */}
            <span aria-hidden="true" className="absolute inset-x-0 top-[168px] hidden h-2 rounded-full lg:block" style={{ background: LEAF }} />
            {STEPS.map((s, i) => (
              <Reveal as="li" key={s.title} delay={i * 0.08} className="relative flex flex-col items-center text-center">
                <svg aria-hidden="true" viewBox="0 0 120 170" className={`w-[120px] lg:h-[170px] ${['h-[70px]', 'h-[90px]', 'h-[150px]', 'h-[170px]'][i]}`} preserveAspectRatio="xMidYMax slice" fill="none" stroke="var(--ca-primary)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">{STAGES[i]}</svg>
                <span aria-hidden="true" className="h-2 w-28 rounded-full lg:hidden" style={{ background: LEAF }} />
                <h3 className="mt-6 font-heading text-[17px] font-bold text-[color:var(--ca-ink)]">{i + 1}. {s.title}</h3>
                <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-slate-600">{s.desc}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ═══════════════ 5 · INTEGRATIONS (contained soft panel) ═══════════════ */}
      <section id="features" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-4xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Works with the tools your clinic <span style={{ color: 'var(--ca-primary)' }}>already uses.</span>
            </Reveal>
          </div>
          {/* tools as leaves on one branch */}
          <div className="relative mt-12">
            <span aria-hidden="true" className="absolute bottom-0 left-3 top-0 w-1.5 rounded-full md:left-1/2 md:-translate-x-1/2" style={{ background: 'var(--ca-primary)' }} />
            <div className="grid gap-5 md:grid-cols-2 md:gap-x-20">
              {TOOLS.map((t, i) => (
                <Reveal key={t.name} delay={(i % 2) * 0.05} className={`relative pl-12 md:pl-0 ${i % 2 ? 'md:translate-y-7' : ''}`}>
                  <span aria-hidden="true" className={`absolute left-3 top-1/2 h-1.5 w-10 rounded-full md:w-10 ${i % 2 ? 'md:-left-10' : 'md:-right-10 md:left-auto'}`} style={{ background: 'var(--ca-primary)' }} />
                  <div className={`relative flex items-center gap-4 px-7 py-5 ${i % 2 ? 'gyn-leaf-r' : 'gyn-leaf-r md:gyn-leaf-l'}`} style={{ background: i % 2 ? TINT : PALE }}>
                    <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-white">
                      {t.logo ? <img src={t.logo} alt={t.name} loading="lazy" className="h-6 w-6 object-contain" /> : <ToolLogo name={t.icon} size={24} className="h-6 w-6" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold leading-tight text-[color:var(--ca-ink)]">{t.name}</span>
                      <span className="mt-0.5 block text-[12.5px] leading-snug text-slate-600">{t.sub}</span>
                    </span>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
          <Reveal delay={0.1} className="mt-10 text-center md:mt-20">
            <Link to="/appointment-booking-software" className="inline-flex items-center gap-2 text-sm font-semibold hover:no-underline" style={{ color: 'var(--ca-primary)' }}>
              Explore All Features <ArrowRight size={16} />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 6 · IMPACT (pastel-tint stat grid) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              A calmer clinic, <span style={{ color: 'var(--ca-primary)' }}>by the numbers.</span>
            </Reveal>
          </div>
          <div className="mt-12 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {METRICS.map((m, i) => (
              <Reveal key={m.l} delay={(i % 4) * 0.06} className="text-center">
                <div className="relative mx-auto h-[190px] w-[190px]">
                  <svg aria-hidden="true" viewBox="0 0 190 190" className="absolute inset-0 h-full w-full" stroke={LEAF} strokeWidth="2">
                    {[0, 45, 90, 135, 180, 225, 270, 315].map((a, n) => <ellipse key={a} cx="95" cy="37" rx="25" ry="35" fill={n % 2 ? tints[1] : TINT} transform={`rotate(${a} 95 95)`} />)}
                    <circle cx="95" cy="95" r="46" fill="#fff" stroke="var(--ca-primary)" strokeWidth="3" />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center font-heading text-[27px] font-extrabold tracking-tight" style={{ color: 'var(--ca-primary)' }}>{m.v}</span>
                </div>
                <div className="mt-4 font-heading text-[15px] font-bold text-[color:var(--ca-ink)]">{m.l}</div>
                <p className="mx-auto mt-1.5 max-w-[16rem] text-[13px] leading-relaxed text-slate-600">{m.note}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════ 7 · TESTIMONIALS (equal soft cards) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Hosts who made booking <span style={{ color: 'var(--ca-primary)' }}>feel considerate.</span>
            </Reveal>
          </div>
          <div className="mt-14 grid gap-x-6 gap-y-12 lg:grid-cols-3">
            {TESTIMONIALS.map((t, i) => (
              <Reveal key={t.name} delay={(i % 3) * 0.06} className="h-full">
                {/* a letter folded in three, sealed with a flower */}
                <figure className="relative flex h-full flex-col rounded-lg border-2 bg-white" style={{ borderColor: HAIR }}>
                  <span className="absolute left-1/2 top-0 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-4 border-[color:var(--ca-cream)] bg-white"><Bloom open /></span>
                  <span aria-hidden="true" className="block h-14 rounded-t-lg border-b-2 border-dashed" style={{ borderColor: HAIR, background: PALE }} />
                  <blockquote className="flex-1 px-7 py-6 text-center text-[15.5px] font-medium leading-relaxed text-[color:var(--ca-ink)]">&ldquo;{t.quote}&rdquo;</blockquote>
                  <figcaption className="rounded-b-lg border-t-2 border-dashed px-6 py-4 text-center" style={{ borderColor: HAIR, background: PALE }}><div className="text-[14px] font-bold text-[color:var(--ca-ink)]">{t.name}</div><div className="text-[12.5px] text-slate-600">{t.role} · {t.company}</div></figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════ 8 · DIFFERENCE (soft checklist columns) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              From a busy desk to <span style={{ color: 'var(--ca-primary)' }}>a calm one.</span>
            </Reveal>
          </div>
          <div className="mt-12 grid gap-5 md:grid-cols-2">
            <Reveal className="rounded-3xl bg-[color:var(--ca-grey)] p-7 sm:p-8">
              {/* a wilting stem */}
              <svg aria-hidden="true" viewBox="0 0 120 100" className="h-28 w-32" fill="none" stroke="rgba(0,0,0,0.38)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M44 96C40 60 44 26 66 20q18-4 22 16" /><path d="M42 66c-14 4-20 14-18 24 12-2 18-12 18-24ZM43 48c12 6 16 16 12 26-10-4-14-14-12-26Z" fill="rgba(0,0,0,0.12)" /><g fill="rgba(0,0,0,0.12)"><path d="M88 36c-12 4-16 14-12 24 10-4 14-14 12-24ZM88 36c12 4 16 14 12 24-10-4-14-14-12-24ZM88 36c-5 10-5 20 0 28 5-8 5-18 0-28Z" /></g></svg>
              <h3 className="mt-4 font-heading text-[19px] font-bold text-slate-600">The manual way</h3>
              <ul className="mt-5 flex flex-col gap-3.5">
                {OLD_WAY.map((t) => (
                  <li key={t} className="flex items-start gap-3 text-sm text-slate-600">
                    <X size={16} className="mt-0.5 shrink-0 text-slate-600" /> <span>{t}</span>
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={0.08} className="rounded-3xl border-2 p-7 sm:p-8" style={{ borderColor: 'var(--ca-primary)', background: 'var(--ca-cream)' }}>
              {/* a healthy one */}
              <svg aria-hidden="true" viewBox="0 0 120 170" className="h-28 w-20" fill="none" stroke="var(--ca-primary)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">{STAGES[3]}</svg>
              <h3 className="mt-4 font-heading text-[19px] font-bold" style={{ color: 'var(--ca-primary)' }}>With Meeticulous</h3>
              <ul className="mt-5 flex flex-col gap-3.5">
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
      <section id="pricing" className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-cream)' }}>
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
          <div className="mx-auto mt-14 grid auto-rows-fr max-w-3xl gap-x-6 gap-y-10 sm:grid-cols-2">
            <Reveal>
              <div className="relative flex h-full min-h-[32rem] flex-col rounded-b-lg bg-white p-7 pt-0">
                <span aria-hidden="true" className="absolute inset-x-0 -top-3 h-3" style={{ background: TINT, clipPath: CRIMP }} />
                <span aria-hidden="true" className="-mx-7 mb-6 flex h-28 items-center justify-center" style={{ background: TINT }}><Sprig i={2} className="h-20 w-20" /></span>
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
            <Reveal delay={0.08}>
              <div className="relative flex h-full min-h-[32rem] flex-col rounded-b-lg bg-white p-7 pt-0" style={{ boxShadow: 'inset 0 0 0 2px var(--ca-primary)' }}>
                <span aria-hidden="true" className="absolute inset-x-0 -top-3 h-3" style={{ background: 'var(--ca-primary)', clipPath: CRIMP }} />
                <span aria-hidden="true" className="-mx-7 mb-6 flex h-28 items-center justify-center" style={{ background: LEAF }}><Sprig i={4} className="h-20 w-20" /></span>
                <div className="flex items-center gap-2">
                  <div className="font-heading text-lg font-bold">{PREMIUM_PLAN.name}</div>
                  <span className="rounded-full px-2 py-0.5 text-[12px] font-bold text-white" style={{ background: 'var(--ca-accent)' }}>Recommended</span>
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
          <Reveal delay={0.12} className="mt-8 text-center">
            <p className="mb-2 text-sm text-muted">{FEES_LINE}</p>
            <Link to="/pricing" className="text-sm font-semibold text-slate-600 underline-offset-4 hover:text-[color:var(--ca-ink)] hover:underline">
              Compare every feature on the full pricing page
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 11 · ABOUT (promise editorial + blob image) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-16">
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
            <Reveal delay={0.12} className="mt-8 grid gap-x-6 gap-y-5 text-left sm:grid-cols-2">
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

      <section id="faq" className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-cream)' }}>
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
