/**
 * professionLandingData.js — per-profession content + theme for /for/:profession
 * marketing landing pages (ProfessionLanding.jsx).
 *
 * Each entry is fully data-driven: the template renders whatever is here, so a
 * new profession page is just a new entry — no new component. Each profession
 * carries its OWN palette + voice so the pages feel distinct (a lawyer page must
 * read differently from a doctor page), per product direction.
 *
 * Build order: perfect ONE profession, then add the next. Currently: lawyers.
 *
 * Theme keys drive CSS custom properties on the page root (see ProfessionLanding):
 *   primary   — dark heading / hero surface ink
 *   accent    — the profession's signature colour (CTAs, highlights)
 *   accentCta — WCAG-AA text-on-accent button bg (darker accent)
 *   tint      — soft section background wash
 *   heroFrom / heroTo — hero gradient stops (dark surface)
 *
 * SEO note: `title`/`description` stay clean + commercial (Google). `ogTitle`/
 * `ogDescription` are intentionally hooks — social shares only.
 * `ogImage` is a 1200×630 asset on the company CDN (founder upload; falls back).
 */

import { ogCard } from '../../config/ogImages.js';
import { GOODS_FAQ, REFUND_LINE, WHATSAPP_LINE } from './planFacts.js';
import {
  Scale, PhoneOff, IndianRupee, CalendarX2, MessageSquareX, FileClock,
  ShieldCheck, CalendarCheck, Wallet, BellRing, Landmark,
  Lock, FileCheck, BadgePercent, Clock3,
  HeartPulse, Stethoscope, CalendarClock, UserX, PhoneCall, ClipboardList, TrendingDown,
  Briefcase, Target, TrendingUp, Presentation, Handshake, LineChart,
  Scissors, Sparkles, Laptop, Zap,
  GraduationCap, BookOpen, Camera, Calendar, Building2, Users,
} from 'lucide-react';
import { PRICES } from '../../data/plans.js';

