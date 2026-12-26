// /for/pediatricians — bespoke landing page for pediatricians & child-care clinics
// in India. (Design brief #14.)
//
// STANDALONE page (bespoke route PRECEDES /for/:profession in App.jsx). Keep in
// sync: App.jsx, prerender.mjs, sitemapService.js, Navbar "Who it's for" menu.
//
// Section ORDER follows CharteredAccountants; each section is its OWN design in a
// FRIENDLY blue + warm-amber system (safe for parents, but approachable) — distinct
// from GP (clinical blue), derm (cyan), gyneco (emerald), physio (lime),
// consultants (charcoal). The playroom: building-brick services and tools · a toy
// train of four steps · figures on a height chart · testimonials on a cot mobile ·
// tumbled bricks against a tower · crayon-box pricing · a star per FAQ.
// Only nav/hero/footer (shared shell) may resemble siblings.
//
// IMAGES: intentional EMPTY ImgSlot placeholders with descriptive aria-label.
//
// HONESTY (medical): scheduling + payment tool, not a medical-records or advice
// product. No treatment/outcome claims; testimonials are
// real, consented Meeticulous hosts (data/testimonials.js);
// trust facts emphasise payment security + India data residency + DPDP; JSON-LD has
// NO aggregateRating.
//
// A11Y: single <h1>, ordered headings, real <button>/<a>, aria-labels on the
// accordion/toggle, AA-contrast palette, visible focus, no hover uplift.

import { useState } from 'react';
import { Baby as BabyIcon } from 'lucide-react';
import IconArt from '../../components/common/IconArt';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight, Star, Moon, Cloud, Check, 
  CalendarCheck, LayoutDashboard,
  BellRing, Baby,
  Landmark,
  Syringe, Stethoscope, Thermometer, Activity, Video,
  BadgePercent, Lock, ShieldCheck, Share2, Heart,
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
import { HAIR, TINT, MIDTONE, ServiceCards, StepScene, ComparePair, ToolMark, Person } from './handParts';
import { FEES_LINE } from './planFacts';

const START = '/become-a-host';
const START_PRO = '/become-a-host?plan=premium'; // Go Pro carries plan intent (B9)

/* ─────────────────────────────  CONTENT  ────────────────────────────── */

const SLOT_ICON = BabyIcon; // stands in for the removed mascot art
const HERO_TRUST = ['No credit card required', 'Setup in minutes', 'Built for Indian clinics'];

const SERVICES = [
  { icon: Stethoscope, label: 'Child Consultation', desc: 'General paediatric consultations and check-ups.' },
  { icon: Syringe, label: 'Vaccination & Immunisation', desc: 'Book vaccination visits in a clear slot.' },
  { icon: Baby, label: 'Newborn & Well-Baby Care', desc: 'Newborn visits and well-baby check-ups.' },
  { icon: Activity, label: 'Growth & Development', desc: 'Growth monitoring and development reviews.' },
  { icon: Thermometer, label: 'Fever & Sick Visits', desc: 'Same-day slots for a poorly child.' },
  { icon: Video, label: 'Online Consultation', desc: 'Video consults for quick follow-ups from home.' },
];

const STEPS = [
  { title: 'Set up your consultations', icon: LayoutDashboard, desc: 'Add your services, fees and clinic hours in minutes.' },
  { title: 'Share your booking link', icon: Share2, desc: 'Put it on Google, your website or WhatsApp — one link.' },
  { title: 'Parents book & pay', icon: CalendarCheck, desc: 'A parent picks a service and a time, and pays upfront.' },
  { title: 'Everyone gets reminded', icon: BellRing, desc: 'Confirmations and reminders before every booked visit.' },
];

const TOOLS = [
  { name: 'Google Calendar', icon: 'google-calendar' },
  { name: 'Google Meet', logo: '/images/logos/google-meet.svg' },
  { name: 'WhatsApp', logo: '/images/logos/whatsapp.svg' },
  { name: 'Razorpay', logo: razorpayLogo },
  { name: 'PhonePe (UPI)', logo: '/images/logos/phonepe.svg' },
  { name: 'Email', logo: '/images/logos/email.svg' },
];

const METRICS = [
  { v: '24/7', l: 'Appointments, day or night' },
  { v: '0%', l: 'Appointment commission on Pro' },
  { v: '₹0', l: 'To get started' },
  { v: 'GST', l: 'Clear on fees' },
];

