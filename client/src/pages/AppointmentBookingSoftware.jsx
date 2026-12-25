import { Link } from "react-router-dom";
import { Clock, FileCheck, Link2, Share2, Sparkles } from "lucide-react";
import { AUDIENCES, HomeLayout, PROBLEMS, TRUST, faqJsonLd } from "./Home";
import Reveal from "../components/home/Reveal";
import { PriceScene } from "../components/home/ProblemTabs";
import { pickTestimonials } from "../data/testimonials";
import { CHECKED_LABEL, COMPETITORS } from "../data/competitors";
import { PRICES, PREMIUM_PLAN, STARTER_COMMISSION_PCT } from "../data/plans";
import { SITE_URL, marketingEntityJsonLd } from "../utils/seo";
import { ogCard } from "../config/ogImages";

/* /appointment-booking-software — the SEARCH page for "appointment booking
   software" and its long tail. It is the homepage's design with different words
   (founder, 2026-12-23): it renders HomeLayout, and reuses the homepage's card
   colours, icons and glyphs by position. The homepage sells the brand; this page
   answers the search. Self-canonical, prerendered (scripts/prerender.mjs).
   No aggregateRating by design. Competitor facts come from data/competitors.js,
   our prices from data/plans.js. */

const CANONICAL = `${SITE_URL}/appointment-booking-software`;
const inr = (n) => `₹${n.toLocaleString("en-IN")}`;
const PRO_YEAR = inr(PREMIUM_PLAN.yearly);
const PRO_MONTH = inr(PREMIUM_PLAN.monthly);
const { calendly, zoho, topmate } = COMPETITORS;

// Laid over PROBLEMS in order, so each card keeps that card's colour and glyph.
// Shown as tabs: `tab` is the short label, `scene` the picture in ProblemTabs.
const FEATURES = [
  { title: "Online booking page", tab: "Booking page", scene: "page", fixes: ["Clients book at any hour from one link.", "It shows your services, prices and open slots."], link: { to: "/features/booking-pages", label: "Booking pages" } },
  { title: "Payment while booking", tab: "Payments", scene: "pay", fixes: ["Clients pay by UPI, card or netbanking.", "The slot is confirmed once the payment goes through."], link: { to: "/features/payments", label: "Payments" } },
  { title: "Automatic reminders", tab: "Reminders", scene: "remind", fixes: ["Email reminders 24 hours and 1 hour before.", "WhatsApp reminders on every Pro booking."], link: { to: "/features/notifications", label: "Reminders" } },
  { title: "Service pages written by AI", tab: "AI service pages", scene: "ai", fixes: ["Type a service name and AI drafts the page.", "10 drafts a month on Starter, no monthly limit on Pro."], link: { to: "/features/booking-pages", label: "Booking pages" } },
  { title: "Google Calendar sync", tab: "Google Calendar", scene: "calendar", fixes: ["Times you are busy are hidden from clients.", "Online bookings land on your calendar with a Meet link."], link: { to: "/features/google-calendar", label: "Google Calendar" } },
  { title: "Client list and follow-ups", tab: "Follow-ups", scene: "clients", fixes: ["Your client list builds itself from bookings.", "A rebooking nudge on day 3, and day 21 on Pro."], link: { to: "/features/client-management", label: "Client management" } },
  { title: "Your hours, your rules", tab: "Your hours", scene: "hours", fixes: ["Set weekly hours, days off and gaps between sessions.", "Clients see your refund policy before they pay."], link: { to: "/features/availability", label: "Availability" } },
  { title: "Prices in rupees", tab: "Prices", scene: "prices", fixes: [`Starter has no monthly fee. We take ${STARTER_COMMISSION_PCT}% when you get paid for an appointment, payment charge and tax included.`, `Pro is ${PRO_YEAR} a year, with ${PRICES.proCut} platform commission on appointments.`], link: { to: "/pricing", label: "Pricing" } },
];

