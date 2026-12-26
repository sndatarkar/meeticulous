// Below the hero — The warm room: services on folded towels · steps as candles burning down · figures in steaming bowls · bamboo-framed testimonials · ruffled against still pool · linen-band pricing.
// (Where the older notes below differ, this line wins.)
//
// /for/spa — bespoke, conversion-focused landing page for spas & wellness
// centres in India. (Profession design rebuild — Sept release train.)
//
// STANDALONE page (not the data-driven ProfessionLanding template). Bespoke route
// PRECEDES /for/:profession in App.jsx. Keep in sync: App.jsx route, prerender.mjs,
// sitemapService.js, Navbar "Spas & Wellness Centres" entry.
//
// DESIGN: a serene SAGE + STONE "quiet luxury" system with lots of breathing room
// — deliberately distinct from every sibling /for/ page. Mechanics unique here:
// split hero (copy left, ImgSlot right — aligned with the other /for/ pages) · a spa TREATMENT
// MENU (leader-dot price-list rows grouped by quiet section labels — not cards,
// not bento) · a light-weight numeral impact band with hairline separators · four
// soft numbered steps on a thin connecting line · a logo row in one soft panel ·
// a serene hairline-divided 3-up of quotes · two soft before/after columns · two
// soft sage pricing cards · a split about with ImgSlot + trust facts · accordion
// FAQ · a sage final CTA with a stone mix-blend glow. Only nav/hero-shell/footer
// may resemble siblings.
//
// IMAGES: intentional EMPTY ImgSlot placeholders with descriptive aria-label.
//
// HONESTY: Meeticulous is a scheduling + payment tool, not a wellness/medical
// product — no treatment or wellness-outcome claims. Testimonials are
// real, consented Meeticulous hosts (data/testimonials.js). Trust facts are verifiable only; JSON-LD has NO aggregateRating.
//
// A11Y: single <h1>, ordered headings, real <button>/<a>, aria-labels on the
// billing switch + accordion, AA-contrast palette (primary ~6:1 on white), visible
// focus, NO hover uplift anywhere, Reveal guards its own motion.

import { useState } from 'react';
import { Flower2 as Flower2Icon } from 'lucide-react';
import IconArt from '../../components/common/IconArt';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight, Check, 
  CalendarCheck, BellRing,LayoutDashboard, Share2,
  Hand, Droplet, Sparkles, Wind, Sun, Leaf,
  Landmark, Lock, ShieldCheck, BadgePercent, Flower2,
} from 'lucide-react';
import Reveal from '../../components/home/Reveal';
import Seo from '../../components/common/Seo';
import { ogCard } from '../../config/ogImages';
import useLenis from '../../hooks/useLenis';
import { SITE_URL, professionGraphJsonLd } from '../../utils/seo';
import {
  FREE_PLAN, PREMIUM_PLAN,
  PREMIUM_ANNUAL_SAVE_PCT, PREMIUM_YEARLY_PER_MONTH } from '../../data/plans';
import razorpayLogo from '../enterprise-v2/assets/logo/razorpay.png';
import PageGuides from '../../components/common/PageGuides';
import PageByline from '../../components/common/PageByline';
import ForFaqIntro from '../../components/common/ForFaqIntro';
import { pickTestimonials } from '../../data/testimonials';
import './forTheme.css';
import { TINT, MIDTONE, StepScene, StatRow, ComparePair, ToolMark, Person } from './handParts';
import { FEES_LINE } from './planFacts';

const START = '/become-a-host';      // real host signup funnel
const START_PRO = '/become-a-host?plan=premium'; // Go Pro carries plan intent (B9)

/* ─────────────────────────────  CONTENT  ────────────────────────────── */

const SLOT_ICON = Flower2Icon; // stands in for the removed mascot art
const HERO_TRUST = ['No credit card required', 'Setup in minutes', 'Built for Indian spas'];

