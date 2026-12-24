// Below the hero — The strategy room: services on projector screens · steps as chess moves · figures on rising bars · tangled against clean org chart · briefcase pricing.
// (Where the older notes below differ, this line wins.)
//
// /for/business-consultant — bespoke, conversion-focused landing page for
// business & management consultants and advisory firms in India.
//
// STANDALONE page (not the data-driven ProfessionLanding template). Same shared
// infra as its siblings (Seo, Reveal, useLenis, real plan data, /become-a-host
// funnel, prerender + Solutions hub). This bespoke route PRECEDES
// /for/:profession in App.jsx, so it replaces the generic template that
// previously served /for/business-consultant. Navbar, Solutions.jsx,
// prerender.mjs and sitemapService.js already point here.
//
// Section design (per the profession design brief, #03 Consultants):
//   split business-editorial hero · 3×2 benefits grid · professional service
//   cards · 4-step consulting workflow · integration logo grid · dashboard-style
//   impact metrics · compact mid CTA band · alternating why-us · client quote +
//   company identity testimonials · comparison table · corporate trust strip ·
//   clean SaaS pricing · founder/company editorial about · tabbed FAQ · dark
//   business final CTA.
//
// HONESTY (same rules as the CA/Lawyers pages): pricing mirrors the REAL two-plan
// model from data/plans.js; the brief's "numbers strip" is rendered as a
// verifiable trust strip (no fabricated counts); testimonials are
// real, consented Meeticulous hosts (data/testimonials.js); JSON-LD carries NO
// self-serving aggregateRating. No investment-advice claims — this is a
// scheduling/payment tool for the advisory work consultants already do.
//
// Legacy --ca-* CSS var names are kept (cosmetic) so shared classNames stay
// valid; values are retuned to a charcoal-slate + amber "corporate" palette.

