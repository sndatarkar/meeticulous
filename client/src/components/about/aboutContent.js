// All About-page copy + data.
//
// Honesty rules for this file (the page is a trust page — keep it verifiable):
// - No customer counts, uptime/SLA numbers, brand logos or founding facts unless
//   they are real and confirmed. Unknowns stay OUT of the copy, not bracketed in it.
// - Commission is plan-dependent (subscription_plans.commission_percentage): the
//   free Starter plan takes a commission on paid bookings, Pro takes 0%. Never
//   claim "0% commission" unqualified, and never hardcode the % here.
// - Testimonials must come from real hosts — never from team members.

import { DEFINITION } from '../../utils/seo';

// Shared CTA destination — matches homepage ROUTE_START.
export const ROUTE_START = "/become-a-host";

export const hero = {
  title: "Nobody gets good at something",
  titleAccent: "so they can chase payments for it.",
  sub: `${DEFINITION} One page lists your services, takes the booking, asks for the fee and sends the reminder.`,
  ctaPrimary: "Create your booking page, free",
  ctaPrimaryHref: ROUTE_START,
  ctaGhost: "More about us",
  // In-page anchor on the story section right under the hero (ProblemSection).
  ctaGhostHref: "#our-story",
  // Right-hand hero art: the brand silhouette (local asset, transparent PNG).
  image: "/home/silhouette.png",
  imageAlt: "Silhouette of people against a colourful backdrop",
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
  // The founder's letter (approved 2026-12-24). Every fact in it comes from the founder's own
  // published story (/blog/introducing-free-ai-appointment-booking-app); change it only with them.
  letter: [
    "Watch someone who is very good at their job. They know exactly what to do until the session ends. Then they say “pay whenever you like”, and look at the floor.",
    "I've watched people I admire lose their evenings to what comes next: ten messages to settle one hour, the reminder nobody sent, the payment that came late or never came. I've lost evenings to it too.",
    "I once helped build something in this same corner of the world. In the end, we disagreed about who it was for. I thought it should be for the person doing the work. So I built that.",
    "Meeticulous does the awkward part. It finds the time, asks for the fee and sends the reminder. It has never once felt shy.",
    "We charge for this, and we print the price where you can read it.",
    "The name is “meet” and “meticulous”. The spelling is deliberate. We try to make everything else deliberate too.",
    "If we do this well, you'll forget we're here. We'd take that as a compliment.",
  ],
  signature: "Shubham, founder",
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
};

export const difference = {
  heading: "A calendar finds the time. We also ask for the fee.",
  sub: "Agreeing on a time is the easy part. Getting paid for it is the part we built.",
  items: [
    { title: "Services, not meetings", body: "Each service gets its own price, duration and description on your booking page — the way clients actually shop for your time." },
    { title: "Paid before the session", body: "Clients pay when they book, through Razorpay with UPI, cards or netbanking. No chasing after the call." },
    { title: "Reminders where clients read them", body: "Booking confirmations and reminders go out on WhatsApp as well as email, so fewer sessions are missed." },
    { title: "Clear GST on fees", body: "Meeticulous issues a GST invoice for its own platform fee; you invoice your own service." },
    { title: "Synced with Google Calendar", body: "Your availability stays in step with the calendar you already use, so you don't get double-booked." },
    { title: "Pricing, stated plainly", body: "Start free on Starter, which takes a small commission on paid bookings. On Pro, commission on appointments is 0%." },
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
  heading: "Three things we won't argue about.",
  sub: "A few ideas that shape every feature we build.",
  // Three columns, each paired with an illustration in BeliefGrid (art: time, clients, pricing — keep the order).
  items: [
    { art: "time", title: "Time should never be wasted.", body: "Every tap removed is a minute given back." },
    { art: "clients", title: "Your clients are yours.", body: "They book you directly, on your own page, under your name." },
    { art: "pricing", title: "Pricing should be honest.", body: "What we charge is on the pricing page — no surprises at payout." },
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
  sub: "A small team, building in India. Tap a photo to meet the person behind it.",
  members: [
    {
      name: "Shubham Datarkar",
      position: "Founding Engineer",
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