// Real, consented hosts only (data/testimonials.js). Invented quotes removed 2026-12-10.
const TESTIMONIALS = pickTestimonials(['Physiotherapist'], 4);

const OLD_WAY = ['Parents call to book', 'Forgotten vaccination visits', 'Fees chased at the desk', 'A paper appointment register', 'Double-booked slots'];
const NEW_WAY = ['A booking link parents use in a minute', 'Reminders before every booked vaccination visit', 'Fees paid upfront over UPI', 'One calm, synced clinic calendar', 'Conflict-free slots, always accurate'];

const TRUST_STRIP = [
  { icon: Lock, value: 'Razorpay', label: 'Every payment signature-verified on our servers' },
  { icon: Landmark, value: 'Encrypted', label: 'In transit and at rest, under India’s DPDP Act 2023' },
  { icon: ShieldCheck, value: 'DPDP 2023', label: "Operated under India's data protection law" },
  { icon: BadgePercent, value: '0%', label: 'Meeticulous platform commission on Pro appointments' },
];

const FAQ = [
  { q: 'Is Meeticulous suitable for paediatricians and child-care clinics?', a: 'Yes, for one paediatrician’s calendar per account. If your clinic has several doctors, each one runs their own account and link for now. Meeticulous manages your services, availability, appointments and communication from one place — so parents can book without calling and your reception stays calm. It is a scheduling and payment tool, not a medical-records system.' },
  { q: 'Can parents book appointments online?', a: 'Yes. A parent opens your booking link, chooses a service such as a consultation or vaccination, picks a convenient time and confirms — in under a minute, no calls needed.' },
  { q: 'Can I send vaccination reminders?', a: 'Meeticulous reminds parents 24 hours and 1 hour before a booked visit, by email and WhatsApp (WhatsApp on every Pro booking, and for your first 14 days of bookings on Starter). It does not track when the next dose is due.' },
  { q: 'Can I offer same-day sick visits and online consultations?', a: 'Yes. Open same-day slots for sick visits, and offer online consultations with automatic Google Meet links for quick follow-ups — or mark a service as in-clinic.' },
  { q: 'Can I collect the consultation fee online?', a: 'Yes. Collect the fee upfront through Razorpay — UPI, cards or netbanking — before the appointment.' },
  { q: 'Is our clinic and family information kept private?', a: 'Meeticulous stores appointment and contact details for booking only — it is not a medical-records system. Your data is encrypted in transit and at rest, and the platform operates under India’s DPDP Act 2023.' },
  { q: 'Do we need any technical setup?', a: 'No. Setup takes minutes and needs no technical skills. You add your services and clinic hours, and your booking page is ready to share — parents need nothing more than the link.' },
  { q: 'Can I manage multiple doctors?', a: 'Not in parallel yet. Meeticulous is built for one bookable calendar per account: services on one account share a single calendar, so two doctors cannot be booked for the same slot, and bookings are not assigned to a team member. Until team scheduling ships, each doctor can run their own account and booking link.' },
  { q: 'Is there a free plan?', a: 'Yes. The Starter plan is free forever — an online booking page, unlimited paid services and bookings, UPI payments, and 24-hour and 1-hour reminders — with a 9% commission per paid appointment. Pro takes appointment commission to 0% and adds WhatsApp automation and growth tools.' },
];


/* ─────────────────────────────  PRIMITIVES  ────────────────────────────── */