// Laid over AUDIENCES in order (same colours). `learnMore` must be a real /for/ page.
const PROFESSION_GROUPS = [
  { title: "Consultants", desc: "Booking software for consultants: advisory calls that are paid before they start.", points: ["Payment while booking", "Google Meet link added", "Gaps between calls"], learnMore: "/for/business-consultant" },
  { title: "Lawyers & Chartered Accountants", desc: "Booking software for lawyers and CAs: paid legal, tax and advisory consultations.", who: [{ label: "Lawyers" }, { label: "Chartered Accountants" }], points: ["Paid consultations", "Refund rules at checkout", "Synced calendar"], learnMore: "/for/lawyers" },
  { title: "Nutritionists & Physiotherapists", desc: "Booking software for first consults and follow-up visits, online or in person.", points: ["Online or in person", "Reminders before each visit", "Client history"], learnMore: "/for/physiotherapists" },
  { title: "Coaches", desc: "Booking software for coaches: discovery calls and sessions, paid upfront.", points: ["Payment while booking", "Works from your Instagram bio", "Rebooking nudges"], learnMore: "/for/coaches" },
  { title: "Tutors & Teachers", desc: "Booking software for tutors: lessons booked from one link and paid upfront.", points: ["Lessons paid upfront", "Weekly teaching hours", "Reminders before class"], learnMore: "/for/tutors" },
];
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

// Laid over TRUST in order (same five tiles).
const STEPS = [
  { icon: Link2, title: "1. Claim your link", desc: "Pick your own Meeticulous link and your profession." },
  { icon: Sparkles, title: "2. Add a service", desc: "Type its name and let AI draft the page. Set the length and price." },
  { icon: Clock, title: "3. Set your hours", desc: "Add your weekly hours and connect Google Calendar." },
  { icon: FileCheck, title: "4. Complete KYC", desc: "Do this before you take paid bookings, so earnings reach your bank." },
  { icon: Share2, title: "5. Share the link", desc: "Instagram bio, WhatsApp status, email signature or website." },
];

export const FAQ = [
  { q: "Is there free appointment booking software in India?", a: `Yes. Meeticulous Starter has no monthly fee and unlimited bookings. It takes ${STARTER_COMMISSION_PCT}% of a paid appointment, payment charge and tax included. Calendly and Zoho Bookings also have free plans with their own limits.` },
  { q: "How much does appointment booking software cost?", a: `Meeticulous starts at ₹0 with ${STARTER_COMMISSION_PCT}% on paid appointments, payment charge and tax included. Pro is ${PRO_YEAR} a year (${PRICES.founding} for the first ${PRICES.foundingPlaces} customers) or ${PRO_MONTH} a month, GST included, with ${PRICES.proCut} platform commission on appointments. If you earn ₹10,000 a month from appointments, Starter costs ${inr((10000 * 12 * STARTER_COMMISSION_PCT) / 100)} a year. On Pro, the payment charge and tax are separate.` },
  { q: "Is Meeticulous an appointment booking app?", a: "Yes, one that runs in your browser. You and your clients open it on a phone or computer, with nothing to install. There is no separate Android or iPhone app." },
  { q: "Can clients pay by UPI when they book an appointment?", a: "Yes, on Meeticulous. UPI is part of checkout, along with cards and netbanking. The booking is confirmed once the payment goes through." },
  { q: "Does Calendly accept UPI?", a: "No. Calendly takes payments through Stripe or PayPal on its paid plans." },
  { q: "Are WhatsApp reminders free?", a: `${PRICES.starterWhatsApp} Pro sends WhatsApp reminders on every booking.` },
  { q: "How do I stop no-shows?", a: "Ask for payment upfront, send reminders a day and an hour before, and show your refund rules before checkout. Meeticulous does all three." },
  { q: "Can I use it for in-person appointments?", a: "Yes. Set a service as online, in person or both." },
  { q: "Can AI write my service page?", a: "Yes. Type the service name and AI drafts the text. You check it, change what you like and set the price yourself." },
  { q: "Can I add booking to my Instagram or WhatsApp?", a: "Yes. Put your link in your Instagram bio or WhatsApp status. Clients book and pay from there." },
  { q: "Is it suitable for doctors and clinics?", a: "It suits a single practitioner who wants bookings, payments and reminders. It does not store medical records or manage several doctors' calendars." },
  { q: "When is Meeticulous not the right choice?", a: "Pick another tool if you need calendars for several staff members, group classes, bookings that repeat every week, a calendar other than Google Calendar, payments from clients outside India, or a phone app to install." },
];

