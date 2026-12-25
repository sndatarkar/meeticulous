import { Link } from "react-router-dom";
import { useState, useRef } from "react";
import {
  motion,
  useInView,
  AnimatePresence,
  useReducedMotion,
} from "framer-motion";
import {
  CalendarCheck,
  Wallet,
  Users,
  IndianRupee,
  ArrowRight,
  Check,
  Link2,
  ShieldCheck,
  Code2,
  Palette,
  BellRing,
  BarChart3,
  Calendar,
  Webcam,
  Cpu,
  Target,
  HeartPulse,
  Stethoscope,
  Briefcase,
  Plus,
  TrendingUp,
  Smile,
  FolderKanban,
  Zap,
  Lock,
  Download,
  FileCheck,
  Eye,
  Camera,
  Building2,
  Gamepad2,
  Bell,
  Clock,
  LayoutDashboard,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import toast from "react-hot-toast";
import useLenis from "../hooks/useLenis";
import Reveal from "../components/home/Reveal";
import AppointmentFlow from "../components/home/AppointmentFlow";
import HowSteps from "../components/home/HowSteps";
import FreeOrPro from "../components/home/FreeOrPro";
import QuoteCards from "../components/home/QuoteCards";
import ProblemTabs from "../components/home/ProblemTabs";
import AudienceCarousel from "../components/home/AudienceCarousel";
import IntegrationsMarquee from "../components/home/IntegrationsMarquee";
import HomeHero from "../components/home/HomeHero";
import HeadlineFlow from "../components/common/HeadlineFlow";
import ProblemGlyph from "../components/home/ProblemGlyph";
import { pickTestimonials } from "../data/testimonials";
import { DATA_SHARING_LINE, PRICES, FOUNDING_PRICE_LINE, PREMIUM_PLAN, STARTER_COMMISSION_PCT } from "../data/plans";
import BlogSeoPricing from "../components/home/BlogSeoPricing";
import WholeBill from "../components/pricing/WholeBill";
import { ALL_IN_EXAMPLE_LINE, ALL_IN_LINE, PRO_LINE, TOPMATE_BILL } from "../data/allIn";
import { getPricingRegion } from "../lib/pricingRegion";
import Seo from "../components/common/Seo";
import PageByline from "../components/common/PageByline";
import { DEFINITION, marketingEntityJsonLd } from "../utils/seo";
import { ogCard } from "../config/ogImages";
import { DEFAULT_THEME_COLOR } from '../utils/themeUtils';

/* Hero headline: a full sentence with three changing words (components/home/
   LivingHeadline.jsx), not the old endless typewriter ("Calmer / Smoother / …"). */

/* Real funnel routes — do not point CTAs anywhere else. */
const ROUTE_START = "/become-a-host";
const ROUTE_LOGIN = "/login?as=host";

/* ── Homepage SEO ──────────────────────────────────────────────────────────
   OG/Twitter image comes from config/ogImages (1200×630). */
const SITE_URL = "https://meeticulous.com";
const inr = (n) => `₹${n.toLocaleString("en-IN")}`;
const PRO_YEAR = inr(PREMIUM_PLAN.yearly);
const PRO_MONTH = inr(PREMIUM_PLAN.monthly);
const OG_IMAGE = ogCard('home');

// Hero slot-grid composition (design-system slot states: empty · open · booked · busy).
const HERO_SLOTS = [
  { state: "booked", time: "09:30", label: "Paid ₹1,200" },
  { state: "open", time: "11:00", label: "Open" },
  { state: "busy", time: "12:30" },
  { time: "14:00" },
  { state: "booked", time: "15:30", label: "Paid ₹800" },
  { state: "open", time: "17:00", label: "Open", selected: true },
];

const HOME_JSONLD = [
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Meeticulous",
    applicationCategory: "BusinessApplication",
    applicationSubCategory: "Appointment Scheduling Software",
    operatingSystem: "Web",
    url: SITE_URL,
    description:
      `${DEFINITION} Clients book on your page, pay upfront by UPI and get reminded.`,
    offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
    // No aggregateRating. The /wall-of-love host stories are approved quotes, not
    // star ratings, so they must not be counted as reviews. Add one only when it
    // can be computed from real verified reviews (platform_reviews, rating +
    // consent) — never hardcoded or inferred from testimonials.
  },
  // Organization: the canonical node (legal name, logo, contact, sameAs) comes from
  // marketingEntityJsonLd("/") in the Seo jsonLd below — never hand-roll a second one here.
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Meeticulous",
    url: SITE_URL,
    description: DEFINITION,
    potentialAction: {
      "@type": "SearchAction",
      target: `${SITE_URL}/explore?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  },
];

const EASE = [0.22, 1, 0.36, 1];

/* Google "G" mark — matches the button on /become-a-host. */
const GoogleIcon = () => (
  <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0012 23z" />
    <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 010-4.2V7.06H2.18a11 11 0 000 9.88l3.66-2.84z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A11 11 0 0012 1 11 11 0 002.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
  </svg>
);

/* ════════════════════════════════════════════════════════════
   ODOMETER — mechanical rolling-digit stat. Each numeric character rides a
   0–9 column that rolls up to its target digit on scroll-in (staggered, so the
   digits cascade like a real odometer). Non-digits (₹, /, +, K, spaces) stay
   put. Honours prefers-reduced-motion (jumps straight to the final value).
   ════════════════════════════════════════════════════════════ */
const OdometerDigit = ({ digit, delay, inView }) => {
  const reduce = useReducedMotion();
  const show = reduce || inView;
  return (
    <span className="relative inline-block h-[1em] w-[0.62em] overflow-hidden align-baseline">
      <motion.span
        className="absolute inset-x-0 top-0 flex flex-col"
        initial={false}
        animate={{ y: show ? `-${digit}em` : "0em" }}
        transition={reduce ? { duration: 0 } : { duration: 1.2, ease: EASE, delay }}
      >
        {Array.from({ length: 10 }).map((_, n) => (
          <span key={n} className="flex h-[1em] items-center justify-center leading-none">{n}</span>
        ))}
      </motion.span>
    </span>
  );
};

export const Odometer = ({ value, className }) => {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const chars = String(value).split("");
  let di = 0; // running index of digit columns, for the cascade stagger
  return (
    <div ref={ref} className={className} role="img" aria-label={String(value)}>
      <span className="inline-flex items-center tabular-nums" aria-hidden="true">
        {chars.map((c, i) => {
          if (/\d/.test(c)) {
            const delay = di * 0.12;
            di += 1;
            return <OdometerDigit key={i} digit={parseInt(c, 10)} delay={delay} inView={inView} />;
          }
          return (
            <span key={i} className="inline-block">{c === " " ? " " : c}</span>
          );
        })}
      </span>
    </div>
  );
};


/* ── Stats strip — live launch numbers ── */
export const STATS = [
  { icon: Users, value: "70+", label: "Professionals already on Meeticulous" },
  { icon: CalendarCheck, value: "150+", label: "Sessions booked" },
  { icon: Wallet, value: "₹50K+", label: "Processed through the platform" },
  { icon: Smile, value: "5 / 5", label: "Platform rating by hosts" },
];


/* ── Audience segmentation — Creators / Pros / Bros ──
   Rendered by components/home/AudienceCarousel. `learnMore` must point at a
   /for/<slug> page that exists (bespoke route or professionLandingData) —
   an unknown /for/<slug> 404s. */
export const AUDIENCES = [
  // Five groups of independent professionals with repeat clients (positioning,
  // 2026-12-20). Each slide has its own hue (owner request: a multi-colour
  // section); all are dark enough to carry white pill text.
  {
    key: "consultants",
    icon: Briefcase,
    title: "Consultants",
    desc: "Charge for your advice, not just the project after it. Every call is paid for before you join.",
    who: [{ label: "Business" }, { label: "Marketing" }, { label: "Technology" }, { label: "Career" }],
    points: ["Paid advisory calls", "Google Calendar + Meet links", "Gaps between meetings"],
    learnMore: "/for/business-consultant",
    color: "#2563EB",
  },
  {
    key: "advisors",
    icon: Building2,
    title: "CAs, Lawyers & Architects",
    desc: "Get paid for the first consultation, not only for the work that follows it.",
    who: [{ label: "Chartered Accountants" }, { label: "Lawyers" }, { label: "Architects" }],
    points: ["Paid first consultations", "Refund rules shown before payment", "Online or in person"],
    learnMore: "/for/chartered-accountants",
    color: "#0E7490",
  },
  {
    key: "wellness",
    icon: HeartPulse,
    title: "Nutritionists & Physiotherapists",
    desc: "A reminder before each visit and a nudge for the next one, so clients keep coming back.",
    who: [{ label: "Nutritionists" }, { label: "Dietitians" }, { label: "Physiotherapists" }],
    points: ["Reminders before every visit", "Client history in one place", "Online or in person"],
    learnMore: "/for/nutritionists",
    color: "#047857",
  },
  {
    key: "coaches",
    icon: Target,
    title: "Coaches & Mentors",
    desc: "Put one link in your bio. People pick a time and pay, without a single DM.",
    who: [{ label: "Life Coaches" }, { label: "Fitness Coaches" }, { label: "Mentors" }],
    points: ["Paid before the call", "UPI checkout at booking", "A nudge for the next session"],
    learnMore: "/for/coaches",
    color: "#BE185D",
  },
  {
    key: "teachers",
    icon: Users,
    title: "Teachers & Tutors",
    desc: "Lessons booked and paid without chasing students or parents.",
    who: [{ label: "Tutors" }, { label: "Language Teachers" }, { label: "Music Teachers" }],
    points: ["Lessons paid upfront", "One link for every student", "Reminders before class"],
    learnMore: "/for/tutors",
    color: "#C2410C",
  },
];

/* ── Problems → fixes. Each card: a real pain, two fixes that are shipped
   capabilities (verified in server/), and a link to an existing route.
   `icon` + `tile` mirror the matching Navbar Features menu item (same glyph,
   same TILE_MAP tint); cards with no direct menu item use the closest one.
   `band` is the card's header background: the dark (-900) shade of the tile hue.
   `glyph` names the board-style icon in components/home/ProblemGlyph, drawn in
   `pastel` (the -200 tint of the same hue) with no tile behind it. ── */
export const PROBLEMS = [
  {
    title: "“Are you free Thursday?”",
    fixes: ["The link knows. Clients see your open slots and pick one.", "No long chat just to fix one time."],
    icon: CalendarCheck,
    tile: "bg-blue-100 text-blue-500",
    band: "bg-blue-900",
    glyph: "dms",
    pastel: "text-blue-200",
    link: { to: "/features/online-scheduling", label: "Online scheduling" },
  },
  {
    title: "“I've paid, check the screenshot.”",
    fixes: ["No need. The slot is confirmed only when the money arrives.", "UPI, card or netbanking, through Razorpay."],
    icon: Wallet,
    tile: "bg-emerald-100 text-emerald-500",
    band: "bg-emerald-900",
    glyph: "wallet",
    pastel: "text-emerald-200",
    link: { to: "/features/payments", label: "Payments" },
  },
  {
    title: "You kept the hour free. Nobody came.",
    fixes: ["They had already paid.", "And we had reminded them twice, 24 hours and 1 hour before."],
    icon: Bell,
    tile: "bg-amber-100 text-amber-500",
    band: "bg-amber-900",
    glyph: "bell",
    pastel: "text-amber-200",
    link: { to: "/features/notifications", label: "Notifications" },
  },
  {
    title: "“I should have checked in with her.”",
    fixes: ["A nudge invites the client to book again.", "Your client list builds itself from bookings."],
    icon: Users,
    tile: "bg-red-100 text-red-500",
    band: "bg-red-900",
    glyph: "receipt",
    pastel: "text-red-200",
    link: { to: "/features/client-management", label: "Client management" },
  },
  {
    title: "Two clients, one slot",
    fixes: ["Times you are busy on Google Calendar stay hidden.", "Online bookings land on your calendar with a Meet link."],
    icon: CalendarCheck,
    tile: "bg-pink-100 text-pink-500",
    band: "bg-pink-900",
    glyph: "clash",
    pastel: "text-pink-200",
    link: { to: "/features/google-calendar", label: "Google Calendar" },
  },
  {
    title: "“Can we move it to Friday?”",
    fixes: ["Reschedule from your dashboard; the client confirms by link.", "Clients can cancel from their own booking link."],
    icon: LayoutDashboard,
    tile: "bg-lime-100 text-lime-500",
    band: "bg-lime-900",
    glyph: "reschedule",
    pastel: "text-lime-200",
    link: { to: "/features/booking-pages", label: "Booking pages" },
  },
  {
    title: "Five sessions, no lunch",
    fixes: ["Gaps between sessions are added for you.", "Set weekly hours and block days off."],
    icon: Clock,
    tile: "bg-violet-100 text-violet-500",
    band: "bg-violet-900",
    glyph: "break",
    pastel: "text-violet-200",
    link: { to: "/features/availability", label: "Availability" },
  },
  {
    title: "A cut from clients you found",
    fixes: [`At ₹40,000 a month, a 10% platform takes ₹48,000 a year. Our free plan takes ${inr(40000 * 12 * STARTER_COMMISSION_PCT / 100)}, payment charge and tax included.`, `Pro is ${PRO_YEAR} a year and takes ${PRICES.proCut} of your appointments. You pay only the payment charge and tax.`],
    icon: IndianRupee,
    tile: "bg-cyan-100 text-cyan-500",
    band: "bg-cyan-900",
    glyph: "fees",
    pastel: "text-cyan-200",
    link: { to: "/pricing", label: "Pricing" },
  },
];



/* ── FAQ ── */
const FAQS = [
  { q: "What is Meeticulous?", a: "Paid appointment booking for independent professionals in India. Clients book on your page, pay upfront and get reminded." },
  { q: "Is it really free?", a: `Yes. Starter has no monthly fee and no time limit. We take ${STARTER_COMMISSION_PCT}% of an appointment, only when you get paid. That's the whole bill: the payment charge, GST, TDS and TCS are in it. ${ALL_IN_EXAMPLE_LINE}` },
  { q: "What do I pay on Pro?", a: `${PRO_YEAR} a year or ${PRO_MONTH} a month, GST included. ${FOUNDING_PRICE_LINE} On Pro appointments: ${PRO_LINE}` },
  { q: "Does my client pay anything extra?", a: `A ${PRICES.platformFee} Platform Fee, GST included, on appointments of ${PRICES.feeFloor} or more. There is none on cheaper appointments or free services.` },
  { q: "Do my clients need to install an app or sign up first?", a: "No. They book from your link in a browser and confirm with a one-time code." },
  { q: "Can AI write my service page?", a: "Yes. Type the name of your service and AI writes the description, what's included and the common questions. You check it, set your price and publish." },
  { q: "I already have clients on WhatsApp. How do I move them?", a: "You don't have to move them. Keep chatting on WhatsApp and send your booking link when they ask for a time." },
  { q: "What Google permissions does Meeticulous request?", a: "Only the minimum needed for scheduling: create and manage booking events on your calendar, read your free/busy times so booked slots stay hidden, and read your calendar timezone once. Google data is used solely to provide these features — never for ads, never sold — and you can revoke access anytime from your Google Account settings." },
  { q: "Can I leave whenever I want?", a: "Yes. There is no contract. If you stop Pro, you go back to Starter and your page, clients and bookings stay." },
];

/* FAQPage schema — derived from the list the page renders so the markup can never
   drift from the answers shown. */
export const faqJsonLd = (faqs) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
});

