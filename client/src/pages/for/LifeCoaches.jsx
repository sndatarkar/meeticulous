// Below the hero — The trail: services on a signpost · steps as camps up a mountain · figures on compasses · testimonials on postcards · lost against marked path · backpack-tag pricing.
// (Where the older notes below differ, this line wins.)
//
// /for/life-coaches — bespoke, conversion-focused landing page for life &
// wellness coaches in India. (Sept release rebuild.)
//
// STANDALONE page (not the data-driven ProfessionLanding template). Bespoke route
// PRECEDES /for/:profession in App.jsx. Keep in sync: App.jsx, prerender.mjs,
// sitemapService.js, Navbar "Who it's for" menu. (The main thread wires those.)
//
// Section ORDER follows CharteredAccountants; each section is its OWN design in a
// warm EDITORIAL system (forest green + terracotta on warm paper — growth,
// transformation, human warmth; NOT clinical). Mechanics unique to this page:
// editorial display hero with a single tall image + upward-arc motif · editorial
// numbered offering rows · rising "journey" line with milestone dots · unified
// logo-row strip · warm big-numeral impact band · magazine pull-quote testimonials
// · split editorial before/after · two-card pricing · drop-cap about statement.
// Only nav/hero shell/footer (shared shell) may resemble sibling pages.
//
// IMAGES: intentional EMPTY ImgSlot placeholders with descriptive aria-label.
//
// HONESTY: scheduling + payment tool, not a coaching-outcomes product. Coaches are
// NOT medical; testimonials are real, consented Meeticulous hosts (data/testimonials.js) — never client life
// outcomes. Trust facts are verifiable; JSON-LD has NO aggregateRating.
//
// A11Y: single <h1>, ordered headings, real <button>/<a>, aria-labels on the
// menu/accordion/pricing switch, AA-contrast palette, visible focus, no hover
// uplift, Reveal guards its own motion.

import { useState } from 'react';
import { Compass as CompassIcon } from 'lucide-react';
import IconArt from '../../components/common/IconArt';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight, Check, 
  CalendarCheck, LayoutDashboard, Share2, BellRing,
  Compass, Target, Sparkles, Leaf, Sunrise, Users,
  Landmark, ShieldCheck, BadgePercent, Lock,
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
import { HAIR, TINT, PALE, MIDTONE, ServiceCards, StepScene, StatRow, ComparePair, Person } from './handParts';
import { FEES_LINE, GOODS_FAQ } from './planFacts';

const START = '/become-a-host';      // real host signup funnel
const START_PRO = '/become-a-host?plan=premium'; // Go Pro carries plan intent (B9)
const GLOW = '#F6A46A';           // light warm terracotta — accent text on dark green (high contrast)

/* ─────────────────────────────  CONTENT  ────────────────────────────── */

const SLOT_ICON = CompassIcon; // stands in for the removed mascot art
const HERO_TRUST = ['No credit card required', 'Setup in minutes', 'Built for Indian coaches'];

// Editorial numbered offering rows — the sessions a coach sells.
const SERVICES = [
  { icon: Compass, label: 'Discovery Call', desc: 'A paid intro call to see if you are the right fit.' },
  { icon: Target, label: '1:1 Coaching Session', desc: 'One-on-one sessions, booked and paid in advance.' },
  { icon: Sparkles, label: 'Life & Mindset Coaching', desc: 'Clarity, habits and personal growth work.' },
  { icon: Leaf, label: 'Wellness & Wellbeing', desc: 'Stress, balance and lifestyle sessions.' },
  { icon: Sunrise, label: 'Paid Discovery Calls', desc: 'Short paid intro calls that bring serious clients.' },
  { icon: Users, label: 'Recorded Courses', desc: 'Sell a recorded course or a digital workbook alongside your 1:1s.' },
];