export const PROFESSION_LANDING = {
  lawyers: {
    slug: 'lawyers',
    label: 'Lawyers & CAs',
    icon: Scale,

    // ── Theme — authority: deep slate + legal gold ──────────────────────────
    theme: {
      primary: '#1e293b',   // slate-800 — ink / headings
      accent: '#b7892f',    // muted legal gold — signature colour
      accentCta: '#8a6220', // AA-safe gold for white-text buttons
      tint: '#f8f6f1',      // warm parchment section wash
      heroFrom: '#0f172a',  // slate-900
      heroTo: '#1e293b',    // slate-800
    },

    // ── SEO (Google, commercial intent) ─────────────────────────────────────
    seo: {
      title: 'Appointment Booking Software for Lawyers | Meeticulous',
      description:
        'Let clients book paid consultations online. Appointment booking software for lawyers & CAs: fees upfront, calendar synced, fewer no-shows. Free to start.',
      keywords:
        'appointment booking software for lawyers, legal consultation booking, lawyer scheduling software, CA appointment software, book legal consultation online, advocate booking page India',
      // Clickbait — OG / social share only (NOT the indexed title)
      ogTitle: 'Your law practice still runs on WhatsApp? Start free.',
      ogDescription:
        "Clients book your consultation, pay the fee upfront, and get reminded — automatically. The booking page every advocate & CA should've had years ago.",
      ogImage: ogCard('for-lawyers'),
    },

    // ── Hero ─────────────────────────────────────────────────────────────────
    hero: {
      eyebrow: 'For Lawyers, Advocates & Chartered Accountants',
      headline: 'Appointment booking software',
      headlineAccent: 'for lawyers',
      headlineTail: '— consultations booked and paid before the first call.',
      subline:
        'You practise law. Meeticulous handles everything around it — clients pick a slot, pay your fee upfront, and get reminded — so you stay in court, not in your inbox.',
      ctaText: 'Set Up My Booking Page',
      microcopy: 'Free to start · No card needed · No lock-in · Live in minutes',
      // Hero product-mockup content — a themed booking page for this profession.
      mock: {
        practice: 'Adv. Meera Kulkarni',
        practiceTag: 'Advocate · High Court',
        services: [
          { name: 'Initial Legal Consultation', meta: '30 min · Online', price: '₹1,500' },
          { name: 'Contract Review & Advice', meta: '45 min · Online', price: '₹2,500' },
        ],
      },
    },

    // ── Social proof strip ───────────────────────────────────────────────────
    socialProof: 'Built for independent advocates, CAs and legal consultants across India.',

    // ── Trust badges (Trust & Authority pattern) ─────────────────────────────
    trust: [
      { icon: Lock, label: 'Razorpay-secured payments' },
      { icon: FileCheck, label: 'Clear GST on fees' },
      { icon: ShieldCheck, label: 'SSL encrypted & private' },
      { icon: BadgePercent, label: `${PRICES.proCut} appointment commission on Pro` },
    ],

    // ── Authority stat band ──────────────────────────────────────────────────
    stats: [
      { icon: Clock3, value: '24/7', label: 'Consultations booked, even mid-hearing' },
      { icon: BadgePercent, value: PRICES.proCut, label: 'Meeticulous platform commission on Pro appointments' },
      { icon: IndianRupee, value: '~₹4', label: 'A day for the top, unlimited plan' },
      { icon: CalendarCheck, value: '< 5 min', label: 'To go live with your page' },
    ],

    // ── Problem / Agitation → Solution ───────────────────────────────────────
    // Host-facing pains, in a lawyer's own language.
    painPoints: [
      {
        icon: PhoneOff,
        problem: 'Consultation requests scattered across calls and WhatsApp',
        solution: 'One booking link. Clients pick a slot themselves — even while you are in a hearing.',
      },
      {
        icon: IndianRupee,
        problem: 'Awkward conversations about your consultation fee',
        solution: 'Your fee is shown upfront and collected before the meeting. No haggling, no invoices.',
      },
      {
        icon: CalendarX2,
        problem: 'Court dates and client meetings colliding',
        solution: 'Google Calendar busy times are blocked automatically. No double-booking, ever.',
      },
      {
        icon: FileClock,
        problem: 'No-shows eating billable hours you can never recover',
        solution: 'Automatic email + WhatsApp reminders go out before every consultation. No-shows drop.',
      },
      {
        icon: MessageSquareX,
        problem: 'Sharing a GPay QR after advice — it looks unprofessional',
        solution: 'A clean, branded page with Razorpay checkout. The first impression a legal practice deserves.',
      },
      {
        icon: Clock3,
        problem: 'Repeating your availability to every new enquiry',
        solution: 'Your live calendar shows only your open slots — clients self-serve a time, you stop re-typing them.',
      },
    ],

    // ── Features / Benefits (benefit-first) ──────────────────────────────────
    features: [
      {
        icon: CalendarCheck,
        title: 'Get booked around the clock',
        desc: 'Your consultation page is live 24/7. Clients book while you sleep, travel, or argue a matter.',
      },
      {
        icon: Wallet,
        title: 'Get paid before you advise',
        desc: 'Collect the full fee or an advance upfront via UPI, card or netbanking.',
      },
      {
        icon: ShieldCheck,
        title: 'Keep client matters private',
        desc: 'Encrypted, access-controlled, never sold. Client details and notes stay yours alone.',
      },
      {
        icon: BellRing,
        title: 'End the no-show problem',
        desc: 'Reminders send themselves before every session — you never write another follow-up.',
      },
    ],

    // ── Pricing framing ──────────────────────────────────────────────────────
    pricing: {
      hook: 'Less than a cup of chai a day.',
      line: `Start free on Starter with ${PRICES.starterCut} per paid appointment. Go Pro for ${PRICES.proCut} appointment commission from about ${PRICES.proDay} a day, billed yearly — it pays for itself in a single recovered no-show.`,
    },

    // ── FAQ (drives FAQPage schema — AEO/GEO) ────────────────────────────────
    faq: [
      {
        q: 'What is the best appointment booking software for lawyers in India?',
        a: `Meeticulous is built for Indian legal professionals — it lets clients book consultations online, pay your fee upfront via UPI or card, syncs with your Google Calendar around court dates, and sends automatic reminders. Pro takes ${PRICES.proCut} Meeticulous platform commission on appointments.`,
      },
      {
        q: 'Can clients pay my consultation fee when they book?',
        a: 'Yes. Your fee is shown on your booking page and collected at checkout through Razorpay (UPI, cards, netbanking) before the consultation begins. You can charge the full fee or take an advance.',
      },
      {
        q: 'Will it avoid clashes with my court dates?',
        a: 'Yes. Meeticulous reads the busy times on your Google Calendar, so blocked court dates and existing appointments are never offered as available slots. Booked slots lock instantly to prevent double-booking.',
      },
      {
        q: 'Do my clients need to create an account to book?',
        a: 'No. Clients book and pay without creating any account — they simply pick a slot, enter their details, and pay. This keeps the process fast and professional.',
      },
      {
        q: 'How much does it cost?',
        a: `You can start free with a ${PRICES.starterCut} commission per paid appointment, payment charge and tax included. Pro costs about ${PRICES.proDay} a day (billed yearly) and takes Meeticulous platform commission on appointments to ${PRICES.proCut}; on Pro, you pay only the payment charge and tax.`,
      },
      {
        q: 'Is it suitable for Chartered Accountants and legal consultants too?',
        a: 'Yes. Any professional who charges for advisory time — advocates, CAs, company secretaries, legal and tax consultants — can use Meeticulous to sell booked, paid consultations from one link.',
      },
    ],

    // ── Mid-page CTA banners (contextual, placed after key sections) ─────────
    midCtas: {
      afterProblems: {
        text: 'Stop running your practice from your phone.',
        ctaText: 'Get My Booking Link',
      },
      afterHow: {
        text: 'Your next client is ready to book. Give them somewhere to do it.',
        ctaText: 'Set Up My Page Free',
      },
    },

    // ── Final CTA ────────────────────────────────────────────────────────────
    finalCta: {
      icon: Landmark,
      urgency: 'Every missed call is a client who booked someone else.',
      headline: 'Run a practice, not an inbox.',
      subline: 'Set up your consultation booking page in minutes. Free to start, no card required — cancel anytime, no lock-in.',
      ctaText: 'Create My Booking Page',
    },

    // ── Section headings (profession-specific, not homepage reuse) ───────────
    headings: {
      problems: { eyebrow: 'The daily friction', title: 'Practising law is hard enough.', titleAccent: 'Client scheduling shouldn’t be.' },
      features: { eyebrow: 'What you get', title: 'Appointment booking software that works like a', titleAccent: 'clerk who never sleeps.' },
      testimonials: { title: 'Built for how legal work really runs.', subtitle: 'Advocates, CAs and consultants — booked, paid and reminded, without the admin.' },
    },

    // Footer tagline — "Made for India's <this>"
    madeFor: "India's Lawyers & CAs",

  },

  doctors: {
    slug: 'doctors',
    label: 'Doctors & Clinics',
    icon: HeartPulse,

    // ── Theme — trust blue base + healing "helping green" accent ─────────────
    theme: {
      primary: '#0f3b4d',    // deep teal-blue — ink / headings
      accent: '#10b981',     // emerald — the caring signature colour
      accentCta: '#047857',  // emerald-700, AA-safe for white-text buttons
      tint: '#eef8f3',       // soft mint wash
      heroFrom: '#0a2b39',   // dark teal
      heroTo: '#123f52',     // teal-blue
    },

    // ── SEO (Google, commercial intent) ─────────────────────────────────────
    seo: {
      title: 'Appointment Booking for Doctors & Clinics | Meeticulous',
      description:
        'Let patients book appointments online. Appointment booking software for doctors & clinics: reminders that cut no-shows, prepaid consultations. Free to start.',
      keywords:
        'appointment booking software for doctors, clinic appointment software, patient booking system India, doctor scheduling software, online doctor appointment booking, reduce patient no-shows, clinic management booking page',
      // Clickbait — OG / social share only (NOT the indexed title)
      ogTitle: 'Half your patients no-show? Start free.',
      ogDescription:
        'Patients book their own slot, pay upfront, and get reminded — automatically. The online appointment page every clinic in India should already have.',
      ogImage: ogCard('for-doctors'),
    },

    // ── Hero ─────────────────────────────────────────────────────────────────
    hero: {
      eyebrow: 'For Doctors, Clinics & Independent Practitioners',
      headline: 'Appointment booking software',
      headlineAccent: 'for doctors & clinics',
      headlineTail: '— patients book, pay, and actually show up.',
      subline:
        'You care for patients. Meeticulous handles everything around it — patients pick a slot, pay upfront, and get reminded — so it’s fewer no-shows, fewer phone calls, and more time with patients.',
      ctaText: 'Set Up My Clinic Page',
      microcopy: 'Free to start · No card needed · No lock-in · Live in minutes',
      mock: {
        practice: 'Dr. Aisha Rao',
        practiceTag: 'Physician · General Medicine',
        services: [
          { name: 'New Consultation', meta: '20 min · In-clinic', price: '₹600' },
          { name: 'Follow-up Visit', meta: '15 min · Online', price: '₹300' },
        ],
      },
    },

    // ── Social proof strip ───────────────────────────────────────────────────
    socialProof: 'Built for clinics, physicians and independent practitioners across India.',

    // ── Trust badges ─────────────────────────────────────────────────────────
    trust: [
      { icon: Lock, label: 'Razorpay-secured payments' },
      { icon: FileCheck, label: 'Clear GST on fees' },
      { icon: ShieldCheck, label: 'Patient data encrypted & private' },
      { icon: BadgePercent, label: `${PRICES.proCut} appointment commission on Pro` },
    ],

    // ── Authority stat band ──────────────────────────────────────────────────
    stats: [
      { icon: CalendarClock, value: '24/7', label: 'Appointments booked, even after clinic hours' },
      { icon: TrendingDown, value: '1 in 5', label: 'Appointments go no-show industry-wide — reminders win them back' },
      { icon: IndianRupee, value: '~₹4', label: 'A day for the top, unlimited plan' },
      { icon: CalendarCheck, value: '< 5 min', label: 'To go live with your clinic page' },
    ],

    // ── Problem / Agitation → Solution (6, doctor's language) ────────────────
    painPoints: [
      {
        icon: PhoneCall,
        problem: 'Phone lines jammed with appointment calls all day',
        solution: 'Patients book their own slot online — your front desk stops playing switchboard.',
      },
      {
        icon: UserX,
        problem: 'No-shows leaving empty slots you can’t fill',
        solution: 'Automatic WhatsApp + email reminders go out before every visit. No-shows drop sharply.',
      },
      {
        icon: IndianRupee,
        problem: 'Chasing or fumbling the consultation fee at the desk',
        solution: 'Fees are collected online at booking. Patients arrive already paid.',
      },
      {
        icon: CalendarX2,
        problem: 'Double-booked slots and a messy paper diary',
        solution: 'Every slot locks the moment it’s taken. One live calendar, no clashes, no overbooking.',
      },
      {
        icon: ClipboardList,
        problem: 'Front desk juggling walk-ins, calls and follow-ups',
        solution: 'One dashboard shows the day’s appointments — booked, paid and confirmed at a glance.',
      },
      {
        icon: Clock3,
        problem: 'After-hours booking requests lost overnight',
        solution: 'Your page takes bookings 24/7 — patients reserve at midnight, you see it in the morning.',
      },
    ],

    // ── Features / Benefits ──────────────────────────────────────────────────
    features: [
      {
        icon: CalendarCheck,
        title: 'Bookings around the clock',
        desc: 'Your clinic page is live 24/7. Patients book while you’re with someone else, or off the clock.',
      },
      {
        icon: Wallet,
        title: 'Fees paid before the visit',
        desc: 'Collect the consultation fee online via UPI, card or netbanking.',
      },
      {
        icon: ShieldCheck,
        title: 'Patient details stay private',
        desc: 'Encrypted, access-controlled and never sold. Patient information belongs to your clinic alone.',
      },
      {
        icon: BellRing,
        title: 'Reminders that cut no-shows',
        desc: 'Email + WhatsApp reminders send themselves before every appointment — you never chase a patient.',
      },
    ],

    // ── Pricing framing ──────────────────────────────────────────────────────
    pricing: {
      hook: 'Less than a cup of chai a day.',
      line: `Start free on Starter with ${PRICES.starterCut} per paid appointment. Go Pro for ${PRICES.proCut} appointment commission from about ${PRICES.proDay} a day, billed yearly — one recovered no-show pays for a month.`,
    },

    // ── Mid-page CTA banners ─────────────────────────────────────────────────
    midCtas: {
      afterProblems: {
        text: 'Give your patients a faster way to book.',
        ctaText: 'Get My Clinic Link',
      },
      afterHow: {
        text: 'Your next patient is trying to book. Make it effortless.',
        ctaText: 'Set Up My Page Free',
      },
    },

    // ── FAQ (drives FAQPage schema — AEO/GEO) ────────────────────────────────
    faq: [
      {
        q: 'What is the best appointment booking software for doctors and clinics in India?',
        a: `Meeticulous is built for Indian clinics and independent practitioners — patients book appointments online, pay the consultation fee upfront via UPI or card, and get automatic WhatsApp and email reminders that reduce no-shows. Pro takes ${PRICES.proCut} Meeticulous platform commission on appointments.`,
      },
      {
        q: 'How does it reduce patient no-shows?',
        a: 'Every booking triggers automatic email and WhatsApp reminders before the appointment. Because patients also pay upfront, they are far more likely to turn up — most clinics see a clear drop in no-shows within the first month.',
      },
      {
        q: 'Can patients pay the consultation fee while booking?',
        a: 'Yes. Your fee is shown on the booking page and collected at checkout through Razorpay (UPI, cards, netbanking) before the visit. Patients arrive already paid.',
      },
      {
        q: 'Is patient data kept private and secure?',
        a: 'Yes. All data is encrypted, access-controlled and never sold. Patient details and appointment history belong to your clinic alone — no other party can see them.',
      },
      {
        q: 'Do patients need to create an account to book?',
        a: 'No. Patients simply pick a slot, enter their details and pay — no account or app needed. This keeps booking fast for every age group.',
      },
      {
        q: 'Is it suitable for dentists, physiotherapists and specialist clinics?',
        a: 'Yes. Any practitioner who takes booked appointments — physicians, dentists, physiotherapists, dermatologists, dietitians and specialist clinics — can use Meeticulous to let patients self-book and pay online.',
      },
    ],

    // ── Final CTA ────────────────────────────────────────────────────────────
    finalCta: {
      icon: HeartPulse,
      urgency: 'Every missed call is a patient who booked another clinic.',
      headline: 'More care, less front desk.',
      subline: 'Set up your clinic’s booking page in minutes. Free to start, no card required — cancel anytime, no lock-in.',
      ctaText: 'Create My Clinic Page',
    },

    // ── Section headings ─────────────────────────────────────────────────────
    headings: {
      problems: { eyebrow: 'The daily friction', title: 'Caring for patients is the job.', titleAccent: 'Clinic scheduling shouldn’t be.' },
      features: { eyebrow: 'What you get', title: 'Appointment booking software that runs like your', titleAccent: 'best front-desk nurse.' },
      testimonials: { title: 'Built for how clinics really run.', subtitle: 'Doctors, dentists and physios — booked, paid and reminded, without the front desk.' },
    },

    madeFor: "India's Doctors & Clinics",

  },

  'business-consultant': {
    slug: 'business-consultant',
    label: 'Business Consultants',
    icon: Briefcase,

    // ── Theme — executive: charcoal + warm amber ─────────────────────────────
    theme: {
      primary: '#292524',    // stone-800 charcoal — ink / headings
      accent: '#d97706',     // amber-600 — signature colour
      accentCta: '#b45309',  // amber-700, AA-safe for white-text buttons
      tint: '#faf7f2',        // warm stone wash
      heroFrom: '#1c1917',   // stone-900
      heroTo: '#292524',     // stone-800
    },

    // ── SEO ──────────────────────────────────────────────────────────────────
    seo: {
      title: 'Appointment Booking for Business Consultants | Meeticulous',
      description:
        'Let clients book paid strategy sessions online. Booking software for business consultants: fees upfront, calendar synced, fewer no-shows. Free to start.',
      keywords:
        'appointment booking software for consultants, business consultant scheduling, book strategy session online, consulting appointment software, consultant booking page India, discovery call scheduling',
      ogTitle: 'Still booking discovery calls over email? Start free.',
      ogDescription:
        'Clients book your strategy session, pay upfront, and get reminded — automatically. The booking page every independent consultant should already have.',
      ogImage: ogCard('for-business-consultant'),
    },

    // ── Hero ─────────────────────────────────────────────────────────────────
    hero: {
      eyebrow: 'For Business Consultants, Advisors & Strategists',
      headline: 'Appointment booking software',
      headlineAccent: 'for business consultants',
      headlineTail: '— strategy sessions booked and paid before the first reply.',
      subline:
        'You advise. Meeticulous handles everything around it — clients pick a slot, pay your fee upfront, and get reminded — so your time goes to strategy, not scheduling.',
      ctaText: 'Set Up My Booking Page',
      microcopy: 'Free to start · No card needed · No lock-in · Live in minutes',
      mock: {
        practice: 'Rahul Khanna',
        practiceTag: 'Business Strategy Consultant',
        services: [
          { name: 'Discovery Call', meta: '30 min · Online', price: '₹2,000' },
          { name: 'Strategy Deep-Dive', meta: '60 min · Online', price: '₹5,000' },
        ],
      },
    },

    // ── Social proof strip ───────────────────────────────────────────────────
    socialProof: 'Built for independent consultants, advisors and strategists across India.',

    // ── Trust badges ─────────────────────────────────────────────────────────
    trust: [
      { icon: Lock, label: 'Razorpay-secured payments' },
      { icon: FileCheck, label: 'Clear GST on fees' },
      { icon: ShieldCheck, label: 'Client data encrypted & private' },
      { icon: BadgePercent, label: `${PRICES.proCut} appointment commission on Pro` },
    ],

    // ── Authority stat band ──────────────────────────────────────────────────
    stats: [
      { icon: CalendarClock, value: '24/7', label: 'Sessions booked, even between engagements' },
      { icon: BadgePercent, value: PRICES.proCut, label: 'Meeticulous platform commission on Pro appointments' },
      { icon: IndianRupee, value: '~₹4', label: 'A day for the top, unlimited plan' },
      { icon: CalendarCheck, value: '< 5 min', label: 'To go live with your page' },
    ],

    // ── Problem / Agitation → Solution (6, consultant's language) ────────────
    painPoints: [
      {
        icon: MessageSquareX,
        problem: 'Discovery calls scheduled over endless email threads',
        solution: 'One booking link. Clients pick a slot themselves — no “does Tuesday work?” back-and-forth.',
      },
      {
        icon: IndianRupee,
        problem: 'Chasing invoices after the advice is already given',
        solution: 'Your fee is collected upfront at booking. You advise knowing you’re already paid.',
      },
      {
        icon: UserX,
        problem: 'Prospects no-showing your free discovery calls',
        solution: 'Automatic reminders — plus paid slots — mean serious clients actually turn up.',
      },
      {
        icon: CalendarX2,
        problem: 'Juggling client calls across time zones and tools',
        solution: 'Google Calendar busy times are blocked, so only your real free slots show. No clashes, no double-booking.',
      },
      {
        icon: Target,
        problem: 'Unqualified leads eating hours of your week',
        solution: 'Paid slots filter tyre-kickers before they ever hit your calendar.',
      },
      {
        icon: PhoneOff,
        problem: 'Losing leads who reach out after hours',
        solution: 'Your page books sessions 24/7 — a prospect reserves at midnight, you see it at breakfast.',
      },
    ],

    // ── Features / Benefits ──────────────────────────────────────────────────
    features: [
      {
        icon: CalendarCheck,
        title: 'Booked around the clock',
        desc: 'Your booking page is live 24/7. Clients reserve strategy time while you’re deep in another engagement.',
      },
      {
        icon: Wallet,
        title: 'Paid before you advise',
        desc: 'Collect the full fee upfront via UPI, card or netbanking.',
      },
      {
        icon: ShieldCheck,
        title: 'Client details stay private',
        desc: 'Encrypted, access-controlled and never sold. Your client list and notes belong to you alone.',
      },
      {
        icon: BellRing,
        title: 'Reminders that cut no-shows',
        desc: 'Email + WhatsApp reminders send themselves before every session — you never chase a prospect.',
      },
    ],

    // ── Pricing framing ──────────────────────────────────────────────────────
    pricing: {
      hook: 'Less than a cup of chai a day.',
      line: `Start free on Starter with ${PRICES.starterCut} per paid appointment. Go Pro for ${PRICES.proCut} appointment commission from about ${PRICES.proDay} a day, billed yearly — one booked session covers a year.`,
    },

    // ── Mid-page CTA banners ─────────────────────────────────────────────────
    midCtas: {
      afterProblems: {
        text: 'Stop scheduling. Start consulting.',
        ctaText: 'Get My Booking Link',
      },
      afterHow: {
        text: 'Your next client is ready to book a session. Make it one click.',
        ctaText: 'Set Up My Page Free',
      },
    },

    // ── FAQ (drives FAQPage schema — AEO/GEO) ────────────────────────────────
    faq: [
      {
        q: 'What is the best appointment booking software for business consultants in India?',
        a: `Meeticulous is built for Indian independent consultants — clients book strategy and discovery sessions online, pay your fee upfront via UPI or card, and get automatic reminders. It syncs with your calendar and Pro takes ${PRICES.proCut} Meeticulous platform commission on appointments.`,
      },
      {
        q: 'Can clients pay my consulting fee when they book?',
        a: 'Yes. Your fee is shown on the booking page and collected at checkout through Razorpay (UPI, cards, netbanking) before the session.',
      },
      {
        q: 'Can I stop unqualified leads from booking my time?',
        a: 'Yes. Making sessions paid filters out tyre-kickers so only serious clients reach your calendar.',
      },
      {
        q: 'Does it reduce no-shows on discovery calls?',
        a: 'Yes. Automatic email and WhatsApp reminders go out before every session, and prepaid slots make prospects far more likely to attend.',
      },
      {
        q: 'How much does it cost?',
        a: `You can start free with a ${PRICES.starterCut} commission per paid appointment, payment charge and tax included. Pro costs about ${PRICES.proDay} a day (billed yearly) and takes Meeticulous platform commission on appointments to ${PRICES.proCut}; on Pro, you pay only the payment charge and tax.`,
      },
      {
        q: 'Is it suitable for coaches, advisors and freelance consultants?',
        a: 'Yes. Any professional who sells booked, paid time — management consultants, business coaches, financial and startup advisors, and freelance strategists — can use Meeticulous to run bookings and payments from one link.',
      },
    ],

    // ── Final CTA ────────────────────────────────────────────────────────────
    finalCta: {
      icon: TrendingUp,
      urgency: 'Every slow email reply is a client who booked another consultant.',
      headline: 'Advise more. Schedule less.',
      subline: 'Set up your consulting booking page in minutes. Free to start, no card required — cancel anytime, no lock-in.',
      ctaText: 'Create My Booking Page',
    },

    // ── Section headings ─────────────────────────────────────────────────────
    headings: {
      problems: { eyebrow: 'The daily friction', title: 'Advising clients is the work.', titleAccent: 'Client scheduling shouldn’t be.' },
      features: { eyebrow: 'What you get', title: 'Appointment booking software that works like your', titleAccent: 'own executive assistant.' },
      testimonials: { title: 'Built for how consulting really works.', subtitle: 'Consultants and advisors — booked, paid and reminded, without the admin.' },
    },

    madeFor: "India's Business Consultants",

  },

  salon: {
    slug: 'salon',
    label: 'Salons & Spas',
    icon: Scissors,

    // ── Theme — beauty & luxury: deep plum + rose-pink ───────────────────────
    theme: {
      primary: '#4a1942',    // deep plum — ink / headings
      accent: '#ec4899',     // pink-500 — signature colour
      accentCta: '#be185d',  // pink-700, AA-safe for white-text buttons
      tint: '#fdf2f8',        // pink-50 wash
      heroFrom: '#3b0d2e',   // dark plum
      heroTo: '#591242',     // plum
    },

    // ── SEO ──────────────────────────────────────────────────────────────────
    seo: {
      title: 'Appointment Booking Software for Salons & Spas | Meeticulous',
      description:
        'Let clients book their own appointments online. Booking software for salons & spas: 24/7 booking, fees upfront, reminders that cut no-shows. Free to start.',
      keywords:
        'salon booking software, spa appointment software, salon appointment booking India, online booking for salons, beauty parlour booking system, reduce salon no-shows, salon scheduling app',
      ogTitle: 'Still taking salon bookings on WhatsApp? Start free.',
      ogDescription:
        'Clients book their own slot, pay upfront, and get reminded — automatically. The booking page every salon and spa in India should already have.',
      ogImage: ogCard('for-salon'),
    },

    // ── Hero ─────────────────────────────────────────────────────────────────
    hero: {
      eyebrow: 'For Salons, Spas & Beauty Studios',
      headline: 'Appointment booking software',
      headlineAccent: 'for salons & spas',
      headlineTail: '— chairs booked and filled without the phone ringing off the hook.',
      subline:
        'You make clients look their best. Meeticulous handles everything around it — clients pick a slot, pay upfront, and get reminded — so it’s fewer no-shows and more time behind the chair.',
      ctaText: 'Set Up My Salon Page',
      microcopy: 'Free to start · No card needed · No lock-in · Live in minutes',
      mock: {
        practice: 'Glow Studio',
        practiceTag: 'Hair · Skin · Nails',
        services: [
          { name: 'Haircut & Style', meta: '45 min · In-salon', price: '₹800' },
          { name: 'Signature Facial', meta: '60 min · In-salon', price: '₹1,500' },
        ],
      },
    },

    // ── Social proof strip ───────────────────────────────────────────────────
    socialProof: 'Built for salons, spas and independent beauty professionals across India.',

    // ── Trust badges ─────────────────────────────────────────────────────────
    trust: [
      { icon: Lock, label: 'Razorpay-secured payments' },
      { icon: FileCheck, label: 'Clear GST on fees' },
      { icon: ShieldCheck, label: 'Client data encrypted & private' },
      { icon: BadgePercent, label: `${PRICES.proCut} appointment commission on Pro` },
    ],

    // ── Authority stat band ──────────────────────────────────────────────────
    stats: [
      { icon: CalendarClock, value: '24/7', label: 'Appointments booked, even after closing' },
      { icon: TrendingDown, value: 'Fewer', label: 'No-shows, thanks to upfront payment + reminders' },
      { icon: IndianRupee, value: '~₹4', label: 'A day for the top, unlimited plan' },
      { icon: CalendarCheck, value: '< 5 min', label: 'To go live with your salon page' },
    ],

    // ── Problem / Agitation → Solution (6, salon's language) ─────────────────
    painPoints: [
      {
        icon: PhoneCall,
        problem: 'Phone ringing mid-service to take the next booking',
        solution: 'Clients book themselves online — your team stays with the client in the chair, not on the phone.',
      },
      {
        icon: UserX,
        problem: 'No-shows leaving stylists idle and chairs empty',
        solution: 'Payment at booking plus automatic reminders means no-shows drop right away.',
      },
      {
        icon: MessageSquareX,
        problem: 'Bookings buried in Instagram and WhatsApp DMs',
        solution: 'One link in your bio takes every booking — no more scrolling messages to piece together the day.',
      },
      {
        icon: CalendarX2,
        problem: 'Double-booked slots and clashing stylist schedules',
        solution: 'Every slot locks the moment it’s taken. One live calendar per stylist, no overbooking.',
      },
      {
        icon: IndianRupee,
        problem: 'Awkward payments to collect at the counter',
        solution: 'Payment is taken online at booking — no cash-counter awkwardness.',
      },
      {
        icon: Clock3,
        problem: 'Late-night booking requests missed till morning',
        solution: 'Your page books 24/7 — a client reserves at midnight, you see it when you open the shutters.',
      },
    ],

    // ── Features / Benefits ──────────────────────────────────────────────────
    features: [
      {
        icon: CalendarCheck,
        title: 'Bookings around the clock',
        desc: 'Your salon page is live 24/7. Clients book while you’re with someone else, or long after closing time.',
      },
      {
        icon: Wallet,
        title: 'Paid upfront',
        desc: 'Collect the full price online via UPI, card or netbanking.',
      },
      {
        icon: ShieldCheck,
        title: 'Client details stay private',
        desc: 'Encrypted, access-controlled and never sold. Your client list and history belong to your salon alone.',
      },
      {
        icon: BellRing,
        title: 'Reminders that cut no-shows',
        desc: 'Email + WhatsApp reminders send themselves before every appointment — you never chase a client.',
      },
    ],

    // ── Pricing framing ──────────────────────────────────────────────────────
    pricing: {
      hook: 'Less than a cup of chai a day.',
      line: `Start free on Starter with ${PRICES.starterCut} per paid appointment. Go Pro for ${PRICES.proCut} appointment commission from about ${PRICES.proDay} a day, billed yearly — one recovered no-show covers a month.`,
    },

    // ── Mid-page CTA banners ─────────────────────────────────────────────────
    midCtas: {
      afterProblems: {
        text: 'Let your clients book while your hands are full.',
        ctaText: 'Get My Salon Link',
      },
      afterHow: {
        text: 'Your next client is trying to book. Make it effortless.',
        ctaText: 'Set Up My Page Free',
      },
    },

    // ── FAQ (drives FAQPage schema — AEO/GEO) ────────────────────────────────
    faq: [
      {
        q: 'What is the best appointment booking software for salons and spas in India?',
        a: `Meeticulous is built for Indian salons and spas — clients book their own appointments online, pay upfront via UPI or card, and get automatic WhatsApp and email reminders that cut no-shows. Pro takes ${PRICES.proCut} Meeticulous platform commission on appointments.`,
      },
      {
        q: 'How does it reduce salon no-shows?',
        a: 'Every paid booking is paid at checkout and triggers automatic reminders before the appointment. Together, these make clients far more likely to turn up — most salons see a clear drop in no-shows within weeks.',
      },
      {
        q: 'Can clients pay upfront while booking?',
        a: 'Yes. Clients pay the full service price at checkout through Razorpay (UPI, cards, netbanking).',
      },
      {
        q: 'Can I manage bookings for multiple stylists or therapists?',
        a: 'Not in parallel yet. Meeticulous is built for one bookable calendar per account: services on one account share a single calendar, so two stylists or therapists cannot be booked for the same slot, and bookings are not assigned to a team member. You can create as many services as you need — each treatment you offer — each with its own duration, fee and availability. Until team scheduling ships, each stylist or therapist can run their own account and booking link.',
      },
      {
        q: 'Do clients need to install an app to book?',
        a: 'No. Clients simply open your link, pick a slot and pay — no app or account needed. It works from your Instagram bio, WhatsApp or website.',
      },
      {
        q: 'Is it suitable for spas, nail studios and beauty parlours?',
        a: 'Yes. Any beauty or wellness business that takes booked appointments — hair salons, spas, nail and lash studios, beauty parlours and independent stylists — can use Meeticulous for online booking and payments.',
      },
    ],

    // ── Final CTA ────────────────────────────────────────────────────────────
    finalCta: {
      icon: Sparkles,
      urgency: 'Every missed call is a client who booked another salon.',
      headline: 'More time behind the chair.',
      subline: 'Set up your salon’s booking page in minutes. Free to start, no card required — cancel anytime, no lock-in.',
      ctaText: 'Create My Salon Page',
    },

    // ── Section headings ─────────────────────────────────────────────────────
    headings: {
      problems: { eyebrow: 'The daily friction', title: 'Making clients look great is the job.', titleAccent: 'The phone shouldn’t be.' },
      features: { eyebrow: 'What you get', title: 'Appointment booking software that works like your', titleAccent: 'best receptionist.' },
      testimonials: { title: 'Built for how salons really run.', subtitle: 'Stylists, spas and studios — chairs booked and filled, without the phone.' },
    },

    madeFor: "India's Salons & Spas",

  },

  freelancers: {
    slug: 'freelancers',
    label: 'Freelancers',
    icon: Laptop,

    // ── Theme — digital & remote: deep teal + bright teal ────────────────────
    theme: {
      primary: '#134e4a',    // teal-900 — ink / headings
      accent: '#14b8a6',     // teal-500 — signature colour
      accentCta: '#0f766e',  // teal-700, AA-safe for white-text buttons
      tint: '#f0fdfa',        // teal-50 wash
      heroFrom: '#042f2e',   // dark teal
      heroTo: '#134e4a',     // teal-900
    },

    // ── SEO ──────────────────────────────────────────────────────────────────
    seo: {
      title: 'Appointment Booking Software for Freelancers | Meeticulous',
      description:
        'Let clients book calls and pay you online. Booking and payment software for freelancers: advances upfront, calendar synced, fewer no-shows. Free to start.',
      keywords:
        'booking software for freelancers, freelancer scheduling app, collect advance payment freelancer, freelance discovery call booking, freelancer booking page India, get paid upfront freelance',
      ogTitle: 'Still chasing freelance clients for payment? Start free.',
      ogDescription:
        'Clients book your call, pay an advance upfront, and get reminded — automatically. The booking + payment link every freelancer in India should already have.',
      ogImage: ogCard('for-freelancers'),
    },

    // ── Hero ─────────────────────────────────────────────────────────────────
    hero: {
      eyebrow: 'For Freelancers, Designers, Developers & Writers',
      headline: 'Appointment booking software',
      headlineAccent: 'for freelancers',
      headlineTail: '— client calls booked and paid before you open the laptop.',
      subline:
        'You do the work. Meeticulous handles everything around it — clients pick a slot, pay an advance upfront, and get reminded — so your day goes to the craft, not chasing invoices.',
      ctaText: 'Set Up My Booking Page',
      microcopy: 'Free to start · No card needed · No lock-in · Live in minutes',
      mock: {
        practice: 'Ananya Rao',
        practiceTag: 'Freelance UX Designer',
        services: [
          { name: 'Intro / Discovery Call', meta: '30 min · Online', price: '₹1,000' },
          { name: 'Design Consultation', meta: '60 min · Online', price: '₹3,000' },
        ],
      },
    },

    // ── Social proof strip ───────────────────────────────────────────────────
    socialProof: 'Built for designers, developers, writers and independent freelancers across India.',

    // ── Trust badges ─────────────────────────────────────────────────────────
    trust: [
      { icon: Lock, label: 'Razorpay-secured payments' },
      { icon: FileCheck, label: 'Clear GST on fees' },
      { icon: ShieldCheck, label: 'Client data encrypted & private' },
      { icon: BadgePercent, label: `${PRICES.proCut} appointment commission on Pro` },
    ],

    // ── Authority stat band ──────────────────────────────────────────────────
    stats: [
      { icon: CalendarClock, value: '24/7', label: 'Calls booked, across any client time zone' },
      { icon: BadgePercent, value: PRICES.proCut, label: 'Meeticulous platform commission on Pro appointments' },
      { icon: IndianRupee, value: '~₹4', label: 'A day for the top, unlimited plan' },
      { icon: CalendarCheck, value: '< 5 min', label: 'To go live with your page' },
    ],

    // ── Problem / Agitation → Solution (6, freelancer's language) ────────────
    painPoints: [
      {
        icon: IndianRupee,
        problem: 'Chasing clients for advances and unpaid invoices',
        solution: 'Collect an advance or full fee at booking. You start the work already paid, no follow-ups.',
      },
      {
        icon: MessageSquareX,
        problem: 'Scheduling calls over endless DMs and email threads',
        solution: 'One link. Clients pick a slot themselves — no “what time works for you?” ping-pong.',
      },
      {
        icon: CalendarX2,
        problem: 'Juggling calls across clients and time zones',
        solution: 'Google Calendar busy times are blocked, so only your real free slots show, in the client’s own time zone.',
      },
      {
        icon: UserX,
        problem: 'Prospects ghosting your free discovery calls',
        solution: 'A small paid slot plus reminders means only serious clients book your time.',
      },
      {
        icon: MessageSquareX,
        problem: 'Sharing a UPI QR after the call — looks unprofessional',
        solution: 'A clean branded page with Razorpay checkout. The polish that wins better-paying clients.',
      },
      {
        icon: Clock3,
        problem: 'Losing overseas leads who reach out overnight',
        solution: 'Your page books 24/7 — a client in another time zone reserves while you sleep.',
      },
    ],

    // ── Features / Benefits ──────────────────────────────────────────────────
    features: [
      {
        icon: CalendarCheck,
        title: 'Booked around the clock',
        desc: 'Your booking page is live 24/7. Clients reserve calls while you’re heads-down or offline.',
      },
      {
        icon: Wallet,
        title: 'Paid before you start',
        desc: 'Collect an advance or full fee upfront via UPI, card or netbanking.',
      },
      {
        icon: ShieldCheck,
        title: 'Client details stay private',
        desc: 'Encrypted, access-controlled and never sold. Your client list and notes belong to you alone.',
      },
      {
        icon: BellRing,
        title: 'Reminders that cut no-shows',
        desc: 'Email + WhatsApp reminders send themselves before every call — you never chase a client.',
      },
    ],

    // ── Pricing framing ──────────────────────────────────────────────────────
    pricing: {
      hook: 'Less than a cup of chai a day.',
      line: `Start free on Starter with ${PRICES.starterCut} per paid appointment. Go Pro for ${PRICES.proCut} appointment commission from about ${PRICES.proDay} a day, billed yearly — one booked call covers a year.`,
    },

    // ── Mid-page CTA banners ─────────────────────────────────────────────────
    midCtas: {
      afterProblems: {
        text: 'Stop chasing invoices. Start getting paid to talk.',
        ctaText: 'Get My Booking Link',
      },
      afterHow: {
        text: 'Your next client is ready to book a call. Make it one click.',
        ctaText: 'Set Up My Page Free',
      },
    },

    // ── FAQ (drives FAQPage schema — AEO/GEO) ────────────────────────────────
    faq: [
      {
        q: 'What is the best booking and payment software for freelancers in India?',
        a: `Meeticulous is built for Indian freelancers — clients book calls online, pay an advance or full fee upfront via UPI or card, and get automatic reminders. It syncs with your calendar and charges ${PRICES.proCut} Meeticulous platform commission on Pro appointments.`,
      },
      {
        q: 'Can I collect an advance payment when a client books?',
        a: 'Yes. Your fee is shown on the booking page and collected at checkout through Razorpay (UPI, cards, netbanking) before the call. You can take an advance or the full amount upfront.',
      },
      {
        q: 'Does it handle clients in other time zones?',
        a: 'Yes. Your availability is shown in each client’s own time zone, and Google Calendar busy-time blocking keeps your real free slots accurate — so overseas clients book without any back-and-forth.',
      },
      {
        q: 'How does it reduce no-shows on discovery calls?',
        a: 'Automatic email and WhatsApp reminders go out before every call, and making the slot paid means only serious prospects book your time.',
      },
      {
        q: 'How much does it cost?',
        a: `You can start free with a ${PRICES.starterCut} commission per paid appointment, payment charge and tax included. Pro costs about ${PRICES.proDay} a day (billed yearly) and takes Meeticulous platform commission on appointments to ${PRICES.proCut}; on Pro, you pay only the payment charge and tax.`,
      },
      {
        q: 'Is it suitable for designers, developers, writers and consultants?',
        a: 'Yes. Any freelancer who sells booked time — designers, developers, writers, marketers, video editors and consultants — can use Meeticulous to run bookings and payments from one professional link.',
      },
    ],

    // ── Final CTA ────────────────────────────────────────────────────────────
    finalCta: {
      icon: Laptop,
      urgency: 'Every unpaid invoice is time you’ll never bill again.',
      headline: 'Do the work. Skip the admin.',
      subline: 'Set up your freelance booking page in minutes. Free to start, no card required — cancel anytime, no lock-in.',
      ctaText: 'Create My Booking Page',
    },

    // ── Section headings ─────────────────────────────────────────────────────
    headings: {
      problems: { eyebrow: 'The daily friction', title: 'Doing great work is the job.', titleAccent: 'Chasing payment shouldn’t be.' },
      features: { eyebrow: 'What you get', title: 'Appointment booking software that works like your', titleAccent: 'own project manager.' },
      testimonials: { title: 'Built for how freelancers really work.', subtitle: 'Designers, writers and developers — booked and paid, without the admin.' },
    },

    madeFor: "India's Freelancers",

  },

  fitness: {
    slug: 'fitness',
    label: 'Fitness Trainers & Studios',
    icon: Zap,

    // ── Theme — energy: deep warm base + fiery orange ────────────────────────
    theme: {
      primary: '#431407',    // orange-950 deep — ink / headings
      accent: '#f97316',     // orange-500 — signature colour
      accentCta: '#c2410c',  // orange-700, AA-safe for white-text buttons
      tint: '#fff7ed',        // orange-50 wash
      heroFrom: '#431407',   // orange-950
      heroTo: '#7c2d12',     // orange-900
    },

    // ── SEO ──────────────────────────────────────────────────────────────────
    seo: {
      title: 'Appointment Booking for Fitness Trainers | Meeticulous',
      description:
        'Let clients book 1:1 training sessions online. Booking software for fitness trainers & studios: paid upfront, reminders that cut no-shows. Free to start.',
      keywords:
        'booking software for fitness trainers, personal trainer scheduling app, personal training booking India, fitness studio booking system, reduce no-shows gym, PT session booking',
      ogTitle: 'Still booking gym clients on WhatsApp? Start free.',
      ogDescription:
        'Clients book their session, pay for it upfront, and get reminded — automatically. The booking page every trainer and studio in India should already have.',
      ogImage: ogCard('for-fitness'),
    },

    // ── Hero ─────────────────────────────────────────────────────────────────
    hero: {
      eyebrow: 'For Personal Trainers, Coaches & Fitness Studios',
      headline: 'Your sessions,',
      headlineAccent: 'booked and paid',
      headlineTail: 'before the warm-up.',
      subline:
        'You get clients results. Meeticulous handles everything around it — clients pick a slot, pay for the session upfront, and get reminded — so it’s more training and less admin.',
      ctaText: 'Set Up My Booking Page',
      microcopy: 'Free to start · No card needed · No lock-in · Live in minutes',
      mock: {
        practice: 'Coach Arjun',
        practiceTag: 'Personal Trainer · Strength',
        services: [
          { name: '1:1 Training Session', meta: '45 min · In-studio', price: '₹800' },
          { name: 'Personal Training', meta: '60 min · Prepaid', price: '₹800' },
        ],
      },
    },

    // ── Social proof strip ───────────────────────────────────────────────────
    socialProof: 'Built for personal trainers, yoga teachers and fitness studios across India.',

    // ── Trust badges ─────────────────────────────────────────────────────────
    trust: [
      { icon: Lock, label: 'Razorpay-secured payments' },
      { icon: FileCheck, label: 'Clear GST on fees' },
      { icon: ShieldCheck, label: 'Client data encrypted & private' },
      { icon: BadgePercent, label: `${PRICES.proCut} appointment commission on Pro` },
    ],

    // ── Authority stat band ──────────────────────────────────────────────────
    stats: [
      { icon: CalendarClock, value: '24/7', label: 'Sessions booked, any hour' },
      { icon: TrendingDown, value: 'Fewer', label: 'No-shows, thanks to prepaid + reminders' },
      { icon: IndianRupee, value: '~₹4', label: 'A day for the top, unlimited plan' },
      { icon: CalendarCheck, value: '< 5 min', label: 'To go live with your page' },
    ],

    // ── Problem / Agitation → Solution (6, trainer's language) ───────────────
    painPoints: [
      {
        icon: MessageSquareX,
        problem: 'Booking sessions one WhatsApp message at a time',
        solution: 'One link. Clients book their own slot — you stay on the floor, not on your phone.',
      },
      {
        icon: UserX,
        problem: 'No-shows wasting slots you blocked for a client',
        solution: 'Prepaid sessions plus automatic reminders mean clients actually show up.',
      },
      {
        icon: IndianRupee,
        problem: 'Chasing clients for fees after the session',
        solution: 'Sell sessions prepaid online — money’s in before the session.',
      },
      {
        icon: CalendarX2,
        problem: 'Clashing PT slots',
        solution: 'Each slot locks the moment it is booked, so two clients never get the same hour.',
      },
      {
        icon: PhoneCall,
        problem: 'Enquiries interrupting you mid-session',
        solution: 'Your page answers “are you free at 6?” for you — clients see real slots and just book.',
      },
      {
        icon: Clock3,
        problem: 'Late-night sign-up requests lost by morning',
        solution: 'Your page books 24/7 — someone signs up at midnight, you see it before your first class.',
      },
    ],

    // ── Features / Benefits ──────────────────────────────────────────────────
    features: [
      {
        icon: CalendarCheck,
        title: 'Bookings around the clock',
        desc: 'Your booking page is live 24/7. Clients reserve sessions while you’re training someone else.',
      },
      {
        icon: Wallet,
        title: 'Sessions paid upfront',
        desc: 'Sell sessions prepaid via UPI, card or netbanking.',
      },
      {
        icon: ShieldCheck,
        title: 'Client details stay private',
        desc: 'Encrypted, access-controlled and never sold. Your client list and history belong to you alone.',
      },
      {
        icon: BellRing,
        title: 'Reminders that cut no-shows',
        desc: `Email + WhatsApp reminders send themselves before every session — you never chase a client. ${WHATSAPP_LINE}`,
      },
    ],

    // ── Pricing framing ──────────────────────────────────────────────────────
    pricing: {
      hook: 'Less than a cup of chai a day.',
      line: `Start free on Starter with ${PRICES.starterCut} per paid appointment. Go Pro for ${PRICES.proCut} appointment commission from about ${PRICES.proDay} a day, billed yearly — one recovered no-show covers a month.`,
    },

    // ── Mid-page CTA banners ─────────────────────────────────────────────────
    midCtas: {
      afterProblems: {
        text: 'Spend your time training, not texting.',
        ctaText: 'Get My Booking Link',
      },
      afterHow: {
        text: 'Your next client is ready to book a session. Make it one tap.',
        ctaText: 'Set Up My Page Free',
      },
    },

    // ── FAQ (drives FAQPage schema — AEO/GEO) ────────────────────────────────
    faq: [
      {
        q: 'What is the best booking software for fitness trainers and studios in India?',
        a: `Meeticulous is built for Indian trainers and studios — clients book sessions online, pay upfront via UPI or card, and get automatic reminders that cut no-shows. Each slot takes one client, and Pro takes ${PRICES.proCut} Meeticulous platform commission on appointments.`,
      },
      {
        q: 'Can I sell prepaid session packages?',
        a: 'Not yet. Multi-session packages are not available today; each session is booked and paid for online at booking through Razorpay, with a GST invoice for the Meeticulous platform fee.',
      },
      {
        q: 'How does it reduce no-shows?',
        a: 'Sessions can be prepaid, and automatic email and WhatsApp reminders go out before every booking — together they make clients far more likely to show up.',
      },
      {
        q: 'Can I manage class capacity and multiple trainers?',
        a: 'Not yet. Each booking is for one person in one slot, so class capacity limits are not available today, and one account has one bookable calendar, so two trainers cannot be booked for the same slot. You can create as many services as you need — personal training, assessments, online sessions — each with its own duration, fee and availability. Until team scheduling ships, each trainer can run their own account and booking link.',
      },
      {
        q: 'Do clients need an app to book?',
        a: 'No. Clients open your link, pick a slot and pay — no app or account needed. It works straight from your Instagram bio, WhatsApp or website.',
      },
      {
        q: 'Is it suitable for yoga teachers, gyms and independent coaches?',
        a: 'Yes. Any fitness professional who takes one-to-one sessions — personal trainers, yoga and pilates teachers, gym trainers and independent coaches — can use Meeticulous for online booking and payments. Group classes with shared seats are not supported today.',
      },
      GOODS_FAQ,
    ],

    // ── Final CTA ────────────────────────────────────────────────────────────
    finalCta: {
      icon: Zap,
      urgency: 'Every empty slot is income you can’t make back.',
      headline: 'More reps. Less admin.',
      subline: 'Set up your training booking page in minutes. Free to start, no card required — cancel anytime, no lock-in.',
      ctaText: 'Create My Booking Page',
    },

    // ── Section headings ─────────────────────────────────────────────────────
    headings: {
      problems: { eyebrow: 'The daily friction', title: 'Getting clients results is the job.', titleAccent: 'The scheduling shouldn’t be.' },
      features: { eyebrow: 'What you get', title: 'A booking page that works like your', titleAccent: 'own front desk.' },
    },

    madeFor: "India's Fitness Trainers & Studios",

  },

  tutors: {
    slug: 'tutors',
    label: 'Tutors & Educators',
    icon: GraduationCap,
    theme: {
      primary: '#1e1b4b', accent: '#6366f1', accentCta: '#4338ca',
      tint: '#eef2ff', heroFrom: '#1e1b4b', heroTo: '#312e81',
    },
    seo: {
      title: 'Booking Software for Tutors & Educators | Meeticulous',
      description:
        'Let students and parents book lessons online. Booking software for tutors & educators: fees upfront, demo and 1:1 lessons, fewer no-shows. Free to start.',
      keywords:
        'booking software for tutors, online class booking, tuition scheduling app, book tutor online India, 1:1 lesson booking, reduce student no-shows, demo class booking',
      ogTitle: 'Still fixing tuition timings over WhatsApp? Start free.',
      ogDescription:
        'Students and parents book a slot, pay upfront, and get reminded — automatically. The booking page every tutor in India should already have.',
      ogImage: ogCard('for-tutors'),
    },
    hero: {
      eyebrow: 'For Tutors, Coaching Classes & Educators',
      headline: 'Your classes,',
      headlineAccent: 'booked and paid',
      headlineTail: 'before the first lesson.',
      subline:
        'You teach. Meeticulous handles everything around it — students and parents pick a slot, pay the fee upfront, and get reminded — so your time goes to lessons, not the timetable.',
      ctaText: 'Set Up My Booking Page',
      microcopy: 'Free to start · No card needed · No lock-in · Live in minutes',
      mock: {
        practice: 'Priya’s Maths Class',
        practiceTag: 'Maths Tutor · Grades 9–12',
        services: [
          { name: 'Demo Class', meta: '30 min · Online', price: 'Free' },
          { name: '1:1 Maths Lesson', meta: '60 min · Online', price: '₹600' },
        ],
      },
    },
    socialProof: 'Built for tutors, coaching classes and independent educators across India.',
    trust: [
      { icon: Lock, label: 'Razorpay-secured payments' },
      { icon: FileCheck, label: 'Clear GST on fees' },
      { icon: ShieldCheck, label: 'Student data encrypted & private' },
      { icon: BadgePercent, label: `${PRICES.proCut} appointment commission on Pro` },
    ],
    stats: [
      { icon: CalendarClock, value: '24/7', label: 'Lessons & demos booked, any hour' },
      { icon: TrendingDown, value: 'Fewer', label: 'No-shows, thanks to prepaid + reminders' },
      { icon: IndianRupee, value: '~₹4', label: 'A day for the top, unlimited plan' },
      { icon: CalendarCheck, value: '< 5 min', label: 'To go live with your page' },
    ],
    painPoints: [
      { icon: MessageSquareX, problem: 'Fixing class timings over endless parent WhatsApps', solution: 'One link. Students and parents pick a slot themselves — no group-chat scheduling.' },
      { icon: IndianRupee, problem: 'Chasing monthly fees class after class', solution: 'Each lesson is paid for online when it is booked — no fee to chase later.' },
      { icon: UserX, problem: 'Students booking demos and never turning up', solution: 'Reminders plus a paid or confirmed slot mean only serious learners take your time.' },
      { icon: CalendarX2, problem: 'Demo classes and 1:1 slots clashing', solution: 'Every slot locks the moment it’s taken. Two students never get the same hour.' },
      { icon: BookOpen, problem: 'Juggling students across boards, grades and subjects', solution: 'Separate services per subject and level — students book exactly the right class.' },
      { icon: Clock3, problem: 'Enquiries after class hours lost by morning', solution: 'Your page books 24/7 — a parent books at night, you see it before the first bell.' },
    ],
    features: [
      { icon: CalendarCheck, title: 'Bookings around the clock', desc: 'Your booking page is live 24/7. Students book demos and 1:1 lessons while you’re teaching.' },
      { icon: Wallet, title: 'Fees paid upfront', desc: 'Collect the fee for each lesson via UPI, card or netbanking.' },
      { icon: ShieldCheck, title: 'Student details stay private', desc: 'Encrypted, access-controlled and never sold. Your student list and history belong to you alone.' },
      { icon: BellRing, title: 'Reminders that cut no-shows', desc: `Email + WhatsApp reminders send themselves before every class — you never chase a student. ${WHATSAPP_LINE}` },
    ],
    pricing: { hook: 'Less than a cup of chai a day.', line: `Start free on Starter with ${PRICES.starterCut} per paid appointment. Go Pro for ${PRICES.proCut} appointment commission from about ${PRICES.proDay} a day, billed yearly — one enrolled student covers a year.` },
    midCtas: {
      afterProblems: { text: 'Spend your time teaching, not texting.', ctaText: 'Get My Booking Link' },
      afterHow: { text: 'Your next student is ready to enrol. Make it one click.', ctaText: 'Set Up My Page Free' },
    },
    faq: [
      { q: 'What is the best booking software for tutors and coaching classes in India?', a: `Meeticulous is built for Indian tutors and educators — students and parents book demo classes and 1:1 lessons online, pay the fee upfront via UPI or card, and get automatic reminders that cut no-shows. Pro takes ${PRICES.proCut} Meeticulous platform commission on appointments.` },
      { q: 'Can I collect class fees when students book?', a: 'Yes. Your fee is shown on the booking page and collected at checkout through Razorpay (UPI, cards, netbanking) before the class. Each lesson is booked and paid for on its own.' },
      { q: 'Can I run both batches and 1:1 lessons?', a: 'Not yet. Each slot takes one student, so group batches with shared seats are not supported today. It works best for demo classes and 1:1 lessons.' },
      { q: 'How does it reduce demo-class no-shows?', a: 'Automatic email and WhatsApp reminders go out before every class, and making demos confirmed or paid means only serious students book your time.' },
      { q: 'How much does it cost?', a: `You can start free with a ${PRICES.starterCut} commission per paid appointment, payment charge and tax included. Pro costs about ${PRICES.proDay} a day (billed yearly) and takes Meeticulous platform commission on appointments to ${PRICES.proCut}; on Pro, you pay only the payment charge and tax.` },
      { q: 'Is it suitable for coaching institutes and online educators?', a: 'Yes, for one teacher’s calendar per account. Tutors, music and language teachers, exam-prep coaches and online educators can take 1:1 bookings and payments from one link. If your institute has several teachers, each one runs their own account and link for now.' },
      GOODS_FAQ,
    ],
    finalCta: { icon: GraduationCap, urgency: 'Every empty slot is a student who booked elsewhere.', headline: 'More teaching. Less timetabling.', subline: 'Set up your class booking page in minutes. Free to start, no card required — cancel anytime, no lock-in.', ctaText: 'Create My Booking Page' },
    headings: {
      problems: { eyebrow: 'The daily friction', title: 'Teaching well is the job.', titleAccent: 'The timetable shouldn’t be.' },
      features: { eyebrow: 'What you get', title: 'A booking page that works like your', titleAccent: 'own class coordinator.' },
    },
    madeFor: "India's Tutors & Educators",
  },

  photographers: {
    slug: 'photographers',
    label: 'Photographers',
    icon: Camera,
    theme: {
      primary: '#4a044e', accent: '#d946ef', accentCta: '#a21caf',
      tint: '#fdf4ff', heroFrom: '#3b0764', heroTo: '#701a75',
    },
    seo: {
      title: 'Appointment Booking Software for Photographers | Meeticulous',
      description:
        'Let clients book shoots and pay online. Booking software for photographers: fees collected upfront, calendar synced, automatic reminders. Free to start.',
      keywords:
        'booking software for photographers, photography shoot booking, photographer scheduling app, book photoshoot online India, studio booking system, collect shoot payment, wedding photographer booking',
      ogTitle: 'Still booking shoots in your Instagram DMs? Start free.',
      ogDescription:
        'Clients book a shoot slot, pay upfront, and get reminded — automatically. The booking page every photographer in India should already have.',
      ogImage: ogCard('for-photographers'),
    },
    hero: {
      image: '/images/hero/photographer-hero-wide.webp',
      imageAlt: 'A photographer showing a client the shot on the camera at a studio desk with a lens, laptop and lighting.',
      eyebrow: 'For Photographers, Studios & Videographers',
      headline: 'Your shoots,',
      headlineAccent: 'booked and paid',
      headlineTail: 'before you pack the gear.',
      subline:
        'You make great images. Meeticulous handles everything around it — clients pick a slot, pay upfront, and get reminded — so you stay behind the lens, not in your inbox.',
      ctaText: 'Set Up My Booking Page',
      microcopy: 'Free to start · No card needed · No lock-in · Live in minutes',
      mock: {
        practice: 'Studio Lumen',
        practiceTag: 'Portrait & Wedding Photography',
        services: [
          { name: 'Portrait Session', meta: '60 min · On-location', price: '₹5,000' },
          { name: 'Pre-Wedding Shoot', meta: 'Half day · Prepaid', price: '₹8,000' },
        ],
      },
    },
    socialProof: 'Built for portrait, wedding and event photographers across India.',
    trust: [
      { icon: Lock, label: 'Razorpay-secured payments' },
      { icon: FileCheck, label: 'Clear GST on fees' },
      { icon: ShieldCheck, label: 'Client data encrypted & private' },
      { icon: BadgePercent, label: `${PRICES.proCut} appointment commission on Pro` },
    ],
    stats: [
      { icon: CalendarClock, value: '24/7', label: 'Shoots booked, even between sessions' },
      { icon: TrendingDown, value: 'Fewer', label: 'Cancellations, thanks to upfront payment' },
      { icon: IndianRupee, value: '~₹4', label: 'A day for the top, unlimited plan' },
      { icon: CalendarCheck, value: '< 5 min', label: 'To go live with your page' },
    ],
    painPoints: [
      { icon: MessageSquareX, problem: 'Shoot bookings buried in Instagram and WhatsApp DMs', solution: 'One link in your bio takes every booking — no scrolling messages to piece together dates.' },
      { icon: IndianRupee, problem: 'Clients backing out after you’ve blocked the time', solution: 'Payment at booking secures the slot — flaky enquiries filter themselves out.' },
      { icon: CalendarX2, problem: 'Double-booking two shoots at the same time', solution: 'Every slot locks the moment it’s paid for. One live calendar, no clashes.' },
      { icon: MessageSquareX, problem: 'Sharing a UPI QR for the advance feels unprofessional', solution: 'A clean branded page with Razorpay checkout — the polish premium clients expect.' },
      { icon: Clock3, problem: 'Enquiries at all hours you can’t always answer', solution: 'Your page books 24/7 — a couple books their shoot at midnight while you edit.' },
      { icon: UserX, problem: 'No-shows for portfolio and trial sessions', solution: 'Reminders plus upfront payment mean clients actually turn up for the shoot.' },
    ],
    features: [
      { icon: CalendarCheck, title: 'Bookings around the clock', desc: 'Your booking page is live 24/7. Clients reserve shoots while you’re on set or editing.' },
      { icon: Wallet, title: 'Paid upfront', desc: 'Collect the full fee via UPI, card or netbanking.' },
      { icon: ShieldCheck, title: 'Client details stay private', desc: 'Encrypted, access-controlled and never sold. Your client list and shoots belong to you alone.' },
      { icon: BellRing, title: 'Reminders that cut no-shows', desc: `Email + WhatsApp reminders send themselves before every shoot — you never chase a client. ${WHATSAPP_LINE}` },
    ],
    pricing: { hook: 'Less than a cup of chai a day.', line: `Start free on Starter with ${PRICES.starterCut} per paid appointment. Go Pro for ${PRICES.proCut} appointment commission from about ${PRICES.proDay} a day, billed yearly — one secured shoot covers years.` },
    midCtas: {
      afterProblems: { text: 'Stay behind the lens, not in your DMs.', ctaText: 'Get My Booking Link' },
      afterHow: { text: 'Your next client is ready to book a shoot. Make it one click.', ctaText: 'Set Up My Page Free' },
    },
    faq: [
      { q: 'What is the best booking software for photographers in India?', a: `Meeticulous is built for Indian photographers — clients book shoots online, pay upfront via UPI or card, and get automatic reminders. It syncs with your calendar and Pro takes ${PRICES.proCut} Meeticulous platform commission on appointments.` },
      { q: 'Can I collect payment when a client books?', a: 'Yes. The client pays the full fee at checkout through Razorpay (UPI, cards, netbanking) before the shoot.' },
      { q: 'Does it stop double-booking?', a: 'Yes, slot by slot. The slot locks the moment it is paid for, and Google Calendar busy times are blocked too. To hold a full day, list a full-day service (up to 8 hours) or block the date in your calendar.' },
      { q: 'How does it reduce cancellations and no-shows?', a: 'Requiring payment upfront filters out flaky enquiries, and automatic reminders before every shoot keep confirmed clients showing up.' },
      { q: 'Do clients need an app to book?', a: 'No. Clients open your link, pick a slot and pay — no app or account needed. It works straight from your Instagram bio or website.' },
      { q: 'Is it suitable for wedding, portrait and event photographers?', a: 'Yes. Wedding, portrait, product, event and pre-wedding photographers, plus videographers and studios, can all use Meeticulous for shoot bookings and payments.' },
    ],
    finalCta: { icon: Camera, urgency: 'Every unbooked slot is a shoot that went to another photographer.', headline: 'More shooting. Less scheduling.', subline: 'Set up your photography booking page in minutes. Free to start, no card required — cancel anytime, no lock-in.', ctaText: 'Create My Booking Page' },
    headings: {
      problems: { eyebrow: 'The daily friction', title: 'Making great images is the job.', titleAccent: 'The booking shouldn’t be.' },
      features: { eyebrow: 'What you get', title: 'Appointment booking software that works like your', titleAccent: 'own studio manager.' },
      testimonials: { title: 'Built for how shoots really get booked.', subtitle: 'Photographers and studios — shoots booked and paid, without the back-and-forth.' },
    },
    madeFor: "India's Photographers",
  },

  events: {
    slug: 'events',
    label: 'Event Organisers',
    icon: Calendar,
    theme: {
      primary: '#3b0764', accent: '#a855f7', accentCta: '#7e22ce',
      tint: '#faf5ff', heroFrom: '#3b0764', heroTo: '#581c87',
    },
    seo: {
      title: 'Booking Software for Event Organisers | Meeticulous',
      description:
        'Let clients book and pay for planning consultations online. Booking software for event planners: fees upfront, calendar synced, reminders. Free to start.',
      keywords:
        'booking software for event planners, event consultation booking, event organiser scheduling, book event planner online India, event planner payment link, wedding planner booking system',
      ogTitle: 'Still fixing event consultations over phone calls? Start free.',
      ogDescription:
        'Clients book a consultation, pay upfront, and get reminded — automatically. The booking page every event planner in India should already have.',
      ogImage: ogCard('for-events'),
    },
    hero: {
      eyebrow: 'For Event Planners, Organisers & Decorators',
      headline: 'Your consultations,',
      headlineAccent: 'booked and paid',
      headlineTail: 'before the first meeting.',
      subline:
        'You create the celebration. Meeticulous handles everything around it — clients book a consultation, pay upfront, and get reminded — so you plan events, not your calendar.',
      ctaText: 'Set Up My Booking Page',
      microcopy: 'Free to start · No card needed · No lock-in · Live in minutes',
      mock: {
        practice: 'Celebrations by Neha',
        practiceTag: 'Wedding & Event Planner',
        services: [
          { name: 'Planning Consultation', meta: '45 min · Online', price: '₹1,500' },
          { name: 'Event Day Advance', meta: '8-hour slot · Prepaid', price: '₹10,000' },
        ],
      },
    },
    socialProof: 'Built for wedding planners, event organisers and decorators across India.',
    trust: [
      { icon: Lock, label: 'Razorpay-secured payments' },
      { icon: FileCheck, label: 'Clear GST on fees' },
      { icon: ShieldCheck, label: 'Client data encrypted & private' },
      { icon: BadgePercent, label: `${PRICES.proCut} appointment commission on Pro` },
    ],
    stats: [
      { icon: CalendarClock, value: '24/7', label: 'Consultations booked, any hour' },
      { icon: BadgePercent, value: PRICES.proCut, label: 'Meeticulous platform commission on Pro appointments' },
      { icon: IndianRupee, value: '~₹4', label: 'A day for the top, unlimited plan' },
      { icon: CalendarCheck, value: '< 5 min', label: 'To go live with your page' },
    ],
    painPoints: [
      { icon: PhoneCall, problem: 'Endless calls just to lock a consultation time', solution: 'One link. Clients pick a slot themselves — you stop playing phone tag over dates.' },
      { icon: IndianRupee, problem: 'Dates held on a promise, then lost to no advance', solution: 'List a service priced at your advance and clients pay it online — only committed clients take your time.' },
      { icon: CalendarX2, problem: 'Two clients chasing the same peak-season date', solution: 'A slot locks the moment it is paid for. List a full-day service (up to 8 hours) to hold the day.' },
      { icon: MessageSquareX, problem: 'Enquiries scattered across calls, DMs and email', solution: 'Every enquiry becomes a booked consultation from one link — nothing slips through.' },
      { icon: UserX, problem: 'No-shows for planning meetings you prepped for', solution: 'Reminders plus a paid consultation mean serious clients actually turn up.' },
      { icon: Clock3, problem: 'Late-night enquiries lost before you reply', solution: 'Your page books 24/7 — a couple reserves a consultation at midnight, you see it at breakfast.' },
    ],
    features: [
      { icon: CalendarCheck, title: 'Bookings around the clock', desc: 'Your booking page is live 24/7. Clients book consultations while you’re running an event.' },
      { icon: Wallet, title: 'Fees paid upfront', desc: 'Collect the consultation fee via UPI, card or netbanking. For an advance, list a service at that price.' },
      { icon: ShieldCheck, title: 'Client details stay private', desc: 'Encrypted, access-controlled and never sold. Your client list and events belong to you alone.' },
      { icon: BellRing, title: 'Reminders that cut no-shows', desc: `Email + WhatsApp reminders send themselves before every meeting — you never chase a client. ${WHATSAPP_LINE}` },
    ],
    pricing: { hook: 'Less than a cup of chai a day.', line: `Start free on Starter with ${PRICES.starterCut} per paid appointment. Go Pro for ${PRICES.proCut} appointment commission from about ${PRICES.proDay} a day, billed yearly — one booked event covers years.` },
    midCtas: {
      afterProblems: { text: 'Plan events, not your calendar.', ctaText: 'Get My Booking Link' },
      afterHow: { text: 'Your next client is ready to book a consultation. Make it one click.', ctaText: 'Set Up My Page Free' },
    },
    faq: [
      { q: 'What is the best booking software for event planners in India?', a: `Meeticulous is built for Indian event planners — clients book consultations online, pay upfront via UPI or card, and get automatic reminders. It syncs with your calendar and Pro takes ${PRICES.proCut} Meeticulous platform commission on appointments.` },
      { q: 'Can clients pay an advance to hold their date?', a: 'Clients pay the full price of the service when they book, through Razorpay (UPI, cards, netbanking). To take only an advance, list a service priced at the advance amount and collect the rest yourself. The booking holds its own time slot, up to 8 hours.' },
      { q: 'Does it prevent double-booking peak dates?', a: 'It prevents double-booked slots. The slot locks the moment it is paid for, and Google Calendar busy times are blocked too. To hold a full day, list a full-day service (up to 8 hours) or block the date in your calendar.' },
      { q: 'How does it reduce no-shows for planning meetings?', a: 'Automatic email and WhatsApp reminders go out before every consultation, and paid consultations mean serious clients actually attend.' },
      { q: 'How much does it cost?', a: `You can start free with a ${PRICES.starterCut} commission per paid appointment, payment charge and tax included. Pro costs about ${PRICES.proDay} a day (billed yearly) and takes Meeticulous platform commission on appointments to ${PRICES.proCut}; on Pro, you pay only the payment charge and tax.` },
      { q: 'Is it suitable for wedding planners and decorators?', a: 'Yes. Wedding and event planners, decorators, caterers and venue managers can all use Meeticulous for consultation bookings and payments from one link.' },
    ],
    finalCta: { icon: Sparkles, urgency: 'Every unanswered enquiry is an event that went to another planner.', headline: 'More celebrations. Less coordination.', subline: 'Set up your event booking page in minutes. Free to start, no card required — cancel anytime, no lock-in.', ctaText: 'Create My Booking Page' },
    headings: {
      problems: { eyebrow: 'The daily friction', title: 'Creating memorable events is the job.', titleAccent: 'Event scheduling shouldn’t be.' },
      features: { eyebrow: 'What you get', title: 'Appointment booking software that works like your', titleAccent: 'own event coordinator.' },
      testimonials: { title: 'Built for how events really come together.', subtitle: 'Planners and organisers — consultations booked and paid, without the chaos.' },
    },
    madeFor: "India's Event Planners",
  },

  agencies: {
    slug: 'agencies',
    label: 'Agencies & Studios',
    icon: Building2,
    theme: {
      primary: '#083344', accent: '#06b6d4', accentCta: '#0e7490',
      tint: '#ecfeff', heroFrom: '#083344', heroTo: '#164e63',
    },
    seo: {
      title: 'Booking Software for Agencies & Studios | Meeticulous',
      description:
        'Let clients book discovery calls online. Booking software for agencies & studios: discovery calls booked, fees upfront, calendar synced. Free to start.',
      keywords:
        'booking software for agencies, discovery call scheduling, agency client booking, studio booking system India, book agency consultation, creative studio booking',
      ogTitle: 'Still scheduling discovery calls over email chains? Start free.',
      ogDescription:
        'Clients book a discovery call, pay upfront if you charge, and get reminded — automatically. The booking page every agency and studio should already have.',
      ogImage: ogCard('for-agencies'),
    },
    hero: {
      eyebrow: 'For Agencies, Studios & Creative Teams',
      headline: 'Your discovery calls,',
      headlineAccent: 'booked',
      headlineTail: 'before the email thread starts.',
      subline:
        'Your team does the work. Meeticulous handles everything around it — clients pick a slot, pay if you charge, and get reminded — so your team pitches, not schedules.',
      ctaText: 'Set Up My Booking Page',
      microcopy: 'Free to start · No card needed · No lock-in · Live in minutes',
      mock: {
        practice: 'Northlight Studio',
        practiceTag: 'Design & Brand Agency',
        services: [
          { name: 'Discovery Call', meta: '30 min · Online', price: 'Free' },
          { name: 'Paid Strategy Session', meta: '60 min · Online', price: '₹5,000' },
        ],
      },
    },
    socialProof: 'Built for design, marketing and creative studios across India.',
    trust: [
      { icon: Lock, label: 'Razorpay-secured payments' },
      { icon: FileCheck, label: 'Clear GST on fees' },
      { icon: ShieldCheck, label: 'Client data encrypted & private' },
      { icon: BadgePercent, label: `${PRICES.proCut} appointment commission on Pro` },
    ],
    stats: [
      { icon: CalendarClock, value: '24/7', label: 'Discovery calls booked, any hour' },
      { icon: Wallet, value: 'Upfront', label: 'Paid strategy sessions, money in first' },
      { icon: IndianRupee, value: '~₹4', label: 'A day for the top, unlimited plan' },
      { icon: CalendarCheck, value: '< 5 min', label: 'To go live with your page' },
    ],
    painPoints: [
      { icon: MessageSquareX, problem: 'Discovery calls scheduled across long email chains', solution: 'One link. Prospects pick a slot themselves — no “does Thursday work for your team?”' },
      { icon: Users, problem: 'Discovery calls booked into a clashing calendar', solution: 'Google Calendar sync blocks your busy times, so a prospect only sees slots you can actually take.' },
      { icon: Target, problem: 'Unqualified leads eating your team’s time', solution: 'Paid strategy slots filter tyre-kickers before they reach the calendar.' },
      { icon: IndianRupee, problem: 'Paid workshops and audits invoiced after the fact', solution: 'Charge for paid sessions upfront — money’s in before the call.' },
      { icon: UserX, problem: 'Prospects no-showing booked pitch calls', solution: 'Automatic reminders before every call keep your pipeline meetings actually happening.' },
      { icon: Clock3, problem: 'Leads lost to slow scheduling', solution: 'Your page takes bookings 24/7, so a lead can book while your team sleeps.' },
    ],
    features: [
      { icon: CalendarCheck, title: 'Bookings around the clock', desc: 'Your booking page is live 24/7. Prospects reserve calls while your team is deep in delivery.' },
      { icon: Wallet, title: 'Paid sessions upfront', desc: 'Charge for strategy sessions, audits or workshops via UPI, card or netbanking.' },
      { icon: ShieldCheck, title: 'Client details stay private', desc: 'Encrypted, access-controlled and never sold. Your pipeline and client list belong to you alone.' },
      { icon: BellRing, title: 'Reminders that cut no-shows', desc: `Email + WhatsApp reminders send themselves before every call — no one on the team chases leads. ${WHATSAPP_LINE}` },
    ],
    pricing: { hook: 'Less than a cup of chai a day.', line: `Start free on Starter with ${PRICES.starterCut} per paid appointment. Go Pro for ${PRICES.proCut} appointment commission from about ${PRICES.proDay} a day, billed yearly — one closed lead covers years.` },
    midCtas: {
      afterProblems: { text: 'Let your team pitch, not schedule.', ctaText: 'Get My Booking Link' },
      afterHow: { text: 'Your next lead is ready to book a call. Make it one click.', ctaText: 'Set Up My Page Free' },
    },
    faq: [
      { q: 'What is the best booking software for agencies and studios in India?', a: `Meeticulous is built for Indian agencies and studios — prospects book discovery calls online, pay for paid sessions upfront via UPI or card, and get automatic reminders. It syncs with Google Calendar and Pro takes ${PRICES.proCut} Meeticulous platform commission on appointments.` },
      { q: 'Can I route calls to different team members?', a: 'Not yet. Meeticulous is built for one bookable calendar per account, so team routing and multiple team members on one page are not available today. Each person who takes calls can run their own account and booking link.' },
      { q: 'Can I charge for paid strategy sessions or audits?', a: 'Yes. You can offer free discovery calls and paid sessions side by side, collecting fees at checkout through Razorpay.' },
      { q: 'Can I filter out unqualified leads?', a: 'Yes. Making strategy slots paid filters out tyre-kickers before they ever reach your calendar.' },
      { q: 'How much does it cost?', a: `You can start free with a ${PRICES.starterCut} commission per paid appointment, payment charge and tax included. Pro costs about ${PRICES.proDay} a day (billed yearly) and takes Meeticulous platform commission on appointments to ${PRICES.proCut}; on Pro, you pay only the payment charge and tax.` },
      { q: 'Is it suitable for design, marketing and dev studios?', a: 'Yes. Design, branding, marketing, development and creative studios can use Meeticulous to take discovery calls and collect payments from one link, with one calendar per account.' },
    ],
    finalCta: { icon: TrendingUp, urgency: 'Every slow reply is a lead that booked a competitor.', headline: 'More pitches. Less scheduling.', subline: 'Set up your agency booking page in minutes. Free to start, no card required — cancel anytime, no lock-in.', ctaText: 'Create My Booking Page' },
    headings: {
      problems: { eyebrow: 'The daily friction', title: 'Winning great clients is the job.', titleAccent: 'Client scheduling shouldn’t be.' },
      features: { eyebrow: 'What you get', title: 'Appointment booking software that works like your', titleAccent: 'own client-services lead.' },
      testimonials: { title: 'Built for how agencies really run.', subtitle: 'Studios and teams — discovery calls booked without the admin.' },
    },
    madeFor: "India's Agencies & Studios",
  },
};