/* ── Google integration — keep aligned with the consent screen scopes in
   server/config/google.js (3 sensitive scopes, nothing more). Shown in the
   Trust & security section; also part of the Google OAuth verification story. */
const GOOGLE_SCOPES = [
  { name: "Calendar events", scope: "calendar.events", desc: "Creates, reschedules and cancels booking events on your calendar — with Google Meet links attached." },
  { name: "Free/busy times", scope: "calendar.freebusy", desc: "Reads when you're busy so already-taken slots are hidden from your public booking page." },
  { name: "Calendar settings", scope: "calendar.settings.readonly", desc: "Reads your calendar's timezone once, to set your availability correctly." },
];

/* ── Trust & security badges ── */
export const TRUST = [
  { icon: Lock, title: "Secure payments", desc: "Processed by Razorpay, India's trusted gateway.", tile: "bg-blue-100 text-blue-600" },
  { icon: ShieldCheck, title: "SSL encrypted", desc: "Every page loads over an encrypted connection.", tile: "bg-emerald-100 text-emerald-600" },
  { icon: Eye, title: "Privacy-first", desc: "We never sell your data. Our Privacy Policy lists who we share it with, and why.", tile: "bg-violet-100 text-violet-600" },
  { icon: FileCheck, title: "You own your data", desc: "Clients, bookings and earnings always belong to you.", tile: "bg-cyan-100 text-cyan-600" },
  { icon: Download, title: "Export anytime", desc: "Download your client list as a spreadsheet. Pro covers every client.", tile: "bg-amber-100 text-amber-500" },
];