// Spa treatment MENU — grouped, leader-dot rows (not cards, not bento).
const SERVICE_GROUPS = [
  {
    label: 'Massage & Bodywork',
    items: [
      { icon: Hand, label: 'Massage Therapy', desc: 'Swedish, deep-tissue and relaxation massages.' },
      { icon: Droplet, label: 'Body Treatments', desc: 'Scrubs, wraps and hydrotherapy.' },
      { icon: Wind, label: 'Aromatherapy', desc: 'Essential-oil and aroma sessions.' },
    ],
  },
  {
    label: 'Face, Heat & Journeys',
    items: [
      { icon: Sparkles, label: 'Facials & Skincare', desc: 'Facials, glow treatments and skincare.' },
      { icon: Sun, label: 'Sauna & Steam', desc: 'Sauna, steam and heat therapy.' },
      { icon: Leaf, label: 'Spa Journeys', desc: 'Half-day and full-day treatments in one booking.' },
    ],
  },
];

// Four soft numbered steps on a thin connecting line.
const STEPS = [
  { title: 'Set up your treatments', icon: LayoutDashboard, desc: 'Add your services, prices and slots in minutes.' },
  { title: 'Share your booking link', icon: Share2, desc: 'Put it on Instagram, Google or your reception desk — one link.' },
  { title: 'Guests book & pay', icon: CalendarCheck, desc: 'A guest picks a treatment and a time, and pays upfront.' },
  { title: 'Everyone gets reminded', icon: BellRing, desc: 'Automatic confirmations and WhatsApp reminders before every visit.' },
];

// Integration logo row — REAL BAS integrations only.
const TOOLS = [
  { name: 'Google Calendar', icon: 'google-calendar' },
  { name: 'Google Meet', logo: '/images/logos/google-meet.svg' },
  { name: 'WhatsApp', logo: '/images/logos/whatsapp.svg' },
  { name: 'Razorpay', logo: razorpayLogo },
  { name: 'PhonePe (UPI)', logo: '/images/logos/phonepe.svg' },
  { name: 'Email', logo: '/images/logos/email.svg' },
];

// Light-weight numeral impact band.
const METRICS = [
  { v: '24/7', l: 'Appointments, day or night' },
  { v: '0%', l: 'Appointment commission on Pro' },
  { v: '₹0', l: 'To get started' },
  { v: 'GST', l: 'Clear on fees' },
];

// Real, consented hosts only (data/testimonials.js). Invented quotes removed 2026-12-10.
const TESTIMONIALS = pickTestimonials(['Physiotherapist', 'Coworking Space Owner'], 3);

// Before / after — two soft columns.
const OLD_WAY = [
  'Phone rings all day to fix appointment times',
  'No-shows leave treatment rooms empty',
  'Chasing advances at the front desk',
  'A messy paper diary and sticky notes',
  'Two guests booked into one room by hand',
];
const NEW_WAY = [
  'One booking link — guests self-serve 24/7',
  'Payment at booking cuts no-shows',
  'Fees collected upfront over UPI or card',
  'One calm, calendar-synced spa view',
  'Conflict-free slots — no double-booked appointments',
];

// Trust facts — verifiable only.
const TRUST = [
  { icon: Lock, value: 'Razorpay', label: 'Every payment signature-verified on our servers' },
  { icon: Landmark, value: 'Encrypted', label: 'In transit and at rest, under India’s DPDP Act 2023' },
  { icon: ShieldCheck, value: 'DPDP 2023', label: "Operated under India's data protection law" },
  { icon: BadgePercent, value: '0%', label: 'Meeticulous platform commission on Pro appointments' },
];