// therapists + yoga-instructors — served by the /for/:profession catch-all.
// Stats and copy use product facts only (no usage numbers); testimonials come
// from the consented pool via testimonialRoles.
PROFESSION_LANDING.therapists = {
  slug: 'therapists',
  label: 'Therapists & Counsellors',
  icon: HeartPulse,

  // ── Theme: calm: deep sky base + clear sky blue ─────────────────────────
  theme: {
    primary: '#082f49',    // sky-950: ink / headings
    accent: '#0ea5e9',     // sky-500: signature colour
    accentCta: '#0369a1',  // sky-700, AA-safe for white-text buttons (5.9:1)
    tint: '#f0f9ff',       // sky-50 wash
    heroFrom: '#082f49',   // sky-950
    heroTo: '#0c4a6e',     // sky-900
  },

  seo: {
    title: 'Booking & Payments for Therapists in India | Meeticulous',
    description:
      'Booking and payments for therapists and counsellors in India. Clients book private sessions, pay upfront by UPI, and get reminders and a Meet link. Start free.',
    keywords:
      'booking software for therapists India, therapist booking and payments, counsellor appointment booking, psychologist online booking India, therapy session payment UPI, online counselling booking page, reduce therapy no-shows',
    ogTitle: 'Still booking therapy sessions over WhatsApp? Start free.',
    ogDescription:
      'Clients book a private session, pay upfront and get reminded, automatically. The booking page every therapist and counsellor in India should already have.',
    ogImage: ogCard('for-therapists'),
  },

  hero: {
    eyebrow: 'For Psychologists, Counsellors & Therapists',
    headline: 'Your sessions,',
    headlineAccent: 'booked and paid',
    headlineTail: 'before the session begins.',
    subline:
      'You hold the space. Meeticulous handles everything around it: clients pick a private slot, pay upfront by UPI, and get a reminder with the Meet link, so your hours go to clients and the scheduling runs itself.',
    ctaText: 'Set Up My Booking Page',
    microcopy: 'Free to start · No card needed · No lock-in · Live in minutes',
    mock: {
      practice: 'Kavya’s Counselling Practice',
      practiceTag: 'Counselling Psychologist · Online & In-person',
      services: [
        { name: 'First Session', meta: '60 min · Google Meet', price: '₹1,500' },
        { name: 'Follow-up Session', meta: '50 min · Online', price: '₹1,200' },
      ],
    },
  },

  socialProof: 'Built for psychologists, counsellors and therapists across India.',

  trust: [
    { icon: Lock, label: 'Razorpay-secured payments' },
    { icon: FileCheck, label: 'Clear GST on fees' },
    { icon: ShieldCheck, label: 'Client data encrypted & private' },
    { icon: BadgePercent, label: `${PRICES.proCut} appointment commission on Pro` },
  ],

  // Product facts only: no usage numbers.
  stats: [
    { icon: CalendarClock, value: '24/7', label: 'Clients book a private slot, any hour' },
    { icon: BellRing, value: '24h', label: 'Reminder before every session' },
    { icon: BadgePercent, value: PRICES.proCut, label: 'Appointment commission on Pro' },
    { icon: IndianRupee, value: '₹0', label: 'To start on the free Starter plan' },
  ],

  painPoints: [
    {
      icon: MessageSquareX,
      problem: 'Fixing session times over long WhatsApp threads',
      solution: 'One link. Clients pick a free slot themselves, so your personal number stops being a scheduling line.',
    },
    {
      icon: IndianRupee,
      problem: 'Awkward fee conversations at the end of a session',
      solution: 'Clients pay upfront by UPI, card or netbanking when they book. The session ends on the work, with nothing left to ask for.',
    },
    {
      icon: UserX,
      problem: 'Late cancellations and no-shows on weekly slots',
      solution: 'Prepaid sessions, automatic reminders and one clear refund policy help keep weekly slots filled.',
    },
    {
      icon: ClipboardList,
      problem: 'Starting every session from memory',
      solution: 'On Pro, a client record keeps private notes and booking history, so you pick up where you left off.',
    },
    {
      icon: Lock,
      problem: 'Worrying about where client details live',
      solution: 'Client details are encrypted, access-controlled and never sold. Your client list and notes are visible only to you.',
    },
    {
      icon: Laptop,
      problem: 'Sending video links by hand before every session',
      solution: 'Each online booking gets its own Google Meet link, sent with the confirmation and the reminder.',
    },
  ],

  features: [
    {
      icon: CalendarCheck,
      title: 'Weekly slots, easy to rebook',
      desc: 'Set your weekly hours and blocked dates once. Clients rebook their usual slot from your link, and Pro sends follow-ups that invite them back.',
    },
    {
      icon: Wallet,
      title: 'Sessions paid upfront',
      desc: 'Clients pay by UPI, card or netbanking at booking. The booking confirms on payment.',
    },
    {
      icon: ShieldCheck,
      title: 'Confidential by default',
      desc: 'Encrypted, access-controlled and never sold. Your client list, private notes and session history belong to you alone.',
    },
    {
      icon: BellRing,
      title: 'Reminders and Meet links, sent for you',
      desc: `Reminders go out 24 hours and 1 hour before each session on both plans. ${WHATSAPP_LINE} Online sessions get a Google Meet link automatically.`,
    },
  ],

  pricing: {
    hook: 'Less than a cup of chai a day.',
    line: `Start free on Starter with ${PRICES.starterCut} per paid appointment. Pro is ${PRICES.proMonth}/month or ${PRICES.proYear}/year, GST included, with ${PRICES.proCut} commission on appointments.`,
  },

  midCtas: {
    afterProblems: {
      text: 'Give your hours to clients. Let one link handle the scheduling.',
      ctaText: 'Get My Booking Link',
    },
    afterHow: {
      text: 'Your next client is ready to book a session. Make it one tap.',
      ctaText: 'Set Up My Page Free',
    },
  },

  faq: [
    {
      q: 'What is the best booking and payment software for therapists in India?',
      a: `Meeticulous is built for Indian therapists, psychologists and counsellors. Clients book a private session from your link, pay upfront by UPI, card or netbanking, and get automatic reminders and a Google Meet link for online sessions. Pro takes ${PRICES.proCut} Meeticulous platform commission on appointments.`,
    },
    {
      q: 'Can clients pay for therapy sessions in advance?',
      a: 'Yes. Your fee is shown on each service and collected at checkout through Razorpay by UPI, card or netbanking. The booking confirms automatically once the payment goes through.',
    },
    {
      q: 'Can I run weekly recurring sessions?',
      a: 'You set your weekly hours once, and clients rebook their usual slot from your link after each session, paying for each one upfront. Meeticulous does not create an automatic repeating series or charge clients on a subscription. On Pro, follow-up messages invite clients to book their next session.',
    },
    {
      q: 'Can I collect intake information before the first session?',
      a: 'Custom intake fields on the booking form are not available yet. Pro keeps a client record with private notes and booking history.',
    },
    {
      q: 'How are client details kept confidential?',
      a: 'Client details are encrypted, access-controlled and never sold, and only you can see your client list and notes. If clients share a phone with family, use a neutral service name such as “Session”, since the service name can appear in confirmations and reminders.',
    },
    {
      q: 'What is the cancellation policy?',
      a: `${REFUND_LINE} If you cancel, the client is refunded in full. You can always move a session, and on Pro clients can reschedule themselves.`,
    },
    {
      q: 'How much does it cost?',
      a: `You can start free on the Starter plan, which charges ${PRICES.starterCut} per paid appointment, payment charge and tax included. Pro costs ${PRICES.proMonth} a month or ${PRICES.proYear} a year, GST included, with ${PRICES.proCut} commission on appointments, where you pay only the payment charge and tax. Clients pay a ${PRICES.platformFee} Platform Fee, GST included, on appointments of ${PRICES.feeFloor} or more, on both plans.`,
    },
  ],

  finalCta: {
    icon: HeartPulse,
    urgency: 'Every unanswered enquiry is a client who may look elsewhere.',
    headline: 'More sessions. Less admin.',
    subline: 'Set up your therapy booking page in minutes. Free to start, no card required, cancel anytime.',
    ctaText: 'Create My Booking Page',
  },

  headings: {
    problems: { eyebrow: 'The daily friction', title: 'Holding space for clients is the job.', titleAccent: 'The scheduling shouldn’t be.' },
    features: { eyebrow: 'What you get', title: 'A booking page that works like your', titleAccent: 'own quiet front desk.' },
    testimonials: { title: 'Built for how independent practices run.', subtitle: 'Hosts across professions use Meeticulous to get booked and paid without the admin.' },
  },

  madeFor: "India's Therapists & Counsellors",

  // No profession-specific quotes: real shared testimonials, nearest role first.
  testimonialRoles: ['Physiotherapist'],
};

