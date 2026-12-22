import { Link } from "react-router-dom";
import { Briefcase, GraduationCap, HeartPulse, Scale, Stethoscope } from "lucide-react";
import useLenis from "../hooks/useLenis";
import Reveal from "../components/home/Reveal";
import HomeHero from "../components/home/HomeHero";
import AudienceCarousel from "../components/home/AudienceCarousel";
import TestimonialCarousel from "../components/home/TestimonialCarousel";
import {
  AiDraft, BuiltInStrip, CloseBand, DataTable, FaqSection, PricingSection, Section, SectionHead, StickyCards, faqJsonLd,
} from "../components/landing/sections";
import { TESTIMONIALS, pickTestimonials } from "../data/testimonials";
import { CHECKED_LABEL, COMPETITORS } from "../data/competitors";
import { PREMIUM_PLAN, STARTER_COMMISSION_PCT } from "../data/plans";
import Seo from "../components/common/Seo";
import { SITE_URL, marketingEntityJsonLd } from "../utils/seo";
import { ogCard } from "../config/ogImages";

/* /appointment-booking-software — the SEARCH page for "appointment booking
   software" and its long tail. Same design as the homepage (shared sections in
   components/landing/sections.jsx), different words: the homepage sells the brand,
   this page answers the search and wins the comparison (founder, 2026-12-23).
   Self-canonical, prerendered (scripts/prerender.mjs). No aggregateRating by design.
   Competitor facts come from data/competitors.js, our prices from data/plans.js. */

const CANONICAL = `${SITE_URL}/appointment-booking-software`;
const inr = (n) => `₹${n.toLocaleString("en-IN")}`;
const PRO_YEAR = inr(PREMIUM_PLAN.yearly);
const PRO_MONTH = inr(PREMIUM_PLAN.monthly);
const { calendly, zoho, topmate } = COMPETITORS;

const NEED_IT = [
  { glyph: "dms", title: "You agree on times over WhatsApp or phone", body: "Clients see your open slots and book one, at any hour.", to: "/features/online-scheduling", link: "Online scheduling" },
  { glyph: "wallet", title: "You check payment screenshots by hand", body: "The payment is part of the booking, so there is nothing to check.", to: "/features/payments", link: "Payments" },
  { glyph: "bell", title: "Clients forget sessions and you lose the hour", body: "Reminders go out 24 hours and 1 hour before.", to: "/features/notifications", link: "Reminders" },
  { glyph: "clash", title: "You have been double-booked", body: "Times you are busy on Google Calendar are hidden from clients.", to: "/features/google-calendar", link: "Google Calendar" },
];

const F = ({ to, children }) => <Link to={to} className="text-primary-cta underline-offset-4 hover:underline">{children}</Link>;
const FEATURES = [
  { key: "page", cells: [<F to="/features/booking-pages">Online booking page</F>, "Clients book at any hour", "One link with your services, prices and open slots"] },
  { key: "pay", cells: [<F to="/features/payments">Payment while booking</F>, "You stop chasing money", "UPI, cards and netbanking through Razorpay"] },
  { key: "remind", cells: [<F to="/features/notifications">Automatic reminders</F>, "Fewer forgotten sessions", "Email 24 hours and 1 hour before; WhatsApp on every Pro booking"] },
  { key: "calendar", cells: [<F to="/features/google-calendar">Calendar sync</F>, "No double bookings", "Two-way Google Calendar sync, with Meet links"] },
  { key: "availability", cells: [<F to="/features/availability">Availability rules</F>, "You keep control of your day", "Weekly hours, days off and gaps between sessions"] },
  { key: "cancel", cells: ["Cancellation rules", "Refunds are clear before anyone pays", "Policy shown at checkout"] },
  { key: "clients", cells: [<F to="/features/client-management">Client list</F>, "You remember who came and when", "Builds itself from bookings"] },
  { key: "followup", cells: ["Follow-ups", "Clients come back", "Rebooking nudge on day 3; day 21 on Pro"] },
].map(({ key, cells }) => Object.assign(cells, { key }));

const COMPARE_HEAD = ["What you compare", "Meeticulous", calendly.name, zoho.name, topmate.name];
const COMPARE_ROWS = [
  ["Best for", "Solo professionals with their own clients", "Meetings and teams", "Businesses using Zoho", "Creators selling to an audience"],
  ["Free plan", "Yes: unlimited bookings", calendly.freePlan, zoho.freePlan, topmate.freePlan],
  ["Paid plan", `${PRO_YEAR} a year, GST included`, calendly.paidFrom, zoho.paidFrom, topmate.paidFrom],
  ["Commission on appointments", `${STARTER_COMMISSION_PCT}% on Starter, 0% on Pro appointments`, calendly.commission, zoho.commission, topmate.commission],
  ["Client payments", "UPI, cards and netbanking", calendly.payments, zoho.payments, topmate.payments],
];

