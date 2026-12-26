// /for/nutritionists — bespoke, conversion-focused landing page for
// nutritionists & dietitians in India. (Sept release rebuild.)
//
// STANDALONE page (not the data-driven ProfessionLanding template). Bespoke route
// PRECEDES /for/:profession in App.jsx. Keep in sync: App.jsx, prerender.mjs,
// sitemapService.js, Navbar "Who it's for" menu.
//
// Section ORDER follows CharteredAccountants; each section is its OWN design in a
// fresh GREEN + citrus system. The balanced plate: portions on plates · four steps
// as four meals · tools in labelled jars · figures in cut fruit · recipe-card
// testimonials · a messy fridge against a stocked one · lunchbox pricing · an
// avocado per FAQ. Only nav/hero shell chrome/footer (shared shell) may resemble
// sibling pages.
//
// IMAGES: intentional EMPTY ImgSlot placeholders with descriptive aria-label.
//
// HONESTY: scheduling + payment tool, not medical/diet advice. No outcome claims;
// testimonials are real, consented Meeticulous hosts (data/testimonials.js),
// never client weight/health results; trust
// facts are verifiable only; JSON-LD has NO aggregateRating.
//
// A11Y: single <h1>, ordered headings, real <button>/<a>, aria-labels on the
// accordion/toggle, AA-contrast palette, visible focus, no hover uplift, Reveal
// guards motion.
//
// Legacy --ca-* CSS var names are kept (shared classNames depend on them); only the
// VALUES change per palette.

import { useState } from 'react';
import { Apple as AppleIcon } from 'lucide-react';
import IconArt from '../../components/common/IconArt';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight, Check, 
  CalendarCheck, LayoutDashboard, BellRing, Share2,
  Salad, Scale, Dumbbell, HeartPulse, Apple, Video,
  Landmark, Lock, ShieldCheck, BadgePercent, Leaf,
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
import { HAIR, TINT, PALE, MIDTONE, ServiceCards, StepScene, StatRow, ComparePair, ToolMark, Person } from './handParts';
import { FEES_LINE, GOODS_FAQ } from './planFacts';

const START = '/become-a-host';      // real host signup funnel
const START_PRO = '/become-a-host?plan=premium'; // Go Pro carries plan intent (B9)

/* ─────────────────────────────  CONTENT  ────────────────────────────── */

const SLOT_ICON = AppleIcon; // stands in for the removed mascot art
const HERO_TRUST = ['No credit card required', 'Setup in minutes', 'Built for Indian practices'];

// Balanced-plate wedges (hero). Soft green → citrus tones.
const PLATE_LABELS = [
  { label: 'Veggies', dot: '#22C55E', pos: 'left-[16%] top-[13%]' },
  { label: 'Fruits', dot: '#86EFAC', pos: 'right-[8%] top-[34%]' },
  { label: 'Protein', dot: '#CA8A04', pos: 'bottom-[20%] right-[18%]' },
  { label: 'Grains', dot: '#FDE68A', pos: 'bottom-[26%] left-[10%]' },
];

// Editorial ruled service cards with a faint corner index.
const SERVICES = [
  { icon: Salad, label: 'Diet Consultation', desc: 'Personalised diet plans and follow-ups.' },
  { icon: Scale, label: 'Weight Management', desc: 'Weight-loss and weight-gain programmes.' },
  { icon: Dumbbell, label: 'Sports Nutrition', desc: 'Fuelling plans for athletes and gym-goers.' },
  { icon: HeartPulse, label: 'Clinical & Diabetic Diet', desc: 'Diet support for diabetes and lifestyle conditions.' },
  { icon: Apple, label: 'Pregnancy & Child Nutrition', desc: 'Nutrition for pregnancy and growing children.' },
  { icon: Video, label: 'Online Consultation', desc: 'Video consults and check-ins from anywhere.' },
];

// "Week plan" step strip (4-step).
const STEPS = [
  { title: 'Set up your consults', icon: LayoutDashboard, desc: 'Add your services, fees and availability in minutes.' },
  { title: 'Share your link', icon: Share2, desc: 'Put it in your Instagram bio, DMs or newsletter — one link.' },
  { title: 'Clients book & pay', icon: CalendarCheck, desc: 'They pick a time and pay upfront — no back-and-forth.' },
  { title: 'Everyone gets reminded', icon: BellRing, desc: 'Confirmations and reminders before every consultation.' },
];

