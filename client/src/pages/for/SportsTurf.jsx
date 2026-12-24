// Below the hero — Match night: services on team shirts · steps as passes up the pitch · flip-panel scoreboard · player-card testimonials · red card against green · match-ticket pricing.
// (Where the older notes below differ, this line wins.)
//
// /for/sports-turf — bespoke, conversion-focused landing page for turf &
// sports-arena owners in India (box cricket, football turf, badminton /
// pickleball courts, coaching grounds).
//
// STANDALONE page (not the data-driven ProfessionLanding template) — same
// 14-section structure as its sibling /for/chartered-accountants, re-skinned to a
// "floodlit night" sporty look (dark stadium hero, turf-green + electric-lime
// accents, pitch-line textures). Reuses shared infra: Seo, Reveal, useLenis, real
// plan data, /become-a-host funnel, prerender + Solutions hub.
//
// HONESTY (verified against product code — see agent audit):
//   - Positioned for a SINGLE bookable ground/court per account. The double-book
//     guard is keyed on host_id, so parallel multi-court is NOT supported — the
//     page never claims it; two FAQ items state the multi-court + peak-pricing
//     limits plainly. Deposits/partial advance are NOT built → we say "full fee
//     upfront", never "pay X% to hold".
//   - Hourly slot booking, flat per-service price, full online payment, WhatsApp
//     reminders and 0% on Pro are all real.
//   - Trust strip maps to real behaviour (Razorpay signature verify, encrypted prod
//     DB, DPDP Privacy policy, 0% on Pro). Testimonials are real hosts.
//
// The legacy --ca-* CSS var names are kept (cosmetic) so shared classNames stay
// valid; only their values are retuned to the floodlit palette.
//
// New URL — keep in sync: App.jsx route (before /for/:profession), prerender.mjs
// list, and Solutions.jsx CATEGORIES.

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight, Check, X, Star,
  CalendarCheck, LayoutDashboard, MessageCircle,
  Wallet, BellRing,
  Users, Clock3, Landmark,
  FileText, Target, Flag, Trophy, Dumbbell, GraduationCap,
  BadgePercent, Lock, Zap, Share2, IndianRupee,
} from 'lucide-react';
import Reveal from '../../components/home/Reveal';
import {  } from 'lucide-react';
import IconArt from '../../components/common/IconArt';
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
import { ServiceCards, StepScene, ComparePair, Person } from './handParts';
import { FEES_LINE } from './planFacts';

const START = '/become-a-host';      // real host signup funnel
const START_PRO = '/become-a-host?plan=premium'; // Go Pro carries plan intent (B9)

/* ─────────────────────────────  CONTENT  ────────────────────────────── */

const HERO_TRUST = ['No credit card required', 'Setup in minutes', 'Built for Indian venues'];


const USE_CASES = [
  { icon: Target, label: 'Box Cricket', desc: 'Hourly box-cricket and nets slots.' },
  { icon: Flag, label: 'Football Turf', desc: '5-a-side and 7-a-side ground.' },
  { icon: Zap, label: 'Badminton Court', desc: 'Peak-evening court bookings.' },
  { icon: Star, label: 'Pickleball Court', desc: 'The fastest-growing court sport.' },
  { icon: Dumbbell, label: 'Coaching Sessions', desc: 'One-on-one or squad coaching.' },
  { icon: Users, label: 'Group & Corporate', desc: 'Team outings and office events.' },
  { icon: Trophy, label: 'Tournaments', desc: 'Match-day slot bookings.' },
  { icon: GraduationCap, label: 'Skills Clinics', desc: 'Skill sessions, one booking per slot.' },
];

const STEPS = [
  { title: 'List your ground & slots', icon: LayoutDashboard, desc: 'Set your operating hours and slot length, then share your booking link anywhere.' },
  { title: 'Players book & pay', icon: CalendarCheck, desc: 'Players pick an open slot and pay the full fee online — no calls, no back-and-forth.' },
  { title: 'Everyone gets reminded', icon: BellRing, desc: 'You and the player get automatic confirmations and WhatsApp reminders before the slot.' },
];

// Integration hub — REAL BAS integrations only. Turf is in-person, so no
// Meet/Zoom video tools (dropped vs the CA page).
const TOOLS_LEFT = [
  { name: 'Google Calendar', icon: 'google-calendar', sub: 'Busy times blocked, bookings added to your calendar' },
  { name: 'WhatsApp Automation', logo: '/images/logos/whatsapp.svg', sub: 'Reminders and updates on autopilot' },
  { name: 'Player Records', logo: '/favicon.svg', sub: 'Every regular, note and history in one place' },
];
const TOOLS_RIGHT = [
  { name: 'Razorpay', logo: razorpayLogo, sub: 'Online payments and refunds' },
  { name: 'PhonePe (UPI)', logo: '/images/logos/phonepe.svg', sub: 'UPI payments, through Razorpay' },
  { name: 'Email', logo: '/images/logos/email.svg', sub: 'Booking confirmation emails, automatic' },
];
const TOOLS_ALL = [...TOOLS_LEFT, ...TOOLS_RIGHT];