const SUN = 'color-mix(in srgb, var(--ca-amber) 45%, white)';
/* Studs on top of a building brick. */
function Studs({ tone, small = false }) {
  return <span aria-hidden="true" className={`flex justify-around ${small ? 'px-2' : 'px-4 sm:px-8'}`}>{[0, 1, 2].map((n) => <span key={n} className={`rounded-t-md ${small ? 'h-1.5 w-4' : 'h-2.5 w-7 sm:w-9'}`} style={{ background: tone }} />)}</span>;
}
/* One vehicle of the toy train; the engine leads at step four. */
function TrainCar({ i }) {
  const wheel = (x, r = 17) => <g key={x}><circle cx={x} cy={121 - r} r={r} fill="var(--ca-ink)" /><circle cx={x} cy={121 - r} r={r / 2.6} fill="var(--mt-white)" /></g>;
  const tone = ['var(--ca-primary)', 'var(--ca-amber)', MIDTONE, 'var(--ca-primary)'][i];
  return (
    <svg viewBox="0 0 240 130" className="mx-auto block h-auto w-full max-w-[170px]">
      <path d={i === 0 ? 'M226 96h14' : i === 3 ? 'M0 96h16' : 'M0 96h240'} stroke="var(--ca-ink)" strokeWidth="6" />
      {i < 3 ? (
        <>
          {[<circle key="c" cx="80" cy="36" r="17" fill={SUN} />, <path key="t" d="m150 20 20 34h-40Z" fill={MIDTONE} strokeLinejoin="round" />, <rect key="s" x="66" y="22" width="32" height="32" rx="6" fill={SUN} />][i]}
          {i !== 1 ? <rect x="122" y="24" width="44" height="32" rx="6" fill={i ? 'var(--ca-amber)' : MIDTONE} /> : <circle cx="86" cy="38" r="16" fill="var(--ca-primary)" />}
          <rect x="14" y="50" width="212" height="54" rx="12" fill={tone} />{wheel(64)}{wheel(176)}
        </>
      ) : (
        <>
          <path d="M150 14h30l-6 34h-18Z" fill="var(--ca-ink)" /><rect x="16" y="14" width="76" height="90" rx="12" fill="var(--ca-amber)" /><rect x="30" y="28" width="46" height="26" rx="6" fill="var(--mt-white)" />
          <path d="M84 46h112q28 0 28 29t-28 29H84Z" fill={tone} />{wheel(56, 22)}{wheel(128)}{wheel(184)}
        </>
      )}
      <text x={i === 3 ? 156 : 120} y={i === 3 ? 80 : 87} textAnchor="middle" fontSize="28" fontWeight="800" fill={i === 1 || i === 2 ? 'var(--ca-ink)' : 'var(--mt-white)'} className="font-heading">{i + 1}</text>
    </svg>
  );
}
/* Toy bricks: tumbled, or stacked into a tower. */
function Bricks({ good }) {
  const c = good ? ['var(--ca-primary)', 'var(--ca-amber)', MIDTONE, 'var(--ca-ink)'] : ['color-mix(in srgb, var(--ca-ink) 22%, white)', 'color-mix(in srgb, var(--ca-ink) 12%, white)', 'color-mix(in srgb, var(--ca-ink) 42%, white)', 'color-mix(in srgb, var(--ca-ink) 22%, white)'];
  const at = good ? [[70, 96, 0], [70, 66, 0], [70, 36, 0], [70, 6, 0]] : [[6, 92, -8], [96, 86, 24], [156, 94, -14], [58, 52, 38]];
  return <svg viewBox={good ? '40 0 128 128' : '0 10 236 120'} className={good ? 'h-[60px] w-[60px]' : 'h-[60px] w-[118px]'}>{at.map(([x, y, r], n) => <g key={n} transform={`translate(${x} ${y}) rotate(${r} 34 14)`}><path d="M10 0h14v6H10ZM44 0h14v6H44Z" fill={c[n]} /><rect y="5" width="68" height="25" rx="5" fill={c[n]} /></g>)}</svg>;
}
const HANGERS = [Star, Moon, Cloud, Heart];
/* Crayons standing up out of the box. */
function Crayons({ pro }) {
  const tones = pro ? ['var(--ca-primary)', 'var(--ca-amber)', 'var(--ca-ink)', MIDTONE, 'var(--ca-accent)'] : [MIDTONE, SUN, TINT, MIDTONE, SUN];
  return <svg aria-hidden="true" viewBox="0 0 200 56" className="absolute -top-[31px] left-1/2 h-9 w-[129px] -translate-x-1/2">{tones.map((t, n) => <g key={n} transform={`translate(${6 + n * 39} ${[8, 0, 12, 4, 10][n]})`}><path d="M9 0h14l7 18H2Z" fill={t} /><rect y="18" width="32" height="44" rx="4" fill={t} /><path d="M0 28h32" stroke="color-mix(in srgb, var(--mt-white) 70%, transparent)" strokeWidth="4" /></g>)}</svg>;
}