const FAQ = [
  { q: 'Is Meeticulous suitable for spas and wellness centres?', a: 'Yes, for one therapist’s calendar per account. If your spa has several therapists, each one runs their own account and link for now. Meeticulous manages your services, availability, guest appointments and communication from one place — so your front desk runs without the constant phone calls.' },
  { q: 'Can guests book treatments online?', a: 'Yes. A guest opens your booking link, chooses a treatment such as a massage or facial, picks a convenient time and confirms — no calls or waiting for the desk to reply.' },
  { q: 'Can I take an advance to cut no-shows?', a: 'Guests pay the full price upfront through Razorpay — UPI, cards or netbanking — when they book, which is the simplest way to reduce no-shows. To take only an advance, list a service priced at the advance amount and collect the rest at the spa.' },
  { q: 'Can I sell spa packages and memberships?', a: 'Memberships, yes: set your own tiers and benefits, and members pay by the month or the year. You can also offer half-day and full-day spa journeys as single services. Multi-session packages and recurring appointments are not available yet; each visit is booked and paid for on its own.' },
  { q: 'Can I share my booking link on Instagram?', a: 'Yes. Your link works anywhere — put it in your Instagram bio, on WhatsApp, on Google or on your reception desk. One link handles all your appointment requests.' },
  { q: 'Can I manage multiple therapists and rooms?', a: 'Not in parallel yet. Meeticulous is built for one bookable calendar per account: services on one account share a single calendar, so two therapists or rooms cannot be booked for the same slot, and bookings are not assigned to a team member. You can create as many services as you need — massage, facials, body treatments — each with its own duration, fee and availability. Until team scheduling ships, each therapist can run their own account and booking link.' },
  { q: 'Does every appointment get a GST invoice?', a: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service. Payouts go to your bank once KYC is complete.' },
  { q: 'Is there a free plan?', a: 'Yes. The Starter plan is free forever — an online booking page, unlimited paid services and bookings, UPI payments, and 24-hour and 1-hour reminders — with a 9% commission per paid appointment. Pro takes appointment commission to 0% and adds WhatsApp automation and growth tools.' },
];


/* ─────────────────────────────  PRIMITIVES  ────────────────────────────── */

const STONE = 'color-mix(in srgb, var(--ca-accent) 34%, white)';
/* A candle; the wax shortens as the visit gets closer. */
function Candle({ height, lit = true, box = '0 -6 90 176', className = 'h-[108px] w-[60px]' }) {
  const top = 160 - height;
  return (
    <svg aria-hidden="true" viewBox={box} className={className}>
      {lit && <><ellipse cx="45" cy={top - 22} rx="24" ry="26" fill={STONE} opacity=".6" /><path d={`M45 ${top - 42}c12 14 12 30 0 30s-12-16 0-30Z`} fill="var(--ca-accent)" /></>}
      <path d={`M45 ${top - 12}v14`} stroke="var(--ca-ink)" strokeWidth="3.5" strokeLinecap="round" />
      <path d={`M14 ${top + 8}q0-8 10-8h42q10 0 10 8V160H14Z`} fill="color-mix(in srgb, var(--ca-primary) 26%, white)" /><path d={`M14 ${top + 8}q0-8 10-8h42q10 0 10 8v14q-5 8-10 0t-10 0-10 0-11 0-11 0-10 0Z`} fill={MIDTONE} />
      <rect x="4" y="158" width="82" height="11" rx="5.5" fill="var(--ca-primary)" />
    </svg>
  );
}
/* A treatment bowl with steam and the figure on its side. */
function WarmBowl({ children }) {
  return (
    <div className="relative mx-auto h-[111px] w-[124px]">
      <svg aria-hidden="true" viewBox="0 0 190 170" className="absolute inset-0 h-full w-full" fill="none">
        <path d="M66 50q-12-12 0-24t0-24M95 50q-12-12 0-24t0-24M124 50q-12-12 0-24t0-24" stroke="var(--ca-accent)" strokeWidth="5" strokeLinecap="round" />
        <path d="M8 68h174c0 54-34 88-87 88S8 122 8 68Z" fill="var(--ca-primary)" /><ellipse cx="95" cy="68" rx="87" ry="13" fill={MIDTONE} /><rect x="60" y="154" width="70" height="12" rx="6" fill="var(--ca-ink)" />
      </svg>
      <span className="absolute inset-x-0 top-[50px] flex h-[47px] items-center justify-center font-heading text-xl font-extrabold tracking-tight text-white">{children}</span>
    </div>
  );
}
/* The pool: ruffled, or still. */
function Pool({ good }) {
  return (
    <svg viewBox="4 14 232 104" className="h-[52px] w-[116px]" fill="none" strokeLinecap="round">
      <ellipse cx="120" cy="66" rx="114" ry="50" fill={good ? TINT : '#e2e8f0'} />
      {good
        ? <g stroke="var(--ca-primary)" strokeWidth="3.5"><ellipse cx="120" cy="66" rx="82" ry="35" /><ellipse cx="120" cy="66" rx="52" ry="21" /><ellipse cx="120" cy="66" rx="22" ry="9" fill="var(--ca-accent)" stroke="none" /></g>
        : <path d="M24 50l14-14 12 20 16-26 12 22 18-20 14 24 14-28 16 26 14-18 16 22 14-14M30 80l16-12 12 18 18-24 14 22 16-18 14 22 18-24 14 20 16-16 14 12" stroke="#94a3b8" strokeWidth="4" strokeLinejoin="round" />}
    </svg>
  );
}
/* A linen band wrapped round the plan, tucked with a leaf. */
function LinenBand({ pro }) {
  return <span aria-hidden="true" className="-mx-6 mb-5 flex h-9 items-center justify-center border-y-2" style={{ background: pro ? 'var(--ca-primary)' : STONE, borderColor: pro ? 'var(--ca-ink)' : 'var(--ca-accent)', color: pro ? '#fff' : 'var(--ca-ink)', backgroundImage: 'repeating-linear-gradient(90deg, rgba(255,255,255,.16) 0 1px, transparent 1px 6px)' }}><Leaf size={18} /></span>;
}

function CtaButton({ to, children, variant = 'solid', className = '' }) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition-all hover:no-underline';
  const styles = {
    solid: 'text-white shadow-[0_4px_14px_rgba(63,107,94,0.24)] hover:brightness-110',
    ghost: 'border-2 border-[color:var(--ca-ink)]/12 bg-white text-[color:var(--ca-ink)] hover:border-[color:var(--ca-ink)]/28',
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
          className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-2.5 text-left text-[15px] font-semibold text-[color:var(--ca-ink)]"
        >
          {f.q}
          <Candle height={70} lit={isOpen} box="0 40 90 130" className="h-9 w-7 flex-shrink-0" />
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

export default function Spas() {
  useLenis();
  const [yearly, setYearly] = useState(true);

  const canonical = `${SITE_URL}/for/spa`;
  const seo = {
    title: 'Appointment Booking for Spas & Wellness | Meeticulous',
    description: 'Appointment booking software for spas and wellness centres in India. Guests book massages and treatments online and pay upfront. Free to start.',
    keywords: 'spa appointment booking software, wellness centre booking system india, book spa treatment online, massage booking software, spa scheduling app india, wellness spa booking page',
    ogTitle: 'The calm you sell — starting at your spa booking page.',
    ogDescription: 'Guests book massages, facials and spa journeys, pay upfront and get WhatsApp reminders — automatically. A serene booking page for spas and wellness centres in India. Free forever, no card required.',
  };

  // One @graph (WebSite · Organization · WebPage · SoftwareApplication · Service ·
  // HowTo · FAQPage · BreadcrumbList), cross-linked by @id. See seo.js. No
  // aggregateRating by design — a profession page has no reviews of its own.
  const jsonLd = professionGraphJsonLd({
    canonical,
    name: seo.title,
    description: seo.description,
    breadcrumbName: 'For Spas & Wellness Centres',
    serviceType: 'Appointment booking software for spas and wellness centres',
    steps: STEPS,
    faqs: FAQ,
    appOffers: [
      { price: 0, name: `${FREE_PLAN.name} plan` },
      { price: PREMIUM_PLAN.yearly, name: `${PREMIUM_PLAN.name} plan (yearly)` },
    ],
  });

  // Serene sage + stone "quiet luxury" spa palette — legacy --ca-* var names kept.
  const styleVars = {
    '--ca-primary': '#3F6B5E', // deep sage-teal — text/links/fills, AA on white (~6:1)
    '--ca-accent': '#B08968',  // warm stone/tan — decorative only (not AA for text)
    '--ca-ink': '#24322E',     // deep evergreen-slate text
    '--ca-cream': '#F1F5F2',   // soft mint-grey section bg
    '--ca-grey': '#F4F2EE',    // warm stone-grey section bg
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
        themeColor="#3F6B5E"
        ogTitle={seo.ogTitle}
        ogDescription={seo.ogDescription}
        image={ogCard('for-spa')}
        jsonLd={jsonLd}
      />

      {/* ═══════════════ 2 · HERO (framed wide scene + text over white left half) ═══════════════ */}
      <section id="top" className="relative nav-bleed lg:flex lg:flex-col lg:min-h-[calc(100svh_-_var(--public-nav-h))]" style={{ background: "linear-gradient(135deg, #F1F5F2 0%, #F7FAF8 45%, var(--mt-white) 72%)" }}>
        {/* DESKTOP — wide scene as the hero background; the photo's white left half holds the text. */}
        <img
          src="/images/hero/spa-hero-wide.webp"
          alt="A spa therapist giving a relaxed guest a facial treatment in a serene wellness room."
          width={1671}
          height={941}
          className="pointer-events-none absolute inset-0 z-0 hidden h-full w-full object-cover object-center lg:block"
        />
        {/* TEXT — left-aligned, over the white area on desktop. */}
        <div className="relative z-10 flex items-center px-5 text-center sm:px-8 lg:flex-1 lg:py-16 lg:pl-[max(2rem,calc((100vw_-_80rem)/2))] lg:pr-8 lg:text-left">
          <div className="w-full py-14 sm:py-16 lg:max-w-[36rem] lg:py-0">
            <Reveal as="h1" instant className="mx-auto max-w-2xl font-heading lg:mx-0 text-[clamp(1.5rem,3.4vw,2.6rem)] font-extrabold leading-[1.08] tracking-[-0.02em] text-[color:var(--ca-ink)]">
              Appointment booking software for{' '}
              <span style={{ color: 'var(--ca-primary)' }}>spas and wellness centres.</span> Treatments paid upfront.
            </Reveal>
            <Reveal as="p" instant delay={0.05} className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg lg:mx-0">
              Meeticulous is appointment booking software for spas — guests book massages, facials and treatments, pay upfront, and get gentle reminders, from one serene booking page.
            </Reveal>
            <Reveal instant delay={0.1} className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-5 lg:justify-start">
              <CtaButton to={START} className="w-full sm:w-auto">Create Your Booking Page <ArrowRight size={16} /></CtaButton>
              <Link to="/team/book-a-demo-for-meeticulous" className="group inline-flex items-center gap-1.5 text-sm font-semibold text-[color:var(--ca-ink)] transition-colors hover:text-[color:var(--ca-primary)] hover:no-underline">
                Book A Demo <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
              </Link>
            </Reveal>
            <Reveal instant delay={0.14} className="mt-8 hidden lg:flex flex-wrap items-center justify-center gap-x-6 gap-y-2 lg:justify-start">
              {HERO_TRUST.map((t) => (
                <span key={t} className="flex items-center gap-1.5 text-[13px] font-medium text-slate-600">
                  <Check size={14} style={{ color: 'var(--ca-primary)' }} /> {t}
                </span>
              ))}
            </Reveal>
          </div>
        </div>

      </section>

      {/* ═══════════════ 3 · SERVICES (spa treatment menu — leader-dot rows) ═══════════════ */}
      <section id="usecases" className="px-5 py-12 sm:px-8 lg:py-16">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-3xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Appointment booking software for spas, <span style={{ color: 'var(--ca-primary)' }}>built around how you work.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mx-auto mt-4 max-w-xl text-base text-slate-600" style={{ maxWidth: '34rem' }}>
              From massages to facials, body treatments and spa journeys — let guests reserve any treatment in seconds.
            </Reveal>
          </div>

          <div className="mt-9 space-y-8">
            {SERVICE_GROUPS.map((group, gi) => (
              <div key={group.label}>
                <Reveal as="h3" className="text-center font-heading text-lg font-bold text-[color:var(--ca-ink)]">{group.label}</Reveal>
                <div className="mt-3.5 grid gap-3 sm:grid-cols-3 sm:gap-4">
                  {group.items.map((s, i) => (
                    <Reveal key={s.label} delay={i * 0.05} className="h-full">
                      {/* a folded towel: plain cloth with a woven hem */}
                      <Link to={START} aria-label={`${s.label} — create your page`} className="flex h-full flex-col overflow-hidden rounded-2xl border border-black/[0.08] bg-white text-[color:var(--ca-ink)] transition-colors duration-200 hover:bg-[color:var(--ca-cream)] hover:no-underline">
                        <span className="flex flex-1 items-center gap-4 px-5 py-4 sm:flex-col sm:gap-3 sm:px-3 sm:pb-5 sm:pt-5 sm:text-center">
                          <span aria-hidden="true" className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full" style={{ background: TINT, color: 'var(--ca-primary)' }}><s.icon size={22} /></span>
                          <span className="block">
                            <span className="block font-heading text-[16px] font-bold">{s.label}</span>
                            <span className="mt-1 block text-[13.5px] leading-relaxed text-neutral-600">{s.desc}</span>
                          </span>
                        </span>
                        <span aria-hidden="true" className="block h-2" style={{ background: MIDTONE, opacity: 0.55 }} />
                      </Link>
                    </Reveal>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <Reveal delay={0.1} className="mt-8 text-center">
            <CtaButton to={START}>Create your page <ArrowRight size={16} /></CtaButton>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 4 · HOW IT WORKS (soft numbered steps on a thin line) ═══════════════ */}
      <section id="how" className="px-5 py-12 sm:px-8 lg:py-16" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-4xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              From a ringing phone to a <span style={{ color: 'var(--ca-primary)' }}>confirmed treatment.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-slate-600">Four calm steps — live in minutes, booked in seconds.</Reveal>
          </div>
          <StepScene steps={STEPS} cols="grid-cols-2 lg:grid-cols-4" grid="gap-x-0" artClass="h-[110px]" art={(i) => <Candle height={[116, 90, 64, 38][i]} />} base={<span aria-hidden="true" className="block h-1" style={{ background: STONE }} />} />
        </div>
      </section>

      {/* ═══════════════ 5 · INTEGRATIONS (logo row in a soft panel) ═══════════════ */}
      <section id="features" className="px-5 py-12 sm:px-8 lg:py-16">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-3xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Works with the tools you <span style={{ color: 'var(--ca-primary)' }}>already use.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-slate-600">
              Calendar, payments and WhatsApp — Meeticulous fits your spa, no rewiring.
            </Reveal>
          </div>
          {/* a tray of small jars */}
          <Reveal delay={0.08} className="mx-auto mt-8 grid max-w-4xl grid-cols-3 gap-x-2 gap-y-5 rounded-3xl border-[5px] p-4 sm:grid-cols-6 sm:p-5" style={{ borderColor: STONE, background: 'var(--ca-cream)' }}>
            {TOOLS.map((t) => (
              <span key={t.name} className="flex flex-col items-center">
                <span aria-hidden="true" className="h-3 w-10 rounded-t-md" style={{ background: 'var(--ca-accent)' }} />
                <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-white"><ToolMark t={t} size={23} /></span>
                <span className="mt-2 text-center text-[12.5px] font-bold leading-tight text-[color:var(--ca-ink)]">{t.name}</span>
              </span>
            ))}
          </Reveal>
          <Reveal delay={0.1} className="mt-6 text-center">
            <Link to="/appointment-booking-software" className="inline-flex items-center gap-2 text-sm font-semibold hover:no-underline" style={{ color: 'var(--ca-primary)' }}>
              Explore All Features <ArrowRight size={16} />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 6 · IMPACT (light-weight numeral band + hairline separators) ═══════════════ */}
      <section className="px-5 py-10 sm:px-8 lg:py-12" style={{ background: 'var(--ca-grey)' }}>
        <div className="mx-auto max-w-5xl">
          <StatRow className="grid-cols-2" metrics={METRICS} figure={(v) => <WarmBowl>{v}</WarmBowl>} />
        </div>
      </section>

      {/* ═══════════════ 7 · TESTIMONIALS (serene hairline-divided 3-up) ═══════════════ */}
      <section className="px-5 py-12 sm:px-8 lg:py-16">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-3xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Hosts who swapped the <span style={{ color: 'var(--ca-primary)' }}>phone for a link.</span>
            </Reveal>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {TESTIMONIALS.map((t, i) => (
              <Reveal key={t.name} delay={i * 0.06} className="relative h-full p-3">
                {/* four lengths of bamboo, lashed at the corners */}
                {['inset-x-0 top-[4px] h-2.5', 'inset-x-0 bottom-[4px] h-2.5'].map((c) => <span key={c} aria-hidden="true" className={`absolute rounded-full ${c}`} style={{ background: 'repeating-linear-gradient(90deg, var(--ca-primary) 0 46px, var(--ca-ink) 46px 48px)' }} />)}
                {['inset-y-0 left-[4px] w-2.5', 'inset-y-0 right-[4px] w-2.5'].map((c) => <span key={c} aria-hidden="true" className={`absolute rounded-full ${c}`} style={{ background: 'repeating-linear-gradient(180deg, var(--ca-primary) 0 46px, var(--ca-ink) 46px 48px)' }} />)}
                <figure className="relative flex h-full flex-col bg-white px-5 py-5 text-center">
                  <blockquote className="flex-1 text-[14.5px] font-medium leading-relaxed text-[color:var(--ca-ink)]">&ldquo;{t.quote}&rdquo;</blockquote>
                  <Person t={t} className="mt-3" />
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════ 8 · COMPARISON (two soft columns) ═══════════════ */}
      <section className="px-5 py-12 sm:px-8 lg:py-16" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-4xl">
          <div className="mx-auto max-w-3xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              The old front desk vs <span style={{ color: 'var(--ca-primary)' }}>a calmer spa day.</span>
            </Reveal>
          </div>
          <ComparePair old={OLD_WAY} now={NEW_WAY} art={(good) => <Pool good={good} />} compact />
        </div>
      </section>

      {/* ═══════════════ 9 · PRICING (two soft sage cards + billing toggle) ═══════════════ */}
      <section id="pricing" className="px-5 py-12 sm:px-8 lg:py-16">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-3xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Start free. <span style={{ color: 'var(--ca-primary)' }}>Grow as your spa does.</span>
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
            {/* Starter (free) */}
            <Reveal className="relative">
              <div className="relative flex h-full flex-col overflow-hidden rounded-3xl border-2 border-black/10 bg-white p-6 pt-5">
                <LinenBand />
                <div className="font-heading text-lg font-bold">{FREE_PLAN.name}</div>
                <p className="mt-1 text-sm text-slate-600">Everything you need to get booked.</p>
                <div className="mt-4 flex items-end gap-1">
                  <span className="pb-1 text-xl font-bold">₹</span>
                  <span className="font-heading text-4xl font-extrabold tracking-tight">0</span>
                  <span className="pb-1.5 text-sm text-slate-600">/mo · 9% per booking</span>
                </div>
                <ul className="mt-4 flex flex-col gap-2 flex-1">
                  {FREE_PLAN.features.slice(0, 5).map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-slate-600">
                      <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-primary)' }} /> <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <CtaButton to={START} variant="ghost" className="mt-5 w-full">Start on the Free Plan</CtaButton>
              </div>
            </Reveal>

            {/* Pro (premium) — recommended */}
            <Reveal delay={0.08} className="relative">
              <div className="relative flex h-full flex-col overflow-hidden rounded-3xl border-2 p-6 pt-5" style={{ background: 'color-mix(in srgb, var(--ca-primary) 6%, white)', borderColor: 'var(--ca-primary)' }}>
                <LinenBand pro />
                <div className="flex items-center gap-2">
                  <div className="font-heading text-lg font-bold">{PREMIUM_PLAN.name}</div>
                  <span className="rounded-full px-2 py-0.5 text-[12px] font-bold text-white" style={{ background: 'var(--ca-primary)' }}>Recommended</span>
                </div>
                <p className="mt-1 text-sm text-slate-600">0% Meeticulous platform commission on Pro appointments. Automate the rest.</p>
                <div className="mt-4 flex items-end gap-1">
                  <span className="pb-1 text-xl font-bold" style={{ color: 'var(--ca-primary)' }}>₹</span>
                  <span className="font-heading text-4xl font-extrabold tracking-tight" style={{ color: 'var(--ca-primary)' }}>{yearly ? PREMIUM_YEARLY_PER_MONTH : PREMIUM_PLAN.monthly}</span>
                  <span className="pb-1.5 text-sm text-slate-600">/mo</span>
                  {yearly && <span className="ml-1 pb-1.5 text-sm text-slate-600 line-through">₹{PREMIUM_PLAN.monthly}</span>}
                </div>
                <p className="mt-1.5 text-xs font-semibold text-slate-600">{yearly ? `Billed ₹${PREMIUM_PLAN.yearly.toLocaleString('en-IN')}/year · GST incl.` : 'Billed monthly · GST included'}</p>
                <ul className="mt-4 flex flex-col gap-2 flex-1">
                  <li className="flex items-start gap-2.5 text-sm font-semibold text-[color:var(--ca-ink)]">
                    <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-primary)' }} /> <span>Everything in Starter</span>
                  </li>
                  {PREMIUM_PLAN.features.slice(0, 4).map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-slate-600">
                      <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-primary)' }} /> <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <CtaButton to={START_PRO} className="mt-5 w-full">Go Pro</CtaButton>
              </div>
            </Reveal>
          </div>

          <Reveal delay={0.12} className="mt-6 text-center">
            <p className="mb-2 text-sm text-muted">{FEES_LINE}</p>
            <Link to="/pricing" className="text-sm font-semibold text-slate-600 underline-offset-4 hover:text-[color:var(--ca-ink)] hover:underline">
              Compare every feature on the full pricing page
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 10 · ABOUT (split text + ImgSlot + trust facts) ═══════════════ */}
      <section className="px-5 py-12 sm:px-8 lg:py-16" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div className="order-2 text-center lg:order-1 lg:text-left">
            <Reveal as="h2" delay={0.04} className="font-heading text-2xl font-extrabold leading-snug tracking-tight sm:text-3xl">
              Wellness businesses deserve tools as calm as the care they give.
            </Reveal>
            <Reveal as="p" delay={0.08} className="mt-5 text-base leading-relaxed text-slate-600">
              Meeticulous was built to make appointment-based businesses easier to run. Instead of a ringing phone, a paper diary and scattered payments, spas manage their appointments, guests and money from one serene platform — built for the way Indian practices actually work.
            </Reveal>
            <Reveal delay={0.12} className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {TRUST.map((f) => (
                <div key={f.value} className="flex items-start gap-3 text-left">
                  <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl" style={{ background: 'color-mix(in srgb, var(--ca-primary) 9%, transparent)', color: 'var(--ca-primary)' }}>
                    <f.icon size={17} />
                  </span>
                  <div>
                    <div className="text-[13.5px] font-bold text-[color:var(--ca-ink)]">{f.value}</div>
                    <div className="mt-0.5 text-[12px] leading-snug text-slate-600">{f.label}</div>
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
          <Reveal delay={0.06} className="relative order-1 mx-auto w-full max-w-xl lg:order-2 lg:mx-0">
            <img src="/images/ca-about.png" alt="Meeticulous mascots with a laptop, booking calendar and checklist" loading="lazy" width={588} height={425} className="mx-auto h-auto w-full max-w-xl object-contain" />
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 11 · FAQ (accordion) ═══════════════ */}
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