/* Every link must be a /for/<slug> page that exists. */
const PROFESSIONS = [
  { label: "coaches", to: "/for/coaches" },
  { label: "consultants", to: "/for/business-consultant" },
  { label: "nutritionists", to: "/for/nutritionists" },
  { label: "physiotherapists", to: "/for/physiotherapists" },
  { label: "tutors", to: "/for/tutors" },
  { label: "lawyers", to: "/for/lawyers" },
  { label: "chartered accountants", to: "/for/chartered-accountants" },
  { label: "doctors", to: "/for/doctors" },
  { label: "salons", to: "/for/salon" },
];
const AUDIENCES = [
  {
    key: "coaches", icon: Briefcase, title: "Coaches and consultants",
    desc: "Discovery calls, coaching sessions and advisory calls, paid before they start.",
    who: [{ label: "Coaches" }, { label: "Consultants" }],
    points: ["Payment while booking", "Google Meet link added", "Gaps between calls"],
    learnMore: "/for/coaches", color: "var(--c-pink)",
  },
  {
    key: "health", icon: HeartPulse, title: "Nutritionists and physiotherapists",
    desc: "First consults and follow-up visits, online or in person, with reminders.",
    who: [{ label: "Nutritionists" }, { label: "Physiotherapists" }],
    points: ["Online or in person", "Reminders before each visit", "Client history"],
    learnMore: "/for/physiotherapists", color: "var(--c-emerald)",
  },
  {
    key: "tutors", icon: GraduationCap, title: "Tutors and teachers",
    desc: "Lessons booked from one link and paid upfront.",
    who: [{ label: "Tutors" }, { label: "Educators" }],
    points: ["Lessons paid upfront", "Weekly teaching hours", "Reminders before class"],
    learnMore: "/for/tutors", color: "var(--mt-maroon-dark)",
  },
  {
    key: "advisors", icon: Scale, title: "Lawyers and chartered accountants",
    desc: "Paid legal, tax and advisory consultations with clear refund rules.",
    who: [{ label: "Lawyers" }, { label: "Chartered accountants" }],
    points: ["Paid consultations", "Refund rules at checkout", "Synced calendar"],
    learnMore: "/for/lawyers", color: "var(--mt-ink)",
  },
  {
    key: "clinics", icon: Stethoscope, title: "Doctors and salons",
    desc: "Appointment slots for a single practitioner or a single stylist.",
    who: [{ label: "Doctors" }, { label: "Salons" }],
    points: ["Appointments day and night", "Payment while booking", "Fewer missed visits"],
    learnMore: "/for/doctors", color: "var(--c-blue)",
  },
];

const STEPS = [
  { t: "Claim your link", d: "Choose meeticulous.com/yourname and your profession." },
  { t: "Add a service", d: "Type its name and let AI draft the page. Then set the length, the price, and whether it is online or in person." },
  { t: "Set your hours", d: "Add your weekly availability and connect Google Calendar." },
  { t: "Complete KYC", d: "Do this before you take paid bookings, so your earnings can reach your bank." },
  { t: "Share the link", d: "Put it in your Instagram bio, WhatsApp status, email signature or website." },
];
const SETUP_QUOTE = TESTIMONIALS.find((t) => t.name === "Sangharata Somkuvar");

const INCOMES = [1000, 10000, 40000];
const NOT_YET = [
  "Calendars for several staff members",
  "Group classes, or bookings that repeat every week",
  "Any calendar other than Google Calendar",
  "Payments from clients outside India",
  "Medical records or prescriptions",
  "A phone app to install. Meeticulous runs in the browser.",
];

export const FAQ = [
  { q: "Is there free appointment booking software in India?", a: `Yes. Meeticulous Starter has no monthly fee and unlimited bookings. It takes ${STARTER_COMMISSION_PCT}% of a paid appointment. Calendly and Zoho Bookings also have free plans with their own limits.` },
  { q: "Can clients pay by UPI when they book an appointment?", a: "Yes, on Meeticulous. UPI is part of checkout, along with cards and netbanking. The booking is confirmed once the payment goes through." },
  { q: "Does Calendly accept UPI?", a: "No. Calendly takes payments through Stripe or PayPal on its paid plans." },
  { q: "How do I stop no-shows?", a: "Ask for payment upfront, send reminders a day and an hour before, and show your refund rules before checkout. Meeticulous does all three." },
  { q: "Can I use it for in-person appointments?", a: "Yes. Set a service as online, in person or both." },
  { q: "Does it work with Google Calendar?", a: "Yes. Bookings appear on your calendar, and times you are busy are hidden from clients." },
  { q: "Can AI write my service page?", a: "Yes. Type the service name and AI drafts the text. You check it, change what you like and set the price yourself." },
  { q: "Can I add booking to my Instagram or WhatsApp?", a: "Yes. Put your link in your Instagram bio or WhatsApp status. Clients book and pay from there." },
  { q: "Is it suitable for doctors and clinics?", a: "It suits a single practitioner who wants bookings, payments and reminders. It does not store medical records or manage several doctors' calendars." },
];

