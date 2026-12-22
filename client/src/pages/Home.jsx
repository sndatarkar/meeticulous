import { useRef } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight, Briefcase, CalendarCheck, GraduationCap, HeartPulse, MessagesSquare, Repeat, Scale, Smile, Users, Wallet } from "lucide-react";
import useLenis from "../hooks/useLenis";
import Reveal from "../components/home/Reveal";
import HomeHero from "../components/home/HomeHero";
import AppointmentFlow from "../components/home/AppointmentFlow";
import AudienceCarousel from "../components/home/AudienceCarousel";
import TestimonialCarousel from "../components/home/TestimonialCarousel";
import {
  AiDraft, BuiltInStrip, CloseBand, CostBars, FaqSection, PricingSection, Section, SectionHead,
  StickyCards, TrustSection, faqJsonLd,
} from "../components/landing/sections";
import { pickTestimonials } from "../data/testimonials";
import { PREMIUM_PLAN, STARTER_COMMISSION_PCT } from "../data/plans";
import Seo from "../components/common/Seo";
import { marketingEntityJsonLd } from "../utils/seo";
import { ogCard } from "../config/ogImages";
import { DEFAULT_THEME_COLOR } from "../utils/themeUtils";

/* Homepage = the brand page. It is for people who typed our name or were sent a
   link, so it sells paid appointment booking (positioning, 2026-12-20). Search
   content for "appointment booking software" lives on
   /appointment-booking-software, which has the same design and different words
   (founder, 2026-12-23). Don't add search copy here. */

