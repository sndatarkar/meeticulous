// All About-page copy + data.
//
// Honesty rules for this file (the page is a trust page — keep it verifiable):
// - No customer counts, uptime/SLA numbers, brand logos or founding facts unless
//   they are real and confirmed. Unknowns stay OUT of the copy, not bracketed in it.
// - Commission is plan-dependent (subscription_plans.commission_percentage): the
//   free Starter plan takes a commission on paid bookings, Pro takes 0%. Never
//   claim "0% commission" unqualified, and never hardcode the % here (read data/plans.js).
// - Testimonials must come from real hosts — never from team members.

import { DEFINITION } from '../../utils/seo';
import { BUILT_IN_CITY, PRO_COMMISSION_PCT, STARTER_COMMISSION_PCT } from '../../data/plans';

// Shared CTA destination — matches homepage ROUTE_START.
export const ROUTE_START = "/become-a-host";

export const hero = {
  title: "Nobody gets good at something",
  titleAccent: "so they can chase payments for it.",
  sub: `${DEFINITION} One page lists your services, takes the booking, asks for the fee and sends the reminder.`,
  ctaPrimary: "Create your booking page, free",
  ctaPrimaryHref: ROUTE_START,
  ctaGhost: "More about us",
  // In-page anchor on the founder's letter, just above the FAQ (ProblemSection).
  ctaGhostHref: "#our-story",
};

// Illustrative booking card shown beside the hero (a UI sketch, not customer data).
export const heroMock = {
  host: "Your booking page",
  service: "1:1 Portrait Session",
  meta: "60 min · In studio",
  price: "₹2,500",
  slots: ["10:00 AM", "12:30 PM", "4:00 PM", "6:30 PM"],
  activeSlot: 2,
  cta: "Pay & confirm booking",
  toasts: [
    { label: "Payment received", value: "₹2,500" },
    { label: "Reminder sent", value: "WhatsApp + email" },
  ],
};

export const problem = {
  heading: "Why I built",
  headingLast: "this.", // the pink curve runs behind it
  // The founder's letter. Every fact in it is the founder's own: their account of 2026-12-24
  // (shy about chasing, ten years in corporate, time above all) and their published story
  // (/blog/introducing-free-ai-appointment-booking-app). Never add an event they didn't tell us.
  letter: [
    "I'm shy about chasing. Give me the work and I'll do it. Ask me to send “just checking on the payment” and I hesitate.",
    "Ten years in corporate life taught me it isn't only the shy. Professionals far bigger than me had the same problem, and no better answer than jumping between apps.",
    "It cost them time, and time is the thing I value most. Money can be earned again. Nobody has ever got a Thursday evening back.",
    "I once helped build something in this same corner of the world. In the end, we disagreed about who it was for. I thought it should be for the person doing the work. So I built that.",
    "Meeticulous does the awkward part. It finds the time, asks for the fee and sends the reminder. I'm still shy. It never has been.",
    "The name is “meet” and “meticulous”. The spelling is deliberate. We try to make everything else deliberate too.",
    "If we do this well, you'll forget we're here. We'd take that as a compliment.",
  ],
  // The founder's own signature (supplied 2026-12-24, kept in its blue ink), above the printed name.
  signature: { image: "/about/founder-signature.webp", name: "Shubham Datarkar", role: "Founder" },
  // The four prints beside the letter. null = blank print. Real photos arrive with the
  // release: replace a null with { src: "/about/<file>.webp", alt: "what it shows" }.
  photos: [null, null, null, null],
  // Before/after cards: each row is one pain ("The old way") and its fix
  // ("A smoother way"), each with a short title + one line.
  rows: [
    { painTitle: "Endless conversations", pain: "Ten messages just to agree on one time slot.", fixTitle: "Self-service booking", fix: "Clients pick an open slot from your booking page." },
    { painTitle: "Payment chasing", pain: "Sending a QR code and waiting for a screenshot.", fixTitle: "Automatic payments", fix: "UPI, cards or netbanking via Razorpay, paid at booking." },
    { painTitle: "Missed appointments", pain: "Clients forget and don't turn up.", fixTitle: "Automatic reminders", fix: "Email and WhatsApp confirmations go out on their own." },
    { painTitle: "Scattered records", pain: "Bookings and invoices spread across apps.", fixTitle: "One organised dashboard", fix: "Bookings and payments in one place." },
  ],
};