// Integration logos — REAL BAS integrations only.
const TOOLS = [
  { name: 'Google Calendar', icon: 'google-calendar' },
  { name: 'Google Meet', logo: '/images/logos/google-meet.svg' },
  { name: 'Razorpay', logo: razorpayLogo },
  { name: 'WhatsApp', logo: '/images/logos/whatsapp.svg' },
  { name: 'Email', logo: '/images/logos/email.svg' },
];

// Light-green impact band.
const METRICS = [
  { v: '24/7', l: 'Bookings, day or night', note: 'Your booking page never sleeps — clients reserve consults any time.' },
  { v: '0%', l: 'Appointment commission on Pro', note: 'On appointments. Gateway charges and TDS/TCS apply separately.' },
  { v: '₹0', l: 'To get started', note: 'Free forever plan — no card, no lock-in.' },
  { v: 'GST', l: 'Clear on fees', note: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service.' },
];

// Real, consented hosts only (data/testimonials.js). Invented quotes removed 2026-12-10.
const TESTIMONIALS = pickTestimonials(['Physiotherapist'], 4);

// Two side-by-side cards: the manual way vs Meeticulous.
const COMPARE = {
  old: {
    label: 'The manual way',
    points: [
      'DM tag to fix every consult',
      'No-shows waste your day',
      'Chasing consultation fees after the session',
      'Clients scattered across DMs and spreadsheets',
      'Two clients penciled into one slot',
    ],
  },
  now: {
    label: 'With Meeticulous',
    points: [
      'One booking link — clients self-serve 24/7',
      'Automatic WhatsApp reminders cut no-shows',
      'Fees collected upfront over UPI or card',
      'Every client in one calendar-synced dashboard',
      'Conflict-free slots — no double bookings',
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
  { q: 'Is Meeticulous suitable for nutritionists and dietitians?', a: 'Yes, for one-to-one consultations. Meeticulous manages your services, availability, client bookings and communication from one place — so you can focus on your clients, not coordination. It is a scheduling and payment tool, not a medical-records system.' },
  { q: 'Can clients book consultations online?', a: 'Yes. A client opens your booking link, chooses a service such as a diet consultation or follow-up, picks a convenient time and confirms — no DMs or waiting for a reply.' },
  { q: 'Can I take a paid discovery or intro consult?', a: 'Yes. Create a paid intro consult with its own fee and duration. Clients pay upfront through Razorpay when they book, so you only spend time on committed clients.' },
  { q: 'Can I share my booking link in my Instagram bio?', a: 'Yes. Your link works anywhere — put it in your Instagram or LinkedIn bio, your newsletter or your DMs. One link handles all your booking requests.' },
  { q: 'Can I collect consultation fees online?', a: 'Yes. Collect fees upfront through Razorpay — UPI, cards or netbanking — before the consult.' },
  { q: 'Can I sell diet packages or recurring plans?', a: 'Not yet. Multi-session packages and recurring bookings are not available today; clients book and pay for each consult on its own, and you can sell diet plans as digital products.' },
  { q: 'Can I run online consultations?', a: 'Yes. Offer online consults with automatic Google Meet links, or mark a service as in-person — the client picks the mode that suits them.' },
  { q: 'Is there a free plan?', a: 'Yes. The Starter plan is free forever — an online booking page, unlimited paid services and bookings, UPI payments, and 24-hour and 1-hour reminders — with a 9% commission per paid appointment. Pro takes appointment commission to 0% and adds WhatsApp automation and growth tools.' },
  GOODS_FAQ,
];


/* ─────────────────────────────  PRIMITIVES  ────────────────────────────── */

const ZEST = 'color-mix(in srgb, var(--ca-accent) 38%, white)';
/* A plate with one portion marked; `share` is that portion in degrees. */
function Plate({ share, icon: Icon, tone }) {
  const a = ((share - 90) * Math.PI) / 180;
  return (
    <span className="relative flex h-[104px] w-[104px] items-center justify-center">
      <svg aria-hidden="true" viewBox="0 0 160 160" className="absolute inset-0 h-full w-full">
        <circle cx="80" cy="80" r="77" fill="var(--mt-white)" stroke={MIDTONE} strokeWidth="4" /><circle cx="80" cy="80" r="58" fill={PALE} />
        <path d={`M80 80V22A58 58 0 ${share > 180 ? 1 : 0} 1 ${80 + 58 * Math.cos(a)} ${80 + 58 * Math.sin(a)}Z`} fill={tone} />
      </svg>
      <span className="relative flex h-10 w-10 items-center justify-center rounded-full bg-white" style={{ color: 'var(--ca-primary)' }}><Icon size={19} aria-hidden="true" /></span>
    </span>
  );
}
/* Breakfast, lunch, a snack, dinner. */
const MEALS = [
  <><path d="M22 74h116a58 50 0 0 1-116 0Z" fill="var(--ca-primary)" /><ellipse cx="80" cy="74" rx="58" ry="11" fill={ZEST} /><circle cx="62" cy="70" r="8" fill="var(--ca-accent)" /><circle cx="86" cy="66" r="9" fill={MIDTONE} /><circle cx="106" cy="72" r="7" fill="var(--ca-accent)" /></>,
  <><ellipse cx="80" cy="112" rx="74" ry="13" fill="var(--ca-primary)" /><path d="M24 108a56 52 0 0 1 112 0Z" fill={TINT} /><path d="M40 106c4-26 24-34 38-14 6-24 36-22 42 14Z" fill={MIDTONE} /><circle cx="68" cy="92" r="9" fill="var(--ca-accent)" /><circle cx="98" cy="94" r="8" fill={ZEST} /></>,
  <><path d="M80 48c-16-14-46-6-46 28 0 28 22 48 34 48 6 0 8-3 12-3s6 3 12 3c12 0 34-20 34-48 0-34-30-42-46-28Z" fill="var(--ca-accent)" /><path d="M80 48q-2-16 8-24" fill="none" stroke="var(--ca-ink)" strokeWidth="6" strokeLinecap="round" /><path d="M88 34c4-14 18-18 28-14-4 14-18 18-28 14Z" fill="var(--ca-primary)" /></>,
  <><path d="M20 70h120v34q0 20-20 20H40q-20 0-20-20Z" fill="var(--ca-primary)" /><path d="M12 62h136v12H12Z" fill="var(--ca-ink)" /><path d="M56 50q-10-10 0-20t0-20M80 50q-10-10 0-20t0-20M104 50q-10-10 0-20t0-20" fill="none" stroke={MIDTONE} strokeWidth="6" strokeLinecap="round" /></>,
];
/* A cut fruit with the figure at its centre. */
function Slice({ i, children }) {
  const rind = ['var(--ca-accent)', 'var(--ca-primary)', 'var(--ca-accent)', 'var(--ca-primary)'][i];
  const flesh = i % 2 ? MIDTONE : ZEST;
  return (
    <div className="relative mx-auto h-[116px] w-[116px]">
      <svg aria-hidden="true" viewBox="0 0 178 178" className="absolute inset-0 h-full w-full">
        <circle cx="89" cy="89" r="86" fill={rind} /><circle cx="89" cy="89" r="77" fill="var(--mt-white)" />
        {Array.from({ length: 10 }, (_, n) => <path key={n} d="M89 89 74 22a68 68 0 0 1 30 0Z" fill={flesh} stroke={flesh} strokeWidth="4" strokeLinejoin="round" transform={`rotate(${n * 36} 89 89)`} />)}
        <circle cx="89" cy="89" r="44" fill="var(--mt-white)" />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-heading text-[18px] font-extrabold tracking-tight text-[color:var(--ca-ink)]">{children}</span>
    </div>
  );
}
/* The fridge, before and after. */
function Fridge({ good }) {
  const c = good ? ['var(--ca-primary)', 'var(--ca-accent)', MIDTONE] : ['color-mix(in srgb, var(--ca-ink) 42%, white)', 'color-mix(in srgb, var(--ca-ink) 22%, white)', 'color-mix(in srgb, var(--ca-ink) 32%, white)'];
  const items = good
    ? [[18, 14, 0], [40, 14, 0], [62, 14, 0], [18, 50, 0], [40, 50, 0], [62, 50, 0], [18, 86, 0], [40, 86, 0], [62, 86, 0]]
    : [[14, 18, -20], [38, 12, 14], [66, 20, 32], [22, 54, 48], [58, 46, -24], [14, 90, 12], [44, 84, -38], [68, 92, 20]];
  return (
    <svg viewBox="0 0 150 128" className="h-[72px] w-[84px]">
      <rect x="6" y="2" width="92" height="124" rx="10" fill={good ? PALE : 'color-mix(in srgb, var(--ca-ink) 6%, white)'} stroke={good ? 'var(--ca-ink)' : 'color-mix(in srgb, var(--ca-ink) 42%, white)'} strokeWidth="4" /><path d="M8 42h88M8 78h88" stroke={good ? 'var(--ca-ink)' : 'color-mix(in srgb, var(--ca-ink) 42%, white)'} strokeWidth="3" />
      {items.map(([x, y, r], n) => <rect key={n} x={x} y={y} width="16" height="26" rx="5" fill={c[n % 3]} transform={`rotate(${r} ${x + 8} ${y + 13})`} />)}
      <path d="M98 6l44 12v96l-44 10Z" fill={good ? TINT : 'color-mix(in srgb, var(--ca-ink) 12%, white)'} stroke={good ? 'var(--ca-ink)' : 'color-mix(in srgb, var(--ca-ink) 42%, white)'} strokeWidth="4" strokeLinejoin="round" />
    </svg>
  );
}
/* Handle and latch of a lunchbox. */
function LunchHandle({ pro }) {
  const tone = pro ? 'var(--ca-primary)' : MIDTONE;
  return <span aria-hidden="true" className="absolute left-1/2 top-0 h-6 w-24 -translate-x-1/2 -translate-y-[22px] rounded-t-2xl border-[6px] border-b-0" style={{ borderColor: tone }} />;
}
function Avocado({ open }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="h-7 w-7 flex-shrink-0">
      <path d="M24 3c7 0 9 8 12 17 5 14-2 25-12 25S7 34 12 20C15 11 17 3 24 3Z" fill="var(--ca-primary)" />
      {open && <><path d="M24 9c4 0 6 6 8 13 4 11-1 18-8 18s-12-7-8-18c2-7 4-13 8-13Z" fill="color-mix(in srgb, var(--ca-accent) 22%, white)" /><circle cx="24" cy="30" r="6.5" fill="var(--ca-accent)" /></>}
    </svg>
  );
}

function CtaButton({ to, children, variant = 'solid', className = '' }) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition-all hover:no-underline';
  const styles = {
    solid: 'text-white shadow-[0_4px_14px_rgba(21,128,61,0.22)] hover:brightness-110',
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
      <div key={f.q} className="overflow-hidden rounded-[16px] border bg-white transition-colors" style={{ borderColor: isOpen ? 'var(--ca-primary)' : 'rgba(20,38,26,0.08)' }}>
        <button
          type="button"
          onClick={() => setOpen(isOpen ? -1 : i)}
          aria-expanded={isOpen}
          className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-3 text-left text-[15px] font-semibold text-[color:var(--ca-ink)]"
        >
          {f.q}
          <Avocado open={isOpen} />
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
    <div className="space-y-2">{FAQ.map((f, i) => renderItem(f, i))}</div>
  );
}

/* ─────────────────────────────  PAGE  ────────────────────────────── */

export default function Nutritionists() {
  useLenis();
  const [yearly, setYearly] = useState(true);

  const canonical = `${SITE_URL}/for/nutritionists`;
  const seo = {
    title: 'Appointment Booking for Nutritionists | Meeticulous',
    description: 'Appointment booking software for nutritionists and dietitians in India. Clients book diet consultations online, fees upfront. 0% appointment commission on Pro.',
    keywords: 'appointment booking software for nutritionists, dietitian scheduling software india, book diet consultation online, nutritionist booking page, online nutrition consultation scheduling, diet clinic appointment system',
    ogTitle: 'Your practice runs on consults. Let Meeticulous schedule them.',
    ogDescription: 'Clients book diet consultations, pay upfront and get WhatsApp reminders — automatically. A clean booking page for nutritionists and dietitians in India.',
  };

  // One @graph (WebSite · Organization · WebPage · SoftwareApplication · Service ·
  // HowTo · FAQPage · BreadcrumbList), cross-linked by @id. See seo.js. No
  // aggregateRating by design — a profession page has no reviews of its own.
  const jsonLd = professionGraphJsonLd({
    canonical,
    name: seo.title,
    description: seo.description,
    breadcrumbName: 'For Nutritionists & Dietitians',
    serviceType: 'Appointment booking software for nutritionists and dietitians',
    steps: STEPS,
    faqs: FAQ,
    appOffers: [
      { price: 0, name: `${FREE_PLAN.name} plan` },
      { price: PREMIUM_PLAN.yearly, name: `${PREMIUM_PLAN.name} plan (yearly)` },
    ],
  });

  // Fresh green + citrus palette. Legacy --ca-* names kept.
  const styleVars = {
    '--ca-primary': '#15803D', // green-700 — text/links/fills, white text AA (~4.7:1)
    '--ca-accent': '#CA8A04',  // citrus amber-600 — sparing pop, AA on white
    '--ca-ink': '#14261A',     // deep green-slate text
    '--ca-cream': '#F0FDF4',   // green-50 section bg
    '--ca-grey': '#F4F7F2',    // light green-grey section bg
  };

  const plateGradient = 'conic-gradient(from -90deg, #22C55E 0deg 150deg, #86EFAC 150deg 240deg, #CA8A04 240deg 315deg, #FDE68A 315deg 360deg)';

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
        image={ogCard('for-nutritionists')}
        jsonLd={jsonLd}
      />

      {/* ═══════════════ 2 · HERO (full scene, no crop on desktop, fits the fold) ═══════════════ */}
      <section id="top" className="relative nav-bleed lg:h-[calc(100svh_-_var(--public-nav-h))]" style={{ background: "linear-gradient(135deg, #F0FDF4 0%, #F7FEF9 45%, var(--mt-white) 72%)" }}>
        {/* DESKTOP — the whole wide scene, pinned right and object-contain so it is NEVER
            cropped and always fits inside the fold; the photo's white left half holds the text. */}
        <img
          src="/images/hero/nutritionist-hero-wide.webp"
          alt="A nutritionist showing a client a printed meal plan across a desk with fresh fruit and a laptop."
          width={1670}
          height={941}
          className="pointer-events-none absolute inset-0 z-0 hidden h-full w-full object-contain object-right lg:block"
        />
        {/* TEXT — left-aligned, over the white area on desktop. */}
        <div className="relative z-10 flex items-center px-5 sm:px-8 lg:h-full lg:pl-[max(2rem,calc((100vw_-_80rem)/2))] lg:pr-8">
          <div className="w-full py-14 text-center sm:py-16 lg:max-w-[34rem] lg:py-0 lg:text-left">
            <Reveal as="h1" instant className="font-heading text-[clamp(1.5rem,3.4vw,2.5rem)] font-extrabold leading-[1.1] tracking-[-0.02em] text-[color:var(--ca-ink)]">
              Appointment booking software for{' '}
              <span style={{ color: 'var(--ca-primary)' }}>nutritionists.</span> Consultations paid before they start.
            </Reveal>
            <Reveal as="p" instant delay={0.05} className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg lg:mx-0">
              Meeticulous is appointment booking software for nutritionists — clients book diet consultations, pay upfront, and get reminded, so you keep plans on track without chasing anyone. Pro takes 0% commission on appointments.
            </Reveal>
            <Reveal instant delay={0.1} className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:gap-4 lg:justify-start">
              <CtaButton to={START} className="w-full sm:w-auto">Create Your Booking Page <ArrowRight size={16} /></CtaButton>
              <Link to="/team/book-a-demo-for-meeticulous" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[color:var(--ca-ink)] transition-colors hover:text-[color:var(--ca-primary)] hover:no-underline">
                Book A Demo <ArrowRight size={15} />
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

      {/* ═══════════════ 3 · SERVICES (editorial ruled cards) ═══════════════ */}
      <section id="usecases" className="px-5 py-12 sm:px-8 lg:py-16">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-3xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Appointment booking software for nutritionists, <span style={{ color: 'var(--ca-primary)' }}>built around how you work.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mx-auto mt-4 text-base text-slate-600" style={{ maxWidth: '34rem' }}>
              From diet plans to weight management, sports and clinical nutrition — clients book any consult in seconds.
            </Reveal>
          </div>
          <ServiceCards items={SERVICES} grid="grid-cols-2 gap-x-3 gap-y-5 sm:gap-x-4 lg:grid-cols-3" linkClass="items-center">
            {(s, i) => (
              <>
                <span className="relative z-10 -mb-[60px]"><Plate share={[180, 120, 150, 90, 210, 100][i]} icon={s.icon} tone={i % 2 ? ZEST : MIDTONE} /></span>
                <span className="block w-full flex-1 rounded-3xl px-3 pb-5 pt-[70px] text-center sm:px-5 transition-colors duration-200 group-hover:brightness-[0.97]" style={{ background: PALE }}>
                  <span className="block font-heading text-[15px] font-bold leading-snug sm:text-[16px]">{s.label}</span>
                  <span className="mt-1 block text-[13px] leading-relaxed text-slate-600">{s.desc}</span>
                </span>
              </>
            )}
          </ServiceCards>
        </div>
      </section>

      {/* ═══════════════ 4 · HOW IT WORKS ("week plan" strip + progress track) ═══════════════ */}
      <section id="how" className="px-5 py-12 sm:px-8 lg:py-16" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-3xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              From &ldquo;when are you free?&rdquo; to a <span style={{ color: 'var(--ca-primary)' }}>confirmed, paid consult.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-4 text-base text-slate-600">
              A simple four-step plan to fill your calendar — no back-and-forth.
            </Reveal>
          </div>
          <StepScene steps={STEPS} art={(i) => <svg viewBox="0 0 160 126" className="h-[84px] w-28">{MEALS[i]}</svg>} base={<span aria-hidden="true" className="mx-auto mt-1.5 block h-1 w-full" style={{ background: 'var(--ca-accent)' }} />} cols="grid-cols-2 lg:grid-cols-4" grid="gap-x-0" artClass="h-[88px]" />
        </div>
      </section>

      {/* ═══════════════ 5 · INTEGRATIONS (inline tool logo row in a copy card) ═══════════════ */}
      <section id="features" className="px-5 py-12 sm:px-8 lg:py-16">
        <div className="mx-auto max-w-4xl">
          <Reveal>
            <div className="mx-auto max-w-3xl text-center">
              <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
                Works with the tools you <span style={{ color: 'var(--ca-primary)' }}>already use.</span>
              </Reveal>
              <Reveal as="p" delay={0.06} className="mt-3 text-base text-slate-600">
                Calendar, video, payments and WhatsApp — Meeticulous fits your practice, no rewiring.
              </Reveal>
            </div>
            {/* a shelf of labelled jars */}
            <div className="mx-auto mt-9 flex max-w-3xl flex-wrap justify-center gap-x-3 gap-y-5 sm:gap-x-4">
              {TOOLS.map((t, i) => (
                <span key={t.name} className="flex w-[100px] flex-col items-center sm:w-[124px]">
                  <span aria-hidden="true" className="h-3.5 w-[68px] rounded-t-md" style={{ background: i % 2 ? 'var(--ca-accent)' : 'var(--ca-primary)' }} />
                  <span className="flex w-full flex-1 flex-col items-center gap-2 rounded-2xl px-1 pb-3.5 pt-3.5" style={{ background: i % 2 ? ZEST : TINT }}>
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white"><ToolMark t={t} size={21} /></span>
                    <span className="text-center text-[12.5px] font-bold leading-tight text-[color:var(--ca-ink)]">{t.name}</span>
                  </span>
                </span>
              ))}
            </div>
          </Reveal>
          <Reveal delay={0.1} className="mt-7 text-center">
            <Link to="/appointment-booking-software" className="inline-flex items-center gap-2 text-sm font-semibold hover:no-underline" style={{ color: 'var(--ca-primary)' }}>
              Explore All Features <ArrowRight size={16} />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 6 · IMPACT (light-green band) ═══════════════ */}
      <section className="px-5 py-12 sm:px-8 lg:py-16" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-3xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Real impact for a <span style={{ color: 'var(--ca-primary)' }}>modern nutrition practice.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-slate-600">
              Less admin, more clients — with 0% Meeticulous platform commission on Pro appointments.
            </Reveal>
          </div>
          <StatRow metrics={METRICS} figure={(v, i) => <Slice i={i}>{v}</Slice>} className="mt-9 grid-cols-2" />
        </div>
      </section>

      {/* ═══════════════ 7 · TESTIMONIALS (offset 3-up grid) ═══════════════ */}
      <section className="px-5 py-12 sm:px-8 lg:py-16">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-3xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              What hosts say about <span style={{ color: 'var(--ca-primary)' }}>Meeticulous.</span>
            </Reveal>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {TESTIMONIALS.map((t, i) => (
              <Reveal key={t.name} delay={(i % 2) * 0.06} className="h-full">
                {/* a recipe card: index tab, heading rule, ruled lines */}
                <figure className="flex h-full flex-col">
                  <span aria-hidden="true" className={`flex h-6 w-14 items-center justify-center rounded-t-md ${i % 2 ? 'ml-auto mr-6' : 'ml-6'}`} style={{ background: i % 2 ? ZEST : TINT, color: 'var(--ca-primary)' }}><Leaf size={14} /></span>
                  <span className="flex flex-1 flex-col rounded-lg border-2 bg-white px-5 pb-4 pt-2.5" style={{ borderColor: i % 2 ? ZEST : TINT }}>
                    <span aria-hidden="true" className="block h-0.5 rounded-full" style={{ background: 'var(--ca-accent)' }} />
                    <blockquote className="flex-1 text-[14.5px] font-medium text-[color:var(--ca-ink)]" style={{ lineHeight: '28px', backgroundImage: `repeating-linear-gradient(180deg, transparent 0 27px, ${HAIR} 27px 28px)` }}>&ldquo;{t.quote}&rdquo;</blockquote>
                    <Person t={t} className="mt-3" />
                  </span>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════ 8 · COMPARISON (two side-by-side cards) ═══════════════ */}
      <section className="px-5 py-12 sm:px-8 lg:py-16" style={{ background: 'var(--ca-grey)' }}>
        <div className="mx-auto max-w-4xl">
          <div className="mx-auto max-w-3xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Old booking vs <span style={{ color: 'var(--ca-primary)' }}>online booking.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-slate-600">
              See what changes for your day when clients book themselves.
            </Reveal>
          </div>
          <ComparePair old={COMPARE.old.points} now={COMPARE.now.points} oldTitle={COMPARE.old.label} nowTitle={COMPARE.now.label} art={(good) => <Fridge good={good} />} compact />
        </div>
      </section>

      {/* ═══════════════ 9 · PRICING (Free + Premium two cards) ═══════════════ */}
      <section id="pricing" className="px-5 py-12 sm:px-8 lg:py-16">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-3xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Start small. <span style={{ color: 'var(--ca-primary)' }}>Grow as your practice does.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-4 text-base text-slate-600">
              Choose a plan that fits your practice today. Upgrade when you need more.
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

          <div className="mx-auto mt-12 grid max-w-3xl gap-x-5 gap-y-10 sm:auto-rows-fr sm:grid-cols-2">
            {/* Free */}
            <Reveal className="relative">
              <LunchHandle pro={false} />
              <div className="relative flex h-full flex-col overflow-hidden rounded-3xl border-2 bg-white p-6 pt-0" style={{ borderColor: HAIR }}>
                <span aria-hidden="true" className="-mx-6 mb-5 flex h-5 items-end justify-center border-b-[3px]" style={{ borderColor: MIDTONE }}><span className="h-4 w-10 translate-y-2 rounded-md" style={{ background: 'var(--ca-accent)' }} /></span>
                <div className="font-heading text-lg font-bold">{FREE_PLAN.name}</div>
                <p className="mt-1 text-sm text-slate-600">Everything you need to get booked.</p>
                <div className="mt-4 flex items-end gap-1">
                  <span className="pb-1 text-xl font-bold">₹</span>
                  <span className="font-heading text-4xl font-extrabold tracking-tight">0</span>
                  <span className="pb-1.5 text-sm text-slate-600">/month</span>
                </div>
                <p className="mt-1.5 text-xs font-semibold text-slate-600">Free forever · 9% per booking</p>
                <ul className="mt-4 flex flex-col gap-2">
                  {FREE_PLAN.features.slice(0, 5).map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-slate-600">
                      <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-primary)' }} /> <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-auto pt-5">
                  <CtaButton to={START} variant="ghost" className="w-full">Start on the Free Plan</CtaButton>
                </div>
              </div>
            </Reveal>

            {/* Premium — recommended */}
            <Reveal delay={0.08} className="relative">
              <LunchHandle pro={true} />
              <div className="relative flex h-full flex-col overflow-hidden rounded-3xl border-2 bg-white p-6 pt-0" style={{ borderColor: 'var(--ca-primary)' }}>
                <span aria-hidden="true" className="-mx-6 mb-5 flex h-5 items-end justify-center border-b-[3px]" style={{ borderColor: 'var(--ca-primary)' }}><span className="h-4 w-10 translate-y-2 rounded-md" style={{ background: 'var(--ca-accent)' }} /></span>
                <div className="flex items-center gap-2">
                  <div className="font-heading text-lg font-bold">{PREMIUM_PLAN.name}</div>
                  <span className="rounded-full px-2 py-0.5 text-[12px] font-bold text-white" style={{ background: 'var(--ca-primary)' }}>Recommended</span>
                </div>
                <p className="mt-1 text-sm text-slate-600">0% Meeticulous platform commission on Pro appointments. Automate the rest.</p>
                <div className="mt-4 flex items-end gap-1">
                  <span className="pb-1 text-xl font-bold" style={{ color: 'var(--ca-primary)' }}>₹</span>
                  <span className="font-heading text-4xl font-extrabold tracking-tight" style={{ color: 'var(--ca-primary)' }}>{yearly ? PREMIUM_YEARLY_PER_MONTH : PREMIUM_PLAN.monthly}</span>
                  <span className="pb-1.5 text-sm text-slate-600">/month</span>
                  {yearly && <span className="pb-1.5 ml-1 text-sm text-slate-600 line-through">₹{PREMIUM_PLAN.monthly}</span>}
                </div>
                <p className="mt-1.5 text-xs font-semibold text-slate-600">{yearly ? `Billed ₹${PREMIUM_PLAN.yearly.toLocaleString('en-IN')}/year · GST included` : 'Billed monthly · GST included'}</p>
                <ul className="mt-4 flex flex-col gap-2">
                  <li className="flex items-start gap-2.5 text-sm font-semibold text-[color:var(--ca-ink)]">
                    <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-primary)' }} /> <span>Everything in Starter</span>
                  </li>
                  {PREMIUM_PLAN.features.slice(0, 4).map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-slate-600">
                      <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-primary)' }} /> <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-auto pt-5">
                  <CtaButton to={START_PRO} className="w-full">Go Pro</CtaButton>
                </div>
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

      {/* ═══════════════ 10 · ABOUT (statement + 2x2 trust grid + ImgSlot cluster) ═══════════════ */}
      <section className="px-5 py-12 sm:px-8 lg:py-16" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-16">
          {/* About illustration */}
          <Reveal className="order-2 w-full lg:order-1">
            <img src="/images/ca-about.png" alt="Meeticulous mascots with a laptop, booking calendar and checklist" loading="lazy" width={588} height={425} className="mx-auto h-auto w-full max-w-xl object-contain" />
          </Reveal>

          <div className="order-1 text-center lg:order-2 lg:text-left">
            <Reveal as="h2" delay={0.04} className="font-heading text-2xl font-extrabold leading-snug tracking-tight sm:text-3xl">
              Small practices deserve <span style={{ color: 'var(--ca-primary)' }}>better tools.</span>
            </Reveal>
            <Reveal as="p" delay={0.08} className="mt-5 text-base leading-relaxed text-slate-600">
              Meeticulous was built to make appointment-based practices easier to run. Instead of stitching together calendars, DMs, spreadsheets and payment tools, nutritionists can manage their client consults from one clean platform. Built for Indian professionals, designed for the way modern practices actually work.
            </Reveal>
            <Reveal delay={0.12} className="mt-8 grid grid-cols-2 gap-3">
              {TRUST_STRIP.map((it) => (
                <div key={it.value} className="flex flex-col rounded-[14px] border border-black/[0.08] bg-white p-4 text-left">
                  <it.icon size={18} style={{ color: 'var(--ca-primary)' }} />
                  <div className="mt-2 text-sm font-bold text-[color:var(--ca-ink)]">{it.value}</div>
                  <p className="mt-0.5 text-xs leading-snug text-slate-600">{it.label}</p>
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