function CtaButton({ to, children, variant = 'solid', className = '' }) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition-all hover:no-underline';
  const styles = {
    solid: 'text-white shadow-[0_4px_14px_rgba(37,99,235,0.22)] hover:brightness-110',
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
          className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-3 text-left text-[15px] font-semibold text-[color:var(--ca-ink)]"
        >
          {f.q}
          <Star size={21} aria-hidden="true" className="flex-shrink-0 transition-colors duration-200" style={{ color: isOpen ? 'var(--ca-accent)' : 'var(--ca-primary)' }} fill={isOpen ? 'var(--ca-amber)' : 'transparent'} />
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

export default function Pediatricians() {
  useLenis();
  const [yearly, setYearly] = useState(true);

  const canonical = `${SITE_URL}/for/pediatricians`;
  const seo = {
    title: 'Appointment Booking for Pediatricians | Meeticulous',
    description: 'Appointment booking software for pediatricians and child-care clinics in India. Parents book consultations and vaccinations online. Free to start.',
    keywords: 'appointment booking software for pediatricians, child clinic scheduling software india, book pediatrician appointment online, vaccination appointment booking, children clinic booking page, paediatric appointment system',
    ogTitle: 'Booking Software Parents Love — for Paediatric Clinics',
    ogDescription: 'Parents book consultations and vaccinations, pay upfront over UPI and get WhatsApp reminders — automatically. A friendly booking page for paediatric clinics in India. Free forever, no card required.',
  };

  // One @graph (WebSite · Organization · WebPage · SoftwareApplication · Service ·
  // HowTo · FAQPage · BreadcrumbList), cross-linked by @id. See seo.js. No
  // aggregateRating by design — a profession page has no reviews of its own.
  const jsonLd = professionGraphJsonLd({
    canonical,
    name: seo.title,
    description: seo.description,
    breadcrumbName: 'For Pediatricians & Child Care',
    serviceType: 'Appointment booking software for pediatricians and child-care clinics',
    steps: STEPS,
    faqs: FAQ,
    appOffers: [
      { price: 0, name: `${FREE_PLAN.name} plan` },
      { price: PREMIUM_PLAN.yearly, name: `${PREMIUM_PLAN.name} plan (yearly)` },
    ],
  });

  // Friendly blue + warm amber. Legacy --ca-* names kept.
  const styleVars = {
    '--ca-primary': '#2563EB', // blue-600 — text/links/fills, AA on white (~5.2:1)
    '--ca-accent': '#B45309',  // amber-700 — accent text, AA on white
    '--ca-amber': '#F59E0B',   // bright amber — decorative fills only
    '--ca-ink': '#172554',     // blue-950 navy text
    '--ca-cream': '#EFF6FF',   // blue-50 section bg
    '--ca-grey': '#F3F6FB',    // light section bg
  };

  const tints = ['#EFF6FF', '#FEF3C7', '#ECFDF5', '#FCE7F3'];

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
        themeColor="#2563EB"
        ogTitle={seo.ogTitle}
        ogDescription={seo.ogDescription}
        image={ogCard('for-pediatricians')}
        jsonLd={jsonLd}
      />

      {/* ═══════════════ 2 · HERO (image + scattered sticker chips) ═══════════════ */}
      <section id="top" className="relative nav-bleed bg-white lg:flex lg:flex-col lg:min-h-[calc(100svh_-_var(--public-nav-h))]">
        {/* HERO BAND — full-width scene as the background; the photo's white left
            half holds the text, and the band fills the fold. */}
        <div className="relative lg:flex lg:flex-1 lg:flex-col">
          {/* DESKTOP — background photo, anchored to the bottom so the scene isn't cropped */}
          <img
            src="/images/hero/pediatrician-hero-wide.webp"
            alt="A paediatrician high-fiving a happy child beside a parent, with a friendly mascot on the clinic desk."
            width={2000}
            height={923}
            className="pointer-events-none absolute inset-0 z-0 hidden h-full w-full object-cover object-bottom lg:block"
          />

          {/* TEXT — aligned to the page content edge, over the white area */}
          <div className="relative z-10 flex items-center px-5 sm:px-8 lg:flex-1 lg:py-6 lg:pl-[max(2rem,calc((100vw_-_80rem)/2))] lg:pr-8">
            <div className="w-full py-14 text-center sm:py-16 lg:max-w-[38rem] lg:py-0 lg:text-left">
              <Reveal as="h1" instant className="font-heading text-[clamp(1.75rem,4.2vw,3rem)] font-extrabold leading-[1.08] tracking-[-0.02em] text-[color:var(--ca-ink)]">
                Appointment booking software for{' '}
                <span style={{ color: 'var(--ca-primary)' }}>pediatricians and child-care clinics.</span> Parents book without calling.
              </Reveal>
              <Reveal as="p" instant delay={0.05} className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg lg:mx-0">
                Meeticulous is appointment booking software for pediatricians — parents book consultations and vaccinations, pay upfront, and get gentle reminders, so your waiting room stays calm.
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

        </div>
      </section>

      {/* ═══════════════ 3 · SERVICES (tinted cards) ═══════════════ */}
      <section id="usecases" className="px-5 pb-12 pt-8 sm:px-8 lg:pb-16 lg:pt-12">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-3xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Appointment booking software for pediatricians,{' '}
              <span style={{ color: 'var(--ca-ink)' }}>built around how you work.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mx-auto mt-4 text-base text-slate-600" style={{ maxWidth: '34rem' }}>
              From consultations to vaccinations, well-baby care and sick visits — parents book any service in seconds.
            </Reveal>
          </div>
          <ServiceCards items={SERVICES} grid="grid-cols-2 gap-x-3 gap-y-4 sm:gap-x-4 lg:grid-cols-3">
            {(s, i) => { const tone = i % 2 ? SUN : TINT; return (
              <>
                <Studs tone={tone} />
                <span className="flex-1 rounded-lg p-2" style={{ background: tone }}>
                  <span className="flex h-full flex-col items-center rounded-md bg-white px-2.5 py-4 text-center sm:px-4 transition-colors duration-200 group-hover:bg-[color:var(--ca-cream)]">
                    <s.icon size={24} aria-hidden="true" style={{ color: i % 2 ? 'var(--ca-accent)' : 'var(--ca-primary)' }} />
                    <span className="mt-2 block font-heading text-[15px] font-bold leading-snug sm:text-[16px]">{s.label}</span>
                    <span className="mt-1 block text-[13px] leading-relaxed text-slate-600">{s.desc}</span>
                  </span>
                </span>
              </>
            ); }}
          </ServiceCards>
        </div>
      </section>

      {/* ═══════════════ 4 · HOW IT WORKS (sticker-number cards) ═══════════════ */}
      <section id="how" className="px-5 py-12 sm:px-8 lg:py-16" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Set up once, <span style={{ color: 'var(--ca-ink)' }}>booked forever.</span>
            </Reveal>
          </div>
          <StepScene
            steps={STEPS} cols="grid-cols-2 lg:grid-cols-4" grid="gap-x-0" artClass="" art={(i) => <TrainCar i={i} />}
            base={<><span aria-hidden="true" className="-mt-1 block h-1" style={{ background: 'var(--ca-ink)' }} /><span aria-hidden="true" className="block h-1.5" style={{ backgroundImage: 'repeating-linear-gradient(90deg, var(--ca-accent) 0 7px, transparent 7px 18px)' }} /></>}
          />
        </div>
      </section>

      {/* ═══════════════ 5 · INTEGRATIONS (split copy + logo circles) ═══════════════ */}
      <section id="features" className="px-5 py-12 sm:px-8 lg:py-16">
        <div className="mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-2 lg:gap-16">
          <div className="text-center lg:text-left">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Works with the tools your clinic <span style={{ color: 'var(--ca-ink)' }}>already uses.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-4 text-base text-slate-600">
              Calendar, payments and WhatsApp — Meeticulous fits your clinic, no rewiring, no new software for parents.
            </Reveal>
            <Reveal delay={0.1} className="mt-6">
              <Link to="/appointment-booking-software" className="inline-flex items-center gap-2 text-sm font-semibold hover:no-underline" style={{ color: 'var(--ca-primary)' }}>
                Explore All Features <ArrowRight size={16} />
              </Link>
            </Reveal>
          </div>
          <div className="grid grid-cols-3 gap-x-3 gap-y-4">
            {TOOLS.map((t, i) => (
              <Reveal key={t.name} delay={(i % 3) * 0.05} className="flex h-full flex-col">
                <Studs small tone={i % 2 ? SUN : TINT} />
                <div className="flex flex-1 flex-col items-center gap-2 rounded-lg px-1 py-3.5 text-center" style={{ background: i % 2 ? SUN : TINT }}>
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white"><ToolMark t={t} size={21} /></span>
                  <span className="text-[12.5px] font-bold leading-tight text-[color:var(--ca-ink)]">{t.name}</span>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════ 6 · IMPACT (contained stat banner) ═══════════════ */}
      <section className="px-5 py-2 sm:px-8">
        <div className="mx-auto max-w-6xl rounded-[28px] px-5 py-7 sm:px-10" style={{ background: 'var(--ca-ink)' }}>
          {/* a height chart: each figure marked a little higher */}
          <div className="grid grid-cols-2 gap-x-5 gap-y-7 sm:gap-x-8 lg:grid-cols-4">
            {METRICS.map((m, i) => (
              <Reveal key={m.l} delay={i * 0.06}>
                <div className="relative h-[112px] border-b-[3px]" style={{ borderColor: 'var(--ca-amber)' }}>
                  <span aria-hidden="true" className="absolute bottom-0 left-0 top-0 w-6 rounded-t-md" style={{ background: 'var(--ca-amber)', backgroundImage: 'repeating-linear-gradient(0deg, var(--ca-ink) 0 1.5px, transparent 1.5px 9px)', backgroundSize: '50% 100%', backgroundRepeat: 'no-repeat' }} />
                  <span className="absolute left-6 flex items-center" style={{ bottom: `${[6, 24, 42, 60][i]}%` }}>
                    <span aria-hidden="true" className="h-[3px] w-4" style={{ background: 'var(--ca-amber)' }} />
                    <span className="whitespace-nowrap rounded-full bg-white px-3.5 py-1 font-heading text-lg font-extrabold tracking-tight text-[color:var(--ca-ink)]">{m.v}</span>
                  </span>
                </div>
                <div className="mt-3 text-[14px] font-semibold leading-snug text-white/85">{m.l}</div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════ 7 · TESTIMONIALS (chat-bubble style) ═══════════════ */}
      <section className="px-5 py-12 sm:px-8 lg:py-16">
        <div className="mx-auto max-w-6xl">
          <div className="text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              What hosts say <span style={{ color: 'var(--ca-ink)' }}>about Meeticulous.</span>
            </Reveal>
          </div>
          {/* a cot mobile: shapes on strings of different lengths */}
          <div className="mt-8">
            <span aria-hidden="true" className="mx-auto block h-1.5 rounded-full" style={{ background: 'var(--ca-primary)' }} />
            <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-4">
              {TESTIMONIALS.map((t, i) => { const Shape = HANGERS[i % 4]; return (
                <Reveal key={t.name} delay={i * 0.06} className="flex flex-col items-center">
                  <span aria-hidden="true" className={`h-6 w-0.5 ${['lg:h-6', 'lg:h-12', 'lg:h-8', 'lg:h-14'][i % 4]}`} style={{ background: 'var(--ca-ink)' }} />
                  <Shape size={30} aria-hidden="true" className="-mt-1" style={{ color: i % 2 ? 'var(--ca-amber)' : 'var(--ca-primary)' }} fill="currentColor" />
                  <figure className="mt-2 flex w-full flex-1 flex-col rounded-3xl p-4 text-center" style={{ background: i % 2 ? SUN : TINT }}>
                    <blockquote className="flex-1 text-[14px] font-medium leading-relaxed text-[color:var(--ca-ink)]">&ldquo;{t.quote}&rdquo;</blockquote>
                    <Person t={t} className="mt-3" />
                  </figure>
                </Reveal>
              ); })}
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════ 8 · DIFFERENCE (chip rows) ═══════════════ */}
      <section className="px-5 py-12 sm:px-8 lg:py-16" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-4xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              From a busy front desk to <span style={{ color: 'var(--ca-ink)' }}>a calm one.</span>
            </Reveal>
          </div>
          <ComparePair old={OLD_WAY} now={NEW_WAY} art={(good) => <Bricks good={good} />} compact />
        </div>
      </section>

      {/* ═══════════════ 10 · PRICING (ribbon two-card) ═══════════════ */}
      <section id="pricing" className="px-5 py-12 sm:px-8 lg:py-16">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-3xl text-center">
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
          <div className="mx-auto mt-14 grid max-w-3xl gap-x-5 gap-y-12 sm:auto-rows-fr sm:grid-cols-2">
            <Reveal className="relative">
              <Crayons pro={false} />
              <div className="relative flex h-full flex-col overflow-hidden rounded-2xl border-2 bg-white p-6" style={{ borderColor: HAIR }}>
                <div className="font-heading text-lg font-bold">{FREE_PLAN.name}</div>
                <p className="mt-1 text-sm text-slate-600">Everything you need to get booked.</p>
                <div className="mt-4 flex items-end gap-1">
                  <span className="pb-1 text-xl font-bold">₹</span>
                  <span className="font-heading text-4xl font-extrabold tracking-tight">0</span>
                  <span className="pb-1.5 text-sm text-slate-600">/month</span>
                </div>
                <p className="mt-1.5 text-xs font-semibold text-slate-600">Free forever · 9% per booking</p>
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
            <Reveal delay={0.08} className="relative">
              <Crayons pro={true} />
              <div className="relative flex h-full flex-col overflow-hidden rounded-2xl border-2 bg-white p-6" style={{ borderColor: 'var(--ca-primary)' }}>
                <span aria-hidden className="absolute right-[-38px] top-[18px] rotate-45 px-12 py-1 text-[12px] font-bold text-white" style={{ background: 'var(--ca-amber)' }}>Popular</span>
                <div className="font-heading text-lg font-bold">{PREMIUM_PLAN.name}</div>
                <p className="mt-1 pr-8 text-sm text-slate-600">0% Meeticulous platform commission on Pro appointments. Automate the rest.</p>
                <div className="mt-4 flex items-end gap-1">
                  <span className="pb-1 text-xl font-bold" style={{ color: 'var(--ca-primary)' }}>₹</span>
                  <span className="font-heading text-4xl font-extrabold tracking-tight" style={{ color: 'var(--ca-primary)' }}>{yearly ? PREMIUM_YEARLY_PER_MONTH : PREMIUM_PLAN.monthly}</span>
                  <span className="pb-1.5 text-sm text-slate-600">/month</span>
                  {yearly && <span className="pb-1.5 ml-1 text-sm text-slate-600 line-through">₹{PREMIUM_PLAN.monthly}</span>}
                </div>
                <p className="mt-1.5 text-xs font-semibold text-slate-600">{yearly ? `Billed ₹${PREMIUM_PLAN.yearly.toLocaleString('en-IN')}/year · GST included` : 'Billed monthly · GST included'}</p>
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
          <Reveal delay={0.12} className="mt-8 text-center">
            <p className="mb-2 text-sm text-muted">{FEES_LINE}</p>
            <Link to="/pricing" className="text-sm font-semibold text-slate-600 underline-offset-4 hover:text-[color:var(--ca-ink)] hover:underline">
              Compare every feature on the full pricing page
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 11 · ABOUT (tinted banner) ═══════════════ */}
      <section className="px-5 py-12 sm:px-8 lg:py-16">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2">
          <Reveal><img src="/images/ca-about.png" alt="Meeticulous mascots with a laptop, booking calendar and checklist" loading="lazy" width={588} height={425} className="mx-auto h-auto w-full max-w-xl object-contain" /></Reveal>

        <div className="mx-auto max-w-none rounded-[28px] px-6 py-8 text-center sm:px-10 sm:py-10" style={{ background: 'var(--ca-cream)' }}>
          <Reveal as="h2" delay={0.04} className="mx-auto max-w-2xl font-heading text-2xl font-extrabold leading-snug tracking-tight sm:text-3xl">
            Children&apos;s clinics deserve tools as caring as their care. Meeticulous turns a ringing phone and a paper register into <span style={{ color: 'var(--ca-ink)' }}>one friendly booking platform</span> — calm for your desk, easy for parents.
          </Reveal>
          <Reveal delay={0.1} className="mt-6 flex flex-wrap items-center justify-center gap-2">
            {TRUST_STRIP.map((it) => (
              <span key={it.value} className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white px-4 py-2 text-sm font-semibold text-[color:var(--ca-ink)]">
                <it.icon size={15} style={{ color: 'var(--ca-primary)' }} /> {it.value}
              </span>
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

      <section id="faq" className="px-5 py-12 sm:px-8 lg:py-16" style={{ background: 'var(--ca-grey)' }}>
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