export const mission = {
  statement: "You do the part only you can do. We'll ask for\u00a0the\u00a0money.",
  // Small true numbers instead of big ones. Each must hold on every plan.
  facts: [
    { value: "₹0", label: "to put up your booking page" },
    { value: "1", label: "link to send, for everything you offer" },
    { value: "2", label: "reminders before each booking, sent for you" },
    { value: "0", label: "messages from you asking to be paid" },
  ],
};

// The itemised booking (FeeReceipt.jsx). Figures come from lib/morPricing.js, never from here.
export const receipt = {
  heading: "One booking, every rupee.",
  sub: "Slide the price and read the whole bill, including the parts that aren't ours.",
  note: "Assumes your PAN is on file and you aren't GST-registered. The gateway's fee depends on how your client pays.",
  links: [
    { label: "Work out a whole year", to: "/earnings-calculator" },
    { label: "See plans & pricing", to: "/pricing" },
  ],
};

// Polaroid gallery (after the team). Stock Unsplash photos of the KINDS of work
// people sell with Meeticulous — captioned by activity, never as named customers.
// `id` = Unsplash photo id (checked to load and to match its caption).
export const gallery = {
  heading: "Work you can't put in a box.",
  sub: "Classes, sessions, shoots and lessons, each sold with one booking link.",
  items: [
    { id: "1544367567-0f2fcb009e0b", title: "Yoga", caption: "Sunrise flows, booked by the slot." },
    { id: "1571019613454-1cb2f99b2d8b", title: "Fitness", caption: "Personal training, at home or in the studio." },
    { id: "1427504494785-3a9ca7044f45", title: "Study", caption: "Tutoring and exam prep, one session at a time." },
    { id: "1516035069371-29a1b244cc32", title: "Photography", caption: "Shoots booked and paid before the day." },
    { id: "1556761175-5973dc0f32e7", title: "Workshops", caption: "Talks and workshops." },
    { id: "1531482615713-2afd69097998", title: "Mentoring", caption: "1:1 calls and reviews, scheduled around work." },
    { id: "1510915361894-db8b60106cb1", title: "Music lessons", caption: "Weekly lessons from a single link." },
    { id: "1560066984-138dadb4c035", title: "Salons", caption: "Chairs filled without the phone calls." },
  ],
};

export const beliefs = {
  heading: "Three things you can hold us to.",
  sub: "You can check every one of them.",
  // Three columns, each paired with an illustration in BeliefGrid (art: time, clients, pricing — keep the order).
  items: [
    { art: "time", title: "The fee is settled first.", body: "Clients pay when they book a paid session. You never have to bring it up." },
    { art: "clients", title: "Your clients are yours.", body: "They book you on your own page, under your name. We never sell their details, or yours." },
    {
      art: "pricing",
      title: "Our price is in print.",
      body: `Commission on appointments is ${STARTER_COMMISSION_PCT}% on Starter and ${PRO_COMMISSION_PCT}% on Pro. The receipt below shows the rest.`,
    },
  ],
};

// Order is intentional: Shubham · Shivani · Pranav · Tushar · Durga · Aastha · Mohini.
// Several members carry a neutral title/bio until their real roles are confirmed —
// update position/role/bio when they are.
// Photos: every member renders the initials fallback until a real photo is set —
// drop files in client/public/about/ and set `photo: '/about/<file>'` per member.
// (Not auto-sourced from the web: a wrong face on a named real person is a real
// error, so these need founder-supplied photos or confirmed URLs.)
// Socials resolve to Meeticulous's own pages for now (TeamSocials fills the default
// per type) until individual links exist.
export const team = {
  heading: "The people behind Meeticulous.",
  sub: `A small team in ${BUILT_IN_CITY}, India. Meeticulous is run by Rajmudra Media LLP.`,
  members: [
    {
      name: "Shubham Datarkar",
      position: "Founder",
      role: "Engineering",
      photo: "/about/mascot-tara.png",
      bio: "Shubham builds all the calm under the hood, shipping fast reliable systems that stay quietly out of your way so booking and payments simply just work.",
      socials: [{ type: "linkedin" }, { type: "x" }, { type: "meeticulous" }],
    },
    {
      name: "Shivani Kadoo",
      position: "Team Member",
      role: "Team",
      photo: "/about/mascot-pal.png",
      bio: "Shivani is part of the small team building Meeticulous in India, helping creators and professionals get booked, paid and reminded without the admin.",
      socials: [{ type: "linkedin" }, { type: "meeticulous" }],
    },
    {
      name: "Durga Laxne",
      position: "Team Member",
      role: "Team",
      photo: "/about/mascot-tara.png",
      bio: "Durga is part of the small team building Meeticulous in India, helping creators and professionals get booked, paid and reminded without the admin.",
      socials: [{ type: "linkedin" }, { type: "meeticulous" }],
    },
    {
      name: "Aastha Nikhare",
      position: "Product Designer",
      role: "Product",
      photo: "/about/mascot-pal.png",
      bio: "Aastha obsesses over each tap so you never think twice, removing friction for a living and shaping a product that feels calm, quick and humane in use.",
      socials: [{ type: "linkedin" }, { type: "x" }, { type: "meeticulous" }],
    },
    {
      name: "Mohini Daf",
      position: "Team Member",
      role: "Team",
      photo: "/about/mascot-ankur.png",
      bio: "Mohini is part of the small team building Meeticulous in India, working to make every booking feel simple for hosts and the people who book them.",
      socials: [{ type: "linkedin" }, { type: "meeticulous" }],
    },
  ],
};