// Real, consented hosts only (data/testimonials.js). Invented quotes removed 2026-12-10.
const CA_TESTIMONIALS = pickTestimonials(['Coworking Space Owner'], 6);

// Before / after — the turf owner's day without vs with Meeticulous.
const OLD_WAY = [
  { icon: MessageCircle, title: 'Slot requests over phone & WhatsApp', desc: 'Players call to ask what is free; you reply mid-game.' },
  { icon: Clock3, title: 'No-shows waste prime slots', desc: 'A missed 8 PM slot is revenue you cannot get back.' },
  { icon: Wallet, title: 'Chasing payment after they play', desc: 'Cash collected late, or sometimes not at all.' },
  { icon: IndianRupee, title: 'Cash-only, no record', desc: 'Hard to track who paid for which slot.' },
  { icon: X, title: 'Double-booked peak hours', desc: 'Two teams turn up for the same 7 PM slot.' },
];

const NEW_WAY = [
  { icon: Share2, title: 'One shareable slot link', desc: 'Players see live openings and book themselves, 24/7.' },
  { icon: BellRing, title: 'Automatic WhatsApp reminders', desc: 'Reminders cut no-shows on your prime slots.' },
  { icon: IndianRupee, title: 'Paid online, upfront', desc: 'Full slot fee collected at booking, over UPI or card.' },
  { icon: CalendarCheck, title: 'One clear calendar', desc: 'Every booked slot in one view — no clashes on your ground.' },
  { icon: LayoutDashboard, title: 'Every booking on record', desc: 'Who booked, when, and whether they paid — all logged.' },
];

// Honest trust strip — verifiable facts only. Every claim maps to real product
// behaviour: Razorpay signature-verified payments (razorpaySignature.js), prod DB
// encrypted at rest (no region claim: DB is eu-west-2, API Singapore), DPDP-based Privacy policy (Privacy.jsx), 0% on Pro (plans.js).
const TRUST_STRIP = [
  { icon: Lock, value: 'Razorpay', label: 'Every payment signature-verified on our servers' },
  { icon: Landmark, value: 'Encrypted', label: 'In transit and at rest, under India’s DPDP Act 2023' },
  { icon: FileText, value: 'DPDP 2023', label: 'Operated under India’s data protection law' },
  { icon: BadgePercent, value: '0%', label: 'Meeticulous platform commission on Pro appointments' },
];

const FAQ = [
  { q: 'Is Meeticulous good for a turf or sports arena?', a: 'Yes. If you run a bookable ground or court — box cricket, football turf, a badminton or pickleball court — you get an online booking page where players pick an open slot and pay upfront, with automatic WhatsApp reminders. It works best for a single bookable facility per account (see the multi-court question below).' },
  { q: 'Can players book my ground by the hour?', a: 'Yes. Set your operating hours (say 6 AM to 11 PM) and a slot length such as 60 minutes, and players can book back-to-back hourly slots like 7–8 PM or 8–9 PM themselves — no calls or waiting for a reply.' },
  { q: 'Can I take payment online before they play?', a: 'Yes. Collect the full slot fee upfront through Razorpay — UPI, cards or netbanking — at the time of booking.' },
  { q: 'Can I send WhatsApp reminders?', a: 'Yes. Meeticulous sends automatic booking confirmations and reminders over WhatsApp and email before each slot, which cuts no-shows. WhatsApp reminders are included on the Pro plan (and free for your first 14 days of bookings on the Starter plan, then reminders go by email).' },
  { q: 'What if I run more than one turf or court?', a: 'Right now Meeticulous is built for a single bookable ground or court per account — two facilities on one account share the same calendar, so they cannot be booked in parallel. If you run a multi-court arena, true parallel-court booking is on our roadmap; in the meantime a separate account per court is the workaround. We would rather tell you this upfront than have it surprise you after setup.' },
  { q: 'Can I set different prices for peak and off-peak hours?', a: 'Each service has its own fixed price, so automatic time-based (peak vs off-peak) pricing is not built yet. You can create separate listings — for example an off-peak morning slot and an evening slot at different prices — as a manual workaround.' },
  { q: 'Do I need any technical knowledge?', a: 'No. Setup takes minutes and needs no technical skills. You add your ground, slots and availability, and your booking page is ready to share — players need nothing more than the link.' },
  { q: 'Is there a free plan?', a: 'Yes. The Starter plan is free forever — an online booking page, unlimited slots and bookings, UPI payments, and 24-hour and 1-hour reminders — with a 9% commission per paid appointment. Pro takes appointment commission to 0% and adds WhatsApp automation and growth tools.' },
];


/* ─────────────────────────────  PRIMITIVES  ────────────────────────────── */

