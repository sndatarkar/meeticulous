// Below the hero — The audit desk: services in an account book · steps as rubber stamps · tools on a calculator keypad · figures on its display · testimonials on till receipts · a reconciliation that balances · passbook pricing.
// (Where the older notes below differ, this line wins.)
//
// /for/chartered-accountants — bespoke, conversion-focused landing page for
// Chartered Accountants & CA firms in India. (Sept release rebuild.)
//
// STANDALONE page (not the data-driven ProfessionLanding template). Bespoke route
// PRECEDES /for/:profession in App.jsx. Keep in sync: App.jsx, prerender.mjs,
// sitemapService.js, Navbar "Who it's for" menu — the main thread wires those.
//
// Section ORDER follows the CA spec; every content section is its OWN design in a
// TRUSTED-FINANCE system — deep navy + gold, ledgers, ruled hairlines, precise
// numerals. Signature mechanics unique to this page: framed hero image with a
// navy mix-blend-multiply blob + floating GST/fees stat cards · a "ledger
// line-items" services list (account entries, hairline rules, no cards) · a
// balance-sheet impact block (two aligned columns of navy numerals + gold labels).
// Remaining sections (statement steps · integration logo grid · reconciliation
// comparison table · editorial testimonials · two-card pricing · split about ·
// FAQ · navy+gold CTA) are all fresh, none on the shared forbidden-mechanics list.
// Only nav / hero shell chrome / footer may resemble sibling pages.
//
// IMAGES: real tool logos only — every logo path is mined verbatim from the
// previous version. Hero + about use icon art (mascot illustrations removed).
//
// HONESTY: Meeticulous is a scheduling + PAYMENT tool, NOT tax/financial advice or
// an accounting system. No tax-outcome claims. Testimonials are
// real, consented Meeticulous hosts (data/testimonials.js), about ADMIN relief.
// Trust facts are verifiable only. JSON-LD carries NO self-serving rating markup.
//
// A11Y: single <h1>, ordered headings, real <button>/<a>, aria-labels on the mobile
// menu / accordion / pricing toggle, AA-contrast navy+gold palette, visible focus,
// NO hover uplift (shadow/border/tint only), Reveal guards its own motion.

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight, Check, X, 
  Calculator, Landmark, Receipt, FileText, LineChart, Briefcase,
  Users, ClipboardCheck, Building2, Folder, Scale, Video,
  LayoutDashboard, CalendarCheck, BellRing,
  MessageCircle, Clock3, IndianRupee,
  Lock, ShieldCheck, BadgePercent, 
} from 'lucide-react';
import Reveal from '../../components/home/Reveal';
import { Calculator as CalculatorArt } from 'lucide-react';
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
import { TINT, PALE, StepScene, ToolMark, Person } from './handParts';
import { FEES_LINE } from './planFacts';

const START = '/become-a-host';      // real host signup funnel
const START_PRO = '/become-a-host?plan=premium'; // Go Pro carries plan intent (B9)
const ART_ICON = CalculatorArt; // stands in for the removed mascot art

/* ─────────────────────────────  CONTENT  ────────────────────────────── */


// SERVICES — rendered as a two-page ledger of account entries (not cards).
const LEDGER = [
  {
    group: 'Advisory & consultations',
    items: [
      { icon: FileText, label: 'Tax Consultation', desc: 'Plan and file with confidence.' },
      { icon: Receipt, label: 'GST Consultation', desc: 'Registration, returns and advice.' },
      { icon: LineChart, label: 'Financial Advisory', desc: 'Grow and protect your wealth.' },
      { icon: Briefcase, label: 'Business Advisory', desc: 'Strategy for your next stage.' },
      { icon: Landmark, label: 'Investment Consultation', desc: 'Make your money work harder.' },
      { icon: Users, label: 'Client Review Meetings', desc: 'Regular check-ins that matter.' },
    ],
  },
  {
    group: 'Filing, audit & compliance',
    items: [
      { icon: Calculator, label: 'Income Tax Filing', desc: 'Returns filed accurately, on time.' },
      { icon: ClipboardCheck, label: 'Audit Meetings', desc: 'Statutory and internal audits.' },
      { icon: Building2, label: 'Company Registration', desc: 'Incorporate your business right.' },
      { icon: Folder, label: 'Accounting Consultation', desc: 'Books, ledgers and reporting.' },
      { icon: Scale, label: 'Compliance Consultation', desc: 'Stay compliant, avoid penalties.' },
      { icon: Video, label: 'Virtual Consultation', desc: 'Meet online, from anywhere.' },
    ],
  },
];