import { useState, useRef, useLayoutEffect, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight, Check, 
  CalendarCheck, LayoutDashboard,
  BellRing,
  Users,Landmark,
  Target, Briefcase, ShieldCheck, LineChart,
  Presentation, Rocket, Lightbulb, ClipboardCheck,
  BadgePercent, Lock, Share2,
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
import { HAIR, TINT, MIDTONE, ServiceCards, StepScene, ComparePair } from './handParts';
import MotionToggle from './MotionToggle';
import { FEES_LINE, GOODS_FAQ } from './planFacts';

const START = '/become-a-host';      // real host signup funnel
const START_PRO = '/become-a-host?plan=premium'; // Go Pro carries plan intent (B9)
const AMBER = '#F59E0B'; // bright amber — used only on the dark hero/CTA where contrast is high

/* ─────────────────────────────  CONTENT  ────────────────────────────── */

const HERO_TRUST = ['No credit card required', 'Setup in minutes', 'Built for Indian advisory practices'];


// Professional service cards — the advisory engagements a consultant sells.
const SERVICES = [
  { icon: Target, label: 'Strategy Consultation', desc: 'Advice on direction, growth and positioning.' },
  { icon: Briefcase, label: 'Management Consulting', desc: 'Operations, org design and execution support.' },
  { icon: Rocket, label: 'Startup Advisory', desc: 'Fundraising, go-to-market and founder mentoring.' },
  { icon: LineChart, label: 'Financial & Business Advisory', desc: 'Planning, modelling and performance reviews.' },
  { icon: Presentation, label: 'Leadership & Executive Coaching', desc: 'One-on-one coaching sessions, booked and paid.' },
  { icon: Lightbulb, label: 'Discovery & Scoping Calls', desc: 'Qualify new clients with a paid intro call.' },
  { icon: Users, label: 'Team & Board Advisory', desc: 'Advisory sessions booked by a founder or team lead.' },
  { icon: ClipboardCheck, label: 'Audit & Review Sessions', desc: 'Structured reviews with clear deliverables.' },
];

// 4-step consulting workflow.
const STEPS = [
  { title: 'Set up your engagements', icon: LayoutDashboard, desc: 'Add your advisory services, fees and availability in minutes.' },
  { title: 'Share your booking link', icon: Share2, desc: 'Send it in your proposal, email signature or on LinkedIn — one link.' },
  { title: 'Clients book & pay', icon: CalendarCheck, desc: 'A client picks a service and a time, and pays the fee upfront.' },
  { title: 'Everyone gets reminded', icon: BellRing, desc: 'Automatic confirmations and WhatsApp reminders before every call.' },
];

// Integration list — REAL BAS integrations only.
const TOOLS = [
  { name: 'Google Calendar', icon: 'google-calendar', sub: 'Busy times blocked, bookings added to your calendar' },
  { name: 'Google Meet', logo: '/images/logos/google-meet.svg', sub: 'Auto-add a video link to every booking' },
  { name: 'Razorpay', logo: razorpayLogo, sub: 'Online payments and refunds' },
  { name: 'PhonePe (UPI)', logo: '/images/logos/phonepe.svg', sub: 'UPI payments, through Razorpay' },
  { name: 'WhatsApp Automation', logo: '/images/logos/whatsapp.svg', sub: 'Reminders and updates on autopilot' },
  { name: 'Email', logo: '/images/logos/email.svg', sub: 'Booking confirmation emails, automatic' },
  { name: 'Client Records', logo: '/favicon.svg', sub: 'Client notes and history in one place' },
];

// Dashboard-style impact metrics.
const METRICS = [
  { v: '24/7', l: 'Bookings, day or night', note: 'Your booking page never sleeps — clients reserve calls any time.' },
  { v: '0%', l: 'Appointment commission on Pro', note: 'On appointments. Gateway charges and TDS/TCS apply separately.' },
  { v: '₹0', l: 'To get started', note: 'Free forever plan — no card, no lock-in.' },
  { v: 'GST', l: 'Clear on fees', note: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service.' },
];

// Real, consented hosts only (data/testimonials.js). Invented quotes removed 2026-12-10.
const TESTIMONIALS = pickTestimonials(['Performance Marketer', 'Salesforce Developer'], 6);

// Before / after — the practice's day without vs with Meeticulous.
const OLD_WAY = [
  { title: 'Email tag for every call', desc: 'Prospects email to find a time; you reply between meetings.' },
  { title: 'No-shows waste billable hours', desc: 'A missed advisory call is time you cannot bill.' },
  { title: 'Chasing consulting fees', desc: 'You follow up for payment after the advice is given.' },
  { title: 'Client details scattered', desc: 'Notes across email, calls, decks and spreadsheets.' },
  { title: 'Double-booked slots', desc: 'Two clients penciled into the same hour by hand.' },
];
const NEW_WAY = [
  { title: 'One professional booking link', desc: 'Share it in proposals and email; clients pick a slot, 24/7.' },
  { title: 'Automatic reminders', desc: 'WhatsApp and email reminders cut no-shows.' },
  { title: 'Fees collected upfront', desc: 'Session fee taken at booking, over UPI or card.' },
  { title: 'Every client in one place', desc: 'Engagements, history and notes in a single dashboard.' },
  { title: 'Conflict-free calendar', desc: 'Availability stays accurate — no double bookings.' },
];

// Honest trust strip — verifiable facts only (maps to real product behaviour).
const FAQ = [
  { q: 'Is Meeticulous suitable for business and management consultants?', a: 'Yes, for one consultant’s calendar per account. If your firm has several consultants, each one runs their own account and link for now. Meeticulous manages your services, availability, client bookings and communication from one place — so you can run strategy calls, coaching sessions and advisory engagements without the manual coordination.' },
  { q: 'Can clients book advisory calls online?', a: 'Yes. A client opens your booking link, chooses a service such as a strategy consultation or discovery call, picks a convenient time and confirms — no email threads or waiting for the office to reply.' },
  { q: 'Can I take a paid discovery call?', a: 'Yes. Create a paid intro or discovery call with its own fee and duration. Clients pay upfront through Razorpay when they book, so you only spend time on qualified prospects.' },
  { q: 'Can I share my booking link on LinkedIn and in proposals?', a: 'Yes. Your link works anywhere — put it in your proposal, email signature, website or LinkedIn. One link handles all your booking requests.' },
  { q: 'Can I collect consulting fees online?', a: 'Yes. Collect fees upfront through Razorpay — UPI, cards or netbanking — before the session.' },
  { q: 'Can I run virtual consultations?', a: 'Yes. Offer online sessions with automatic Google Meet links, or mark a service as in-person — or both. The client picks the mode that suits the engagement.' },
  { q: 'Can I manage multiple services and a team?', a: 'Not in parallel yet. Meeticulous is built for one bookable calendar per account: services on one account share a single calendar, so two consultants cannot be booked for the same slot, and bookings are not assigned to a team member. You can create as many services as you need — strategy, coaching, advisory, discovery calls — each with its own duration, fee and availability. Until team scheduling ships, each consultant can run their own account and booking link.' },
  { q: 'Is there a free plan?', a: 'Yes. The Starter plan is free forever — an online booking page, unlimited paid services and bookings, UPI payments, and 24-hour and 1-hour reminders — with a 9% commission per paid appointment. Pro takes appointment commission to 0% and adds WhatsApp automation and growth tools.' },
  GOODS_FAQ,
];


/* ─────────────────────────────  PRIMITIVES  ────────────────────────────── */

const WARM = 'color-mix(in srgb, var(--ca-accent) 26%, white)';
/* Pawn, knight, bishop, king: a stronger move at each step. */
const PIECES = [
  <><circle cx="60" cy="42" r="17" /><path d="M46 62h28l-6 12c2 18 8 30 16 40H36c8-10 14-22 16-40Z" /></>,
  <path key="k" d="M40 114c-2-30 12-38 16-52l-20 12-10-12 24-34 4-14 12 10c26 8 34 46 24 90Z" />,
  <><circle cx="60" cy="16" r="7" /><path d="M60 22c18 14 22 32 8 46H52C38 54 42 36 60 22ZM46 72h28l-4 10c2 14 6 24 14 32H36c8-8 12-18 14-32Z" /><path d="m64 38 10 12" stroke="var(--ca-cream)" strokeWidth="5" /></>,
  <><path d="M55 4h10v10h10v9H65v11H55V23H45v-9h10Z" /><path d="M32 42c14-12 42-12 56 0L76 84H44ZM42 88h36l8 26H34Z" /></>,
];
/* Who reports to whom: crossed lines, or a clean chart. */
function OrgChart({ good }) {
  const box = (x, y, n) => <rect key={n} x={x} y={y} width="44" height="24" rx="6" fill={good ? (n ? MIDTONE : 'var(--ca-primary)') : '#cbd5e1'} />;
  return (
    <svg viewBox="0 0 230 124" className="h-32 w-60" fill="none" stroke={good ? 'var(--ca-accent)' : '#94a3b8'} strokeWidth="3.5" strokeLinecap="round">
      {good ? <path d="M115 26v22M27 62V48h176v14M115 48v14M27 84v14M115 84v14M203 84v14" /> : <path d="M40 30C90 120 150-10 200 96M110 16C20 60 220 50 30 104M180 26C120 90 90 20 120 108M70 62c60 40 90-40 130-8" />}
      <g stroke="none">{(good ? [[93, 2], [5, 60], [93, 60], [181, 60], [5, 98], [93, 98], [181, 98]] : [[18, 10], [92, 2], [168, 14], [48, 52], [180, 46], [10, 96], [100, 98], [180, 90]]).map(([x, y], n) => box(x, y, n))}</g>
    </svg>
  );
}
/* Handle above the case, latches on its lid. */
function CaseHandle({ pro }) {
  return <span aria-hidden="true" className="absolute left-1/2 top-0 h-7 w-24 -translate-x-1/2 -translate-y-6 rounded-t-lg border-[8px] border-b-0" style={{ borderColor: pro ? 'var(--ca-accent)' : MIDTONE }} />;
}
function Latches({ pro }) {
  return <span aria-hidden="true" className="-mx-7 mb-6 flex h-11 items-end justify-between border-b-4 px-9" style={{ background: pro ? 'var(--ca-primary)' : TINT, borderColor: pro ? 'var(--ca-ink)' : MIDTONE }}>{[0, 1].map((n) => <span key={n} className="h-7 w-9 translate-y-3 rounded-md border-2 border-white" style={{ background: pro ? 'var(--ca-accent)' : MIDTONE }} />)}</span>;
}

function CtaButton({ to, children, variant = 'solid', className = '' }) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition-all hover:no-underline';
  const styles = {
    solid: 'text-white shadow-[0_4px_14px_rgba(16,24,40,0.16)] hover:brightness-110',
    ghost: 'border-2 border-[color:var(--ca-ink)]/12 bg-white text-[color:var(--ca-ink)] hover:border-[color:var(--ca-ink)]/25',
  };
  return (
    <Link to={to} className={`${base} ${styles[variant]} ${className}`} style={variant === 'solid' ? { background: 'var(--ca-primary)' } : undefined}>
      {children}
    </Link>
  );
}

/* Floating glass card over the hero. */
function GlassCard({ icon: Icon, label, value, accent, className = '', float = '' }) {
  return (
    <div className={`brand-glass ${float} absolute z-20 flex items-center gap-3 rounded-2xl px-4 py-3 ${className}`}>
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



/* One integration row — logo + label + note (rule-separated). */
function ToolRow({ t }) {
  return (
    <div className="flex items-center gap-3.5 rounded-[16px] border border-black/[0.08] bg-white px-4 py-3.5">
      <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-[color:var(--ca-grey)]">
        {t.logo
          ? <img src={t.logo} alt="" loading="lazy" className="h-5 w-5 object-contain" />
          : <ToolLogo name={t.icon} size={20} className="h-5 w-5" />}
      </span>
      <div className="min-w-0">
        <div className="text-sm font-bold leading-tight text-[color:var(--ca-ink)]">{t.name}</div>
        <div className="mt-0.5 text-xs leading-snug text-neutral-500">{t.sub}</div>
      </div>
    </div>
  );
}

/* Integration hub — a BA centre node wired to circular tool icons by dashed,
   row-flowing connectors. Geometry is measured from the real DOM so the curves
   always track the layout (resize / below-the-fold reveal / font settle). */
function IntegrationHub() {
  const wrapRef = useRef(null);
  const centerRef = useRef(null);
  const nodeRefs = useRef({});
  const [conns, setConns] = useState([]);
  const LEFT = TOOLS.slice(0, 4);
  const RIGHT = TOOLS.slice(4);

  useLayoutEffect(() => {
    const compute = () => {
      const wrap = wrapRef.current;
      const center = centerRef.current;
      if (!wrap || !center) return;
      const wb = wrap.getBoundingClientRect();
      const cb = center.getBoundingClientRect();
      const cx = cb.left + cb.width / 2 - wb.left;
      const cy = cb.top + cb.height / 2 - wb.top;
      const Rc = cb.width / 2;
      const next = [];
      TOOLS.forEach((t, idx) => {
        const el = nodeRefs.current[t.name];
        if (!el) return;
        const rb = el.getBoundingClientRect();
        const isLeft = idx < LEFT.length;
        const sx = (isLeft ? rb.right : rb.left) - wb.left;
        const sy = rb.top + rb.height / 2 - wb.top;
        const dx = sx - cx;
        const dy = sy - cy;
        const dist = Math.hypot(dx, dy) || 1;
        const ex = cx + (dx / dist) * (Rc + 2);
        const ey = cy + (dy / dist) * (Rc + 2);
        const midx = (sx + ex) / 2;
        next.push({ name: t.name, sx, sy, d: `M ${sx} ${sy} C ${midx} ${sy}, ${midx} ${ey}, ${ex} ${ey}` });
      });
      setConns(next);
    };
    compute();
    const run = () => requestAnimationFrame(compute);
    const ro = new ResizeObserver(run);
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) run(); }, { threshold: 0.01 });
    if (wrapRef.current) { ro.observe(wrapRef.current); io.observe(wrapRef.current); }
    window.addEventListener('resize', run);
    const t = setTimeout(compute, 400);
    return () => { ro.disconnect(); io.disconnect(); window.removeEventListener('resize', run); clearTimeout(t); };
  }, []);

  const Node = ({ t }) => (
    <div
      ref={(el) => { nodeRefs.current[t.name] = el; }}
      className="group relative flex h-16 w-16 items-center justify-center rounded-full bg-white shadow-[0_16px_36px_-20px_rgba(15,23,42,0.4)] ring-1 ring-black/5"
    >
      {t.logo
        ? <img src={t.logo} alt="" loading="lazy" className="h-8 w-8 object-contain" />
        : <ToolLogo name={t.icon} size={32} className="h-8 w-8" />}
      <span className="absolute left-1/2 top-full mt-1.5 -translate-x-1/2 whitespace-nowrap text-xs font-semibold text-[color:var(--ca-ink)]">
        {t.name}
      </span>
    </div>
  );

  return (
    <>
      {/* mobile / tablet — plain card grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:hidden">
        {TOOLS.map((t) => <Reveal key={t.name}><ToolRow t={t} /></Reveal>)}
      </div>

      {/* desktop — measured hub-and-spoke */}
      <div ref={wrapRef} className="relative mx-auto hidden max-w-5xl px-12 py-10 lg:block">
        <div aria-hidden className="absolute left-1/2 top-1/2 h-[440px] w-[440px] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: 'radial-gradient(circle, rgba(180,83,9,0.10), transparent 68%)' }} />
        <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
          <style>{`@keyframes bcFlow{to{stroke-dashoffset:-16}}.bc-dash{stroke-dasharray:2 7;stroke-linecap:round;animation:bcFlow 1.2s linear infinite}@media(prefers-reduced-motion:reduce){.bc-dash{animation:none}}`}</style>
          {conns.map((p, i) => (
            <g key={p.name}>
              <path d={p.d} fill="none" stroke="rgba(15,23,42,0.28)" strokeWidth="2" className="bc-dash" style={{ animationDelay: `${i * 0.08}s` }} />
              <circle cx={p.sx} cy={p.sy} r="3" fill="var(--ca-primary)" />
            </g>
          ))}
        </svg>

        <div className="relative grid grid-cols-[auto_1fr_auto] items-center gap-x-12">
          <div className="flex flex-col items-start gap-9">
            {LEFT.map((t) => <Node key={t.name} t={t} />)}
          </div>
          <div className="flex justify-center">
            <div ref={centerRef} className="relative flex h-40 w-40 items-center justify-center">
              <div aria-hidden className="absolute inset-[-18px] rounded-full border border-dashed border-[color:var(--ca-primary)]/30" />
              <div className="relative flex h-full w-full items-center justify-center rounded-full bg-white shadow-[0_30px_70px_-30px_rgba(15,23,42,0.5)] ring-1 ring-black/5">
                <img src="/favicon.svg" alt="Meeticulous" className="h-24 w-24 object-contain" />
              </div>
            </div>
          </div>
          <div className="flex flex-col items-end gap-9">
            {RIGHT.map((t) => <Node key={t.name} t={t} />)}
          </div>
        </div>
      </div>
    </>
  );
}