const LIME = '#A3E635'; // the page's floodlit lime, on dark or as a fill only
/* A team shirt with the sport on its chest. */
function Shirt({ i, icon: Icon }) {
  const [body, trim] = [[LIME, '#fff'], ['var(--ca-primary)', LIME], ['#fff', 'var(--ca-primary)'], ['var(--ca-accent)', '#fff']][i % 4];
  return (
    <span className="relative mx-auto block h-36 w-40">
      <svg aria-hidden="true" viewBox="0 0 160 144" className="absolute inset-0 h-full w-full" strokeLinejoin="round">
        <path d="M54 8 14 26 2 66l28 8 6-16v78h88V58l6 16 28-8-12-40-40-18q-26 22-52 0Z" fill={body} /><path d="M54 8q26 22 52 0l-6-4q-20 16-40 0Z" fill={trim} /><path d="M4 58l28 9M156 58l-28 9M36 122h88" stroke={trim} strokeWidth="7" />
      </svg>
      <span className="absolute inset-x-0 top-[52px] flex justify-center" style={{ color: i % 4 === 1 ? '#fff' : 'var(--ca-ink)' }}><Icon size={40} strokeWidth={2.2} aria-hidden="true" /></span>
    </span>
  );
}
/* The referee's card: red or green. */
function RefCard({ good }) {
  return (
    <svg viewBox="0 0 180 126" className="h-32 w-44">
      <g transform={`rotate(${good ? 7 : -9} 70 60)`}><rect x="34" y="6" width="72" height="100" rx="10" fill={good ? 'var(--ca-accent)' : 'var(--danger, #C4320A)'} /><path d={good ? 'm52 56 14 14 24-28' : 'M54 40l32 32M86 40 54 72'} fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" /></g>
    </svg>
  );
}
/* Ticket stub: bar code, seat line, perforation. */
function TicketTop({ pro }) {
  return <span aria-hidden="true" className="relative -mx-7 -mt-7 mb-7 flex h-24 items-center justify-between border-b-4 border-dotted px-7" style={{ background: pro ? LIME : 'color-mix(in srgb, var(--ca-primary) 14%, white)', borderColor: pro ? 'var(--ca-ink)' : 'var(--ca-primary)' }}><Trophy size={36} color="var(--ca-ink)" /><span className="h-14 w-32" style={{ backgroundImage: 'repeating-linear-gradient(90deg, var(--ca-ink) 0 3px, transparent 3px 6px, var(--ca-ink) 6px 7px, transparent 7px 12px, var(--ca-ink) 12px 16px, transparent 16px 19px)' }} /></span>;
}
function Ball({ on }) {
  return <svg aria-hidden="true" viewBox="0 0 48 48" className="h-9 w-9 flex-shrink-0 transition-transform duration-200 motion-reduce:transition-none" style={{ transform: on ? 'rotate(72deg)' : 'none' }}><circle cx="24" cy="24" r="21" fill={on ? LIME : '#fff'} stroke="var(--ca-ink)" strokeWidth="3" /><path d="m24 14 9.5 7-3.6 11H18l-3.6-11Z" fill="var(--ca-ink)" /><path d="M24 14V4M33.500 21l9-4M30 32l6 8M18 32l-6 8M14.500 21l-9-4" stroke="var(--ca-ink)" strokeWidth="3" /></svg>;
}

// Anchor that respects on-page (#) vs route links.
function CtaButton({ to, children, variant = 'solid', className = '' }) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition-all hover:no-underline';
  const styles = {
    solid: 'text-white shadow-[0_4px_14px_rgba(16,24,40,0.16)] hover:brightness-105',
    ghost: 'border-2 border-[color:var(--ca-ink)]/12 bg-white text-[color:var(--ca-ink)] hover:border-[color:var(--ca-ink)]/25',
  };
  return (
    <Link to={to} className={`${base} ${styles[variant]} ${className}`} style={variant === 'solid' ? { background: 'var(--ca-primary)' } : undefined}>
      {children}
    </Link>
  );
}

/* Floating glass card over the hero — mirrors the homepage hero. */
function GlassCard({ icon: Icon, label, value, accent, className = '', float = '' }) {
  return (
    <div className={`brand-glass ${float} absolute flex items-center gap-3 rounded-2xl px-4 py-3 ${className}`}>
      <span
        className="flex h-10 w-10 items-center justify-center rounded-xl"
        style={accent
          ? { backgroundColor: 'color-mix(in srgb, var(--ca-accent) 16%, transparent)', color: 'var(--ca-accent)' }
          : { backgroundColor: 'rgba(17,17,17,0.05)', color: '#404040' }}
      >
        <Icon size={18} />
      </span>
      <div>
        <div className="text-[11px] font-medium text-neutral-500">{label}</div>
        <div className="text-sm font-semibold" style={{ color: accent ? 'var(--ca-accent)' : 'var(--ca-ink)' }}>{value}</div>
      </div>
    </div>
  );
}


/* How-it-works: left image tracks the active step; steps auto-advance every 2.5s
   (looping) and a click selects a step and restarts the timer. */

/* Decorative CSS pattern behind a card — grid / dots / rings / stripes, faded from
   one corner so it adds life without touching the text. */