// STEPS — 3 statement-style panels (copy mined verbatim).
const STEPS = [
  { n: '01', icon: LayoutDashboard, title: 'Create & share your page', desc: 'Set up your practice, services and availability, then share your booking link anywhere.' },
  { n: '02', icon: CalendarCheck, title: 'Clients book & pay', desc: 'Clients pick a service and a time, and pay upfront — no calls, no back-and-forth.' },
  { n: '03', icon: BellRing, title: 'Everyone gets reminded', desc: 'You and your client get automatic confirmations and WhatsApp reminders.' },
];

// INTEGRATIONS — REAL BAS integrations only, shown as a logo grid (not a hub/marquee/chips).
const TOOLS = [
  { name: 'Google Calendar', icon: 'google-calendar', sub: 'Busy times blocked, bookings added to your calendar' },
  { name: 'Google Meet', logo: '/images/logos/google-meet.svg', sub: 'Auto-add a video link to every booking' },
  { name: 'Razorpay', logo: razorpayLogo, sub: 'Payments and refunds' },
  { name: 'PhonePe (UPI)', logo: '/images/logos/phonepe.svg', sub: 'UPI payments, through Razorpay' },
  { name: 'Email', logo: '/images/logos/email.svg', sub: 'Reminder emails, sent automatically' },
  { name: 'WhatsApp', logo: '/images/logos/whatsapp.svg', sub: 'Reminders and updates on autopilot' },
  { name: 'Client CRM', logo: '/favicon.svg', sub: 'Client notes and history in one place' },
];

// IMPACT — a balance sheet. Numerals stay navy, labels stay gold, rules hairline.
const BALANCE = {
  left: {
    title: 'What you stop losing',
    rows: [
      { fig: '0%', label: 'Meeticulous commission on Pro appointments. Gateway charges and TDS/TCS apply.' },
      { fig: '₹0', label: 'To get started — free forever' },
      { fig: 'Zero', label: 'Double bookings or clashes' },
    ],
  },
  right: {
    title: 'What you gain',
    rows: [
      { fig: '24/7', label: 'Client bookings, day or night' },
      { fig: 'GST', label: 'Clear on fees; you invoice your own service' },
      { fig: '1 link', label: 'For every service you offer' },
    ],
  },
};

// Real, consented hosts only (data/testimonials.js). Invented quotes removed 2026-12-10.
const TESTIMONIALS = pickTestimonials(['Performance Marketer', 'Salesforce Developer'], 6);

// COMPARISON — a reconciliation table (manual way vs Meeticulous), copy mined from old page.
const RECONCILE = [
  { topic: 'Booking', icon: MessageCircle, old: 'Endless WhatsApp back-and-forth to find a slot', now: 'One shareable booking link, self-serve 24/7' },
  { topic: 'No-shows', icon: Clock3, old: 'Missed calls and wasted hours in filing season', now: 'Automatic WhatsApp reminders cut no-shows' },
  { topic: 'Payment', icon: IndianRupee, old: 'Chasing consultation fees days after the advice', now: 'Fees collected upfront over UPI or card' },
  { topic: 'Records', icon: Folder, old: 'Client details scattered across email and chat', now: 'Every client, note and booking in one place' },
  { topic: 'Scheduling', icon: CalendarCheck, old: 'Double bookings slip through at deadlines', now: 'Conflict-free calendar, always accurate' },
];

// Trust facts — verifiable only (Razorpay signatures, encryption, DPDP 2023, 0% on Pro).
const TRUST = [
  { icon: Lock, value: 'Razorpay', label: 'Every payment signature-verified on our servers' },
  { icon: Landmark, value: 'Encrypted', label: 'In transit and at rest, under India’s DPDP Act 2023' },
  { icon: ShieldCheck, value: 'DPDP 2023', label: 'Operated under India’s data protection law' },
  { icon: BadgePercent, value: '0%', label: 'Meeticulous platform commission on Pro appointments' },
];