/* Sliding testimonial carousel — avatar card + charcoal quote card, auto-advancing. */
function TestimonialSlider() {
  const [i, setI] = useState(0);
  const n = TESTIMONIALS.length;
  const go = (d) => setI((p) => (p + d + n) % n);
  // Reduced motion starts paused; pointing at or focusing the slider holds it too.
  const [paused, setPaused] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (paused || held) return undefined;
    const id = setInterval(() => setI((p) => (p + 1) % n), 6000);
    return () => clearInterval(id);
  }, [n, paused, held]);
  const t = TESTIMONIALS[i];
  // blur-fade for the inner content only — the card shells stay put.
  const fade = {
    initial: { opacity: 0, filter: 'blur(10px)' },
    animate: { opacity: 1, filter: 'blur(0px)' },
    exit: { opacity: 0, filter: 'blur(10px)' },
    transition: { duration: 0.4, ease: 'easeOut' },
  };
  return (
    <div
      className="mx-auto mt-12 max-w-5xl"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      {/* static grid + card shells */}
      <div className="grid items-stretch gap-5 lg:grid-cols-[minmax(0,300px)_1fr]">
        {/* left — avatar shell (static); initial + badge blur-swap */}
        <div className="relative overflow-hidden rounded-[18px]">
          <div className="flex aspect-[4/5] items-center justify-center" style={{ background: 'linear-gradient(160deg,#e5e7eb,#cbd5e1)' }}>
            <AnimatePresence mode="wait">
              <motion.span key={i} {...fade} className="flex h-28 w-28 items-center justify-center rounded-full font-heading text-5xl font-extrabold text-white shadow-[0_16px_36px_-16px_rgba(15,23,42,0.6)]" style={{ background: 'var(--ca-primary)' }}>{t.name.charAt(0)}</motion.span>
            </AnimatePresence>
          </div>
          <div className="absolute inset-x-3 bottom-3 flex items-center gap-3 rounded-md border-t-[7px] bg-white px-4 py-4" style={{ borderColor: 'var(--ca-accent)' }}>
            <AnimatePresence mode="wait">
              <motion.div key={i} {...fade} className="flex min-w-0 items-center gap-3">
                <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-sm font-bold text-white" style={{ background: 'var(--ca-primary)' }}>{t.name.charAt(0)}</span>
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-[color:var(--ca-ink)]">{t.name}</div>
                  <div className="text-xs leading-snug text-neutral-500">{t.role} · {t.company}</div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* right — charcoal quote shell (static); quote blur-swaps */}
        <div className="relative flex min-h-[280px] flex-col justify-center overflow-hidden rounded-[18px] px-8 py-10 text-white sm:px-10" style={{ background: 'var(--ca-primary)' }}>
          <span aria-hidden className="font-heading text-6xl leading-none" style={{ color: 'var(--ca-accent)' }}>&ldquo;</span>
          <AnimatePresence mode="wait">
            <motion.blockquote key={i} {...fade} className="-mt-3 text-lg leading-relaxed text-white/90">{t.quote}</motion.blockquote>
          </AnimatePresence>
          <span className="absolute bottom-6 right-8 text-[13px] font-bold text-white/80">Meeticulous</span>
        </div>
      </div>

      {/* controls — dots (24px targets around the 8px marks) + pause */}
      <div className="mt-5 flex items-center justify-center gap-0.5">
        {TESTIMONIALS.map((_, d) => (
          <button
            key={d}
            type="button"
            aria-label={`Go to testimonial ${d + 1}`}
            onClick={() => setI(d)}
            aria-current={d === i ? 'true' : undefined}
            className="flex min-w-6 items-center justify-center rounded-full border-0 p-0"
            style={{ height: '24px', minHeight: '24px' }}
          >
            <span className="block h-2 rounded-full transition-all duration-300" style={{ width: d === i ? '22px' : '8px', background: d === i ? 'var(--ca-primary)' : 'rgba(15,23,42,0.45)' }} />
          </button>
        ))}
        <span className="ml-3"><MotionToggle paused={paused} onToggle={() => setPaused((v) => !v)} what="testimonials" /></span>
      </div>
    </div>
  );
}