/* ════════════════════════════════════════════════════════════
   PAGE
   ════════════════════════════════════════════════════════════ */
/* One design, two pages. `/` (brand copy, below) and /appointment-booking-software
   (search copy, its own file) both render this layout and differ only in `content`
   (founder, 2026-12-23: same design, different words). Put copy in the content
   objects, never in this markup. */
export const HomeLayout = ({ content }) => {
  const [intl] = useState(() => getPricingRegion() === "INTL"); // the bill is in rupees, with Indian tax
  const { seo, hero, audience, problems, flow, extra, testimonials, beforePricing, pricing, trust, faq } = content;
  useLenis();
  const { startVendorGoogleAuth } = useAuth();

  const faqs = faq.items;

  // ── Google-only host funnel — same entry as /become-a-host ──
  const [googleLoading, setGoogleLoading] = useState(false);
  const startGoogle = async () => {
    setGoogleLoading(true);
    try {
      await startVendorGoogleAuth("signup");
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not start Google sign-up");
      setGoogleLoading(false);
    }
  };

  const [openFaq, setOpenFaq] = useState(null); // FAQ: single-open accordion

  return (
    <div id="top" className="home-wide overflow-x-clip bg-white text-ink">
      <Seo
        {...seo}
        siteName="Meeticulous"
        locale="en_IN"
      />
      {/* ponytail: no BrandPreloader on the homepage — it was a fixed full-screen
          overlay gated on a post-hydration useEffect (fonts.ready + hero decode),
          which hid the already-prerendered hero until the JS bundle booted. On
          slow mobile that WAS the LCP (~6-10s). The hero is server-rendered, so
          it now paints immediately. Intro kept on profile pages. */}

      {/* ════════════════ HERO ════════════════ Aastha's HomeHero
         (claim-my-link box + sample booking card) — replaces the DS slot-grid hero. */}
      <HomeHero {...hero} />

      {/* Company logo trust strip (Apple, Google… marquee) removed
         2026-12-10: unverifiable social proof (search readiness P0, founder decision). */}

      {/* ════════════════ WHO IT'S FOR — Creators / Pros / Bros ════════════════
         Audience carousel on a plain white band: the active audience sits
         centred and white, its neighbours faded either side (HubSpot-style). */}
      <section
        id="who-its-for"
        className="scroll-mt-24 overflow-hidden px-5 py-20 sm:px-8 lg:py-28"
      >
        <div className="mx-auto max-w-7xl">
          <Reveal as="h2" delay={0.05} className="mx-auto max-w-[780px] text-center text-4xl font-extrabold leading-tight text-maroon sm:text-5xl">
            {audience.title} <span className="text-rose">{audience.accent}</span>
          </Reveal>
          <Reveal as="p" delay={0.1} className="mx-auto mt-4 max-w-[640px] text-center text-base text-muted">
            {audience.sub}
          </Reveal>

          <Reveal delay={0.12} className="mt-12 lg:mt-14">
            <AudienceCarousel audiences={audience.items} />
          </Reveal>
          {audience.links}
        </div>
      </section>

      {/* ════════════════ PROBLEMS → FIXES ════════════════
         Names the pain before the product (HubSpot-style problem→solution
         bridge): the left column stays sticky (lg+) while the problem cards
         scroll past on the right. Every fix line is a shipped capability. */}
      {/* `problems.tabs`: the booking software page shows the same cards as tabs (founder, 2026-12-24). */}
      {problems.tabs ? <ProblemTabs {...problems} /> : (
      <section className="border-y border-black/5 px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-7xl">
          <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <Reveal as="h2" delay={0.05} className="isolate text-4xl font-extrabold leading-tight text-ink sm:text-5xl">
                {problems.title} <span className="text-primary-cta">{problems.accent}</span>
              </Reveal>
              <Reveal as="p" delay={0.1} className="mt-5 max-w-md text-base leading-relaxed text-neutral-600 sm:text-lg">
                {problems.sub}
              </Reveal>
              <Reveal delay={0.15} className="mt-8 flex flex-col gap-3 sm:flex-row">
                <button
                  onClick={startGoogle}
                  disabled={googleLoading}
                  className="btn inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-3.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  {googleLoading ? "Opening Google…" : "Get Started - Free"}
                </button>
                <Link
                  to="/pricing"
                  className="inline-flex items-center justify-center rounded-full border border-primary/40 bg-white px-6 py-3.5 text-sm font-semibold text-primary-cta transition-colors hover:border-primary hover:no-underline"
                >
                  See pricing
                </Link>
              </Reveal>
            </div>

            <ul className="grid gap-5 sm:grid-cols-2">
              {problems.cards.map((p, i) => (
                <Reveal as="li" key={p.title} delay={(i % 2) * 0.08}>
                  <div className="flex h-full flex-col overflow-hidden rounded-[16px] border border-black/5 bg-white shadow-[0_8px_30px_rgba(26,26,26,0.04)] transition-shadow duration-300 hover:shadow-[0_24px_60px_-28px_rgba(26,26,26,0.25)]">
                    {/* Dark header band — only the part above the first divider,
                        tinted with the dark (-900) shade of the card's icon colour */}
                    <h3 className={`flex items-center gap-3 ${p.band} px-6 py-5 font-heading text-lg font-bold leading-snug text-white sm:px-7`}>
                      <ProblemGlyph name={p.glyph} size={30} className={`flex-shrink-0 ${p.pastel}`} />
                      {p.title}
                    </h3>
                    <div className="flex flex-1 flex-col px-6 pb-6 sm:px-7">
                    <ul className="flex-1 space-y-3 pt-5">
                      {p.fixes.map((f) => (
                        <li key={f} className="flex items-start gap-2.5 text-[15px] leading-relaxed text-neutral-600">
                          <Check size={16} className="mt-1 flex-shrink-0 text-primary" />
                          {f}
                        </li>
                      ))}
                    </ul>
                    <Link
                      to={p.link.to}
                      className="group mt-5 inline-flex items-center gap-1.5 border-t border-black/5 pt-5 text-sm font-semibold text-ink hover:text-primary-cta hover:no-underline"
                    >
                      {p.link.label} <ArrowRight size={15} className="transition-transform duration-300 group-hover:translate-x-0.5" />
                    </Link>
                    </div>
                  </div>
                </Reveal>
              ))}
            </ul>
          </div>
        </div>
      </section>
      )}



      {/* ════════════════ HOW THE CALM WORKS ════════════════ */}
      <section id="how-it-works" className="scroll-mt-24 px-5 py-20 sm:px-8 lg:py-28">
        {/* `flow.steps`: homepage = numbered steps (HowSteps); booking software page = the four cards. */}
        {flow.steps ? <HowSteps title={flow.title} accent={flow.accent} sub={flow.sub} onStart={startGoogle} loading={googleLoading} /> : (
        <div className="mx-auto max-w-7xl">
          <Reveal as="h2" delay={0.05} className="isolate mx-auto max-w-[750px] text-center text-4xl font-extrabold leading-tight text-maroon sm:text-5xl">
            {flow.title} <span className="text-rose">{flow.accent}</span>
          </Reveal>
          <Reveal as="p" delay={0.1} className="mx-auto mt-4 max-w-[680px] text-center text-base leading-relaxed text-muted sm:text-lg">
            {flow.sub}
          </Reveal>
          <Reveal delay={0.15} className="mt-8 flex justify-center">
            <button
              onClick={startGoogle}
              disabled={googleLoading}
              className="mt-btn"
            >
              {googleLoading ? "Opening Google…" : "Get Started - Free"} <ArrowRight size={16} />
            </button>
          </Reveal>

          <Reveal delay={0.1} className="mt-12 lg:mt-14">
            <AppointmentFlow />
          </Reveal>
        </div>
        )}
      </section>


      {extra}

      {/* ════════════════ INTEGRATIONS (dark panel, two moving logo rows) ════════════════ */}
      <section id="integrations" className="px-3 py-10 sm:px-5 lg:px-8 lg:py-14">
        <IntegrationsMarquee onStart={startGoogle} loading={googleLoading} />
      </section>

      {/* ════════════════ TESTIMONIALS ════════════════ */}
      <QuoteCards {...testimonials} />

      {/* Homepage only: free / Pro path, just above the prices it explains. */}
      {beforePricing}

      {/* ════════════ PRICING (home-only notebook cards — Starter + Pro) ════════════
         /pricing and the other pages keep the shared PricingCards. */}
      <section id="pricing" className="px-5 pb-12 pt-20 sm:px-8 lg:pb-16 lg:pt-28">
        <div className="mx-auto max-w-6xl">
          <Reveal as="h2" className="text-center text-4xl font-extrabold leading-tight text-maroon sm:text-5xl">
            {pricing.title} <span className="text-rose">{pricing.accent}</span>
          </Reveal>
          <Reveal as="p" delay={0.06} className="mx-auto mt-4 max-w-[750px] text-center text-muted">
            {pricing.sub}
          </Reveal>

          <Reveal delay={0.12} className="mt-8">
            <BlogSeoPricing startLabel="Get Started - Free" />
          </Reveal>

          {pricing.bill && !intl && (
            <Reveal delay={0.06} className="mt-16 lg:mt-20">
              <h3 className="text-balance text-center font-display text-3xl font-extrabold leading-tight text-maroon sm:text-4xl">{ALL_IN_LINE}</h3>
              <p className="mx-auto mt-3 max-w-[620px] text-center text-muted">{ALL_IN_EXAMPLE_LINE} Topmate says {TOPMATE_BILL.pct}, then adds GST and the payment charge.</p>
              <WholeBill className="mt-8" />
            </Reveal>
          )}

          <p className="mt-8 text-center">
            <Link to="/pricing" className="text-sm font-semibold text-primary-cta hover:text-primary-dark hover:underline">
              Compare all plans &amp; features →
            </Link>
          </p>
          <p className="mt-3 text-center text-xs text-muted">
            {PRICES.proCut} Meeticulous platform commission on Pro appointments · All prices include GST · Guest Platform Fee ({PRICES.platformFee} incl. GST on appointments {PRICES.feeFloor}+) · On Pro appointments, you pay the payment charge and tax · Products, courses &amp; memberships: {PRICES.starterGoods} / {PRICES.proGoods}, everything included · Cancel anytime
          </p>
        </div>
      </section>

      {/* ════════════════ TRUST & SECURITY ════════════════ */}
      <section id="trust" className="px-5 py-16 sm:px-8 lg:py-12">
        <div className="mx-auto max-w-6xl">
          <Reveal as="h2" delay={0.05} className="mx-auto max-w-[750px] text-center text-4xl font-extrabold leading-tight text-maroon sm:text-5xl">
            {trust.title} <span className="text-rose">{trust.accent}</span>
          </Reveal>
          <Reveal as="p" delay={0.1} className="mx-auto mt-4 max-w-[750px] text-center text-base text-muted">
            {trust.sub}
          </Reveal>

          <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-5 [&>*:last-child]:col-span-2 lg:[&>*:last-child]:col-span-1">
            {trust.cards.map((t, i) => (
              <Reveal key={t.title} delay={(i % 5) * 0.06}>
                <div className="flex h-full flex-col items-center rounded-[6px] border border-black/5 bg-white px-5 py-6 text-center shadow-[0_8px_30px_rgba(26,26,26,0.04)]">
                  <span className={`flex h-12 w-12 items-center justify-center rounded-[6px] ${t.tile}`}>
                    <t.icon size={22} />
                  </span>
                  <h3 className="mt-4 font-heading text-base font-semibold text-ink">{t.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{t.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>

          {/* How we use Google — plain-language version of the OAuth consent
              screen, for hosts (and Google's verification reviewers). */}
          {trust.google && <>
          <Reveal delay={0.1} className="mt-6">
            <div id="how-google" className="mx-auto max-w-6xl scroll-mt-24 rounded-[6px] border border-black/5 bg-white p-6 shadow-[0_8px_30px_rgba(26,26,26,0.04)] sm:p-8">
              <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
                {/* LEFT — icon + headline + intro */}
                <div className="flex items-start gap-4">
                  <span
                    className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-[6px] bg-red-50 text-red-500 sm:flex"
                  >
                    <Calendar size={22} />
                  </span>
                  <div>
                    <h3 className="font-heading text-xl font-semibold text-ink">How Meeticulous uses Google</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted">
                      Hosts sign in with Google — no passwords to remember or leak. With your permission,
                      Meeticulous connects to your Google Calendar so your availability and bookings stay
                      in sync. We request only the minimum permissions needed:
                    </p>
                  </div>
                </div>

                {/* RIGHT — the permissions (bullet points) */}
                <ul className="space-y-3">
                  {GOOGLE_SCOPES.map((s) => (
                    <li key={s.scope} className="flex items-start gap-2.5">
                      <Check size={16} className="mt-0.5 shrink-0 text-red-500" />
                      <p className="text-sm leading-relaxed text-muted">
                        <span className="font-semibold text-ink">{s.name}</span>{" "}
                        <span className="rounded-[4px] border border-black/5 bg-black/[0.03] px-1.5 py-0.5 font-mono text-[11px] text-muted">{s.scope}</span>{" "}
                        — {s.desc}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>

              {/* BOTTOM — full-width policy / revoke note */}
              <p className="mt-6 border-t border-black/10 pt-5 text-sm leading-relaxed text-muted">
                Your Google data is used only to provide these scheduling features — never for advertising,
                never sold. You can revoke access at any time from your{" "}
                <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer" className="font-medium text-primary-cta hover:underline">
                  Google Account settings
                </a>
                . Meeticulous's use of information received from Google APIs adheres to the{" "}
                <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer" className="font-medium text-primary-cta hover:underline">
                  Google API Services User Data Policy
                </a>
                , including the Limited Use requirements. Read more in our{" "}
                <Link to="/privacy" className="font-medium text-primary-cta hover:underline">Privacy Policy</Link>{" "}
                or on our <Link to="/security" className="font-medium text-primary-cta hover:underline">security page</Link>.
              </p>
            </div>
          </Reveal>

          <p className="mx-auto mt-6 max-w-[750px] text-center text-sm font-medium text-ink">
            {DATA_SHARING_LINE} Our <Link to="/privacy" className="font-medium text-primary-cta hover:underline">Privacy Policy</Link> has the full list.
          </p>
          </>}
        </div>
      </section>

      <PageByline className="" />

      {/* ════════════════ FAQ ════════════════ */}
      {/* Split view: heading column sticky on lg+, questions scroll with the
          page. Answers stay mounted and open via the grid-rows 0fr→1fr trick,
          so height animates smoothly with no layout jump (instant under
          prefers-reduced-motion). Single-open, same FAQS/FAQ_JSONLD as before. */}
      <section id="faq" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[2fr_3fr] lg:gap-16">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <Reveal as="h2" delay={0.05} className="text-4xl font-extrabold leading-tight text-maroon sm:text-5xl">
              {faq.title} <span className="text-rose">{faq.accent}</span>
            </Reveal>
            <Reveal as="p" delay={0.1} className="mt-5 max-w-sm text-base leading-relaxed text-muted">
              Still stuck? Write to us at{" "}
              <a href="mailto:team@meeticulous.com" className="font-semibold text-primary-cta hover:no-underline">team@meeticulous.com</a>{" "}
              — we reply fast.
            </Reveal>
            <Reveal delay={0.15} className="mt-6">
              <Link
                to="/contact"
                className="group inline-flex items-center gap-1.5 text-sm font-semibold text-ink hover:text-primary-cta hover:no-underline"
              >
                Still have questions? Contact us
                <ArrowRight size={15} className="transition-transform duration-300 group-hover:translate-x-0.5" />
              </Link>
            </Reveal>
          </div>

          <Reveal delay={0.05}>
            <ul className="border-t-2 border-ink">
              {faqs.map((f, i) => {
                const open = openFaq === i;
                return (
                  <li key={f.q} className="border-b-2 border-neutral-200">
                    <button
                      type="button"
                      id={`faq-q-${i}`}
                      onClick={() => setOpenFaq(open ? null : i)}
                      aria-expanded={open}
                      aria-controls={`faq-a-${i}`}
                      className="flex w-full cursor-pointer items-center justify-between gap-6 rounded-[16px] py-5 text-left font-sans text-base font-semibold text-ink transition-colors hover:text-maroon focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose/40 sm:text-lg"
                    >
                      {f.q}
                      <Plus
                        size={20}
                        className={`flex-shrink-0 text-primary transition-transform duration-300 ease-out motion-reduce:transition-none ${open ? "rotate-45" : ""}`}
                      />
                    </button>
                    <div
                      id={`faq-a-${i}`}
                      role="region"
                      aria-labelledby={`faq-q-${i}`}
                      aria-hidden={!open}
                      inert={open ? undefined : ""}
                      className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${
                        open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                      }`}
                    >
                      <div className="overflow-hidden">
                        <p className="pb-6 pr-10 text-[15px] leading-relaxed text-muted">{f.a}</p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Reveal>
        </div>
      </section>

    </div>
  );
};

const HOME_CONTENT = {
  seo: {
    title: "Meeticulous: Paid Appointment Booking for India",
    description: "Clients pick a time and pay upfront by UPI. Meeticulous confirms the booking, updates your calendar and sends the reminders for you. Free to start.",
    canonical: `${SITE_URL}/`,
    robots: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
    themeColor: DEFAULT_THEME_COLOR,
    ogTitle: "Appointment booking that gets you paid",
    ogDescription: "Share one link. Clients pick a time and pay upfront by UPI. Free to start.",
    image: OG_IMAGE,
    jsonLd: [...HOME_JSONLD, faqJsonLd(FAQS), marketingEntityJsonLd("/")],
  },
  hero: {
    // "For [who] who hate asking for [ask] and sending [send]." Three words, three timers, so
    // every ask and send must be true for every profession. The first items are the headline
    // that gets prerendered. Only name jobs the product really does by itself.
    // Asks: payment at booking (money, dues), slots confirmed only once paid (screenshots,
    // confirmations), the review ask after a session, the phone number taken at booking.
    // Sends: Meet links, 24h + 1h reminders, open times and prices on the page, UPI at checkout
    // instead of a QR code, the map link for in-person visits, the book-again follow-up.
    // Never add invoices, advances or intake forms: we don't do those for the host.
    living: {
      whoMs: 1000,
      askMs: 2000,
      sendMs: 3000,
      // Faces are cropped from our own /for page photos, never real hosts. Every ask and send has
      // its own drawing of that very thing (founder, 2026-12-24: our icons, not brand logos).
      // Professions run long to short to long, so the centred row moves as little as it can.
      whos: [
        { label: "professionals", face: "/images/hero/faces/professional.webp" },
        { label: "photographers", face: "/images/hero/faces/photographer.webp" },
        { label: "consultants", face: "/images/hero/faces/consultant.webp" },
        { label: "architects", face: "/images/hero/faces/architect.webp" },
        { label: "dentists", face: "/images/hero/faces/dentist.webp" },
        { label: "lawyers", face: "/images/hero/faces/lawyer.webp" },
        { label: "tutors", face: "/images/hero/faces/tutor.webp" },
        { label: "vets", face: "/images/hero/faces/vet.webp" },
        { label: "CAs", face: "/images/hero/faces/ca.webp" },
        { label: "salons", face: "/images/hero/faces/stylist.webp" },
        { label: "studios", face: "/images/hero/faces/studio.webp" },
        { label: "doctors", face: "/images/hero/faces/doctor.webp" },
        { label: "physios", face: "/images/hero/faces/physio.webp" },
        { label: "trainers", face: "/images/hero/faces/trainer.webp" },
        { label: "freelancers", face: "/images/hero/faces/freelancer.webp" },
        { label: "astrologers", face: "/images/hero/faces/astrologer.webp" },
        { label: "nutritionists", face: "/images/hero/faces/nutritionist.webp" },
        { label: "music teachers", face: "/images/hero/faces/music.webp" },
        { label: "career coaches", face: "/images/hero/faces/coach.webp" },
      ],
      asks: [
        { label: "money", icon: "/images/hero/words/money.svg" },
        { label: "reviews", icon: "/images/hero/words/reviews.svg" },
        { label: "screenshots", icon: "/images/hero/words/screenshots.svg" },
        { label: "phone numbers", icon: "/images/hero/words/phone-numbers.svg" },
        { label: "confirmations", icon: "/images/hero/words/confirmations.svg" },
        { label: "dues", icon: "/images/hero/words/dues.svg" },
      ],
      sends: [
        { label: "meeting links", icon: "/images/hero/words/meeting-links.svg" },
        { label: "reminders", icon: "/images/hero/words/reminders.svg" },
        { label: "time slots", icon: "/images/hero/words/time-slots.svg" },
        { label: "QR codes", icon: "/images/hero/words/qr-codes.svg" },
        { label: "directions", icon: "/images/hero/words/directions.svg" },
        { label: "price lists", icon: "/images/hero/words/price-lists.svg" },
        { label: "follow-ups", icon: "/images/hero/words/follow-ups.svg" },
      ],
    },
    sub: "Appointment booking that does the asking and the sending. Share one link: clients pick a time, pay upfront by UPI and get their reminders. Free to start.",
    cta: "Claim my link",
  },
  audience: {
    title: "You can't put it in a box.",
    accent: "So you sell it by\u00a0the\u00a0hour.",
    sub: "A physio's hands. A lawyer's judgement. A teacher's patience. If people pay for your time, this is for you.",
    items: AUDIENCES,
  },
  problems: {
    title: "You didn't go independent",
    accent: <>to check payment <HeadlineFlow drawing="wave">screenshots.</HeadlineFlow></>,
    sub: "You write “no hurry”. They take you at your word. Most practices run on DMs, UPI screenshots and memory, and it works until someone forgets to pay, forgets to come, or you forget to follow up.",
    cards: PROBLEMS,
  },
  flow: {
    steps: true,
    title: "They book. They pay. They turn up.",
    accent: <span className="text-maroon">You do the part only you can <HeadlineFlow drawing="drift">do.</HeadlineFlow></span>,
    sub: "It all runs from one link. Your client books, pays and gets reminded. After the session, a follow-up invites them to book the next one. The same page can also sell your digital products, courses and memberships.",
  },
  testimonials: {
    title: "No more awkward money talk.",
    sub: "Independent professionals already getting booked and paid.",
    items: pickTestimonials(["Salesforce Developer", "Physiotherapist", "Architect", "DevOps Engineer"], 4),
  },
  beforePricing: <FreeOrPro />,
  pricing: {
    title: "We earn when you do.",
    accent: "Or you pay us rent.",
    sub: `Starter has no monthly fee and takes ${STARTER_COMMISSION_PCT}% of each paid appointment, payment charge and tax included. Pro is ${PRO_YEAR} a year and takes ${PRICES.proCut} of your appointments: you pay only the payment charge and tax. Once you take more than about ${PRICES.breakEvenYearly} a month in bookings, yearly Pro is the cheaper plan.`,
    bill: true,
  },
  trust: {
    title: "They're your clients.",
    accent: "We only hold the door.",
    sub: "How we look after payments, privacy and your data.",
    cards: TRUST,
    google: true,
  },
  faq: { title: "Questions,", accent: "answered.", items: FAQS },
};

export default function Home() {
  return <HomeLayout content={HOME_CONTENT} />;
}