const FAQ = [
  { q: 'Is Meeticulous suitable for CA firms?', a: 'Yes, for one CA’s calendar per account. If your firm has several CAs, each one runs their own account and link for now. Meeticulous manages your appointments, services, availability, client bookings and communication from one place — so you can run client meetings without the manual coordination. It is a scheduling and payment tool, not an accounting or tax-advice system.' },
  { q: 'Can clients book appointments online?', a: 'Yes. Clients open your booking link, choose a service such as a tax or GST consultation, pick a convenient time slot and confirm — no calls or waiting for a reply from your office.' },
  { q: 'Can I share my booking link on WhatsApp?', a: 'Yes. Your booking link works anywhere — share it on WhatsApp, in your email signature, on your website or on social media. One link handles all your appointment requests.' },
  { q: 'Can I send WhatsApp reminders?', a: 'Yes. Meeticulous sends automatic booking confirmations and reminders over WhatsApp and email before each appointment, which cuts no-shows. WhatsApp reminders are included on the Pro plan (and free for your first 14 days of bookings on the Starter plan, then reminders go by email).' },
  { q: 'Can I accept online payments?', a: 'Yes. Collect your consultation fee upfront through Razorpay — UPI, cards or netbanking — before the meeting.' },
  { q: 'Can I manage multiple services?', a: 'Yes. Create and manage as many services as you need — tax consultation, GST filing, audit meetings, advisory calls and more — each with its own duration, price and availability.' },
  { q: 'Can I use Meeticulous for virtual consultations?', a: 'Yes. Offer online consultations with automatic Google Meet links, or mark services as in-person at your office — or both. Clients pick the mode that suits them.' },
  { q: 'Do I need technical knowledge?', a: 'No. Setup takes minutes and requires no technical skills. You add your services and availability, and your booking page is ready to share — your clients need nothing more than the link.' },
  { q: 'Can I upgrade my plan later?', a: 'Yes. Start free on the Starter plan and upgrade to Pro whenever your practice needs 0% appointment commission, WhatsApp automation, a full client CRM and advanced tools. You can change plans anytime.' },
  { q: 'Can I manage multiple CAs in one firm?', a: 'Not in parallel yet. Meeticulous is built for one bookable calendar per account: services on one account share a single calendar, so two CAs cannot be booked for the same slot, and bookings are not assigned to a team member. Until team scheduling ships, each CA can run their own account and booking link.' },
  { q: 'Is there a free plan?', a: 'Yes. The Starter plan is free forever — an online booking page, unlimited paid services and bookings, UPI payments, and 24-hour and 1-hour reminders — with a 9% commission per paid appointment. Pro takes appointment commission to 0% and adds automation and growth tools.' },
];


/* ─────────────────────────────  PRIMITIVES  ────────────────────────────── */

const GILT = 'color-mix(in srgb, var(--ca-accent) 30%, white)';
/* A rubber stamp mark, slightly off square like a real one. */
function Stamp({ i, icon: Icon }) {
  return (
    <span className="relative flex h-36 w-36 items-center justify-center" style={{ color: i === 1 ? 'var(--ca-accent)' : 'var(--ca-primary)', transform: `rotate(${[-9, 6, -5][i]}deg)` }}>
      <svg viewBox="0 0 144 144" className="absolute inset-0 h-full w-full" fill="none" stroke="currentColor"><circle cx="72" cy="72" r="66" strokeWidth="6" /><circle cx="72" cy="72" r="56" strokeWidth="2.5" strokeDasharray="3 5" /><path d="M18 56h108M18 90h108" strokeWidth="3" /></svg>
      <span className="relative flex h-[30px] w-32 items-center justify-center bg-[color:var(--ca-cream)]"><Icon size={27} strokeWidth={2.4} /></span>
    </span>
  );
}
/* Torn edge of a till receipt. */
const TORN = `polygon(0 0,100% 0,${Array.from({ length: 33 }, (_, n) => `${100 - n * 3.125}% ${n % 2 ? 'calc(100% - 9px)' : '100%'}`).join(',')})`;
/* Cover band of a passbook: stitched spine and a magnetic strip. */
function Passbook({ pro }) {
  return <span aria-hidden="true" className="relative -mx-7 -mt-7 mb-6 flex h-24 items-center justify-center" style={{ background: pro ? 'var(--ca-primary)' : TINT }}><span className="absolute inset-x-0 bottom-3 h-3" style={{ background: pro ? 'var(--ca-ink)' : 'color-mix(in srgb, var(--ca-primary) 40%, white)' }} /><span className="absolute inset-x-4 top-3 border-t-2 border-dashed" style={{ borderColor: 'var(--ca-accent)' }} /><span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full font-heading text-xl font-extrabold" style={{ background: GILT, color: 'var(--ca-ink)' }}>₹</span></span>;
}

function CtaButton({ to, children, variant = 'solid', className = '' }) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition-all hover:no-underline';
  const styles = {
    solid: 'text-white shadow-[0_4px_14px_rgba(30,58,95,0.24)] hover:brightness-110',
    ghost: 'border-2 border-[color:var(--ca-ink)]/12 bg-white text-[color:var(--ca-ink)] hover:border-[color:var(--ca-primary)]/40',
  };
  return (
    <Link to={to} className={`${base} ${styles[variant]} ${className}`} style={variant === 'solid' ? { background: 'var(--ca-primary)' } : undefined}>
      {children}
    </Link>
  );
}