PROFESSION_LANDING['yoga-instructors'] = {
  slug: 'yoga-instructors',
  label: 'Yoga Instructors',
  icon: Sparkles,

  // ── Theme: grounded: deep forest base + fresh lime ──────────────────────
  theme: {
    primary: '#1a2e05',    // lime-950: ink / headings
    accent: '#84cc16',     // lime-500: signature colour
    accentCta: '#4d7c0f',  // lime-700, AA-safe for white-text buttons (5.0:1)
    tint: '#f7fee7',       // lime-50 wash
    heroFrom: '#1a2e05',   // lime-950
    heroTo: '#365314',     // lime-900
  },

  seo: {
    title: 'Yoga Class Booking for Instructors | Meeticulous',
    description:
      'Yoga class booking for instructors in India. Students book trial and private classes, pay upfront by UPI, and get WhatsApp reminders and Meet links. Start free.',
    keywords:
      'yoga class booking for instructors, yoga class booking India, online yoga class booking, yoga trial class booking, collect yoga fees UPI, yoga teacher scheduling software, private yoga session booking',
    ogTitle: 'Still collecting yoga fees on WhatsApp? Start free.',
    ogDescription:
      'Students book a class, pay upfront by UPI and get reminded, automatically. The booking page every yoga instructor in India should already have.',
    ogImage: ogCard('for-yoga-instructors'),
  },

  hero: {
    eyebrow: 'For Yoga Instructors & Teachers',
    headline: 'Your classes,',
    headlineAccent: 'booked and paid',
    headlineTail: 'before the first sun salutation.',
    subline:
      'You teach the practice. Meeticulous handles everything around it: students book a trial or private class, pay upfront by UPI, and get a reminder with the Meet link, so your mornings stay on the mat.',
    ctaText: 'Set Up My Booking Page',
    microcopy: 'Free to start · No card needed · No lock-in · Live in minutes',
    mock: {
      practice: 'Sunrise Yoga with Neha',
      practiceTag: 'Yoga Instructor · Hatha & Vinyasa',
      services: [
        { name: 'Trial Class', meta: '45 min · Google Meet', price: 'Free' },
        { name: 'Private Yoga Session', meta: '60 min · In-person', price: '₹800' },
      ],
    },
  },

  socialProof: 'Built for yoga instructors and teachers across India.',

  trust: [
    { icon: Lock, label: 'Razorpay-secured payments' },
    { icon: FileCheck, label: 'Clear GST on fees' },
    { icon: ShieldCheck, label: 'Student data encrypted & private' },
    { icon: BadgePercent, label: `${PRICES.proCut} appointment commission on Pro` },
  ],

  // Product facts only: no usage numbers.
  stats: [
    { icon: CalendarClock, value: '24/7', label: 'Trial and private classes booked, any hour' },
    { icon: BellRing, value: '24h', label: 'Reminder before every class' },
    { icon: BadgePercent, value: PRICES.proCut, label: 'Appointment commission on Pro' },
    { icon: IndianRupee, value: '₹0', label: 'To start on the free Starter plan' },
  ],

  painPoints: [
    {
      icon: MessageSquareX,
      problem: 'Answering “what are your timings?” on WhatsApp all day',
      solution: 'One link shows your open slots. Students pick a time and book without the back-and-forth.',
    },
    {
      icon: IndianRupee,
      problem: 'Chasing fees and UPI screenshots every month',
      solution: 'Students pay by UPI, card or netbanking when they book. Nothing is left to chase.',
    },
    {
      icon: UserX,
      problem: 'Trial students who book and never turn up',
      solution: 'Trials are booked with a verified phone number, and a reminder goes out 24 hours before class.',
    },
    {
      icon: Laptop,
      problem: 'Sending Meet links to every student before class',
      solution: 'Every online booking gets its own Google Meet link, sent with the confirmation and the reminder.',
    },
    {
      icon: CalendarX2,
      problem: 'Private sessions clashing with your own practice and family time',
      solution: 'Set weekly hours, block dates and sync Google Calendar, so students only see times you are free.',
    },
    {
      icon: Clock3,
      problem: 'Late-night enquiries lost by morning',
      solution: 'Your page takes bookings 24/7. A student signs up at night, and you see it before your first class.',
    },
  ],

  features: [
    {
      icon: CalendarCheck,
      title: 'Trial and private classes, one link',
      desc: 'Offer a free trial alongside paid private and online sessions. Students book from your Instagram bio, WhatsApp or website.',
    },
    {
      icon: Wallet,
      title: 'Fees paid upfront by UPI',
      desc: 'Collect each class fee at booking via UPI, card or netbanking.',
    },
    {
      icon: BellRing,
      title: 'Reminders and Meet links',
      desc: `Reminders go out 24 hours and 1 hour before class on both plans. ${WHATSAPP_LINE} Online classes get a Google Meet link automatically.`,
    },
    {
      icon: Users,
      title: 'Know your regulars',
      desc: 'On Pro, your client list keeps each student’s booking history and notes, and shows who has not booked in a while.',
    },
  ],

  pricing: {
    hook: 'Less than a cup of chai a day.',
    line: `Start free on Starter with ${PRICES.starterCut} per paid appointment. Pro is ${PRICES.proMonth}/month or ${PRICES.proYear}/year, GST included, with ${PRICES.proCut} commission on appointments.`,
  },

  midCtas: {
    afterProblems: {
      text: 'Spend your time teaching. Let one link handle bookings and fees.',
      ctaText: 'Get My Booking Link',
    },
    afterHow: {
      text: 'Your next student is ready to book a class. Make it one tap.',
      ctaText: 'Set Up My Page Free',
    },
  },

  faq: [
    {
      q: 'What is the best yoga class booking software for instructors in India?',
      a: `Meeticulous is built for Indian yoga instructors. Students book trial and private classes from your link, pay upfront by UPI, card or netbanking, and get automatic reminders and a Google Meet link for online classes. Pro takes ${PRICES.proCut} Meeticulous platform commission on appointments.`,
    },
    {
      q: 'Can I offer a free trial class?',
      a: 'Yes. You can list a free (₹0) trial class next to your paid sessions. The free Starter plan includes up to 2 free services, and a free booking carries no booking fee or commission.',
    },
    {
      q: 'Can students pay monthly batch fees by UPI?',
      a: 'Every booking on Meeticulous is paid upfront by UPI, card or netbanking. Each slot takes one booking, and there is no automatic monthly billing, so group batches with shared seats are not supported today. It works best for trial classes, private sessions and 1:1 online classes, where each student books their own slot.',
    },
    {
      q: 'Can I teach online with Google Meet?',
      a: 'Yes. Connect Google Calendar and every online booking gets its own Google Meet link, added to your calendar and sent to the student. In-person classes show your location instead.',
    },
    {
      q: 'Do students get WhatsApp reminders?',
      a: 'Yes. Reminders go to you and the student 24 hours and 1 hour before class. WhatsApp runs on every booking with Pro. On the free Starter plan it runs for the first 14 days after your first booking, and reminders then continue by email.',
    },
    {
      q: 'How much does it cost?',
      a: `You can start free on the Starter plan, which charges ${PRICES.starterCut} per paid booking, payment charge and tax included. Pro costs ${PRICES.proMonth} a month or ${PRICES.proYear} a year, GST included, with ${PRICES.proCut} commission on bookings, where you pay only the payment charge and tax. Students pay a ${PRICES.platformFee} Platform Fee, GST included, at checkout for paid classes of ${PRICES.feeFloor} or more, on both plans.`,
    },
    GOODS_FAQ,
  ],

  finalCta: {
    icon: Sparkles,
    urgency: 'Every unanswered enquiry is a student who may join another class.',
    headline: 'More practice. Less admin.',
    subline: 'Set up your yoga booking page in minutes. Free to start, no card required, cancel anytime.',
    ctaText: 'Create My Booking Page',
  },

  headings: {
    problems: { eyebrow: 'The daily friction', title: 'Teaching a good class is the job.', titleAccent: 'Fee follow-ups shouldn’t be.' },
    features: { eyebrow: 'What you get', title: 'A booking page that works like your', titleAccent: 'own studio desk.' },
    testimonials: { title: 'Built for how independent teachers work.', subtitle: 'Hosts across professions use Meeticulous to get booked and paid without the admin.' },
  },

  madeFor: "India's Yoga Instructors",

  // No profession-specific quotes: real shared testimonials, nearest role first.
  testimonialRoles: ['Physiotherapist'],
};

export const getProfessionLanding = (slug) =>
  (slug && PROFESSION_LANDING[slug.toLowerCase()]) || null;

export default PROFESSION_LANDING;