const SITE_URL = "https://meeticulous.com";
const inr = (n) => `₹${n.toLocaleString("en-IN")}`;
const PRO_YEAR = inr(PREMIUM_PLAN.yearly);
const PRO_MONTH = inr(PREMIUM_PLAN.monthly);
// Monthly bookings above which yearly Pro costs less than Starter's commission.
const BREAK_EVEN = Math.floor(PREMIUM_PLAN.yearly / 12 / (STARTER_COMMISSION_PCT / 100) / 10) * 10;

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
      "Meeticulous is paid appointment booking for independent professionals in India. Clients book on your page, pay upfront by UPI and get reminded.",
    offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
    // No aggregateRating: approved quotes are not star ratings. Add one only when
    // it can be computed from real verified reviews (platform_reviews).
  },
  // Organization comes from marketingEntityJsonLd("/") below; never hand-roll a second one.
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Meeticulous",
    url: SITE_URL,
    description: "Paid appointment booking for independent professionals in India.",
    potentialAction: {
      "@type": "SearchAction",
      target: `${SITE_URL}/explore?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  },
];

/* ════════════════════════════════════════════════════════════
   ODOMETER + STATS — used by /invite (InviteLanding), not by this page.
   Each digit rides a 0–9 column that rolls up on scroll-in. Honours
   prefers-reduced-motion (jumps straight to the final value).
   ════════════════════════════════════════════════════════════ */
const EASE = [0.22, 1, 0.36, 1];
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
            <span key={i} className="inline-block">{c === " " ? " " : c}</span>
          );
        })}
      </span>
    </div>
  );
};

export const STATS = [
  { icon: Users, value: "70+", label: "Professionals already on Meeticulous" },
  { icon: CalendarCheck, value: "150+", label: "Sessions booked" },
  { icon: Wallet, value: "₹50K+", label: "Processed through the platform" },
  { icon: Smile, value: "5 / 5", label: "Platform rating by hosts" },
];

const PROBLEMS = [
  { glyph: "dms", title: "“Are you free Thursday?”", body: "Eleven messages later, still no time. With Meeticulous, clients see your open slots and pick one." },
  { glyph: "wallet", title: "“I've paid, check the screenshot.”", body: "No more checking. A paid slot is confirmed only after the payment goes through." },
  { glyph: "bell", title: "You kept the hour free. Nobody came.", body: "They have already paid, and reminders go out before the session." },
  { glyph: "reschedule", title: "“I should have checked in with her last month.”", body: "A nudge invites the client to book again, so you don't have to remember." },
];

/* `learnMore` must be a /for/<slug> page that exists. Colours are the carousel's
   existing hues. */
const AUDIENCES = [
  {
    key: "coaches", icon: MessagesSquare, title: "Coaches",
    desc: "Every call is paid for before you join it.",
    who: [{ label: "Life coaches" }, { label: "Career coaches" }, { label: "Mentors" }],
    points: ["Paid before the call", "Google Meet link added", "A nudge for the next session"],
    learnMore: "/for/coaches", color: "var(--c-pink)",
  },
  {
    key: "consultants", icon: Briefcase, title: "Consultants",
    desc: "Charge for your advice, not just the project after it.",
    who: [{ label: "Business" }, { label: "Marketing" }, { label: "Technology" }],
    points: ["Paid advisory calls", "Synced with Google Calendar", "Gaps between meetings"],
    learnMore: "/for/business-consultant", color: "var(--c-blue)",
  },
  {
    key: "health", icon: HeartPulse, title: "Nutritionists and physiotherapists",
    desc: "Reminders before each visit. A nudge for the next one.",
    who: [{ label: "Nutritionists" }, { label: "Dietitians" }, { label: "Physiotherapists" }],
    points: ["Online or in person", "Reminders before each visit", "Client history in one place"],
    learnMore: "/for/nutritionists", color: "var(--c-emerald)",
  },
  {
    key: "teachers", icon: GraduationCap, title: "Teachers and tutors",
    desc: "Lessons booked and paid without chasing anyone.",
    who: [{ label: "Tutors" }, { label: "Language teachers" }, { label: "Music teachers" }],
    points: ["Lessons paid upfront", "One link for every student", "Reminders before class"],
    learnMore: "/for/tutors", color: "var(--mt-maroon-dark)",
  },
  {
    key: "advisors", icon: Scale, title: "CAs, lawyers and architects",
    desc: "Charge for the first consultation, not just the work after it.",
    who: [{ label: "Chartered accountants" }, { label: "Lawyers" }, { label: "Architects" }],
    points: ["Paid first consultations", "Clear refund rules", "Gaps between meetings"],
    learnMore: "/for/chartered-accountants", color: "var(--mt-ink)",
  },
];

const FAQS = [
  { q: "What is Meeticulous?", a: "Paid appointment booking for independent professionals in India. Clients book on your page, pay upfront and get reminded." },
  { q: "Is it really free?", a: `Yes. Starter has no monthly fee and no time limit. We take ${STARTER_COMMISSION_PCT}% of an appointment only when you get paid.` },
  { q: "What do I pay on Pro?", a: `${PRO_YEAR} a year or ${PRO_MONTH} a month, GST included. Our commission on appointments is 0% on Pro. The payment gateway fee and any statutory taxes still apply.` },
  { q: "Does my client pay anything extra?", a: "A ₹10 Platform Fee, GST included, on appointments of ₹300 or more. There is none on cheaper appointments or free services." },
  { q: "Do my clients need to install an app or sign up first?", a: "No. They book from your link in a browser and confirm with a one-time code." },
  { q: "I already have clients on WhatsApp. How do I move them?", a: "You don't have to move them. Keep chatting on WhatsApp and send your booking link when they ask for a time." },
  { q: "Can I leave whenever I want?", a: "Yes. There is no contract. If you stop Pro, you go back to Starter and your page, clients and bookings stay." },
];

const HOSTS = pickTestimonials(["Salesforce Developer", "Physiotherapist", "Architect", "DevOps Engineer"], 4);

export default function Home() {
  useLenis();
  return (
    <div className="bg-white">
      <Seo
        title="Meeticulous: Paid Appointment Booking for India"
        description="Clients pick a time and pay upfront by UPI. Meeticulous confirms the booking, updates your calendar and sends the reminders for you. Free to start."
        canonical={`${SITE_URL}/`}
        robots="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"
        siteName="Meeticulous"
        locale="en_IN"
        themeColor={DEFAULT_THEME_COLOR}
        ogTitle="Appointment booking that gets you paid"
        ogDescription="Share one link. Clients pick a time and pay upfront by UPI. Free to start."
        image={ogCard("home")}
        jsonLd={[...HOME_JSONLD, faqJsonLd(FAQS), marketingEntityJsonLd("/")]}
      />

      <HomeHero
        label="Paid appointment booking for India"
        title="Appointment booking"
        accent="that gets you paid."
        sub="Share one link. Clients pick a time and pay upfront by UPI. You turn up to a session that is already paid for."
        cta="Start taking paid bookings free"
        note="Free to start. No monthly fee, no card. AI writes your first service page."
        more={{ href: "#cost", label: "See what a commission costs you" }}
      />
      <BuiltInStrip extra="Rebooking nudges" />

      <StickyCards
        title="You didn't go independent"
        accent="to check payment screenshots."
        body={["Most practices run on DMs, UPI screenshots and memory. It works until someone forgets to pay, forgets to come, or you forget to follow up."]}
        cards={PROBLEMS}
      />

      <Section id="how-it-works" tone="cream">
        <SectionHead title="One link." accent="The rest runs itself.">
          Your client books, pays and gets reminded. You turn up and do the work.
        </SectionHead>
        <Reveal delay={0.08} className="mt-10"><AppointmentFlow /></Reveal>
        <p className="mx-auto mt-8 flex max-w-4xl items-start justify-center gap-3 text-base leading-relaxed text-ink">
          <Repeat size={20} className="mt-1 flex-shrink-0 text-maroon" aria-hidden />
          <span><b className="font-semibold">Then they come back.</b> After the session, a follow-up invites them to book the next one.</span>
        </p>
        <AiDraft
          title="Type a service name."
          accent="AI writes the page."
          body="You get the description, what's included and the common questions. Check it, set your price and publish."
        />
      </Section>

      <Section id="cost">
        <SectionHead title="You found the client." accent="Why pay a cut every time they come back?">
          A platform that takes 10% takes it from your oldest client too. Pro is a flat yearly price, with 0% platform commission on your appointments.
        </SectionHead>
        <div className="mt-10 rounded-3xl bg-blush px-4 pb-8 pt-1 sm:px-8">
          <CostBars monthly={40000} ratePct={10} planYearly={PREMIUM_PLAN.yearly} />
          <p className="mx-auto mt-5 max-w-3xl text-sm leading-relaxed text-ink">
            Compares platform commission and plan price only. Payment gateway charges and any statutory taxes are separate. Pro takes 6% on products, courses and memberships.
          </p>
          <p className="mx-auto mt-4 max-w-3xl">
            <Link to="/earnings-calculator" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-cta">
              Work out your own number <ArrowRight size={15} aria-hidden />
            </Link>
          </p>
        </div>
      </Section>

      <section id="who-its-for" className="scroll-mt-24 overflow-hidden px-5 py-16 sm:px-8 lg:py-24">
        <SectionHead title="Built for people" accent="whose clients come back.">
          If you work for yourself and get paid by the session, this is for you.
        </SectionHead>
        <Reveal delay={0.08} className="mx-auto mt-10 max-w-7xl"><AudienceCarousel audiences={AUDIENCES} /></Reveal>
      </section>

      <section id="collective" className="overflow-hidden px-5 py-16 sm:px-8 lg:py-24">
        <SectionHead title="No more" accent="awkward money talk." />
        <TestimonialCarousel items={HOSTS} />
      </section>

      <PricingSection
        title="Start free."
        accent="Go Pro when it costs you less."
        body={`Starter has no monthly fee; we take ${STARTER_COMMISSION_PCT}% when you get paid for an appointment. Once you take more than about ${inr(BREAK_EVEN)} a month in bookings, yearly Pro is the cheaper plan.`}
      />

      <TrustSection />
      <FaqSection title="Questions," accent="answered." faqs={FAQS} />
      <CloseBand title="Get booked. Get paid. Bring them back." body="Your link is one name away." cta="Claim my link" />
    </div>
  );
}