/* Small floating "ledger" stat card that sits over the hero image. */
function StatCard({ icon: Icon, label, value, className = '' }) {
  return (
    <div className={`absolute z-20 flex items-center gap-3 rounded-[16px] border border-black/[0.06] bg-white px-4 py-3 shadow-[0_18px_40px_-20px_rgba(16,26,41,0.55)] ${className}`}>
      <span className="flex h-9 w-9 items-center justify-center rounded-[16px] text-white" style={{ background: 'var(--ca-primary)' }}>
        <Icon size={17} />
      </span>
      <div>
        <div className="text-[11px] font-medium text-slate-600">{label}</div>
        <div className="text-sm font-bold text-[color:var(--ca-ink)]">{value}</div>
      </div>
    </div>
  );
}

/* Two-column FAQ accordion (single open). */
function FaqAccordion() {
  const [open, setOpen] = useState(0);
  const renderItem = (f, i) => {
    const isOpen = open === i;
    return (
      <div key={f.q} className="overflow-hidden rounded-[16px] border bg-white transition-colors" style={{ borderColor: isOpen ? 'var(--ca-primary)' : 'rgba(16,26,41,0.08)' }}>
        <button
          type="button"
          onClick={() => setOpen(isOpen ? -1 : i)}
          aria-expanded={isOpen}
          className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-semibold text-[color:var(--ca-ink)]"
        >
          {f.q}
          <span aria-hidden="true" className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full border-2 font-heading text-lg font-extrabold transition-colors duration-200" style={{ borderColor: 'var(--ca-accent)', background: isOpen ? 'var(--ca-accent)' : 'transparent', color: isOpen ? '#fff' : 'var(--ca-accent)' }}>₹</span>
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

/* One ledger panel — account entries with hairline rules and a gold-marker column. */
function LedgerPanel({ group, items }) {
  return (
    <div className="relative pr-6">
      {/* index tabs down the edge of the book */}
      <span aria-hidden="true" className="absolute right-0 top-20 space-y-3">{['var(--ca-accent)', TINT, GILT, TINT].map((c, n) => <span key={n} className="block h-14 w-7 rounded-r-lg" style={{ background: c }} />)}</span>
    <div className="relative overflow-hidden rounded-2xl border-2 border-l-[14px] bg-white" style={{ borderColor: 'var(--ca-primary)' }}>
      <div className="flex items-center justify-between px-5 py-3.5" style={{ background: 'var(--ca-primary)' }}>
        <span className="font-heading text-[15px] font-bold text-white">{group}</span>
        <span className="text-[13px] font-semibold text-white/75">Bookable</span>
      </div>
      <ul className="divide-y divide-black/[0.09]" style={{ backgroundImage: 'linear-gradient(90deg, transparent 54px, color-mix(in srgb, var(--ca-accent) 45%, white) 54px 56px, transparent 56px 59px, color-mix(in srgb, var(--ca-accent) 45%, white) 59px 61px, transparent 61px)' }}>
        {items.map((s, i) => (
          <li key={s.label}>
            <Link
              to={START}
              aria-label={`${s.label} — create your page`}
              className="group flex items-center gap-5 px-5 py-4 transition-colors hover:bg-[color:var(--ca-primary)]/5 hover:no-underline"
            >
              <span aria-hidden className="w-6 text-right font-heading text-[13px] font-bold tabular-nums" style={{ color: 'var(--ca-accent)' }}>
                {String(i + 1).padStart(2, '0')}
              </span>
              <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-[16px]" style={{ background: 'color-mix(in srgb, var(--ca-primary) 8%, transparent)', color: 'var(--ca-primary)' }}>
                <s.icon size={18} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-heading text-[14.5px] font-bold text-[color:var(--ca-ink)]">{s.label}</span>
                <span className="block text-[12.5px] leading-snug text-slate-600">{s.desc}</span>
              </span>
              <span className="hidden h-7 w-7 flex-shrink-0 items-center justify-center rounded-full transition-colors sm:flex" style={{ backgroundColor: 'color-mix(in srgb, var(--ca-accent) 14%, transparent)', color: 'var(--ca-accent)' }}>
                <ArrowRight size={14} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
    </div>
  );
}

/* ─────────────────────────────  PAGE  ────────────────────────────── */

export default function CharteredAccountants() {
  useLenis();
  const [yearly, setYearly] = useState(true);

  const canonical = `${SITE_URL}/for/chartered-accountants`;
  const seo = {
    title: 'Appointment Booking for Chartered Accountants | Meeticulous',
    description: 'Appointment booking software for Chartered Accountants in India. Clients book tax, GST and advisory calls online. 0% appointment commission on Pro. Start free.',
    keywords: 'appointment booking software for chartered accountants, CA appointment software, book CA consultation online, tax consultation booking, GST consultation scheduling, CA firm scheduling software India, accountant booking page',
    ogTitle: 'Your CA practice runs on client meetings. Let Meeticulous run them.',
    ogDescription: 'Clients book tax & GST consultations, pay upfront, and get WhatsApp reminders — automatically. The booking page every CA practice in India should already have.',
  };

  // One @graph (WebSite · Organization · WebPage · SoftwareApplication · Service ·
  // HowTo · FAQPage · BreadcrumbList), cross-linked by @id. See seo.js. No
  // aggregateRating by design — a profession page has no reviews of its own.
  const jsonLd = professionGraphJsonLd({
    canonical,
    name: seo.title,
    description: seo.description,
    breadcrumbName: 'For Chartered Accountants & CA Firms',
    serviceType: 'Appointment booking software for chartered accountants and CA firms',
    steps: STEPS,
    faqs: FAQ,
    appOffers: [
      { price: 0, name: `${FREE_PLAN.name} plan` },
      { price: PREMIUM_PLAN.yearly, name: `${PREMIUM_PLAN.name} plan (yearly)` },
    ],
  });

  // Trusted-finance palette. Legacy --ca-* names kept (shared classNames depend on them).
  const styleVars = {
    '--ca-primary': '#1E3A5F', // deep navy — text/links/fills, AA on white (~10:1)
    '--ca-accent': '#A16207',  // gold — labels, markers, rules; AA on white (~4.9:1)
    '--ca-ink': '#101A29',     // near-black navy text
    '--ca-cream': '#F1F5F9',   // cool slate-50 section bg
    '--ca-grey': '#F4F6F8',    // light section bg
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
        themeColor="#1E3A5F"
        ogTitle={seo.ogTitle}
        ogDescription={seo.ogDescription}
        image={ogCard('for-chartered-accountants')}
        jsonLd={jsonLd}
      />

      {/* ═══════════════ 2 · HERO (framed image + navy mix-blend blob + floating stat cards) ═══════════════ */}
      <section id="top" className="relative nav-bleed lg:flex lg:flex-col lg:min-h-[calc(100svh_-_var(--public-nav-h))]" style={{ background: "linear-gradient(135deg, #E2E8F0 0%, #F1F5F9 45%, var(--mt-white) 100%)" }}>
        {/* DESKTOP — wide scene as the hero background; the photo's white left half
            holds the text. The square crop below is used when the layout stacks. */}
        <img
          src="/images/hero/ca-hero-wide.webp"
          alt="A chartered accountant meeting a client across a desk, discussing a tax and advisory consultation on a laptop."
          width={1844}
          height={853}
          className="pointer-events-none absolute inset-0 z-0 hidden h-full w-full object-cover object-[25%_50%] xl:object-center lg:block"
        />
        {/* TEXT — left-aligned, over the white area on desktop (image kept sharp). */}
        <div className="relative z-10 flex items-center px-5 sm:px-8 lg:flex-1 lg:py-8 lg:pl-[max(2rem,calc((100vw_-_80rem)/2))] lg:pr-8">
          <div className="w-full py-14 text-center sm:py-16 lg:max-w-[34rem] xl:max-w-[38rem] lg:py-0 lg:text-left">
            <Reveal as="h1" instant className="font-heading text-[clamp(1.5rem,3.6vw,2.5rem)] font-extrabold leading-[1.1] tracking-[-0.02em] text-[color:var(--ca-ink)]">
              Appointment booking software for{' '}
              <span style={{ color: 'var(--ca-primary)' }}>Chartered Accountants.</span> Fees paid before the consultation.
            </Reveal>
            <Reveal as="p" instant delay={0.05} className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg lg:mx-0">
              Meeticulous is appointment booking software for chartered accountants — clients book tax, GST and advisory consultations, pay upfront, and get reminded, so your practice runs without the back-and-forth.
            </Reveal>
            <Reveal instant delay={0.1} className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:gap-4 lg:justify-start">
              <CtaButton to={START} className="w-full sm:w-auto">Create Your Booking Page <ArrowRight size={16} /></CtaButton>
              <Link to="/team/book-a-demo-for-meeticulous" className="group inline-flex items-center gap-1.5 text-sm font-semibold text-[color:var(--ca-ink)] transition-colors hover:text-[color:var(--ca-primary)] hover:no-underline">
                Book A Demo <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
              </Link>
            </Reveal>
            <Reveal instant delay={0.14} className="mt-8 hidden lg:max-w-[28rem] lg:flex flex-wrap items-center justify-center gap-x-5 gap-y-2 lg:justify-start">
              {['No credit card required', 'Setup in minutes', 'Built for Indian businesses'].map((text) => (
                <span key={text} className="flex items-center gap-1.5 text-[13px] font-medium text-slate-600">
                  <Check size={14} style={{ color: 'var(--ca-accent)' }} aria-hidden /> {text}
                </span>
              ))}
            </Reveal>
          </div>
        </div>

      </section>

      {/* ═══════════════ 3 · SERVICES (ledger line-items) ═══════════════ */}
      <section id="usecases" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" delay={0.04} className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Appointment booking software for chartered accountants, <span style={{ color: 'var(--ca-primary)' }}>built around how you work.</span>
            </Reveal>
            <Reveal as="p" delay={0.08} className="mt-4 text-base text-slate-600">
              From tax consultations to audits, registrations and financial advisory — every service is a bookable line item.
            </Reveal>
          </div>
          <div className="mt-12 grid gap-5 lg:grid-cols-2 lg:gap-6">
            {LEDGER.map((col, i) => (
              <Reveal key={col.group} delay={i * 0.08}>
                <LedgerPanel group={col.group} items={col.items} />
              </Reveal>
            ))}
          </div>
          <Reveal delay={0.1} className="mt-10 text-center">
            <CtaButton to={START}>Create your page <ArrowRight size={16} /></CtaButton>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 4 · HOW IT WORKS (statement steps) ═══════════════ */}
      <section id="how" className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              From &ldquo;when are you free?&rdquo; to <span style={{ color: 'var(--ca-primary)' }}>booked in minutes.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-slate-600">
              Three steps. No back-and-forth.
            </Reveal>
          </div>
          <StepScene steps={STEPS} cols="sm:grid-cols-3" art={(i, st) => <Stamp i={i} icon={st.icon} />} />
        </div>
      </section>

      {/* ═══════════════ 5 · INTEGRATIONS (real-tool logo grid) ═══════════════ */}
      <section id="features" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Works with the tools you <span style={{ color: 'var(--ca-primary)' }}>already use.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-slate-600">
              Connect your calendar, meetings, payments and WhatsApp — Meeticulous fits your practice, no rewiring.
            </Reveal>
          </div>
          {/* the calculator keypad */}
          <div className="mt-12 rounded-3xl p-4 sm:p-6" style={{ background: 'var(--ca-ink)' }}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {TOOLS.map((t, i) => (
                <Reveal key={t.name} delay={(i % 3) * 0.05} className="flex items-center gap-4 rounded-lg border-b-[6px] bg-white p-4" style={{ borderColor: 'color-mix(in srgb, var(--ca-primary) 45%, white)' }}>
                  <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full" style={{ background: PALE }}><ToolMark t={t} /></span>
                  <span className="min-w-0"><span className="block text-sm font-bold text-[color:var(--ca-ink)]">{t.name}</span><span className="mt-0.5 block text-[12.5px] leading-snug text-slate-600">{t.sub}</span></span>
                </Reveal>
              ))}
              <span aria-hidden="true" className="hidden items-center justify-center rounded-lg border-b-[6px] font-heading text-4xl font-extrabold text-white sm:flex lg:col-span-2" style={{ background: 'var(--ca-accent)', borderColor: 'color-mix(in srgb, var(--ca-accent) 60%, black)' }}>=</span>
            </div>
          </div>
          <Reveal delay={0.1} className="mt-12 text-center">
            <Link to="/appointment-booking-software" className="inline-flex items-center gap-2 text-sm font-semibold hover:no-underline" style={{ color: 'var(--ca-primary)' }}>
              Explore All Features <ArrowRight size={16} />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 6 · IMPACT (balance sheet) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" delay={0.04} className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Your practice, <span style={{ color: 'var(--ca-primary)' }}>balanced.</span>
            </Reveal>
            <Reveal as="p" delay={0.08} className="mt-4 text-base text-slate-600">
              Less time on admin, more time with clients — with 0% Meeticulous platform commission on Pro appointments.
            </Reveal>
          </div>

          <Reveal delay={0.1} className="mt-12 overflow-hidden rounded-[20px] border border-black/[0.08] bg-white shadow-[0_28px_70px_-40px_rgba(16,26,41,0.5)]">
            <div className="flex items-center justify-between px-6 py-4" style={{ background: 'var(--ca-primary)' }}>
              <span className="font-heading text-sm font-bold text-white">Statement of value</span>
              <span className="text-[12.5px] font-semibold text-white/60">Meeticulous</span>
            </div>
            <div className="grid sm:grid-cols-2 sm:divide-x sm:divide-black/[0.08]">
              {[BALANCE.left, BALANCE.right].map((col) => (
                <div key={col.title} className="p-6 sm:p-8">
                  <div className="border-b-2 pb-3" style={{ borderColor: 'color-mix(in srgb, var(--ca-accent) 45%, transparent)' }}>
                    <span className="text-xs font-bold" style={{ color: 'var(--ca-accent)' }}>{col.title}</span>
                  </div>
                  <ul className="divide-y divide-black/[0.07]">
                    {col.rows.map((r) => (
                      <li key={r.label} className="flex items-baseline justify-between gap-4 py-4">
                        <span className="min-w-[116px] flex-shrink-0 rounded-md px-4 py-2 text-right font-heading text-2xl font-extrabold tabular-nums tracking-tight text-white sm:text-3xl" style={{ background: 'var(--ca-ink)', boxShadow: 'inset 0 0 0 3px color-mix(in srgb, var(--ca-primary) 60%, white)' }}>{r.fig}</span>
                        <span className="text-right text-sm font-semibold" style={{ color: 'var(--ca-accent)' }}>{r.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-1 border-t-2 border-black/[0.08] px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:gap-4" style={{ background: 'var(--ca-grey)' }}>
              <span className="font-heading text-sm font-bold text-[color:var(--ca-ink)]">Net result</span>
              <span className="text-sm font-medium text-slate-600">More booked time, less admin, zero appointment commission on Pro.</span>
            </div>
          </Reveal>

          <Reveal delay={0.14} className="mt-8 text-center">
            <CtaButton to={START}>Claim Your Link <ArrowRight size={16} /></CtaButton>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 7 · TESTIMONIALS (editorial columns) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              What hosts say about the <span style={{ color: 'var(--ca-primary)' }}>admin they got back.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-slate-600">
              How hosts cut the coordination — booking, no-shows and fee collection — with Meeticulous.
            </Reveal>
          </div>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {TESTIMONIALS.map((t, i) => (
              <Reveal key={t.name} delay={(i % 3) * 0.05} className="h-full">
                {/* a till receipt */}
                <figure className="flex h-full flex-col px-6 pb-9 pt-7" style={{ background: PALE, clipPath: TORN }}>
                  <span aria-hidden="true" className="mb-5 flex items-center justify-between border-b-2 border-dashed pb-3 font-heading text-lg font-extrabold" style={{ borderColor: 'var(--ca-accent)', color: 'var(--ca-accent)' }}><span>₹</span><span>{String(i + 1).padStart(3, '0')}</span></span>
                  <blockquote className="flex-1 text-[15.5px] font-medium leading-relaxed text-[color:var(--ca-ink)]">&ldquo;{t.quote}&rdquo;</blockquote>
                  <Person t={t} className="mt-5 border-t-2 border-dashed pt-4" />
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════ 8 · COMPARISON (reconciliation table) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-grey)' }}>
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" delay={0.04} className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              The manual way vs <span style={{ color: 'var(--ca-primary)' }}>a better-run practice.</span>
            </Reveal>
          </div>

          <Reveal delay={0.08} className="mt-12 overflow-hidden rounded-[18px] border border-black/[0.08] bg-white shadow-[0_24px_60px_-40px_rgba(16,26,41,0.45)]">
            {/* header row — desktop */}
            <div className="hidden grid-cols-[0.9fr_1.3fr_1.3fr] items-center gap-4 border-b-2 border-black/[0.08] px-6 py-4 sm:grid" style={{ background: 'var(--ca-primary)' }}>
              <span className="text-[12.5px] font-bold text-white/60">Ledger item</span>
              <span className="text-[12.5px] font-bold text-white/60">The manual way</span>
              <span className="text-[12.5px] font-bold text-white">With Meeticulous</span>
            </div>
            <ul className="divide-y divide-black/[0.07]">
              {RECONCILE.map((r) => (
                <li key={r.topic} className="grid gap-3 px-6 py-5 sm:grid-cols-[0.9fr_1.3fr_1.3fr] sm:items-center sm:gap-4">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-[16px]" style={{ background: 'color-mix(in srgb, var(--ca-primary) 8%, transparent)', color: 'var(--ca-primary)' }}>
                      <r.icon size={17} />
                    </span>
                    <span className="font-heading text-[15px] font-bold text-[color:var(--ca-ink)]">{r.topic}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <X size={16} className="mt-0.5 flex-shrink-0 text-slate-300" />
                    <span className="text-sm text-slate-600 line-through decoration-slate-300/70">
                      <span className="mr-1 font-semibold text-slate-600 sm:hidden">Manual:</span>{r.old}
                    </span>
                  </div>
                  <div className="flex items-start gap-2 rounded-[16px] px-3 py-2.5 sm:bg-[color:var(--ca-grey)]">
                    <Check size={16} className="mt-0.5 flex-shrink-0" style={{ color: 'var(--ca-accent)' }} />
                    <span className="text-sm font-medium text-[color:var(--ca-ink)]">
                      <span className="mr-1 font-semibold" style={{ color: 'var(--ca-accent)' }}>Meeticulous:</span>{r.now}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
            {/* the column adds up */}
            <div className="flex items-center justify-end gap-4 px-6 py-5" style={{ background: GILT }}>
              <span className="font-heading text-[15px] font-bold text-[color:var(--ca-ink)]">Balanced</span>
              <span aria-hidden="true" className="w-28 border-b-[6px] border-double pb-1 text-right" style={{ borderColor: 'var(--ca-ink)' }}><Check size={22} strokeWidth={3} className="ml-auto" style={{ color: 'var(--ca-primary)' }} /></span>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 9 · PRICING (two cards + billing toggle) ═══════════════ */}
      <section id="pricing" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Start small. <span style={{ color: 'var(--ca-primary)' }}>Grow when your practice does.</span>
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
              Yearly <span className="ml-1 rounded-full px-2 py-0.5 text-xs font-bold" style={{ background: 'color-mix(in srgb, var(--ca-accent) 16%, transparent)', color: 'var(--ca-ink)' }}>Save {PREMIUM_ANNUAL_SAVE_PCT}%</span>
            </button>
          </Reveal>

          <div className="mt-10 grid auto-rows-fr gap-x-6 gap-y-6 sm:grid-cols-2">
            {/* Starter (free) */}
            <Reveal className="relative">
              <div className="relative flex h-full min-h-[32rem] flex-col overflow-hidden rounded-2xl border-2 border-black/10 bg-white p-7">
                <Passbook />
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
                      <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-accent)' }} /> <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <CtaButton to={START} variant="ghost" className="mt-7 w-full">Start on the Free Plan</CtaButton>
              </div>
            </Reveal>

            {/* Pro (premium) */}
            <Reveal delay={0.08} className="relative">
              <div className="relative flex h-full min-h-[32rem] flex-col overflow-hidden rounded-2xl border-2 bg-white p-7" style={{ borderColor: 'var(--ca-primary)' }}>
                <Passbook pro />
                <div className="flex items-center justify-between">
                  <div className="font-heading text-lg font-bold">{PREMIUM_PLAN.name}</div>
                  <span className="rounded-full px-2.5 py-0.5 text-[12px] font-bold text-white" style={{ background: 'var(--ca-primary)' }}>Recommended</span>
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
                    <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-accent)' }} /> <span>Everything in Starter</span>
                  </li>
                  {PREMIUM_PLAN.features.slice(0, 4).map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-slate-600">
                      <Check size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ca-accent)' }} /> <span>{f}</span>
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

      {/* ═══════════════ 10 · ABOUT (split — real image + trust facts) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
          {/* LEFT — supplied mascot illustration */}
          <Reveal className="relative order-2 mx-auto w-full lg:order-1 lg:mx-0">
            <img
              src="/images/ca-about.png"
              alt="Meeticulous mascots with a laptop, booking calendar and checklist"
              loading="lazy"
              width={588}
              height={425}
              className="h-auto w-full rounded-[20px] lg:-translate-x-12"
            />
          </Reveal>

          {/* RIGHT — statement + trust facts */}
          <div className="order-1 text-center lg:order-2 lg:text-left">
            <Reveal as="h2" delay={0.04} className="font-heading text-2xl font-extrabold leading-snug tracking-tight sm:text-3xl">
              Small businesses deserve better tools.
            </Reveal>
            <Reveal as="p" delay={0.08} className="mt-5 text-base leading-relaxed text-slate-600">
              Meeticulous was built to make appointment-based businesses easier to run. Instead of stitching together calendars, WhatsApp messages, spreadsheets and payment tools, professionals manage their client appointments from one clean platform. It is a scheduling and payment tool — not an accounting or tax-advice system.
            </Reveal>
            <Reveal delay={0.12} className="mt-8 grid gap-3 sm:grid-cols-2">
              {TRUST.map((it) => (
                <div key={it.value} className="flex items-start gap-3 rounded-[24px] border border-black/[0.08] bg-white p-4 text-left">
                  <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-[16px]" style={{ background: 'color-mix(in srgb, var(--ca-primary) 8%, transparent)', color: 'var(--ca-primary)' }}>
                    <it.icon size={17} />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-[color:var(--ca-ink)]">{it.value}</div>
                    <div className="mt-0.5 text-xs leading-snug text-slate-600">{it.label}</div>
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