/* Smoothly-animated single-open FAQ accordion, two columns (tabbed feel). */
function FaqAccordion() {
  const [open, setOpen] = useState(0);
  const renderItem = (f, i) => {
    const isOpen = open === i;
    return (
      <div key={f.q} className="overflow-hidden rounded-[16px] border bg-white transition-colors" style={{ borderColor: isOpen ? 'rgba(30,41,59,0.35)' : 'rgba(17,17,17,0.08)' }}>
        <button
          type="button"
          onClick={() => setOpen(isOpen ? -1 : i)}
          aria-expanded={isOpen}
          className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-semibold text-[color:var(--ca-ink)]"
        >
          {f.q}
          <Lightbulb size={26} aria-hidden="true" className="flex-shrink-0 transition-colors duration-200" style={{ color: isOpen ? 'var(--ca-accent)' : 'var(--ca-primary)' }} fill={isOpen ? WARM : 'transparent'} />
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

export default function BusinessConsultants() {
  useLenis();
  const [yearly, setYearly] = useState(true);

  const canonical = `${SITE_URL}/for/business-consultant`;
  const seo = {
    title: 'Appointment Booking for Business Consultants | Meeticulous',
    description: 'Appointment booking software for business consultants and advisory firms in India. Clients book advisory calls online. 0% appointment commission on Pro.',
    keywords: 'appointment booking software for consultants, consultant scheduling software india, book advisory call online, management consultant booking page, paid discovery call scheduling, business advisory appointment software',
    ogTitle: 'Make Every Meeting Easier — Booking Software for Consultants',
    ogDescription: 'Let clients book advisory calls, pay upfront over UPI and get WhatsApp reminders — automatically. A professional booking page for consultants & advisory firms in India. Free forever, no card required.',
  };

  // One @graph (WebSite · Organization · WebPage · SoftwareApplication · Service ·
  // HowTo · FAQPage · BreadcrumbList), cross-linked by @id. See seo.js. No
  // aggregateRating by design — a profession page has no reviews of its own.
  const jsonLd = professionGraphJsonLd({
    canonical,
    name: seo.title,
    description: seo.description,
    breadcrumbName: 'For Business & Management Consultants',
    serviceType: 'Appointment booking software for business and management consultants',
    steps: STEPS,
    faqs: FAQ,
    appOffers: [
      { price: 0, name: `${FREE_PLAN.name} plan` },
      { price: PREMIUM_PLAN.yearly, name: `${PREMIUM_PLAN.name} plan (yearly)` },
    ],
  });

  // Corporate palette — legacy --ca-* var names kept so shared classNames work.
  const styleVars = {
    '--ca-primary': '#1E293B', // slate-800 (AA-safe: white text/links)
    '--ca-accent': '#B45309',  // amber-700 (AA on white ~5.9:1)
    '--ca-ink': '#0F172A',     // slate-900 text
    '--ca-cream': '#F8FAFC',   // slate-50 section bg
    '--ca-grey': '#F1F5F9',    // slate-100 section bg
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
        themeColor="#1E293B"
        ogTitle={seo.ogTitle}
        ogDescription={seo.ogDescription}
        image={ogCard('for-business-consultant')}
        jsonLd={jsonLd}
      />

      {/* ═══════════════ 2 · HERO (split business editorial) ═══════════════ */}
      <section id="top" className="relative nav-bleed bg-white">
        {/* HERO BAND — full-width wide scene as the background; the photo's white
            left half holds the text, and the band fills the fold. */}
        <div className="relative lg:flex lg:flex-col lg:min-h-[calc(100svh_-_var(--public-nav-h))]">
          {/* DESKTOP — background photo (kept sharp) */}
          <img
            src="/images/hero/consultant-hero-wide.webp"
            alt="A business consultant reviewing results on a laptop with two colleagues around a meeting table."
            width={1921}
            height={819}
            className="pointer-events-none absolute inset-0 z-0 hidden h-full w-full object-cover object-[45%_50%] lg:block"
          />

          {/* TEXT — aligned to the page content edge, over the white area */}
          <div className="relative z-10 flex items-center px-5 sm:px-8 lg:flex-1 lg:py-16 lg:pl-[max(2rem,calc((100vw_-_80rem)/2))] lg:pr-8">
            <div className="w-full py-14 text-center sm:py-16 lg:max-w-[32rem] xl:max-w-[38rem] lg:py-0 lg:text-left">
              <Reveal as="h1" instant className="text-[clamp(1.5rem,3.6vw,2.5rem)] font-semibold leading-[1.1] tracking-[-0.03em] text-[color:var(--ca-ink)]">
                Appointment booking software for{' '}
                <span style={{ color: 'var(--ca-primary)' }}>consultants.</span> Paid before the call.
              </Reveal>
              <Reveal as="p" instant delay={0.05} className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-neutral-500 sm:text-lg lg:mx-0">
                Meeticulous is appointment booking software for consultants — let clients book advisory calls, pay upfront, and get automatic reminders, so you spend time advising, not chasing calendars. Pro takes 0% commission on appointments.
              </Reveal>
              <Reveal instant delay={0.1} className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:gap-5 lg:justify-start">
                <Link
                  to={START}
                  className="btn flex w-full items-center justify-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(16,24,40,0.16)] transition-opacity hover:opacity-90 hover:no-underline sm:w-auto"
                  style={{ background: 'var(--ca-primary)' }}
                >
                  Create Your Booking Page <ArrowRight size={16} />
                </Link>
                <Link to="/team/book-a-demo-for-meeticulous" className="group inline-flex items-center gap-1.5 text-sm font-semibold text-[color:var(--ca-ink)] transition-colors hover:text-[color:var(--ca-primary)] hover:no-underline">
                  Book A Demo <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
                </Link>
              </Reveal>
              <Reveal instant delay={0.14} className="mt-8 hidden lg:flex flex-wrap items-center justify-center gap-x-5 gap-y-2 lg:justify-start">
                {HERO_TRUST.map((t) => (
                  <span key={t} className="flex items-center gap-1.5 text-[13px] font-medium text-neutral-500">
                    <Check size={14} style={{ color: 'var(--ca-accent)' }} /> {t}
                  </span>
                ))}
              </Reveal>
            </div>
          </div>

        </div>

      </section>

      {/* ═══════════════ 4 · SERVICES (professional service cards) ═══════════════ */}
      <section id="usecases" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Appointment booking software for <span style={{ color: 'var(--ca-primary)' }}>consultants</span>, built around how you work.
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-4 text-base text-neutral-500">
              From strategy calls to coaching and paid discovery sessions, manage every engagement in one place.
            </Reveal>
          </div>
          <ServiceCards items={SERVICES} cols={4} grid="gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4" linkClass="items-center">
            {(s, i) => (
              <>
                {/* a pull-down projector screen */}
                <span aria-hidden="true" className="relative z-10 h-4 w-full rounded-full" style={{ background: 'var(--ca-primary)' }} />
                <span className="-mt-1 flex w-[93%] flex-1 flex-col border-x-[7px] border-b-[7px] bg-white px-4 pb-6 pt-7 transition-colors duration-200 group-hover:bg-[color:var(--ca-cream)]" style={{ borderColor: 'var(--ca-ink)' }}>
                  <s.icon size={30} aria-hidden="true" style={{ color: 'var(--ca-accent)' }} />
                  <span className="mt-4 block font-heading text-[16px] font-bold leading-snug">{s.label}</span>
                  <span className="mt-1.5 block text-[13.5px] leading-relaxed text-slate-600">{s.desc}</span>
                  <span aria-hidden="true" className="mt-auto flex gap-1.5 pt-5">{[0, 1, 2, 3].map((n) => <span key={n} className="h-1.5 rounded-full" style={{ width: n === i % 4 ? 22 : 8, background: n === i % 4 ? 'var(--ca-accent)' : HAIR }} />)}</span>
                </span>
                <span aria-hidden="true" className="h-3 w-0.5" style={{ background: 'var(--ca-ink)' }} /><span aria-hidden="true" className="h-4 w-4 rounded-full border-[3px]" style={{ borderColor: 'var(--ca-ink)' }} />
              </>
            )}
          </ServiceCards>
        </div>
      </section>

      {/* ═══════════════ 5 · HOW IT WORKS (4-step) ═══════════════ */}
      <section id="how" className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-3xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              How Meeticulous helps <span style={{ color: 'var(--ca-primary)' }}>consultants</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-neutral-500">
              From &ldquo;when are you free?&rdquo; to a confirmed, paid advisory call — in four steps.
            </Reveal>
          </div>
          <StepScene steps={STEPS} grid="gap-x-0" artClass="h-[156px]" art={(i) => <svg viewBox="0 0 120 120" className="h-[150px] w-[150px]" fill={i % 2 ? 'var(--ca-accent)' : 'var(--ca-primary)'} strokeLinejoin="round">{PIECES[i]}<rect x="26" y="110" width="68" height="10" rx="4" /></svg>}
            base={<span aria-hidden="true" className="block h-10 border-y-4" style={{ borderColor: 'var(--ca-ink)', backgroundImage: 'conic-gradient(var(--ca-primary) 90deg, white 90deg 180deg, var(--ca-primary) 180deg 270deg, white 270deg)', backgroundSize: '32px 32px' }} />} />
        </div>
      </section>

      {/* ═══════════════ 6 · INTEGRATIONS (logo grid) ═══════════════ */}
      <section id="features" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Works with the tools you already use.
            </Reveal>
            <Reveal as="p" delay={0.08} className="mt-3 text-base text-neutral-500">
              Connect your calendar, payments and WhatsApp — Meeticulous fits your workflow, no rewiring.
            </Reveal>
          </div>
          <div className="mt-14">
            <IntegrationHub />
          </div>
          <Reveal delay={0.1} className="mt-12 text-center">
            <Link to="/appointment-booking-software" className="inline-flex items-center gap-2 text-sm font-semibold hover:no-underline" style={{ color: 'var(--ca-primary)' }}>
              Explore All Features <ArrowRight size={16} />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 7 · IMPACT (dashboard-style metrics) ═══════════════ */}
      <section className="relative overflow-hidden px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-grey)' }}>
        <div className="relative z-10 mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Real impact for <span style={{ color: 'var(--ca-primary)' }}>a modern consulting practice.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-3 text-base text-neutral-500">
              A dashboard that does the admin, so you can focus on the advice.
            </Reveal>
          </div>

          {/* dashboard panel */}
          <Reveal delay={0.08} className="mt-12 overflow-hidden rounded-2xl border-2 bg-white" style={{ borderColor: HAIR }}>
            <div className="flex items-center justify-between border-b border-black/5 px-6 py-4" style={{ background: 'var(--ca-cream)' }}>
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg text-sm font-bold text-white" style={{ background: 'var(--ca-primary)' }}>BA</span>
                <span className="text-[13px] font-bold text-[color:var(--ca-ink)]">Practice overview</span>
              </div>
              <span className="rounded-full px-2.5 py-1 text-[12.5px] font-semibold" style={{ background: 'color-mix(in srgb, var(--ca-accent) 14%, transparent)', color: 'var(--ca-ink)' }}>This month</span>
            </div>
            {/* four bars, each taller than the last */}
            <div className="grid gap-x-6 gap-y-10 px-6 pt-8 sm:grid-cols-2 sm:px-9 lg:grid-cols-4">
              {METRICS.map((m, i) => (
                <div key={m.l} className="flex flex-col">
                  <div className="flex-1 pb-5">
                    <div className="font-heading text-[15px] font-bold text-[color:var(--ca-ink)]">{m.l}</div>
                    <p className="mt-1 text-[13px] leading-relaxed text-neutral-500">{m.note}</p>
                  </div>
                  <div className={`flex items-start justify-center rounded-t-lg pt-5 font-heading text-4xl font-extrabold tracking-tight ${['lg:h-24', 'lg:h-36', 'lg:h-48', 'lg:h-60'][i]} h-24`} style={{ background: i === 3 ? 'var(--ca-accent)' : i % 2 ? MIDTONE : TINT, color: i === 3 ? '#fff' : 'var(--ca-ink)' }}>{m.v}</div>
                </div>
              ))}
            </div>
            {/* attached CTA footer — blended into the dashboard panel above */}
            <div className="flex flex-col items-center justify-between gap-5 border-t border-white/10 px-7 py-7 text-white sm:flex-row sm:px-9" style={{ background: 'var(--ca-primary)' }}>
              <div className="text-center sm:text-left">
                <div className="font-heading text-lg font-extrabold sm:text-xl">Ready to fill your calendar with paid calls?</div>
                <p className="mt-1 text-sm text-white/70">Set up your booking page today — free forever, no card required.</p>
              </div>
              <Link to={START} className="inline-flex flex-shrink-0 items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold shadow-lg transition-opacity hover:opacity-90 hover:no-underline" style={{ background: AMBER, color: 'var(--ca-ink)' }}>
                Start for Free <ArrowRight size={16} />
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 10 · TESTIMONIALS (client quote + company identity) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              What hosts say about <span style={{ color: 'var(--ca-primary)' }}>Meeticulous.</span>
            </Reveal>
            <Reveal as="p" delay={0.08} className="mt-3 text-base text-neutral-500">
              Hear how hosts book more paid calls and cut the admin with Meeticulous.
            </Reveal>
          </div>
          <TestimonialSlider />
        </div>
      </section>

      {/* ═══════════════ 11 · DIFFERENCE (comparison table) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              The old way vs <span style={{ color: 'var(--ca-primary)' }}>a calmer way to run your practice.</span>
            </Reveal>
          </div>

          <ComparePair old={OLD_WAY} now={NEW_WAY} oldTitle="The old way" art={(good) => <OrgChart good={good} />} />
        </div>
      </section>

      {/* ═══════════════ 13 · PRICING (clean SaaS) ═══════════════ */}
      <section id="pricing" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <Reveal as="h2" className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Start small. <span style={{ color: 'var(--ca-primary)' }}>Grow as your practice does.</span>
            </Reveal>
            <Reveal as="p" delay={0.08} className="mt-4 text-base text-neutral-500">
              Choose a plan that fits your practice today. Upgrade when you need more.
            </Reveal>
          </div>

          <Reveal delay={0.1} className="mt-8 flex items-center justify-center gap-3">
            <button type="button" onClick={() => setYearly(false)} className={`text-sm font-semibold transition-colors ${!yearly ? 'text-[color:var(--ca-ink)]' : 'text-neutral-500'}`}>Monthly</button>
            <button type="button" role="switch" aria-checked={yearly} aria-label="Toggle monthly or yearly billing" onClick={() => setYearly((v) => !v)} className="relative h-6 w-11 rounded-full transition-colors" style={{ background: yearly ? 'var(--ca-primary)' : '#d4d4d4', minHeight: 0 }}>
              <span className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all" style={{ left: yearly ? '22px' : '2px' }} />
            </button>
            <button type="button" onClick={() => setYearly(true)} className={`text-sm font-semibold transition-colors ${yearly ? 'text-[color:var(--ca-ink)]' : 'text-neutral-500'}`}>
              Yearly <span className="ml-1 rounded-full bg-[#1E293B]/12 px-2 py-0.5 text-xs font-bold text-[#1E293B]">Save {PREMIUM_ANNUAL_SAVE_PCT}%</span>
            </button>
          </Reveal>

          <div className="relative mx-auto mt-10 max-w-3xl">
            <div className="relative pt-4 grid auto-rows-fr gap-x-6 gap-y-14 sm:grid-cols-2">
              {/* Starter (free) */}
              <Reveal className="relative">
                <CaseHandle pro={false} />
                <div className="relative flex h-full min-h-[32rem] flex-col overflow-hidden rounded-lg border-2 border-black/10 bg-white p-7 pt-0">
                  <Latches />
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
                  <CtaButton to={START} variant="ghost" className="mt-7 w-full">Get Started</CtaButton>
                </div>
              </Reveal>

              {/* Pro (premium) — recommended */}
              <Reveal delay={0.08} className="relative">
                <CaseHandle pro={true} />
                <div className="relative flex h-full min-h-[32rem] flex-col overflow-hidden rounded-lg border-2 bg-white p-7 pt-0" style={{ borderColor: 'var(--ca-primary)' }}>
                  <Latches pro />
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="font-heading text-lg font-bold">{PREMIUM_PLAN.name}</div>
                      <span className="rounded-full px-2 py-0.5 text-[12px] font-bold text-[color:var(--ca-ink)]" style={{ background: 'color-mix(in srgb, var(--ca-accent) 22%, transparent)' }}>Recommended</span>
                    </div>
                    {yearly && <span className="rounded-full px-2.5 py-0.5 text-xs font-bold text-white" style={{ background: 'var(--ca-accent)' }}>Save {PREMIUM_ANNUAL_SAVE_PCT}%</span>}
                  </div>
                  <p className="mt-1 text-sm text-neutral-500">0% Meeticulous platform commission on Pro appointments. Automate the rest.</p>
                  <div className="mt-6 flex items-end gap-1">
                    <span className="pb-1.5 text-2xl font-bold" style={{ color: 'var(--ca-primary)' }}>₹</span>
                    <span className="font-heading text-5xl font-extrabold tracking-tight" style={{ color: 'var(--ca-primary)' }}>{yearly ? PREMIUM_YEARLY_PER_MONTH : PREMIUM_PLAN.monthly}</span>
                    <span className="pb-2 text-sm text-neutral-500">/month</span>
                    {yearly && <span className="pb-2 ml-1 text-sm text-neutral-500 line-through">₹{PREMIUM_PLAN.monthly}</span>}
                  </div>
                  <p className="mt-1.5 text-xs font-semibold text-neutral-500">{yearly ? `Billed ₹${PREMIUM_PLAN.yearly.toLocaleString('en-IN')}/year · GST included` : 'Billed monthly · GST included'}</p>
                  <ul className="mt-6 flex flex-col gap-3 flex-1">
                    <li className="flex items-start gap-2.5 text-sm font-semibold" style={{ color: 'var(--ca-ink)' }}>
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
          </div>

          <Reveal delay={0.12} className="mt-8 flex flex-col items-center gap-2 text-center">
            <span className="flex items-center gap-1.5 text-sm text-neutral-500"><Lock size={14} style={{ color: 'var(--ca-accent)' }} /> {FEES_LINE}</span>
            <Link to="/pricing" className="text-sm font-semibold text-neutral-500 underline-offset-4 hover:text-[color:var(--ca-ink)] hover:underline">
              Compare every feature on the full pricing page
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 14 · ABOUT (image + overlap card · editorial + trust) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: 'var(--ca-cream)' }}>
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-16">
          {/* LEFT — framed image + overlapping dark card */}
          <Reveal delay={0.05} className="relative order-2 mx-auto w-full max-w-xl lg:order-1 lg:mx-0 lg:max-w-none">
            <img src="/images/ca-about.png" alt="Meeticulous mascots with a laptop, booking calendar and checklist" loading="lazy" width={588} height={425} className="mx-auto h-auto w-full max-w-xl object-contain" />
          </Reveal>

          {/* RIGHT — heading + copy + trust grid + CTA */}
          <div className="order-1 text-center lg:order-2 lg:text-left">
            <Reveal as="h2" delay={0.04} className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Built to make appointment-based practices <span style={{ color: 'var(--ca-primary)' }}>easier to run.</span>
            </Reveal>
            <Reveal as="p" delay={0.08} className="mt-5 text-base leading-relaxed text-neutral-600">
              Instead of stitching together calendars, WhatsApp messages, spreadsheets and payment tools, consultants manage every client engagement from one platform — built for the way modern Indian practices actually work.
            </Reveal>

            <Reveal delay={0.12} className="mt-8 grid gap-x-6 gap-y-5 text-left sm:grid-cols-2">
              {[
                { icon: ShieldCheck, title: 'Razorpay', sub: 'Every payment signature-verified on our servers.' },
                { icon: Landmark, title: 'Encrypted', sub: 'In transit and at rest, under India’s DPDP Act 2023.' },
                { icon: Lock, title: 'DPDP 2023', sub: "Operated under India's data protection law." },
                { icon: BadgePercent, title: '0% commission', sub: 'Meeticulous platform commission on paid appointments, on Pro.' },
              ].map((it) => (
                <div key={it.title} className="flex items-start gap-3">
                  <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg text-white" style={{ background: 'var(--ca-primary)' }}>
                    <it.icon size={17} />
                  </span>
                  <div className="min-w-0">
                    <div className="font-heading text-sm font-bold text-[color:var(--ca-ink)]">{it.title}</div>
                    <p className="mt-0.5 text-xs leading-snug text-neutral-500">{it.sub}</p>
                  </div>
                </div>
              ))}
            </Reveal>

            <Reveal delay={0.16} className="mt-9 flex flex-wrap items-center justify-center gap-x-6 gap-y-4 lg:justify-start">
              <Link
                to={START}
                className="inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(16,24,40,0.16)] transition-opacity hover:opacity-90 hover:no-underline"
                style={{ background: 'var(--ca-primary)' }}
              >
                Start Your Practice on Meeticulous <ArrowRight size={16} />
              </Link>
              <Link to="/about" className="inline-flex items-center gap-2 text-sm font-semibold hover:no-underline" style={{ color: 'var(--ca-primary)' }}>
                Know More About Us <ArrowRight size={16} />
              </Link>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ═══════════════ 15 · FAQ (tabbed / two-column) ═══════════════ */}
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