const JSON_LD = [
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Meeticulous",
    applicationCategory: "BusinessApplication",
    applicationSubCategory: "Appointment Scheduling Software",
    operatingSystem: "Web",
    url: CANONICAL,
    description:
      "Appointment booking software for independent professionals in India: online booking, UPI payment at checkout, automatic reminders and Google Calendar sync.",
    offers: [
      { "@type": "Offer", price: "0", priceCurrency: "INR", name: "Starter plan (free)" },
      { "@type": "Offer", price: String(PREMIUM_PLAN.yearly), priceCurrency: "INR", name: "Pro plan (yearly)" },
    ],
    // No aggregateRating: never a rating on a marketing page (bas-seo-schema skill).
  },
  {
    "@context": "https://schema.org",
    "@type": "Service",
    serviceType: "Appointment booking software",
    provider: { "@type": "Organization", name: "Meeticulous", url: SITE_URL },
    areaServed: "IN",
    url: CANONICAL,
    description: "Online appointment booking software with UPI payments and reminders for professionals in India.",
  },
  faqJsonLd(FAQ),
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
      { "@type": "ListItem", position: 2, name: "Appointment Booking Software", item: CANONICAL },
    ],
  },
];

export default function AppointmentBookingSoftware() {
  useLenis();
  return (
    <div className="bg-white">
      <Seo
        title="AI-Powered Free Appointment Booking Software | Meeticulous"
        description="Appointment booking software for professionals in India. Clients book online and pay by UPI, with automatic reminders and Google Calendar sync. Free plan."
        canonical={CANONICAL}
        robots="index, follow, max-image-preview:large, max-snippet:-1"
        siteName="Meeticulous"
        locale="en_IN"
        ogTitle="Free appointment booking software with UPI, WhatsApp and Google Meet"
        ogDescription="AI writes your service page. Clients pick a time and pay upfront by UPI. Free plan."
        image={ogCard("appointment-booking-software")}
        jsonLd={[...JSON_LD, marketingEntityJsonLd("/appointment-booking-software")]}
      />

      <HomeHero
        long
        label="For independent professionals in India"
        title="AI-Powered Free Appointment Booking Software"
        accent="with UPI, WhatsApp and Google Meet"
        sub="AI writes your service page. Clients pick a time and pay upfront by UPI. Google Meet links and reminders go out on their own."
        cta="Create your free booking page"
        note={`No monthly fee on Starter. We take ${STARTER_COMMISSION_PCT}% only when you get paid for an appointment. WhatsApp reminders are free for your first 14 days of bookings, then included with Pro.`}
        more={{ href: "#compare", label: "Compare booking software" }}
      />
      <BuiltInStrip extra="Prices in rupees" />

      <StickyCards
        title="What is appointment"
        accent="booking software?"
        body={[
          "Appointment booking software lets clients see when you are free and book a time online, without messaging you first. It checks your calendar, confirms the slot and sends reminders.",
          "Paid appointment booking adds one step: the client pays while booking. That matters if you charge by the session, because a paid slot is far less likely to be forgotten.",
          "You probably need it if any of these sound familiar.",
        ]}
        cards={NEED_IT}
      />

      <Section id="features" tone="cream">
        <SectionHead title="What should appointment booking software" accent="do?">
          Eight things to look for, and how Meeticulous handles each one.
        </SectionHead>
        <DataTable caption="Appointment booking software features" head={["Feature", "Why it matters", "In Meeticulous"]} rows={FEATURES} highlight={2} />
        <AiDraft
          title="Your service page,"
          accent="written by AI."
          body="Type a service name. AI drafts the description, what's included, common questions and a suggested length. You edit it and set the price."
          note="Starter includes 10 AI drafts a month. Pro has no monthly limit."
        />
      </Section>

      <Section id="compare">
        <SectionHead title="Which appointment booking software" accent="is best in India?">
          It depends on how you get paid.
        </SectionHead>
        <p className="mx-auto mt-5 max-w-3xl text-base leading-relaxed text-ink">
          For free meetings, Calendly works well. For a business already on Zoho, Zoho Bookings fits. If you want a marketplace to find buyers, look at Topmate. If you bring your own clients and want them to pay by UPI while booking, choose Meeticulous.
        </p>
        <DataTable caption="Meeticulous compared with Calendly, Zoho Bookings and Topmate" head={COMPARE_HEAD} rows={COMPARE_ROWS} highlight={1} />
        <p className="mt-4 text-sm leading-relaxed text-muted">
          Checked in {CHECKED_LABEL} on each company's own site. Prices change, so check theirs before you decide. Read more:{" "}
          <Link to={calendly.path} className="font-semibold text-primary-cta">Calendly alternative</Link>,{" "}
          <Link to={zoho.path} className="font-semibold text-primary-cta">Zoho Bookings alternative</Link>,{" "}
          <Link to={topmate.path} className="font-semibold text-primary-cta">Topmate alternative</Link>.
        </p>
      </Section>

      <section id="professions" className="scroll-mt-24 overflow-hidden px-5 py-16 sm:px-8 lg:py-24">
        <SectionHead title="Booking software" accent="for your profession" />
        <Reveal delay={0.08} className="mx-auto mt-10 max-w-7xl"><AudienceCarousel audiences={AUDIENCES} /></Reveal>
        <ul className="mx-auto mt-10 flex max-w-4xl flex-wrap justify-center gap-2.5">
          {PROFESSIONS.map((p) => (
            <li key={p.to}>
              <Link to={p.to} className="mt-tag hover:no-underline">Booking software for {p.label}</Link>
            </li>
          ))}
        </ul>
      </section>

      <Section id="setup" tone="cream">
        <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
          <div>
            <SectionHead left title="How to set up" accent="online appointment booking" />
            {SETUP_QUOTE && (
              <figure className="mt-8 max-w-md rounded-2xl bg-blush p-6">
                <blockquote className="text-base font-semibold leading-relaxed text-ink">“{SETUP_QUOTE.quote}”</blockquote>
                <figcaption className="mt-4 text-sm text-ink">{SETUP_QUOTE.name}, {SETUP_QUOTE.role}</figcaption>
              </figure>
            )}
          </div>
          <ol className="border-t-2 border-ink">
            {STEPS.map((s, i) => (
              <li key={s.t} className="flex gap-5 border-b-2 border-neutral-200 py-5">
                <span aria-hidden className="w-8 flex-shrink-0 font-display text-3xl font-extrabold leading-none text-maroon">{i + 1}</span>
                <div>
                  <h3 className="font-heading text-lg font-bold text-ink">{s.t}</h3>
                  <p className="mt-1 text-base leading-relaxed text-muted">{s.d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </Section>

      <section id="hosts" className="overflow-hidden px-5 py-16 sm:px-8 lg:py-24">
        <SectionHead title="Hosts who stopped" accent="chasing dates." />
        <TestimonialCarousel items={pickTestimonials(["Architect", "Physiotherapist", "Salesforce Developer", "Management Trainee, ECL"], 4)} />
      </section>

      <PricingSection
        title="How much does appointment booking"
        accent="software cost?"
        body={`Meeticulous starts at ₹0. On Starter you pay ${STARTER_COMMISSION_PCT}% of an appointment only when you get paid. Pro is ${PRO_YEAR} a year or ${PRO_MONTH} a month, GST included, with 0% platform commission on appointments. The payment gateway fee and any statutory taxes are separate.`}
      >
        <h3 className="mt-14 text-center font-heading text-xl font-bold text-ink sm:text-2xl">What each plan costs in a year</h3>
        <div className="mx-auto max-w-3xl">
          <DataTable
            caption="Yearly cost of each plan by monthly appointment income"
            head={["You earn a month", "Starter commission", "Pro, billed yearly"]}
            rows={INCOMES.map((m) => [inr(m), inr((m * 12 * STARTER_COMMISSION_PCT) / 100), PRO_YEAR])}
            highlight={2}
          />
        </div>
      </PricingSection>

      <Section id="not-yet" tone="cream">
        <SectionHead title="When Meeticulous is" accent="not the right choice">
          Pick another tool if you need any of these today.
        </SectionHead>
        <ul className="mx-auto mt-10 grid max-w-4xl gap-x-10 border-t-2 border-ink sm:grid-cols-2">
          {NOT_YET.map((x) => (
            <li key={x} className="border-b-2 border-neutral-200 py-4 text-base leading-relaxed text-ink">{x}</li>
          ))}
        </ul>
      </Section>

      <FaqSection title="Booking software" accent="questions" faqs={FAQ} />
      <CloseBand title="Create your booking page today." body="Add one service, set your hours and share your link." cta="Create your free booking page" />
    </div>
  );
}