const COMPARE_HEAD = ["Meeticulous", calendly.name, zoho.name, topmate.name];
const COMPARE_ROWS = [
  ["Best for", "Solo professionals with their own clients", "Meetings and teams", "Businesses using Zoho", "Creators selling to an audience"],
  ["Free plan", "Yes: unlimited bookings", calendly.freePlan, zoho.freePlan, topmate.freePlan],
  ["Paid plan", `${PRO_YEAR} a year, GST included`, calendly.paidFrom, zoho.paidFrom, topmate.paidFrom],
  ["Commission on appointments", `${STARTER_COMMISSION_PCT}% on Starter, ${PRICES.proCut} on Pro appointments`, calendly.commission, zoho.commission, topmate.commission],
  ["Client payments", "UPI, cards and netbanking", calendly.payments, zoho.payments, topmate.payments],
];

/* The one section the homepage doesn't have. Rows stack into blocks on phones. */
const Compare = () => (
  <section id="compare" className="scroll-mt-24 px-5 py-20 sm:px-8 lg:py-28">
    <div className="mx-auto max-w-6xl">
      <Reveal as="h2" className="mx-auto max-w-[780px] text-center text-4xl font-extrabold leading-tight text-maroon sm:text-5xl">
        Which appointment booking software <span className="text-rose">is best in India?</span>
      </Reveal>
      <Reveal as="p" delay={0.05} className="mx-auto mt-4 max-w-[760px] text-center text-base leading-relaxed text-muted">
        It depends on how you get paid. For free meetings, Calendly works well. For a business already on Zoho, Zoho Bookings fits.
        If you want a marketplace to find buyers, look at Topmate. If you bring your own clients and want them to pay by UPI while
        booking, choose Meeticulous.
      </Reveal>
      <div className="mt-12 overflow-hidden rounded-2xl border border-black/5 bg-white">
        <table className="w-full border-collapse text-left text-[15px] text-ink max-md:block">
          <caption className="sr-only">Meeticulous compared with Calendly, Zoho Bookings and Topmate</caption>
          <thead className="max-md:sr-only">
            <tr className="bg-maroon text-white">
              <td className="px-5 py-4" />
              {COMPARE_HEAD.map((h) => <th key={h} scope="col" className="px-5 py-4 font-semibold">{h}</th>)}
            </tr>
          </thead>
          <tbody className="max-md:block">
            {COMPARE_ROWS.map(([label, ...cells]) => (
              <tr key={label} className="border-t border-black/5 align-top max-md:block max-md:px-5 max-md:py-4">
                <th scope="row" className="font-semibold max-md:block md:px-5 md:py-4">{label}</th>
                {cells.map((c, i) => (
                  <td key={COMPARE_HEAD[i]} className={`leading-relaxed max-md:block max-md:pt-2 md:px-5 md:py-4 ${i === 0 ? "md:bg-blush" : ""}`}>
                    <span className="mr-1.5 text-sm font-semibold text-muted md:hidden">{COMPARE_HEAD[i]}:</span>{c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-center text-sm leading-relaxed text-muted">
        Checked in {CHECKED_LABEL} on each company's own site. Prices change, so check theirs before you decide. Read more:{" "}
        <Link to={calendly.path} className="font-semibold text-primary-cta">Calendly alternative</Link>,{" "}
        <Link to={zoho.path} className="font-semibold text-primary-cta">Zoho Bookings alternative</Link>,{" "}
        <Link to={topmate.path} className="font-semibold text-primary-cta">Topmate alternative</Link>.
      </p>
    </div>
  </section>
);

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

const CONTENT = {
  seo: {
    title: "AI-Powered Free Appointment Booking Software | Meeticulous",
    description: "Appointment booking software for professionals in India. Clients book online and pay by UPI, with automatic reminders and Google Calendar sync. Free plan.",
    canonical: CANONICAL,
    robots: "index, follow, max-image-preview:large, max-snippet:-1",
    ogTitle: "Free appointment booking software with UPI, WhatsApp and Google Meet",
    ogDescription: "AI writes your service page. Clients pick a time and pay upfront by UPI. Free plan.",
    image: ogCard("appointment-booking-software"),
    jsonLd: [...JSON_LD, marketingEntityJsonLd("/appointment-booking-software")],
  },
  hero: {
    long: true,
    title: "AI-Powered Free Appointment Booking Software",
    accent: "with UPI, WhatsApp and Google Meet",
    sub: `AI writes your service page. Clients pick a time and pay upfront by UPI. No monthly fee on Starter: we take ${STARTER_COMMISSION_PCT}% only when you get paid. WhatsApp reminders are free for 14 days, then included with Pro.`,
    cta: "Create my free page",
  },
  audience: {
    title: "Booking software",
    accent: "for your profession.",
    sub: "For independent professionals in India who get paid by the session.",
    items: AUDIENCES.map((a, i) => ({ ...a, ...PROFESSION_GROUPS[i] })),
    links: (
      <ul className="mx-auto mt-10 flex max-w-4xl flex-wrap justify-center gap-2.5">
        {PROFESSIONS.map((p) => (
          <li key={p.to}><Link to={p.to} className="mt-tag hover:no-underline">Booking software for {p.label}</Link></li>
        ))}
      </ul>
    ),
  },
  problems: {
    tabs: true,
    prices: <PriceScene starterPct={STARTER_COMMISSION_PCT} proYear={PRO_YEAR} />,
    title: "What is appointment",
    accent: "booking software?",
    sub: "It lets clients see when you are free and book a time online, without messaging you first. It checks your calendar, confirms the slot and sends reminders. Paid appointment booking adds one step: the client pays while booking, so a slot is far less likely to be forgotten. Here is what good software should do.",
    cards: PROBLEMS.map((p, i) => ({ ...p, ...FEATURES[i] })),
  },
  flow: {
    title: "How online appointment booking",
    accent: "works.",
    sub: "Your client picks a time, pays and gets reminded. Your calendar stays up to date on its own.",
  },
  extra: <Compare />,
  testimonials: {
    title: "Hosts who stopped chasing dates.",
    sub: "Professionals already taking paid appointments online.",
    items: pickTestimonials(["Architect", "Physiotherapist", "Salesforce Developer", "Management Trainee, ECL"], 4),
  },
  pricing: {
    title: "How much does booking",
    accent: "software cost?",
    sub: `Meeticulous starts at ₹0. On Starter you pay ${STARTER_COMMISSION_PCT}% of an appointment only when you get paid, and it covers the payment charge, GST, TDS and TCS. Pro is ${PRO_YEAR} a year (${PRICES.founding} for the first ${PRICES.foundingPlaces} customers) or ${PRO_MONTH} a month, GST included, with ${PRICES.proCut} platform commission on appointments.`,
  },
  trust: {
    title: "How to set up",
    accent: "online appointment booking.",
    sub: "Five steps from no page to your first booking.",
    cards: TRUST.map((t, i) => ({ ...t, ...STEPS[i] })),
  },
  faq: { title: "Booking software", accent: "questions.", items: FAQ },
};

export default function AppointmentBookingSoftware() {
  return <HomeLayout content={CONTENT} />;
}