/* One integration card — logo + title + subtitle. */
function ToolCard({ t }) {
  return (
    <div className="flex h-full w-full items-center gap-3 rounded-2xl border border-black/[0.05] bg-white px-4 py-3.5 shadow-[0_14px_34px_-20px_rgba(17,17,17,0.3)] transition-colors hover:border-[#15803D]/30">
      <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-[color:var(--ca-grey)]">
        {t.logo
          ? <img src={t.logo} alt="" loading="lazy" className="h-6 w-6 object-contain" />
          : <ToolLogo name={t.icon} size={24} className="h-6 w-6" />}
      </span>
      <div className="min-w-0">
        <div className="text-sm font-bold leading-tight text-[color:var(--ca-ink)]">{t.name}</div>
        <div className="mt-0.5 text-xs leading-snug text-neutral-500">{t.sub}</div>
      </div>
    </div>
  );
}

/* Turf integrations — a bold, even logo-card grid (no centre connector hub).
   Distinct from the CA page's DOM-measured connector diagram. */
function IntegrationHub() {
  return (
    <div className="relative mx-auto max-w-5xl">
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-64 w-[46rem] max-w-full -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: 'radial-gradient(closest-side, rgba(21,128,61,0.10), transparent)' }} />
      <div className="relative grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {TOOLS_ALL.map((t, i) => (
          <Reveal key={t.name} delay={(i % 3) * 0.06}>
            <ToolCard t={t} />
          </Reveal>
        ))}
      </div>
    </div>
  );
}