// Real hosts only (avatars in client/public/images/testimonials). Team members'
// quotes were removed — an About page can't present staff as customers.
export const testimonials = {
  heading: "What hosts tell us.",
  sub: "People who sell their time, on what changed once bookings and payments started running themselves.",
  items: [
    { quote: "Half my day used to go in 'is a cabin free at 4?' WhatsApps. Now people just book it themselves.", name: "Mukesh Tidke", role: "Coworking Space Owner", avatar: "/images/testimonials/mukesh-tidke.webp" },
    { quote: "Clients book site-visit slots straight off my link and pay upfront. No more chasing dates over WhatsApp.", name: "Ar. Pranav Kadoo", role: "Architect", avatar: "/images/testimonials/pranav-kadoo.webp" },
    { quote: "I send the link, they pick a slot, payment's sorted before the call. No more awkward money talk.", name: "Vishal Chaware", role: "Salesforce Developer", avatar: "/images/testimonials/vishal-chaware.webp" },
    { quote: "Set up my weekend mentoring in one evening and kind of forgot about it. Slots fill, money's already in.", name: "Sangharata Somkuvar", role: "DevOps Engineer", avatar: "/images/testimonials/sangharata-somkuvar.webp" },
    { quote: "My patients forget appointments easily. The reminder texts have honestly been a lifesaver.", name: "Dr. Yukta Bawankar", role: "Physiotherapist", avatar: "/images/testimonials/yukta-bawankar.webp" },
    { quote: "Stuck the link in my Insta bio. Looks way better than sending a GPay QR after the call.", name: "Happy Singh", role: "Creative Lead", avatar: "/images/testimonials/happy-singh.webp" },
    { quote: "I run mentoring calls on the side — slots fill, payment's sorted, zero admin after work hours.", name: "Tushar Malvi", role: "Management Trainee, ECL", avatar: "/images/testimonials/tushar-malvi.webp" },
  ],
};

// Only questions with verifiable answers. Also emitted as FAQPage JSON-LD (About.jsx).
export const faq = {
  heading: "Questions, answered.",
  sub: "The things people usually ask before setting up their booking page.",
  items: [
    {
      q: "What is Meeticulous?",
      a: `${DEFINITION} You publish your services on your own booking page; clients pick a time, pay upfront and get reminders automatically. You can also sell products, courses and memberships from the same page.`,
    },
    {
      q: "Who is Meeticulous for?",
      a: "Anyone who sells their time: photographers, artists and workshop hosts; consultants, coaches, freelancers and designers; personal trainers, mentors and gaming coaches.",
    },
    {
      q: "How is it different from a meeting scheduler?",
      a: "A meeting scheduler helps two people find a time. Meeticulous is built for selling that time — each service has its own price, payment is collected when the client books.",
    },
    {
      q: "How do my clients pay?",
      a: "Through Razorpay when they book — UPI, cards or netbanking. The payment is in before the session, so there's nothing to chase afterwards.",
    },
    {
      q: "Does Meeticulous take a commission?",
      a: "The free Starter plan takes a small commission on what you sell. Pro takes 0% on appointments and a lower commission on products, courses and memberships. The current rates are on the pricing page.",
    },
    {
      q: "Do clients get reminders?",
      a: "Yes. Booking confirmations and reminders go out by email and WhatsApp.",
    },
  ],
};

export const finalCta = {
  heading: "Make your time bookable.",
  sub: "Set up your booking page, add your services and share one link. Starter is free to begin.",
  ctaPrimary: "Let's Get Started",
  ctaSecondary: "Compare plans",
  ctaSecondaryHref: "/pricing",
};