// Rising "journey" milestones.
const STEPS = [
  { title: 'Set up your sessions', icon: LayoutDashboard, desc: 'Add your services, fees and availability in minutes.' },
  { title: 'Share your link', icon: Share2, desc: 'Put it in your bio, DMs or newsletter — one calm link.' },
  { title: 'Clients book & pay', icon: CalendarCheck, desc: 'They pick a time and pay upfront — no back-and-forth.' },
  { title: 'Everyone gets reminded', icon: BellRing, desc: 'Automatic confirmations and reminders before each session.' },
];

// Logo-row strip — REAL BAS integrations only.
const TOOLS = [
  { name: 'Google Calendar', icon: 'google-calendar' },
  { name: 'Google Meet', logo: '/images/logos/google-meet.svg' },
  { name: 'Razorpay', logo: razorpayLogo },
  { name: 'PhonePe (UPI)', logo: '/images/logos/phonepe.svg' },
  { name: 'WhatsApp', logo: '/images/logos/whatsapp.svg' },
  { name: 'Email', logo: '/images/logos/email.svg' },
];

// Warm big-numeral impact band.
const METRICS = [
  { v: '24/7', l: 'Sessions, day or night', note: 'Your booking page never sleeps — clients reserve sessions any time.' },
  { v: '0%', l: 'Appointment commission on Pro', note: 'On appointments. Gateway charges and TDS/TCS apply separately.' },
  { v: '₹0', l: 'To get started', note: 'Free forever plan — no card, no lock-in.' },
  { v: 'GST', l: 'Clear on fees', note: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service.' },
];

// Real, consented hosts only (data/testimonials.js). Invented quotes removed 2026-12-10.
const TESTIMONIALS = pickTestimonials(['Performance Marketer', 'Salesforce Developer'], 4);

// Before / after — a coach's day without vs with Meeticulous.
const OLD_WAY = [
  { title: 'DM tag for every session', desc: 'Clients message to find a time; you reply between sessions.' },
  { title: 'No-shows waste your day', desc: 'A missed session is a slot you cannot fill.' },
  { title: 'Chasing session fees', desc: 'You follow up for payment after the session.' },
  { title: 'Clients scattered everywhere', desc: 'Notes across DMs, chats, notebooks and email.' },
  { title: 'Double-booked slots', desc: 'Two clients penciled into the same hour by hand.' },
];
const NEW_WAY = [
  { title: 'One calm booking link', desc: 'Share it in your bio; clients pick a slot, 24/7.' },
  { title: 'Automatic reminders', desc: 'WhatsApp and email reminders cut no-shows.' },
  { title: 'Fees collected upfront', desc: 'Session fee taken at booking, over UPI or card.' },
  { title: 'Every client in one place', desc: 'Sessions, history and notes in a single dashboard.' },
  { title: 'Conflict-free calendar', desc: 'Availability stays accurate — no double-booked sessions.' },
];

// Trust facts — verifiable only.
const TRUST_STRIP = [
  { icon: Lock, value: 'Razorpay', label: 'Every payment signature-verified on our servers' },
  { icon: Landmark, value: 'Encrypted', label: 'In transit and at rest, under India’s DPDP Act 2023' },
  { icon: ShieldCheck, value: 'DPDP 2023', label: 'Operated under India’s data protection law' },
  { icon: BadgePercent, value: '0%', label: 'Meeticulous platform commission on Pro appointments' },
];

const FAQ = [
  { q: 'Is Meeticulous suitable for life and wellness coaches?', a: 'Yes, for one-to-one sessions, plus courses and digital products. Meeticulous manages your sessions, availability, clients and communication from one place — so you can focus on coaching, not coordination.' },
  { q: 'Can clients book coaching sessions online?', a: 'Yes. A client opens your booking link, chooses a session such as a discovery call or a 1:1, picks a convenient time and confirms — no DMs or waiting for a reply.' },
  { q: 'Can I take a paid discovery call?', a: 'Yes. Create a paid intro or discovery call with its own fee and duration. Clients pay upfront through Razorpay when they book, so you only spend time on committed clients.' },
  { q: 'Can I share my booking link in my Instagram bio?', a: 'Yes. Your link works anywhere — put it in your Instagram or LinkedIn bio, your newsletter or your DMs. One link handles all your booking requests.' },
  { q: 'Can I collect session fees online?', a: 'Yes. Collect fees upfront through Razorpay — UPI, cards or netbanking — before the session.' },
  { q: 'Can I sell coaching packages or run group sessions?', a: 'You can offer as many 1:1 session types as you like, each with its own duration, fee and availability, and sell courses or digital products alongside them. Multi-session packages, recurring bookings and group sessions are not available yet; each session is booked and paid for on its own.' },
  { q: 'Can I run online sessions?', a: 'Yes. Offer online sessions with automatic Google Meet links, or mark a service as in-person — or both. The client picks the mode that suits them.' },
  { q: 'Is there a free plan?', a: 'Yes. The Starter plan is free forever — an online booking page, unlimited paid services and bookings, UPI payments, and 24-hour and 1-hour reminders — with a 9% commission per paid appointment. Pro takes appointment commission to 0% and adds WhatsApp automation and growth tools.' },
  GOODS_FAQ,
];


/* ─────────────────────────────  PRIMITIVES  ────────────────────────────── */

const CLAY = 'color-mix(in srgb, var(--ca-accent) 24%, white)';
/* One stretch of the climb with its camp; the next stretch starts where it ends. */
function Camp({ i, icon: Icon }) {
  const y0 = 172 - i * 30; const y1 = y0 - 30; const mid = (y0 + y1) / 2;
  return (
    <svg viewBox="0 0 288 200" className="mx-auto block h-auto w-72 lg:w-full">
      <path d={`M0 ${y0}Q72 ${y0 - 4} 144 ${mid}T288 ${y1}V200H0Z`} fill={MIDTONE} /><path d={`M0 ${y0 + 14}Q72 ${y0 + 10} 144 ${mid + 14}T288 ${y1 + 14}V200H0Z`} fill="var(--ca-primary)" />
      <path d={`M0 ${y0 + 24}Q72 ${y0 + 20} 144 ${mid + 24}T288 ${y1 + 24}`} fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="8 9" strokeLinecap="round" />
      <g transform={`translate(144 ${mid})`}>
        <path d="M-44 4 0-54 44 4Z" fill={i % 2 ? 'var(--ca-primary)' : 'var(--ca-accent)'} strokeLinejoin="round" /><path d="M-14 4 0-28 14 4Z" fill="#fff" />
        {i === 3 && <path d="M56 6v-68l30 11-30 11" fill="var(--ca-accent)" stroke="var(--ca-ink)" strokeWidth="3.5" strokeLinejoin="round" />}
      </g>
      <g transform={`translate(${i === 3 ? 66 : 202} ${i === 3 ? mid - 62 : mid - 74})`} color="var(--ca-ink)"><circle cx="13" cy="13" r="22" fill="#fff" /><Icon size={26} /></g>
    </svg>
  );
}
function Compass4({ children, turn }) {
  return (
    <div className="relative mx-auto h-[176px] w-[176px]">
      <svg aria-hidden="true" viewBox="0 0 176 176" className="absolute inset-0 h-full w-full" fill="none">
        <circle cx="88" cy="88" r="84" fill="#fff" stroke="var(--ca-primary)" strokeWidth="7" /><circle cx="88" cy="88" r="70" stroke="var(--ca-accent)" strokeWidth="7" strokeDasharray="2 7.16" />
        <g transform={`rotate(${turn} 88 88)`}><path d="M88 10 98 40H78Z" fill="var(--ca-accent)" /><path d="M88 166 98 136H78Z" fill="var(--ca-ink)" /></g>
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-heading text-3xl font-extrabold tracking-tight text-[color:var(--ca-ink)]">{children}</span>
    </div>
  );
}
/* Going round in circles, or a waymarked path. */
function Path({ good }) {
  return (
    <svg viewBox="0 0 240 124" className="h-32 w-60" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {good
        ? <><path d="M8 112C60 112 50 70 104 70s50-44 122-46" stroke="var(--ca-primary)" strokeWidth="7" strokeDasharray="1 14" /><path d="M56 100V62l22 9-22 9M132 66V28l22 9-22 9M224 24V-2" stroke="var(--ca-ink)" strokeWidth="4" fill="var(--ca-accent)" /><circle cx="224" cy="24" r="9" fill="var(--ca-accent)" /></>
        : <><path d="M8 108c50 6 90-20 74-52S20 44 50 80s92 22 96-22-60-40-46 8 74 52 84 10" stroke="#94a3b8" strokeWidth="7" strokeDasharray="1 14" /><path d="M202 44q0-16 14-16t14 14c0 12-14 10-14 24M216 82v1" stroke="#64748b" strokeWidth="7" /></>}
    </svg>
  );
}
/* Strap of a backpack tag. */
function Strap({ pro }) {
  return <span aria-hidden="true" className="absolute left-1/2 top-0 z-10 h-16 w-8 -translate-x-1/2 -translate-y-10 rounded-full border-[7px]" style={{ borderColor: pro ? 'var(--ca-accent)' : MIDTONE }} />;
}

function CtaButton({ to, children, variant = 'solid', className = '' }) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition-all hover:no-underline';
  const styles = {
    solid: 'text-white shadow-[0_4px_14px_rgba(22,101,52,0.22)] hover:brightness-110',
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


/* Smoothly-animated single-open FAQ accordion, two columns. */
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
          className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-semibold text-[color:var(--ca-ink)]"
        >
          {f.q}
          <Compass size={27} aria-hidden="true" className="flex-shrink-0 transition-transform duration-200 motion-reduce:transition-none" style={{ color: isOpen ? 'var(--ca-accent)' : 'var(--ca-primary)', transform: isOpen ? 'rotate(90deg)' : 'none' }} />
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

export default function LifeCoaches() {
  useLenis();
  const [yearly, setYearly] = useState(true);

  const canonical = `${SITE_URL}/for/life-coaches`;
  const seo = {
    title: 'Appointment Booking for Life Coaches in India | Meeticulous',
    description: 'Appointment booking software for life and wellness coaches in India. Clients book sessions and discovery calls online. 0% appointment commission on Pro.',
    keywords: 'appointment booking software for coaches, life coach scheduling software india, book coaching session online, wellness coach booking page, paid discovery call scheduling, coaching appointment software',
    ogTitle: 'Your practice runs on sessions. Let Meeticulous schedule them.',
    ogDescription: 'Clients book coaching sessions, pay upfront and get WhatsApp reminders — automatically. A calm booking page for life and wellness coaches in India.',
  };

  // One @graph (WebSite · Organization · WebPage · SoftwareApplication · Service ·
  // HowTo · FAQPage · BreadcrumbList), cross-linked by @id. See seo.js. No
  // aggregateRating by design — a profession page has no reviews of its own.
  const jsonLd = professionGraphJsonLd({
    canonical,
    name: seo.title,
    description: seo.description,
    breadcrumbName: 'For Life & Wellness Coaches',
    serviceType: 'Appointment booking software for life and wellness coaches',
    steps: STEPS,
    faqs: FAQ,
    appOffers: [
      { price: 0, name: `${FREE_PLAN.name} plan` },
      { price: PREMIUM_PLAN.yearly, name: `${PREMIUM_PLAN.name} plan (yearly)` },
    ],
  });

  // Warm editorial palette — legacy --ca-* var names kept so shared classNames work.
  const styleVars = {
    '--ca-primary': '#166534', // green-800 — text/links/fills, AA on white (~6.5:1)
    '--ca-accent': '#C2410C',  // terracotta orange-700 — AA on white (~5:1)
    '--ca-ink': '#1C2B22',     // deep forest-charcoal text
    '--ca-cream': '#FAF6F0',   // warm paper section bg
    '--ca-grey': '#F1F0EA',    // warm light section bg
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
        themeColor="#166534"
        ogTitle={seo.ogTitle}
        ogDescription={seo.ogDescription}
        image={ogCard('for-life-coaches')}
        jsonLd={jsonLd}
      />

      {/* ═══════════════ 2 · HERO (framed wide scene + text over white left half) ═══════════════ */}
      <section id="top" className="relative nav-bleed lg:flex lg:flex-col lg:min-h-[calc(100svh_-_var(--public-nav-h))]" style={{ background: "linear-gradient(135deg, #FAF6F0 0%, #FBF8F3 45%, var(--mt-white) 72%)" }}>
        {/* DESKTOP — wide scene as the hero background; the photo's white left half holds the text. */}
        <img
          src="/images/hero/life-coach-hero-wide.webp"
          alt="A life coach in an upbeat one-to-one session with a client across a desk."
          width={1670}
          height={941}
          className="pointer-events-none absolute inset-0 z-0 hidden h-full w-full object-cover object-[50%_85%] lg:block"
        />
        {/* TEXT — left-aligned, over the white area on desktop. */}
        <div className="relative z-10 flex items-center px-5 sm:px-8 lg:flex-1 lg:py-16 lg:pl-[max(2rem,calc((100vw_-_80rem)/2))] lg:pr-8">
          <div className="w-full py-14 text-center sm:py-16 lg:max-w-[36rem] lg:py-0 lg:text-left">
            <Reveal as="h1" instant className="font-heading text-[clamp(1.5rem,3.6vw,2.7rem)] font-extrabold leading-[1.05] tracking-[-0.03em] text-[color:var(--ca-ink)]">
              Appointment booking software for{' '}
              <span style={{ color: 'var(--ca-primary)' }}>life coaches.</span> Sessions paid before they start.
            </Reveal>
            <Reveal as="p" instant delay={0.05} className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-neutral-600 sm:text-lg lg:mx-0">
              Meeticulous is appointment booking software for life coaches — stop losing clients in your DMs; they book sessions, pay upfront, and get reminded, so you coach instead of coordinating. Pro takes 0% commission on appointments.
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
                  <Check size={14} style={{ color: 'var(--ca-accent)' }} /> {t}
                </span>
              ))}
            </Reveal>
          </div>
        </div>

      </section>

      {/* ═══════════════ 3 · SERVICES (editorial numbered offering rows) ═══════════════ */}
      <section id="usecases" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-4xl">
          <div className="max-w-2xl">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Appointment booking software for life coaches, <span style={{ color: 'var(--ca-primary)' }}>built around how you work.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-4 text-base text-neutral-500">
              From discovery calls to 1:1s and courses — manage every session in one place.
            </Reveal>
          </div>
          {/* boards on a trail signpost, pointing both ways */}
          <div className="relative">
            <span aria-hidden="true" className="absolute bottom-20 left-1/2 top-4 w-5 -translate-x-1/2 rounded-t-full" style={{ background: 'color-mix(in srgb, var(--ca-accent) 55%, var(--ca-ink))' }} />
            <ServiceCards items={SERVICES} cols={1} grid="relative gap-5">
              {(s, i) => (
                <span
                  className={`flex w-full items-center gap-5 py-5 text-white transition-[filter] duration-200 group-hover:brightness-110 sm:w-[82%] ${i % 2 ? 'pl-12 pr-6 sm:self-start sm:pr-10' : 'pl-6 pr-12 sm:self-end sm:pl-10'}`}
                  style={{ background: i % 2 ? 'var(--ca-accent)' : 'var(--ca-primary)', clipPath: i % 2 ? 'polygon(34px 0,100% 0,100% 100%,34px 100%,0 50%)' : 'polygon(0 0,calc(100% - 34px) 0,100% 50%,calc(100% - 34px) 100%,0 100%)' }}
                >
                  <s.icon size={30} aria-hidden="true" className="flex-shrink-0" />
                  <span><span className="block font-heading text-[17.5px] font-bold">{s.label}</span><span className="mt-1 block text-[14px] leading-relaxed text-white/90">{s.desc}</span></span>
                </span>
              )}
            </ServiceCards>
          </div>
        </div>
      </section>

      {/* ═══════════════ 4 · HOW IT WORKS (rising journey line) ═══════════════ */}
      <section id="how" className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-3xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              From first message to a <span style={{ color: 'var(--ca-primary)' }}>paid, confirmed session.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-neutral-500">
              From &ldquo;when are you free?&rdquo; to a booked session — in four gentle steps.
            </Reveal>
          </div>
          <StepScene steps={STEPS} grid="gap-x-0" artClass="" art={(i, st) => <Camp i={i} icon={st.icon} />} />
        </div>
      </section>

      {/* ═══════════════ 5 · INTEGRATIONS (unified logo-row strip) ═══════════════ */}
      <section id="features" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Works with the tools you <span style={{ color: 'var(--ca-primary)' }}>already use.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-neutral-500">
              Calendar, video, payments and WhatsApp — Meeticulous fits your workflow, no rewiring.
            </Reveal>
          </div>
          <Reveal delay={0.08} className="mt-12 grid grid-cols-2 gap-px overflow-hidden rounded-[20px] border border-black/[0.08] bg-black/[0.06] sm:grid-cols-3 lg:grid-cols-6">
            {TOOLS.map((t) => (
              <div key={t.name} className="flex flex-col items-center justify-center gap-3 bg-white px-4 py-8 text-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[color:var(--ca-grey)]">
                  {t.logo ? <img src={t.logo} alt="" loading="lazy" className="h-6 w-6 object-contain" /> : <ToolLogo name={t.icon} size={24} className="h-6 w-6" />}
                </span>
                <span className="text-[13px] font-bold leading-tight text-[color:var(--ca-ink)]">{t.name}</span>
              </div>
            ))}
          </Reveal>
          <Reveal delay={0.1} className="mt-10 text-center">
            <Link to="/appointment-booking-software" className="inline-flex items-center gap-2 text-sm font-semibold hover:no-underline" style={{ color: 'var(--ca-primary)' }}>
              Explore All Features <ArrowRight size={16} />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 6 · IMPACT (warm big-numeral band) ═══════════════ */}
      <section className="px-5 py-16 sm:px-8 lg:py-20" style={{ background: 'linear-gradient(180deg, var(--ca-cream) 0%, #F3E7D7 100%)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Real impact for <span style={{ color: 'var(--ca-primary)' }}>a modern coaching practice.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-neutral-600">
              Less admin, more presence — with 0% Meeticulous platform commission on Pro appointments.
            </Reveal>
          </div>
          <StatRow metrics={METRICS} className="" figure={(v, i) => <Compass4 turn={[20, 65, -35, 110][i]}>{v}</Compass4>} />
        </div>
      </section>

      {/* ═══════════════ 7 · TESTIMONIALS (magazine pull-quotes) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-5xl">
          <div className="max-w-2xl">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              In their <span style={{ color: 'var(--ca-primary)' }}>own words.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-neutral-500">
              How hosts book more paid sessions and cut the admin with Meeticulous.
            </Reveal>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {TESTIMONIALS.map((t, i) => (
              <Reveal key={t.name} delay={(i % 2) * 0.06} className="h-full">
                {/* a postcard: message, divider, stamp and postmark */}
                <figure className="grid h-full grid-cols-[1fr_auto] gap-5 rounded-lg border-2 p-6 sm:p-7" style={{ borderColor: i % 3 ? CLAY : TINT, background: i % 3 ? 'var(--ca-cream)' : PALE }}>
                  <div className="flex flex-col border-r-2 pr-5" style={{ borderColor: HAIR }}>
                    <blockquote className="flex-1 text-[15.5px] font-medium leading-relaxed text-[color:var(--ca-ink)]">&ldquo;{t.quote}&rdquo;</blockquote>
                    <Person t={t} className="mt-5" />
                  </div>
                  <span aria-hidden="true" className="relative">
                    <span className="flex h-20 w-16 items-center justify-center border-4 border-dotted border-white text-white" style={{ background: i % 2 ? 'var(--ca-accent)' : 'var(--ca-primary)' }}><Compass size={30} /></span>
                    <svg viewBox="0 0 80 40" className="absolute -left-9 top-14 h-10 w-20" fill="none" stroke="var(--ca-ink)" strokeWidth="2" opacity=".55"><path d="M0 8q10-8 20 0t20 0 20 0 20 0M0 20q10-8 20 0t20 0 20 0 20 0M0 32q10-8 20 0t20 0 20 0 20 0" /></svg>
                    <span className="mt-9 block h-0.5 w-16" style={{ background: HAIR }} /><span className="mt-3 block h-0.5 w-16" style={{ background: HAIR }} />
                  </span>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════ 8 · COMPARISON (split editorial columns) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-grey)' }}>
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Trade the busywork for <span style={{ color: 'var(--ca-primary)' }}>a calmer way to work.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-neutral-500">See a coach&apos;s day before and after Meeticulous.</Reveal>
          </div>
          <ComparePair old={OLD_WAY} now={NEW_WAY} oldTitle="The manual way" art={(good) => <Path good={good} />} />
        </div>
      </section>

      {/* ═══════════════ 9 · PRICING (Free + Premium two cards) ═══════════════ */}
      <section id="pricing" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-4xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Start small. <span style={{ color: 'var(--ca-primary)' }}>Grow as your practice does.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-4 text-base text-neutral-500">
              Choose a plan that fits your practice today. Upgrade when you need more.
            </Reveal>
          </div>

          <Reveal delay={0.08} className="mt-8 flex items-center justify-center gap-3">
            <button type="button" onClick={() => setYearly(false)} className={`text-sm font-semibold transition-colors ${!yearly ? 'text-[color:var(--ca-ink)]' : 'text-neutral-500'}`}>Monthly</button>
            <button type="button" role="switch" aria-checked={yearly} aria-label="Toggle monthly or yearly billing" onClick={() => setYearly((v) => !v)} className="relative h-6 w-11 rounded-full transition-colors" style={{ background: yearly ? 'var(--ca-primary)' : '#cbd5e1', minHeight: 0 }}>
              <span className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all" style={{ left: yearly ? '22px' : '2px' }} />
            </button>
            <button type="button" onClick={() => setYearly(true)} className={`text-sm font-semibold transition-colors ${yearly ? 'text-[color:var(--ca-ink)]' : 'text-neutral-500'}`}>
              Yearly <span className="ml-1 rounded-full px-2 py-0.5 text-xs font-bold" style={{ background: 'color-mix(in srgb, var(--ca-primary) 12%, transparent)', color: 'var(--ca-ink)' }}>Save {PREMIUM_ANNUAL_SAVE_PCT}%</span>
            </button>
          </Reveal>

          <div className="mt-20 grid auto-rows-fr gap-x-6 gap-y-16 sm:grid-cols-2">
            {/* Starter (free) */}
            <Reveal className="relative">
              <Strap pro={false} />
              <div className="relative flex h-full min-h-[32rem] flex-col overflow-hidden rounded-3xl border-2 border-black/10 bg-white p-7 pt-3">
                <span aria-hidden="true" className="mx-auto mb-5 block h-7 w-7 rounded-full border-[6px] bg-white" style={{ borderColor: MIDTONE }} />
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
                      <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-accent)' }} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <CtaButton to={START} variant="ghost" className="mt-7 w-full">Claim Your Free Link</CtaButton>
              </div>
            </Reveal>

            {/* Pro (premium) — recommended */}
            <Reveal delay={0.08} className="relative">
              <Strap pro={true} />
              <div className="relative flex h-full min-h-[32rem] flex-col overflow-hidden rounded-3xl border-2 bg-white p-7 pt-3" style={{ borderColor: 'var(--ca-primary)' }}>
                <span aria-hidden="true" className="mx-auto mb-5 block h-7 w-7 rounded-full border-[6px] bg-white" style={{ borderColor: 'var(--ca-primary)' }} />
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="font-heading text-lg font-bold">{PREMIUM_PLAN.name}</div>
                    <span className="rounded-full px-2 py-0.5 text-[12px] font-bold text-white" style={{ background: 'var(--ca-primary)' }}>Recommended</span>
                  </div>
                  {yearly && <span className="rounded-full px-2.5 py-0.5 text-xs font-bold text-white" style={{ background: 'var(--ca-accent)' }}>Save {PREMIUM_ANNUAL_SAVE_PCT}%</span>}
                </div>
                <p className="mt-1 text-sm text-neutral-500">0% Meeticulous platform commission on Pro appointments. Automate the rest.</p>
                <div className="mt-6 flex items-end gap-1">
                  <span className="pb-1.5 text-2xl font-bold" style={{ color: 'var(--ca-primary)' }}>₹</span>
                  <span className="font-heading text-5xl font-extrabold tracking-tight" style={{ color: 'var(--ca-primary)' }}>{yearly ? PREMIUM_YEARLY_PER_MONTH : PREMIUM_PLAN.monthly}</span>
                  <span className="pb-2 text-sm text-neutral-500">/month</span>
                  {yearly && <span className="ml-1 pb-2 text-sm text-muted line-through">₹{PREMIUM_PLAN.monthly}</span>}
                </div>
                <p className="mt-1.5 text-xs font-semibold text-neutral-500">{yearly ? `Billed ₹${PREMIUM_PLAN.yearly.toLocaleString('en-IN')}/year · GST included` : 'Billed monthly · GST included'}</p>
                <ul className="mt-6 flex flex-col gap-3 flex-1">
                  <li className="flex items-start gap-2.5 text-sm font-semibold text-[color:var(--ca-ink)]">
                    <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-primary)' }} />
                    <span>Everything in Starter</span>
                  </li>
                  {PREMIUM_PLAN.features.slice(0, 4).map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-neutral-600">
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
            <span className="flex items-center gap-1.5 text-sm text-neutral-500"><Lock size={14} style={{ color: 'var(--ca-accent)' }} /> {FEES_LINE}</span>
            <Link to="/pricing" className="text-sm font-semibold text-neutral-500 underline-offset-4 hover:text-[color:var(--ca-ink)] hover:underline">
              Compare every feature on the full pricing page
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 10 · ABOUT (drop-cap editorial statement + ruled trust rows) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-10" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-2">
          <Reveal><img src="/images/ca-about.png" alt="Meeticulous mascots with a laptop, booking calendar and checklist" loading="lazy" width={588} height={425} className="mx-auto h-auto w-full max-w-xl object-contain" /></Reveal>

        <div className="mx-auto max-w-none">
          <Reveal as="p" delay={0.04} className="font-heading text-[clamp(1.35rem,2.6vw,1.9rem)] font-semibold leading-[1.42] tracking-[-0.01em] text-[color:var(--ca-ink)] first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:font-heading first-letter:text-[4.5rem] first-letter:font-black first-letter:leading-[0.68] first-letter:text-[color:var(--ca-primary)] lg:text-xl lg:first-letter:text-5xl">
            Meeticulous was built to make appointment-based practices easier to run. Instead of stitching together calendars, DMs, notebooks and payment tools, coaches manage every client session from one calm platform — built for Indian professionals, and designed for the way modern practices actually work.
          </Reveal>
          <Reveal delay={0.1} className="mt-12 border-t lg:mt-6 border-black/10">
            {TRUST_STRIP.map((it) => (
              <div key={it.value} className="flex items-center gap-4 border-b border-black/10 py-5 lg:py-2.5">
                <span className="flex h-11 w-11 flex-shrink-0 lg:h-8 lg:w-8 items-center justify-center rounded-xl" style={{ background: 'color-mix(in srgb, var(--ca-primary) 8%, transparent)', color: 'var(--ca-primary)' }}>
                  <it.icon size={20} />
                </span>
                <div className="flex flex-1 flex-col sm:flex-row sm:items-baseline sm:gap-3">
                  <span className="font-heading text-base font-bold text-[color:var(--ca-ink)]">{it.value}</span>
                  <span className="text-sm text-neutral-500">{it.label}</span>
                </div>
              </div>
            ))}
          </Reveal>
          <Reveal delay={0.16} className="mt-8 lg:mt-5">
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