/* Smoothly-animated single-open FAQ accordion, two columns. */
function FaqAccordion() {
  const [open, setOpen] = useState(0);
  const renderItem = (f, i) => {
    const isOpen = open === i;
    return (
      <div key={f.q} className="overflow-hidden rounded-[16px] border bg-white transition-colors" style={{ borderColor: isOpen ? 'rgba(22,163,74,0.35)' : 'rgba(17,17,17,0.08)' }}>
        <button
          type="button"
          onClick={() => setOpen(isOpen ? -1 : i)}
          aria-expanded={isOpen}
          className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-semibold text-[color:var(--ca-ink)]"
        >
          {f.q}
          <Ball on={isOpen} />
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

export default function SportsTurf() {
  useLenis();
  const [yearly, setYearly] = useState(true);

  const canonical = `${SITE_URL}/for/sports-turf`;
  const seo = {
    title: 'Turf Booking Software for Indian Turfs | Meeticulous',
    description: 'Turf booking software for box cricket, football, badminton and pickleball turfs in India. Players book slots and pay upfront by UPI, with WhatsApp reminders.',
    keywords: 'turf booking software, sports arena booking software, box cricket slot booking, football turf booking online india, badminton court booking system, book turf online, sports venue scheduling india',
    ogTitle: 'Your ground runs on slots. Let Meeticulous fill them.',
    ogDescription: 'Players book open slots, pay upfront over UPI, and get WhatsApp reminders — automatically. The booking page every turf and sports arena in India should have.',
  };

  // One @graph (WebSite · Organization · WebPage · SoftwareApplication · Service ·
  // HowTo · FAQPage · BreadcrumbList), cross-linked by @id. See seo.js. No
  // aggregateRating by design — a profession page has no reviews of its own.
  const jsonLd = professionGraphJsonLd({
    canonical,
    name: seo.title,
    description: seo.description,
    breadcrumbName: 'For Sports & Turf',
    serviceType: 'Online slot booking software for sports turf and arenas',
    steps: STEPS,
    faqs: FAQ,
    appOffers: [
      { price: 0, name: `${FREE_PLAN.name} plan` },
      { price: PREMIUM_PLAN.yearly, name: `${PREMIUM_PLAN.name} plan (yearly)` },
    ],
  });

  // Floodlit-night palette — legacy --ca-* var names kept so shared classNames work.
  const styleVars = {
    '--ca-primary': '#15803D', // turf green (AA-safe: 5:1 with white text/links)
    '--ca-accent': '#22C55E',  // brighter green (readable on light tints)
    '--ca-ink': '#0B0F12',     // stadium night / near-black text
    '--ca-cream': '#F1FBF4',   // faint mint section bg
    '--ca-grey': '#F3F6F4',    // light grey section bg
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
        themeColor="#15803D"
        ogTitle={seo.ogTitle}
        ogDescription={seo.ogDescription}
        image={ogCard('for-sports-turf')}
        jsonLd={jsonLd}
      />

      {/* ═══════════════ 2 · HERO (floodlit night) ═══════════════ */}
      <section id="top" className="relative nav-bleed text-white" style={{ background: '#000' }}>
        {/* HERO BAND — fills the fold; the sports scene fades in from the right over the black. */}
        <div className="relative lg:flex lg:flex-col lg:min-h-[calc(100svh_-_var(--public-nav-h))]">
          {/* floodlight glow */}
          <div aria-hidden className="pointer-events-none absolute -top-28 left-[58%] z-0 h-80 w-[56rem] -translate-x-1/2 rounded-full" style={{ background: 'radial-gradient(closest-side, rgba(163,230,53,0.28), transparent)' }} />
          {/* DESKTOP — sports scene on the right, masked so it dissolves into the black on its left */}
          <img
            src="/images/hero/sports-hero-wide.jpg"
            alt="Three young people booking a sports-turf slot on a laptop, with a basketball and water bottle."
            width={1600}
            height={900}
            className="pointer-events-none absolute inset-y-0 right-0 z-0 hidden h-full w-[68%] object-cover object-right lg:block"
            style={{ WebkitMaskImage: 'linear-gradient(to right, transparent 0%, #000 44%)', maskImage: 'linear-gradient(to right, transparent 0%, #000 44%)' }}
          />

          {/* TEXT — left, over the black */}
          <div className="relative z-10 flex items-center px-5 sm:px-8 lg:flex-1 lg:py-16 lg:pl-[max(2rem,calc((100vw_-_80rem)/2))] lg:pr-8">
            <div className="w-full py-14 text-center sm:py-16 lg:max-w-[38rem] lg:py-0 lg:text-left">
              <Reveal as="h1" instant className="text-[clamp(1.5rem,3.6vw,2.5rem)] font-semibold leading-[1.1] tracking-[-0.03em] text-white">
                Appointment booking software for{' '}
                <span style={{ color: '#A3E635' }}>sports turfs and arenas.</span> Slots paid before the game.
              </Reveal>
              <Reveal as="p" instant delay={0.05} className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-white/70 sm:text-lg lg:mx-0">
                Meeticulous is booking software for sports turfs and arenas — players see open slots, book and pay online for box cricket, football turf and courts, with reminders.
              </Reveal>
              <Reveal instant delay={0.1} className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:gap-5 lg:justify-start">
                <Link
                  to={START}
                  className="btn flex w-full items-center justify-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold text-white shadow-[0_10px_30px_-8px_rgba(22,163,74,0.7)] transition-opacity hover:opacity-90 hover:no-underline sm:w-auto"
                  style={{ background: 'var(--ca-primary)' }}
                >
                  Create Your Booking Page <ArrowRight size={16} />
                </Link>
                <Link to="/team/book-a-demo-for-meeticulous" className="group inline-flex items-center gap-1.5 text-sm font-semibold text-white transition-colors hover:text-[#A3E635] hover:no-underline">
                  Book A Demo <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
                </Link>
              </Reveal>
              <Reveal instant delay={0.14} className="mt-8 hidden lg:flex flex-wrap items-center justify-center gap-x-5 gap-y-2 lg:justify-start">
                {HERO_TRUST.map((t) => (
                  <span key={t} className="flex items-center gap-1.5 text-[13px] font-medium text-white/60">
                    <Check size={14} className="text-[#A3E635]" /> {t}
                  </span>
                ))}
              </Reveal>
            </div>
          </div>

        </div>

      </section>

      {/* ═══════════════ 3 · SPORT USE CASES ═══════════════ */}
      <section id="usecases" className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-grey)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Booking software for sports turf, <span style={{ color: 'var(--ca-primary)' }}>built around how you work.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-4 text-base text-neutral-500">
              From box cricket to badminton courts, take every slot booking in one place.
            </Reveal>
          </div>
          <ServiceCards items={USE_CASES} cols={4} grid="gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(u, i) => (
              // each sport on its own team shirt, hung in the dressing room
              <span className="flex h-full flex-col rounded-2xl px-5 pb-7 text-center text-white transition-[filter] duration-200 group-hover:brightness-125" style={{ background: 'var(--ca-ink)' }}>
                <span aria-hidden="true" className="mx-auto h-5 w-1 bg-white/50" /><span aria-hidden="true" className="mx-auto mb-3 h-1.5 w-24 rounded-full bg-white/50" />
                <Shirt i={i} icon={u.icon} />
                <span className="mt-5 block font-heading text-[17px] font-bold">{u.label}</span>
                <span className="mt-1.5 block text-[13.5px] leading-relaxed text-white/80">{u.desc}</span>
              </span>
            )}
          </ServiceCards>
        </div>
      </section>

      {/* ═══════════════ 4 · HOW IT WORKS ═══════════════ */}
      <section id="how" className="px-5 pb-10 pt-20 sm:px-8 lg:pb-14 lg:pt-28">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-3xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              How Meeticulous helps <span style={{ color: 'var(--ca-primary)' }}>turf &amp; arena owners</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-neutral-500">
              From &ldquo;is 8 PM free?&rdquo; to booked in seconds — no calls.
            </Reveal>
          </div>

          <div className="relative">
            {/* three passes up the pitch */}
            <svg aria-hidden="true" viewBox="0 0 900 200" preserveAspectRatio="none" className="absolute inset-x-0 top-0 hidden h-[200px] w-full rounded-2xl md:block" fill="none">
              <rect width="900" height="200" fill="var(--ca-primary)" />{[0, 2, 4, 6, 8].map((n) => <rect key={n} x={n * 100} width="100" height="200" fill="rgba(255,255,255,.07)" />)}
              <g stroke="rgba(255,255,255,.65)" strokeWidth="3" ><path d="M12 12h876v176H12ZM450 12v176M12 56h70v88H12M888 56h-70v88h70" vectorEffect="non-scaling-stroke" /></g>
              <path d="M150 100C230 10 370 10 450 100S670 190 750 100" stroke={LIME} strokeWidth="4" strokeDasharray="10 9" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
            <StepScene steps={STEPS} cols="md:grid-cols-3" artClass="h-[200px] !items-center max-md:rounded-2xl max-md:bg-[color:var(--ca-primary)]" art={(i, st) => <span className="relative flex h-24 w-24 items-center justify-center rounded-full border-[7px]" style={{ background: 'var(--ca-ink)', borderColor: LIME, color: LIME }}><st.icon size={36} /></span>} />
          </div>
        </div>
      </section>

      {/* ═══════════════ 5 · INTEGRATIONS HUB ═══════════════ */}
      <section id="features" className="px-5 pb-20 pt-6 sm:px-8 lg:pb-28 lg:pt-8">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Works with the tools you already use.
            </Reveal>
            <Reveal as="p" delay={0.08} className="mt-3 text-base text-neutral-500">
              Connect your calendar, payments and WhatsApp — Meeticulous fits your workflow, no rewiring.
            </Reveal>
          </div>
          <div className="mt-12"><IntegrationHub /></div>
          <Reveal delay={0.1} className="mt-14 text-center">
            <Link to="/appointment-booking-software" className="inline-flex items-center gap-2 text-sm font-semibold hover:no-underline" style={{ color: 'var(--ca-primary)' }}>
              Explore All Features <ArrowRight size={16} />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 6 · IMPACT (scoreboard band) ═══════════════ */}
      <section className="relative overflow-hidden px-5 py-20 text-white sm:px-8 lg:py-24" style={{ background: 'var(--ca-ink)' }}>
        <div aria-hidden className="pointer-events-none absolute -top-20 left-1/2 h-64 w-[46rem] max-w-full -translate-x-1/2 rounded-full" style={{ background: 'radial-gradient(closest-side, rgba(163,230,53,0.14), transparent)' }} />
        <div aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: 'repeating-linear-gradient(90deg, rgba(255,255,255,0.03) 0 1px, transparent 1px 84px)', maskImage: 'linear-gradient(180deg, transparent, #000 40%, transparent)', WebkitMaskImage: 'linear-gradient(180deg, transparent, #000 40%, transparent)' }} />
        <div className="relative z-10 mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
              Real impact for <span style={{ color: '#A3E635' }}>turf &amp; arena owners.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-white/60">
              Fill more slots, chase fewer payments — and pay 0% Meeticulous platform commission on Pro appointments.
            </Reveal>
          </div>

          {/* scoreboard row */}
          <div className="mt-12 rounded-3xl border-[8px] border-white/15 p-5 sm:p-7" style={{ background: '#000' }}>
            <div className="grid gap-6 sm:grid-cols-3">
              {[
              { v: '24/7', l: 'Bookings taken, day or night', note: 'Your page never sleeps' },
              { v: '0%', l: 'Appointment commission on Pro', note: 'On appointments; gateway and TDS/TCS apply' },
              { v: '₹0', l: 'To get started', note: 'Free forever, no card' },
              ].map((s, i) => (
                <Reveal key={s.l} delay={i * 0.08} className="text-center">
                  {/* a flip panel, split across the middle */}
                  <div className="relative flex h-32 items-center justify-center overflow-hidden rounded-lg font-heading text-6xl font-extrabold tracking-tight" style={{ background: 'linear-gradient(#1b2420 50%, #101714 50%)', color: LIME }}>{s.v}<span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 bg-black" /></div>
                  <div className="mt-4 text-[15px] font-bold text-white">{s.l}</div>
                  <p className="mt-1 text-[13px] text-white/75">{s.note}</p>
                </Reveal>
              ))}
            </div>
          </div>

          {/* community CTA bar */}
          <Reveal delay={0.12} className="mt-4">
            <a href="https://whatsapp.com/channel/0029Vb8ZyHP6GcG6LRA2K81Y" target="_blank" rel="noopener noreferrer" className="group flex items-center justify-between gap-4 rounded-[20px] border border-[#A3E635]/30 bg-[#A3E635]/[0.08] p-6 hover:no-underline sm:p-7">
              <div>
                <div className="font-heading text-lg font-extrabold text-white sm:text-xl">Join the community</div>
                <p className="mt-1 text-sm text-white/60">Connect with fellow turf owners growing on Meeticulous.</p>
              </div>
              <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full text-ink transition-transform group-hover:translate-x-1" style={{ background: '#A3E635' }}>
                <ArrowRight size={20} />
              </span>
            </a>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 7 · TESTIMONIALS ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" delay={0.05} className="mt-4 font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              What hosts say about <span style={{ color: 'var(--ca-primary)' }}>Meeticulous.</span>
            </Reveal>
            <Reveal as="p" delay={0.08} className="mt-3 text-base text-neutral-500">
              Hear how hosts fill more slots and cut the admin with Meeticulous.
            </Reveal>
          </div>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {CA_TESTIMONIALS.map((t, i) => (
              <Reveal key={t.name} delay={(i % 3) * 0.05} className="h-full">
                {/* a player card */}
                <figure className="flex h-full flex-col overflow-hidden rounded-2xl border-[5px] bg-white" style={{ borderColor: i % 2 ? LIME : 'var(--ca-primary)' }}>
                  <div aria-hidden="true" className="flex h-28 items-end justify-between px-6" style={{ background: 'var(--ca-ink)', backgroundImage: 'repeating-linear-gradient(135deg, rgba(163,230,53,.16) 0 2px, transparent 2px 14px)' }}>
                    <span className="pb-4 font-heading text-5xl font-extrabold leading-none" style={{ color: LIME }}>{[7, 10, 4, 11, 1, 9][i]}</span>
                    <span className="flex h-20 w-20 translate-y-5 items-center justify-center rounded-full border-4 border-white font-heading text-3xl font-extrabold" style={{ background: LIME, color: 'var(--ca-ink)' }}>{t.name.replace(/^(Ar|Dr)\. /, '').charAt(0)}</span>
                  </div>
                  <blockquote className="flex-1 px-6 pt-9 text-[15.5px] font-medium leading-relaxed text-[color:var(--ca-ink)]">&ldquo;{t.quote}&rdquo;</blockquote>
                  <Person t={t} className="px-6 pb-6 pt-5" />
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════ 8 · OLD WAY vs Meeticulous ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-grey)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" delay={0.05} className="mt-4 font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              The old way vs <span style={{ color: 'var(--ca-primary)' }}>a better way to run your ground.</span>
            </Reveal>
          </div>

          <ComparePair old={OLD_WAY} now={NEW_WAY} oldTitle="The old way" art={(good) => <RefCard good={good} />} />
        </div>
      </section>

      {/* ═══════════════ 10 · PRICING ═══════════════ */}
      <section id="pricing" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" delay={0.05} className="mt-4 font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Start small. <span style={{ color: 'var(--ca-primary)' }}>Grow as your bookings do.</span>
            </Reveal>
            <Reveal as="p" delay={0.08} className="mt-4 text-base text-neutral-500">
              Choose a plan that fits your ground today. Upgrade when you need more.
            </Reveal>
          </div>

          {/* billing toggle */}
          <Reveal delay={0.1} className="mt-8 flex items-center justify-center gap-3">
            <button type="button" onClick={() => setYearly(false)} className={`text-sm font-semibold transition-colors ${!yearly ? 'text-[color:var(--ca-ink)]' : 'text-neutral-500'}`}>Monthly</button>
            <button type="button" role="switch" aria-checked={yearly} aria-label="Toggle monthly or yearly billing" onClick={() => setYearly((v) => !v)} className="relative h-6 w-11 rounded-full transition-colors" style={{ background: yearly ? 'var(--ca-primary)' : '#d4d4d4', minHeight: 0 }}>
              <span className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all" style={{ left: yearly ? '22px' : '2px' }} />
            </button>
            <button type="button" onClick={() => setYearly(true)} className={`text-sm font-semibold transition-colors ${yearly ? 'text-[color:var(--ca-ink)]' : 'text-neutral-500'}`}>
              Yearly <span className="ml-1 rounded-full bg-[#15803D]/12 px-2 py-0.5 text-xs font-bold text-success-fg">Save {PREMIUM_ANNUAL_SAVE_PCT}%</span>
            </button>
          </Reveal>

          <div className="relative mx-auto mt-10 max-w-3xl">
            {/* faint grid backdrop */}
            <div aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: 'linear-gradient(rgba(17,17,17,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(17,17,17,0.05) 1px, transparent 1px)', backgroundSize: '38px 38px', maskImage: 'radial-gradient(circle at center, black, transparent 78%)', WebkitMaskImage: 'radial-gradient(circle at center, black, transparent 78%)' }} />
            <div className="relative pt-4 grid auto-rows-fr gap-x-6 gap-y-6 sm:grid-cols-2">
              {/* Starter (free) */}
              <Reveal className="relative">
                <div className="relative flex h-full min-h-[32rem] flex-col overflow-hidden rounded-2xl border-2 border-black/10 bg-white p-7">
                  <TicketTop />
                  <div className="font-heading text-lg font-bold">{FREE_PLAN.name}</div>
                  <p className="mt-1 text-sm text-neutral-500">Everything you need to get booked.</p>
                  <div className="mt-6 flex items-end gap-1">
                    <span className="pb-1.5 text-2xl font-bold">₹</span>
                    <span className="font-heading text-5xl font-extrabold tracking-tight">0</span>
                    <span className="pb-2 text-sm text-neutral-500">/month</span>
                  </div>
                  <p className="mt-1.5 text-xs font-semibold text-neutral-500">Free forever · 9% per booking</p>
                  <ul className="mt-6 flex flex-col gap-3 flex-1">
                    {FREE_PLAN.features.slice(0, 5).map((f) => (
                      <li key={f} className="flex items-start gap-2.5 text-sm text-neutral-600">
                        <Check size={16} className="mt-0.5 shrink-0 text-success-fg" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                  <CtaButton to={START} variant="ghost" className="mt-7 w-full">Get Started</CtaButton>
                </div>
              </Reveal>

              {/* Pro (premium) — recommended, dark floodlit */}
              <Reveal delay={0.08} className="relative">
                <div className="relative flex h-full min-h-[32rem] flex-col overflow-hidden rounded-2xl border-2 p-7 text-white" style={{ background: 'var(--ca-ink)', borderColor: '#A3E635' }}>
                  <TicketTop pro />
                  <span aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: 'repeating-linear-gradient(135deg, rgba(163,230,53,0.06) 0 1.5px, transparent 1.5px 12px)', maskImage: 'radial-gradient(circle at 90% 8%, #000, transparent 62%)', WebkitMaskImage: 'radial-gradient(circle at 90% 8%, #000, transparent 62%)' }} />
                  <div className="relative flex items-center justify-between">
                    <div className="font-heading text-lg font-bold text-white">{PREMIUM_PLAN.name}</div>
                    {yearly && <span className="rounded-full px-2.5 py-0.5 text-xs font-bold text-ink" style={{ background: '#A3E635' }}>Save {PREMIUM_ANNUAL_SAVE_PCT}%</span>}
                  </div>
                  <p className="relative mt-1 text-sm text-white/60">0% Meeticulous platform commission on Pro appointments. Automate the rest.</p>
                  <div className="relative mt-6 flex items-end gap-1">
                    <span className="pb-1.5 text-2xl font-bold" style={{ color: '#A3E635' }}>₹</span>
                    <span className="font-heading text-5xl font-extrabold tracking-tight" style={{ color: '#A3E635' }}>{yearly ? PREMIUM_YEARLY_PER_MONTH : PREMIUM_PLAN.monthly}</span>
                    <span className="pb-2 text-sm text-white/60">/month</span>
                    {yearly && <span className="pb-2 ml-1 text-sm text-white/70 line-through">₹{PREMIUM_PLAN.monthly}</span>}
                  </div>
                  <p className="relative mt-1.5 text-xs font-semibold text-white/60">{yearly ? `Billed ₹${PREMIUM_PLAN.yearly.toLocaleString('en-IN')}/year · GST included` : 'Billed monthly · GST included'}</p>
                  <ul className="relative mt-6 flex flex-col gap-3 flex-1">
                    <li className="flex items-start gap-2.5 text-sm font-semibold text-white">
                      <Check size={16} className="mt-0.5 shrink-0" style={{ color: '#A3E635' }} />
                      <span>Everything in Starter</span>
                    </li>
                    {PREMIUM_PLAN.features.slice(0, 4).map((f) => (
                      <li key={f} className="flex items-start gap-2.5 text-sm text-white/80">
                        <Check size={16} className="mt-0.5 shrink-0" style={{ color: '#A3E635' }} />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                  <Link to={START_PRO} className="relative mt-7 inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold text-ink transition-opacity hover:opacity-90 hover:no-underline" style={{ background: '#A3E635' }}>
                    Go Pro <ArrowRight size={15} />
                  </Link>
                </div>
              </Reveal>
            </div>
          </div>

          <Reveal delay={0.12} className="mt-8 flex flex-col items-center gap-2 text-center">
            <span className="flex items-center gap-1.5 text-sm text-neutral-500"><Lock size={14} className="text-success-fg" /> {FEES_LINE}</span>
            <Link to="/pricing" className="text-sm font-semibold text-neutral-500 underline-offset-4 hover:text-[color:var(--ca-ink)] hover:underline">
              Compare every feature on the full pricing page
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 11 · ABOUT ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-16">
          {/* LEFT — icon art */}
          <Reveal className="relative order-2 mx-auto w-full max-w-xl lg:order-1 lg:mx-0">
            <img src="/images/ca-about.png" alt="Meeticulous mascots with a laptop, booking calendar and checklist" loading="lazy" width={588} height={425} className="mx-auto h-auto w-full max-w-xl object-contain" />
          </Reveal>

          {/* RIGHT — text */}
          <div className="order-1 text-center lg:order-2 lg:text-left">
            <Reveal as="h2" delay={0.05} className="mt-4 font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Small businesses deserve better tools.
            </Reveal>
            <Reveal as="p" delay={0.08} className="mt-5 text-base leading-relaxed text-neutral-600">
              Meeticulous was built to make appointment- and slot-based businesses easier to run. Instead of stitching together calendars, WhatsApp messages, cash and payment tools, owners can take every booking from one simple platform.
            </Reveal>
            <Reveal as="p" delay={0.1} className="mt-4 text-[15px] font-medium text-neutral-500">
              Built for Indian businesses. Designed for the way modern venues actually run.
            </Reveal>
            <Reveal delay={0.12} className="mt-8 grid gap-x-6 gap-y-5 text-left sm:grid-cols-2">
              {TRUST_STRIP.map((it) => (
                <div key={it.label} className="flex items-start gap-3">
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
            <Reveal delay={0.14} className="mt-8">
              <Link to="/about" className="inline-flex items-center gap-2 text-sm font-semibold hover:no-underline" style={{ color: 'var(--ca-primary)' }}>
                Know More About Us <ArrowRight size={16} />
              </Link>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ═══════════════ 12 · FAQ ═══════════════ */}
      <PageByline />
      <PageGuides />

      <section id="faq" className="px-5 py-20 sm:px-8 lg:py-28">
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
