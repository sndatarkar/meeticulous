/**
 * professionLandingV2Data.js — content + per-page DESIGN config for the v2
 * /for/:profession template (ProfessionLandingV2.jsx).
 *
 * v2 vs v1: a richer, Timewheel-referenced structure (light/dark bands, numbered
 * sections, animated counters, a before/after slider, a "what you get" grid) AND
 * a per-page `design` block so each page can look genuinely DIFFERENT — not just
 * a different accent, but its own palette, hero layout variant, texture and dark
 * band. One engine, distinct skins.
 *
 * Routing: ProfessionLanding.jsx dispatches a slug here first; if a v2 entry
 * exists it renders v2, else it falls back to the v1 template. New v2 slugs must
 * also be added to scripts/prerender.mjs, public/llms.txt and Solutions.jsx.
 *
 * design:
 *   ink / accent / accentInk / accentCta / wash / surfaceDark / canvas — palette
 *   heroVariant — 'split' (copy + product mock) | 'stage' (centered + mock below)
 *   texture     — 'grid' | 'dots' | 'lines' | 'none' (hero background motif)
 *   wideLayout  — true → sections use the homepage width (home-wide: 80vw on lg+)
 *   skin        — 'studio' → photoStudioSkin.jsx · 'coworking' → coworkingSkin.jsx · 'conference' → conferenceSkin.jsx · 'driving' → drivingSkin.jsx · 'freelance' → freelanceSkin.jsx · 'language' → languageSkin.jsx · 'educator' → educatorSkin.jsx · 'creator' → creatorSkin.jsx · 'fitness' → fitnessSkin.jsx · 'yoga' → yogaSkin.jsx · 'therapist' → therapistSkin.jsx · 'tutor' → tutorSkin.jsx · 'photographer' → photographerSkin.jsx · 'event' → eventSkin.jsx · 'agency' → agencySkin.jsx
 *   heroDark    — optional CSS background: a dark hero with white copy
 *   heroFill    — true → on desktop the hero fills the first screen exactly (below the menu)
 */

import { GOODS_FAQ, REFUND_LINE } from './planFacts.js';
import { ogCard } from '../../config/ogImages.js';
import { PRICES } from '../../data/plans.js';
import { DEFAULT_THEME_COLOR } from '../../utils/themeUtils.js';

export const V2_LANDING = {
  'driving-schools': {
    slug: 'driving-schools',
    label: 'Driving Schools',
    madeFor: "India's Driving Schools",

    // ── Design — amber + asphalt, road-and-signs skin (drivingSkin.jsx) ───────
    design: {
      // Road palette: asphalt for text + dark surfaces, ONE signal yellow for signs,
      // lines and highlights (fills only), dark amber for accent text, pale yellow
      // bands. Red/green appear only on the traffic lights. All text pairs ≥ 4.5:1.
      ink: '#1C1C1A',
      accent: '#A86F00',
      accentInk: '#8A5A00',
      accentCta: '#1C1C1A',
      wash: '#FFF6D6',
      surfaceDark: '#1C1C1A',
      canvas: '#FFFDF6',
      heroVariant: 'split',
      texture: 'none',
      wideLayout: true,
      skin: 'driving',
      footerAccent: '#F5B700',
    },

    // ── SEO (commercial intent for Google) ───────────────────────────────────
    seo: {
      title: 'Driving School Booking Software in India | Meeticulous',
      description:
        'Let learners book car and two-wheeler lessons online. Driving school booking software for India: lessons paid upfront by UPI, WhatsApp reminders. Start free.',
      keywords:
        'driving school booking software, driving school management software india, online driving lesson booking, driving school app, book driving lessons online, driving instructor scheduling software, motor training school software',
      ogTitle: 'Still booking driving lessons over phone calls? Start free.',
      ogDescription:
        'Learners pick a lesson slot, pay online, and get reminded — automatically. The booking page every driving school in India should already have.',
      ogImage: ogCard('for-driving-schools'),
    },

    // ── Hero ──────────────────────────────────────────────────────────────────
    hero: {
      image: '/images/hero/driving-hero-wide.jpg',
      imageAlt: 'A driving instructor guiding a learner at the wheel of an L-plate car, with a friendly mascot on the dashboard.',
      // The car fills the right 40% of the photo. Narrow or squarish windows crop it hard:
      // anchored right, the text ran across the windscreen, so there the photo slides right
      // and the copy narrows. Wide windows show the whole car.
      imagePosition: 'object-[66%_100%] xl:[@media(min-aspect-ratio:3/2)]:object-right-bottom',
      copyWidth: 'lg:max-w-[34rem] xl:max-w-[42rem]',
      headline: '', // the H1 leads with the phrase people search for, as in seo.title
      headlineAccent: 'Driving school',
      headlineTail: 'booking software. Lessons booked without a phone call.',
      subline:
        'One link takes every lesson booking. Learners pick a car or two-wheeler slot, pay online, and the time locks instantly — so your phone stops ringing all day and no instructor hour goes to waste.',
      ctaText: 'Create Your Booking Page',
      microcopy: 'Free to start · No card needed · Live in minutes',
      audiences: ['Car lessons', 'Two-wheeler lessons', 'Refresher drives', 'Highway practice', 'Licence test prep'],
      mock: {
        brand: 'Sai Motor Driving School',
        tag: 'Kothrud, Pune · slots open',
        services: [
          { name: 'Car Lesson — 1 hr', meta: 'Per session · dual-control car', price: '₹600' },
          { name: 'Two-Wheeler Lesson', meta: 'Per session · scooter or bike', price: '₹400' },
          { name: 'Refresher Drive', meta: 'Per session · for licence holders', price: '₹800' },
        ],
      },
    },

    // ── Animated stat counters ────────────────────────────────────────────────
    stats: [
      { to: 24, suffix: '/7', label: 'Lesson slots bookable, even after the office shuts' },
      { to: 0, suffix: '%', label: 'Appointment commission on Pro' },
      { to: 5, prefix: '< ', suffix: ' min', label: 'To put your school online' },
      { to: 0, prefix: '₹', label: `To start. Then ${PRICES.starterCut} of each paid appointment` },
    ],

    // ── Why it works — numbered principles ────────────────────────────────────
    why: {
      eyebrow: 'Why it works',
      title: 'A lesson slot is stock that expires,',
      titleAccent: 'so sell it before it does.',
      lead: 'An empty instructor hour cannot be sold tomorrow. Meeticulous turns your timetable into a page learners can book and pay on at any time, so more of your hours get sold.',
      items: [
        { title: 'Learners book themselves', desc: 'Learners choose a car or two-wheeler lesson and a slot from your live availability — no calls, no WhatsApp back-and-forth with the office.' },
        { title: 'Fee paid before the lesson', desc: 'The lesson fee is collected at booking via UPI, card or netbanking. No cash to chase after the drive.' },
        { title: 'No clashing slots', desc: 'Every lesson slot locks the moment it is taken, so one car or instructor is never promised to two learners.' },
      ],
    },

    // ── The booking flow — numbered steps ─────────────────────────────────────
    flow: {
      eyebrow: 'How it works',
      title: 'A booking in three steps.',
      steps: [
        { title: 'Share your link', desc: 'Put one link on your website, Google profile, Instagram bio and WhatsApp. Learners need no app.' },
        { title: 'They book & pay', desc: 'A learner picks a lesson and a slot, pays the fee online, and the time locks instantly.' },
        { title: 'You just teach', desc: 'It lands on your Google Calendar, reminders go out automatically, and the money is already in.' },
      ],
    },

    // ── What you get — honest feature grid ────────────────────────────────────
    whatYouGet: {
      eyebrow: 'What you get',
      title: 'Everything a driving school needs.',
      lead: 'One page sells lessons, refreshers and practice drives — not just a calendar.',
      items: [
        { title: 'Online payments', desc: 'Collect the lesson fee upfront by UPI, card or netbanking.' },
        { title: 'Lesson-wise pricing', desc: 'List car, two-wheeler and refresher lessons separately, each with its own duration and price.' },
        { title: 'Live slot availability', desc: 'Learners see only the slots you have opened. Set your hours once and the page does the rest.' },
        { title: 'WhatsApp + email reminders', desc: 'Automatic reminders before every lesson cut no-shows and idle instructor hours.' },
        { title: 'Google Calendar sync', desc: 'Busy times blocked, bookings added — never double-booked.' },
        { title: 'Clear GST on fees', desc: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service.' },
        { title: 'Reviews & ratings', desc: 'Collect learner reviews that win the next enrolment.' },
        { title: 'Appear in Explore', desc: 'Once you are verified, your page can also show in Explore, where guests look for hosts.' },
      ],
      addons: ['Learner accounts', 'Digital products', 'Client CRM', 'Custom booking rules'],
    },

    // ── Before / After — the core pitch, as a comparison ──────────────────────
    beforeAfter: {
      eyebrow: 'Before / after',
      title: 'From phone calls to one clean link.',
      lead: 'Same school, two ways to run it. One of them fills your lesson slots.',
      before: [
        'Lessons booked over calls, WhatsApp and a paper diary',
        'Fees collected in cash on the day, or promised and forgotten',
        'Learners who skip a slot, leaving the car and instructor idle',
        'Office staff on the phone all day confirming timings',
      ],
      after: [
        'One link takes every lesson booking',
        'Fee paid upfront, confirmed instantly',
        'Automatic reminders go out before each lesson',
        'Staff freed to run the school, not the phone',
      ],
    },

    // ── Why Meeticulous — numbered conviction ─────────────────────────────────
    whyUs: {
      eyebrow: 'Why Meeticulous',
      title: 'Built for how Indian driving schools run.',
      items: [
        { title: `${PRICES.proCut} appointment commission on Pro`, desc: 'No Meeticulous platform commission on any lesson fee. You pay only the payment charge and tax.' },
        { title: 'Your learners are yours', desc: 'Learner and booking data stays private to your school — encrypted, never sold.' },
        { title: 'UPI, GST & WhatsApp', desc: 'Payments, clear GST on fees and reminders built for India, not bolted on.' },
        { title: 'Live in minutes', desc: 'Set up your booking page the same afternoon. No developer, no lock-in.' },
      ],
    },


    // ── FAQ (drives FAQPage schema) ───────────────────────────────────────────
    faq: [
      { q: 'What is the best driving school booking software in India?', a: `Meeticulous lets learners book car and two-wheeler lessons online, pay the fee upfront via UPI or card, and get automatic WhatsApp and email reminders. It syncs with Google Calendar and Pro takes ${PRICES.proCut} Meeticulous platform commission on appointments.` },
      { q: 'Can I list different lesson types with different prices?', a: 'Yes. Add each lesson — car, two-wheeler, refresher, highway practice — as its own service with its own duration and price. Learners pick the one they want and a free slot.' },
      { q: 'Can I run several cars at once?', a: 'Not in parallel yet. One account has one calendar, so two cars or two instructors cannot be booked for the same slot. Each car or instructor needs its own account for now.' },
      { q: 'Will it stop learners from skipping a booked lesson?', a: 'No tool can stop every no-show, but paying upfront and getting automatic WhatsApp and email reminders makes a missed lesson far less likely. The fee is already collected, so there is nothing to chase.' },
      { q: 'Do learners need an app or account to book?', a: 'No. Learners open your link, pick a lesson and a slot, and pay. It works straight from your website, Google profile, Instagram or WhatsApp.' },
      { q: 'How much does it cost?', a: `You can start free on Starter with a ${PRICES.starterCut} Meeticulous platform commission per paid booking, payment charge and tax included. ${PRICES.proCost} Pro takes that commission to ${PRICES.proCut}; on Pro, you pay only the payment charge and tax.` },
    ],

  },

  'conference-halls': {
    slug: 'conference-halls',
    label: 'Conference Halls',
    madeFor: "India's Conference Halls & Venues",

    // ── Design — corporate navy/blue, seating-chart skin (conferenceSkin.jsx) ──
    design: {
      ink: '#121C2E',
      accent: '#2563EB',
      accentInk: '#1E40AF',
      accentCta: '#1D4ED8',
      wash: '#EAF1FE',
      surfaceDark: '#0F1B33',
      canvas: '#FBFCFF',
      heroVariant: 'split',
      texture: 'none',
      wideLayout: true,
      skin: 'conference',
    },

    // ── SEO (commercial intent for Google) ───────────────────────────────────
    seo: {
      title: 'Conference Hall Booking Software in India | Meeticulous',
      description:
        'Let organisers check live availability and book your hall. Conference hall booking software for India: hourly to full-day slots paid via UPI. Free to start.',
      keywords:
        'conference hall booking software, seminar hall booking system india, venue booking software, meeting hall booking online, banquet hall booking software, boardroom booking system, book a conference hall online',
      ogTitle: 'Still answering "is the hall free?" all day? Start free.',
      ogDescription:
        'Organisers see live availability, book your hall, pay online, and the slot locks — automatically. The booking page every conference venue in India should already have.',
      ogImage: ogCard('for-conference-halls'),
    },

    // ── Hero ──────────────────────────────────────────────────────────────────
    hero: {
      image: '/images/hero/conference-hero-wide.jpg',
      copyWidth: 'lg:max-w-[30rem] xl:max-w-[42rem]',
      imageAlt: 'A presenter leading a meeting with two colleagues at a table in a bright office, with friendly mascots on a shelf.',
      headline: '', // the H1 leads with the phrase people search for, as in seo.title
      headlineAccent: 'Conference hall',
      headlineTail: 'booking software. Enquiries become confirmed bookings.',
      subline:
        'One link replaces the endless enquiry thread. Organisers check live availability, pick a slot, pay online, and the slot locks — so your sales desk stops answering "is it free on the 14th?" all week.',
      ctaText: 'Create Your Booking Page',
      microcopy: 'Free to start · No card needed · Live in minutes',
      audiences: ['Conference halls', 'Seminar rooms', 'Training rooms', 'Boardrooms', 'Event venues'],
      mock: {
        brand: 'Lotus Convention Centre',
        tag: 'Andheri East, Mumbai · available today',
        services: [
          { name: 'Seminar Hall, 1 hour', meta: 'Boardroom layout · projector + screen', price: '₹3,000' },
          { name: 'Seminar Hall, half day', meta: '4 hours · AV + podium', price: '₹12,000' },
          { name: 'Seminar Hall, full day', meta: '8 hours · stage + sound', price: '₹22,000' },
        ],
      },
    },

    // ── Animated stat counters ────────────────────────────────────────────────
    stats: [
      { to: 24, suffix: '/7', label: 'Slots booked, even when the sales desk is closed' },
      { to: 0, suffix: '%', label: 'Appointment commission on Pro' },
      { to: 5, prefix: '< ', suffix: ' min', label: 'To put your venue online' },
      { to: 0, prefix: '₹', label: `To start. Then ${PRICES.starterCut} of each paid appointment` },
    ],

    // ── Why it works — numbered principles ────────────────────────────────────
    why: {
      eyebrow: 'Why it works',
      title: 'An enquiry should end in a booking,',
      titleAccent: 'not a long thread.',
      lead: 'Organisers compare a few venues in an afternoon and book the one that answers first. Meeticulous gives them live availability and a way to pay on the spot.',
      items: [
        { title: 'Live availability', desc: 'Organisers see which slots are free right now — no "let me check and get back to you".' },
        { title: 'Paid upfront', desc: 'The booking fee is collected online via UPI, card or netbanking. A slot is held with money behind it, not a verbal yes.' },
        { title: 'No double-booked slots', desc: 'A slot locks the moment it is taken, and Google Calendar sync blocks your busy times.' },
      ],
    },

    // ── The booking flow — numbered steps ─────────────────────────────────────
    flow: {
      eyebrow: 'How it works',
      title: 'A booking in three steps.',
      steps: [
        { title: 'Share your link', desc: 'Put one link on your website, Google profile, venue listings and WhatsApp. Organisers need no app.' },
        { title: 'They book & pay', desc: 'An organiser picks a slot, pays the fee online, and the slot locks instantly.' },
        { title: 'You just host', desc: 'It lands on your Google Calendar, reminders go out automatically, and the money is already in.' },
      ],
    },

    // ── What you get — honest feature grid ────────────────────────────────────
    whatYouGet: {
      eyebrow: 'What you get',
      title: 'Everything the venue needs.',
      lead: 'One page sells hourly, half-day and full-day slots — not just a calendar.',
      items: [
        { title: 'Online payments', desc: 'Collect the booking fee upfront by UPI, card or netbanking.' },
        { title: 'Hourly, half-day & full-day', desc: 'Price your hall by slot length, from a one-hour meeting to a full-day conference of up to 8 hours.' },
        { title: 'One space, one calendar', desc: 'Built for one bookable hall per account. Each booking locks its slot so the same time can never be sold twice.' },
        { title: 'WhatsApp + email reminders', desc: 'Automatic reminders go out before the event so timings and setup stay on track.' },
        { title: 'Google Calendar sync', desc: 'Busy times blocked, bookings added — never double-booked.' },
        { title: 'Clear GST on fees', desc: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service.' },
        { title: 'Reviews & ratings', desc: 'Collect organiser reviews that win the next booking.' },
        { title: 'Appear in Explore', desc: 'Once you are verified, your page can also show in Explore, where guests look for hosts.' },
      ],
      addons: ['Guest accounts', 'Digital products', 'Client CRM', 'Custom booking rules'],
    },

    // ── Before / After — the core pitch, as a comparison ──────────────────────
    beforeAfter: {
      eyebrow: 'Before / after',
      title: 'From enquiry threads to one clean link.',
      lead: 'Same venue, two ways to run it. One of them confirms bookings while you sleep.',
      before: [
        'Availability checked over calls, emails and a shared sheet',
        'Dates held on a verbal yes, then lost to a faster venue',
        'Clashing bookings discovered a day before the event',
        'Sales desk answering the same "is it free?" question all week',
      ],
      after: [
        'Live availability on one link, 24/7',
        'Fee paid upfront, confirmed instantly',
        'Each slot locks the instant it is booked',
        'Sales desk freed to handle the big enquiries',
      ],
    },

    // ── Why Meeticulous — numbered conviction ─────────────────────────────────
    whyUs: {
      eyebrow: 'Why Meeticulous',
      title: 'Built for how Indian venues run.',
      items: [
        { title: `${PRICES.proCut} appointment commission on Pro`, desc: 'No Meeticulous platform commission on any hall booking. You pay only the payment charge and tax.' },
        { title: 'Your clients are yours', desc: 'Organiser and booking data stays private to your venue — encrypted, never sold.' },
        { title: 'UPI, GST & WhatsApp', desc: 'Payments, clear GST on fees and reminders built for India, not bolted on.' },
        { title: 'Live in minutes', desc: 'Set up your booking page the same afternoon. No developer, no lock-in.' },
      ],
    },


    // ── FAQ (drives FAQPage schema) ───────────────────────────────────────────
    faq: [
      { q: 'What is the best conference hall booking software in India?', a: `Meeticulous lets organisers check live availability and book your conference hall, seminar room or boardroom online, pay the fee upfront via UPI or card, and get automatic reminders. It syncs with Google Calendar and Pro takes ${PRICES.proCut} Meeticulous platform commission on appointments.` },
      { q: 'Can I price my hall by the hour, half day or full day?', a: 'Yes. Add each slot length as its own service with its own price — one hour, a half day, or a full day of up to 8 hours. Organisers book the exact slot and pay upfront.' },
      { q: 'Can I manage several halls on one booking page?', a: 'Not in parallel yet. Meeticulous is built for one bookable space per account: services on one account share a single calendar, so two halls cannot be booked for the same slot. Parallel booking across several halls is on our roadmap; until then a separate account per hall is the workaround. We would rather tell you upfront.' },
      { q: 'Do organisers need an app or account to book?', a: 'No. Organisers open your link, pick a slot, and pay. It works straight from your website, venue listing, Google profile or WhatsApp.' },
      { q: 'How much does it cost?', a: `You can start free on Starter with a ${PRICES.starterCut} Meeticulous platform commission per paid booking, payment charge and tax included. ${PRICES.proCost} Pro takes that commission to ${PRICES.proCut}; on Pro, you pay only the payment charge and tax.` },
    ],

  },

  'photo-studios': {
    slug: 'photo-studios',
    label: 'Photo Studios',
    madeFor: "India's Photo Studios & Photographers",

    // ── Design — creative magenta, dot texture, split hero ──────────────────
    design: {
      ink: '#111111',
      accent: '#C026D3',
      accentInk: '#9A1FA8',
      accentCta: '#9A1FA8',
      wash: '#FBEAFB',
      surfaceDark: '#1E0B22',
      canvas: '#FFFBFF',
      heroVariant: 'split',
      texture: 'dots',
      wideLayout: true,
      skin: 'studio',
    },

    // ── SEO (commercial intent for Google) ───────────────────────────────────
    seo: {
      title: 'Photo Studio Booking Software in India | Meeticulous',
      description:
        'Let clients book portrait sessions, product shoots and studio hire. Photo studio booking software for India: UPI upfront, WhatsApp reminders. Free to start.',
      keywords:
        'photo studio booking software, photography studio booking system india, studio rental booking, photographer booking app, book a photoshoot online, photo studio scheduling software, studio hire booking',
      ogTitle: 'Still booking shoots over Instagram DMs? Start free.',
      ogDescription:
        'Clients pick a slot, pay online, and the slot locks — automatically. The booking link every photo studio in India should already have in its bio.',
      ogImage: ogCard('for-photo-studios'),
    },

    // ── Hero ──────────────────────────────────────────────────────────────────
    hero: {
      image: '/images/hero/photostudio-hero-wide.webp',
      imageAlt: 'A photographer showing a client the shot on the camera at a studio desk with a lens, laptop, lighting and a friendly mascot.',
      headline: '', // the H1 leads with the phrase people search for, as in seo.title
      headlineAccent: 'Photo studio',
      headlineTail: 'booking software. Sessions paid before the shoot.',
      subline:
        'One link for every session. Clients pick a portrait slot, a product shoot or an hourly studio hire, pay online, and the slot locks — so you spend your day behind the lens, not in the DMs.',
      ctaText: 'Create Your Booking Page',
      microcopy: 'Free to start · No card needed · Live in minutes',
      audiences: ['Portrait sessions', 'Product shoots', 'Studio hire', 'Family & maternity', 'Brand & fashion'],
      mock: {
        brand: 'Lumen Studio',
        tag: 'Indiranagar, Bengaluru · slots open',
        services: [
          { name: 'Portrait Session', meta: 'Per session · 1 hr · edited photos', price: '₹2,500' },
          { name: 'Studio Hire', meta: 'Per hour · lights + backdrops', price: '₹900' },
          { name: 'Product Shoot', meta: 'Half day · up to 20 products', price: '₹6,500' },
        ],
      },
    },

    // ── Animated stat counters ────────────────────────────────────────────────
    stats: [
      { to: 24, suffix: '/7', label: 'Shoots booked, even while you are mid-session' },
      { to: 0, suffix: '%', label: 'Appointment commission on Pro' },
      { to: 5, prefix: '< ', suffix: ' min', label: 'To put your studio online' },
      { to: 0, prefix: '₹', label: `To start. Then ${PRICES.starterCut} of each paid appointment` },
    ],

    // ── Why it works — numbered principles ────────────────────────────────────
    why: {
      title: 'Clients decide on the spot,',
      titleAccent: 'so let them book on the spot.',
      lead: 'Someone loves your portfolio at 11pm and wants a date. Meeticulous turns that moment into a paid booking instead of a DM you answer tomorrow.',
      items: [
        { title: 'Self-serve booking', desc: 'Clients pick a session type and a slot from your live availability — no endless "which dates are free?" messages.' },
        { title: 'Paid upfront', desc: 'The booking fee is collected online via UPI, card or netbanking. A booked slot is a paid slot, not a maybe.' },
        { title: 'No clashing shoots', desc: 'Every slot locks the moment it is taken, so the studio is never promised to two clients.' },
      ],
    },

    // ── The booking flow — numbered steps ─────────────────────────────────────
    flow: {
      title: 'A booking in three steps.',
      steps: [
        { title: 'Share your link', desc: 'Put one link in your Instagram bio, website, Google profile and WhatsApp. Clients need no app.' },
        { title: 'They book & pay', desc: 'A client picks a session and a slot, pays the fee online, and the slot locks instantly.' },
        { title: 'You just shoot', desc: 'It lands on your Google Calendar, reminders go out automatically, and the money is already in.' },
      ],
    },

    // ── What you get — honest feature grid ────────────────────────────────────
    whatYouGet: {
      title: 'Everything the studio needs.',
      lead: 'One page sells sessions, shoots and studio hire — not just a calendar.',
      items: [
        { title: 'Online payments', desc: 'Collect the booking fee upfront by UPI, card or netbanking.' },
        { title: 'Session-wise pricing', desc: 'List portraits, product shoots, family sessions and studio hire separately, each with its own duration and price.' },
        { title: 'Studio hire by the hour', desc: 'Photographers and creators book your space and gear by the hour and pay upfront.' },
        { title: 'WhatsApp + email reminders', desc: 'Automatic reminders before every shoot mean clients arrive on time and ready.' },
        { title: 'Google Calendar sync', desc: 'Busy times blocked, bookings added — never double-booked.' },
        { title: 'Clear GST on fees', desc: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service.' },
        { title: 'Reviews & ratings', desc: 'Collect client reviews that win the next shoot.' },
        { title: 'Appear in Explore', desc: 'Once you are verified, your page can also show in Explore, where guests look for hosts.' },
      ],
      addons: ['Client accounts', 'Digital products', 'Client CRM', 'Custom booking rules'],
    },

    // ── Before / After — the core pitch, as a comparison ──────────────────────
    beforeAfter: {
      title: 'From DM chaos to one clean link.',
      lead: 'Same studio, two ways to run it. One of them keeps you shooting.',
      before: [
        'Dates negotiated across Instagram DMs, calls and WhatsApp',
        'Advances promised, then a client ghosts on shoot day',
        'Double-booked studio slots and awkward apologies',
        'Hours lost replying to the same availability question',
      ],
      after: [
        'One link in your bio takes every booking',
        'Fee paid upfront, confirmed instantly',
        'Each slot locks the instant it is booked',
        'More hours behind the lens, fewer in the inbox',
      ],
    },

    // ── Why Meeticulous — numbered conviction ─────────────────────────────────
    whyUs: {
      title: 'Built for how Indian studios work.',
      items: [
        { title: `${PRICES.proCut} appointment commission on Pro`, desc: 'No Meeticulous platform commission on any shoot. You pay only the payment charge and tax.' },
        { title: 'Your clients are yours', desc: 'Client and booking data stays private to your studio — encrypted, never sold.' },
        { title: 'UPI, GST & WhatsApp', desc: 'Payments, clear GST on fees and reminders built for India, not bolted on.' },
        { title: 'Live in minutes', desc: 'Set up your booking page the same afternoon. No developer, no lock-in.' },
      ],
    },


    // ── FAQ (drives FAQPage schema) ───────────────────────────────────────────
    faq: [
      { q: 'What is the best photo studio booking software in India?', a: `Meeticulous lets clients book portrait sessions, product shoots and studio hire online, pay the fee upfront via UPI or card, and get automatic WhatsApp and email reminders. It syncs with Google Calendar and Pro takes ${PRICES.proCut} Meeticulous platform commission on appointments.` },
      { q: 'Can I rent my studio by the hour and sell shoots too?', a: 'Yes. Add studio hire as an hourly service and each shoot type — portraits, products, family sessions — as its own service with its own duration and price. Everything shares one live calendar, so a studio hire and a shoot cannot run in the same slot.' },
      { q: 'Can I take bookings from my Instagram bio?', a: 'Yes. Meeticulous gives you one booking link you can put in your Instagram bio, website, Google profile or WhatsApp. Clients tap it, choose a slot and pay — no app or sign-up call needed.' },
      { q: 'Will it block my calendar when I am already booked?', a: 'Yes. With Google Calendar sync your busy times are blocked automatically and every new booking is added, so a client can never book a slot you are already on.' },
      { q: 'How much does it cost?', a: `You can start free on Starter with a ${PRICES.starterCut} Meeticulous platform commission per paid booking, payment charge and tax included. ${PRICES.proCost} Pro takes that commission to ${PRICES.proCut}; on Pro, you pay only the payment charge and tax.` },
    ],

  },

  'coaches': {
    slug: 'coaches',
    label: 'Coaches & Mentors',
    madeFor: "India's Coaches & Mentors",

    // ── Design — calm green + sunrise, grid texture, coach skin (coachSkin.jsx) ─
    design: {
      ink: '#0F241C',
      accent: '#10B981',
      accentInk: '#047857',
      accentCta: '#047857',
      wash: '#E7F7F0',
      surfaceDark: '#072019',
      canvas: '#FAFEFC',
      heroVariant: 'split',
      texture: 'grid',
      wideLayout: true,
      skin: 'coach',
    },

    // ── SEO (commercial intent for Google) ───────────────────────────────────
    seo: {
      title: 'Booking Software for Coaches in India | Meeticulous',
      description:
        'Let clients book coaching sessions online. Booking software for coaches and mentors in India: slots paid upfront via UPI, WhatsApp reminders. Free to start.',
      keywords:
        'booking software for coaches, coaching appointment booking software, coach scheduling software india, online session booking for coaches, mentor booking app, life coach booking system, career coach scheduling tool',
      ogTitle: 'Still scheduling coaching sessions over WhatsApp? Start free.',
      ogDescription:
        'Clients pick a time, pay before the session, and get reminded — automatically. The booking page every coach in India should already have.',
      ogImage: ogCard('for-coaches'),
    },

    // ── Hero ──────────────────────────────────────────────────────────────────
    hero: {
      headline: 'Appointment booking software for',
      headlineAccent: 'coaches.',
      headlineTail: 'Clients book without the back-and-forth.',
      subline:
        `One link for every session. Clients pick a time that works, pay online, and the slot lands on your calendar — so you spend your energy coaching, not scheduling and chasing fees. Pro takes ${PRICES.proCut} commission on appointments.`,
      ctaText: 'Create Your Booking Page',
      microcopy: 'Free to start · No card needed · Live in minutes',
      image: '/images/hero/coach-hero-wide.webp',
      imageAlt: 'A coach reviewing goals with a client on a tablet, with a trophy and progress charts behind them.',
      imagePosition: 'object-[50%_85%]',
      audiences: ['Career coaches', 'Life coaches', 'Business mentors', 'Wellness coaches', 'Interview prep'],
      mock: {
        brand: 'Riya Menon Coaching',
        tag: 'Career & leadership coach · booking open',
        services: [
          { name: 'Intro Session', meta: '30 min · get to know your goals', price: '₹500' },
          { name: 'Career Strategy Session', meta: '60 min · one-to-one', price: '₹2,500' },
          { name: 'Mock Interview', meta: '45 min · with written feedback', price: '₹1,500' },
        ],
      },
    },

    // ── Animated stat counters ────────────────────────────────────────────────
    stats: [
      { to: 24, suffix: '/7', label: 'Sessions booked, even while you are with a client' },
      { to: 0, suffix: '%', label: 'Appointment commission on Pro' },
      { to: 5, prefix: '< ', suffix: ' min', label: 'To put your practice online' },
      { to: 0, prefix: '₹', label: `To start. Then ${PRICES.starterCut} of each paid appointment` },
    ],

    // ── Why it works — numbered principles ────────────────────────────────────
    why: {
      eyebrow: 'Why it works',
      title: 'Your time is the product,',
      titleAccent: 'so stop spending it on scheduling.',
      lead: 'Every "does Thursday work?" message is time you are not coaching. Meeticulous lets clients choose from your real availability and pay before the session.',
      items: [
        { title: 'Clients book themselves', desc: 'Clients pick a session and a time from your live availability — no back-and-forth to find a slot that works.' },
        { title: 'Paid before the session', desc: 'The fee is collected at booking via UPI, card or netbanking. No awkward payment reminders afterwards.' },
        { title: 'No overlaps', desc: 'Sync Google Calendar and your busy times are blocked automatically, so nobody books over your other commitments.' },
      ],
    },

    // ── The booking flow — numbered steps ─────────────────────────────────────
    flow: {
      eyebrow: 'How it works',
      title: 'A booking in three steps.',
      steps: [
        { title: 'Share your link', desc: 'Put one link in your email signature, LinkedIn, Instagram bio and WhatsApp. Clients need no app.' },
        { title: 'They book & pay', desc: 'A client picks a session and a time, pays the fee online, and the slot locks instantly.' },
        { title: 'You just coach', desc: 'It lands on your Google Calendar, reminders go out automatically, and the money is already in.' },
      ],
    },

    // ── What you get — honest feature grid ────────────────────────────────────
    whatYouGet: {
      eyebrow: 'What you get',
      title: 'Everything a coaching practice needs.',
      lead: 'One page sells intro calls, full sessions and mock interviews — not just a calendar.',
      items: [
        { title: 'Online payments', desc: 'Collect the session fee upfront by UPI, card or netbanking.' },
        { title: 'Session types & pricing', desc: 'List intro calls, one-to-one sessions and mock interviews separately, each with its own duration and price.' },
        { title: 'Your hours, your rules', desc: 'Set the days and hours you coach. Clients only see the slots you have opened.' },
        { title: 'WhatsApp + email reminders', desc: 'Automatic reminders before every session cut no-shows.' },
        { title: 'Google Calendar sync', desc: 'Busy times blocked, bookings added — never double-booked.' },
        { title: 'Clear GST on fees', desc: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service.' },
        { title: 'Reviews & ratings', desc: 'Collect client reviews that win the next enquiry.' },
        { title: 'Appear in Explore', desc: 'Once you are verified, your page can also show in Explore, where guests look for hosts.' },
      ],
      addons: ['Client accounts', 'Digital products', 'Client CRM', 'Custom booking rules'],
    },

    // ── Before / After — the core pitch, as a comparison ──────────────────────
    beforeAfter: {
      eyebrow: 'Before / after',
      title: 'From scheduling back-and-forth to one clean link.',
      lead: 'Same practice, two ways to run it. One of them gives you your evenings back.',
      before: [
        'Sessions scheduled over a dozen WhatsApp and email messages',
        'Fees chased by hand after the session, or quietly waived',
        'Clients who forget, leaving you waiting on the call',
        'Evenings spent managing the calendar instead of resting',
      ],
      after: [
        'One link takes every session booking',
        'Fee paid upfront, confirmed instantly',
        'Automatic reminders go out before every session',
        'Your time spent on coaching, not coordination',
      ],
    },

    // ── Why Meeticulous — numbered conviction ─────────────────────────────────
    whyUs: {
      eyebrow: 'Why Meeticulous',
      title: 'Built for how Indian coaches work.',
      items: [
        { title: `${PRICES.proCut} appointment commission on Pro`, desc: 'No Meeticulous platform commission on any session. You pay only the payment charge and tax.' },
        { title: 'Your clients are yours', desc: 'Client and session data stays private to your practice — encrypted, never sold.' },
        { title: 'UPI, GST & WhatsApp', desc: 'Payments, clear GST on fees and reminders built for India, not bolted on.' },
        { title: 'Live in minutes', desc: 'Set up your booking page the same afternoon. No developer, no lock-in.' },
      ],
    },


    // ── FAQ (drives FAQPage schema) ───────────────────────────────────────────
    faq: [
      { q: 'What is the best booking software for coaches in India?', a: `Meeticulous lets clients book coaching and mentoring sessions online, pay the fee upfront via UPI or card, and get automatic WhatsApp and email reminders. It syncs with Google Calendar and Pro takes ${PRICES.proCut} Meeticulous platform commission on appointments.` },
      { q: 'Can I offer an intro call and longer paid sessions?', a: 'Yes. Add each offering — an intro session, a one-to-one session, a mock interview — as its own service with its own duration and price. Clients pick the one they want and a free time.' },
      { q: 'Can clients book from LinkedIn or Instagram?', a: 'Yes. You get one booking link to put in your LinkedIn profile, Instagram bio, email signature or WhatsApp. Clients tap it, choose a time and pay — no app or sign-up call needed.' },
      { q: 'Will it stop clients from booking over my other commitments?', a: 'Yes. With Google Calendar sync your busy times are blocked automatically and every new booking is added, so clients only see the times you are really free.' },
      { q: 'How much does it cost?', a: `You can start free on Starter with a ${PRICES.starterCut} Meeticulous platform commission per paid booking, payment charge and tax included. ${PRICES.proCost} Pro takes that commission to ${PRICES.proCut}; on Pro, you pay only the payment charge and tax.` },
      GOODS_FAQ,
    ],

  },
  'content-creators': {
    slug: 'content-creators',
    label: 'Content Creators',
    madeFor: "India's Content Creators",

    // ── Design — violet + brand red on deep ink, creator-feed skin (creatorSkin.jsx)
    design: {
      // Deep ink for text + dark bands; violet for buttons, accent text and icons;
      // brand maroon (light surfaces) + a crimson of it (on dark) for red accents; lavender
      // bands. All text pairs ≥ 4.5:1. Every section uses the full content width.
      ink: '#17111F',
      accent: '#7C3AED',
      accentInk: '#6D28D9',
      accentCta: '#6D28D9',
      wash: '#F3EEFF',
      surfaceDark: '#17111F',
      canvas: '#FCFBFF',
      heroVariant: 'split',
      texture: 'none',
      wideLayout: true,
      skin: 'creator',
      footerAccent: '#C4B5FD',
    },

    // ── SEO (commercial intent for Google) ───────────────────────────────────
    seo: {
      title: 'Booking Software for Content Creators in India | Meeticulous',
      description:
        'Turn followers into paid calls. Booking software for content creators in India: strategy calls and mentoring paid upfront via UPI, with reminders. Start free.',
      keywords:
        'booking software for content creators, paid calls for creators, creator booking page india, monetise instagram followers, 1:1 call booking app, link in bio booking, sell consultation calls online, youtuber appointment booking',
      ogTitle: 'Still negotiating your rate in the DMs? Get paid before the call.',
      ogDescription:
        'One link in your bio: followers and brands pick a slot, pay upfront and book a call with you. The creator booking page that runs itself, free to start.',
      ogImage: ogCard('for-content-creators'),
    },

    // ── Hero ──────────────────────────────────────────────────────────────────
    hero: {
      headline: 'Appointment booking software for',
      headlineAccent: 'content creators.',
      headlineTail: 'DMs become paid calls.',
      subline:
        'Stop haggling over rates in your inbox. One link lets followers, brands and fellow creators pick a slot, pay upfront and book — strategy calls, content audits, paid Q&As and mentoring, all on autopilot.',
      ctaText: 'Create Your Booking Page',
      microcopy: 'Free to start · No card needed · Live in minutes',
      image: '/images/hero/creator-hero-wide.webp',
      imageAlt: 'Two content creators filming a video at a desk with a camera on a tripod, laptop and ring light.',
      imagePosition: 'object-bottom',
      audiences: ['YouTubers', 'Instagram creators', 'Podcasters', 'Newsletter writers', 'Creator coaches'],
      mock: {
        brand: 'Riya Sethi Studio',
        tag: 'Creator coach · Mumbai · online calls',
        services: [
          { name: 'Content Audit Call', meta: '30 min · 1:1 feedback on your channel', price: '₹1,500' },
          { name: 'Brand Strategy Session', meta: '45 min · pricing + pitch help', price: '₹2,500' },
          { name: 'Paid Q&A Call', meta: '20 min · ask me anything', price: '₹800' },
        ],
      },
    },

    // ── Animated stat counters ────────────────────────────────────────────────
    stats: [
      { to: 24, suffix: '/7', label: 'Paid calls booked while you are editing, travelling or asleep' },
      { to: 0, suffix: '%', label: 'Meeticulous platform commission on Pro appointments' },
      { to: 5, prefix: '< ', suffix: ' min', label: 'To turn your bio link into a bookable page' },
      { to: 0, prefix: '₹', label: `To start. Then ${PRICES.starterCut} of each paid appointment` },
    ],

    // ── Why it works — numbered principles ────────────────────────────────────
    why: {
      eyebrow: 'Why it works',
      title: 'Your audience wants a clear next step,',
      titleAccent: 'not a long DM thread.',
      lead: 'Followers who want your time should be able to book it in ten seconds. Meeticulous turns your availability into a page that books, bills and reminds on its own.',
      items: [
        { title: 'One link for your bio', desc: 'Pin it in your Instagram bio, YouTube description or link-in-bio page. People pick a call type and a time — no back-and-forth.' },
        { title: 'Paid before the call', desc: 'The fee is collected at booking via UPI, card or netbanking. No "I will pay after" and no chasing.' },
        { title: 'Your shoot days stay safe', desc: 'Google Calendar sync blocks the times you are busy, so nobody books a call over a shoot or a deadline.' },
      ],
    },

    // ── The booking flow — numbered steps ─────────────────────────────────────
    flow: {
      eyebrow: 'How it works',
      title: 'A booking in three steps.',
      steps: [
        { title: 'Share your link', desc: 'Drop one link in your bio, video descriptions and WhatsApp. Nothing for your followers to install.' },
        { title: 'They book & pay', desc: 'A follower or brand picks a call type and slot, pays online, and the time locks instantly.' },
        { title: 'You just show up', desc: 'It lands on your Google Calendar, reminders go out automatically, and the fee is already paid.' },
      ],
    },

    // ── What you get — honest feature grid ────────────────────────────────────
    whatYouGet: {
      eyebrow: 'What you get',
      title: 'Everything a creator business needs.',
      lead: 'One page for every paid way of working with you — not just a calendar.',
      items: [
        { title: 'Online payments', desc: 'Collect the full fee upfront by UPI, card or netbanking.' },
        { title: 'Paid 1:1 calls', desc: 'Price strategy calls, audits and mentoring by the session, each with its own duration.' },
        { title: 'Brand discovery slots', desc: 'Give sponsors a bookable slot instead of a long rate-card thread.' },
        { title: 'WhatsApp + email reminders', desc: 'Automatic reminders before every call cut no-shows.' },
        { title: 'Google Calendar sync', desc: 'Busy times blocked, bookings added — never double-booked.' },
        { title: 'Clear GST on fees', desc: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service.' },
        { title: 'Reviews & ratings', desc: 'Collect reviews from people you have worked with to win the next booking.' },
        { title: 'Appear in Explore', desc: 'Once you are verified, your page can also show in Explore, where guests look for hosts.' },
      ],
      addons: ['Fan accounts', 'Digital products', 'Client CRM', 'Custom booking rules'],
    },

    // ── Before / After — the core pitch, as a comparison ──────────────────────
    beforeAfter: {
      eyebrow: 'Before / after',
      title: 'From DM chaos to one clean link.',
      lead: 'Same audience, two ways to monetise it. One of them books itself.',
      before: [
        'Rates and slots negotiated across DMs, email and WhatsApp',
        'Calls promised "after the payment" that never quite arrives',
        'Calls clashing with shoot days and edit deadlines',
        'Hours lost answering the same pricing questions',
      ],
      after: [
        'One link takes every call booking',
        'Fee paid upfront, confirmed instantly',
        'Google Calendar blocks your shoot days for you',
        'Your time goes back into making content',
      ],
    },

    // ── Why Meeticulous — numbered conviction ─────────────────────────────────
    whyUs: {
      eyebrow: 'Why Meeticulous',
      title: 'Built for how Indian creators earn.',
      items: [
        { title: `${PRICES.proCut} appointment commission on Pro`, desc: 'No Meeticulous platform commission on any paid call. You pay only the payment charge and tax.' },
        { title: 'Your audience is yours', desc: 'Client and booking data stays private to you — encrypted, never sold.' },
        { title: 'UPI, GST & WhatsApp', desc: 'Payments, clear GST on fees and reminders built for India, not bolted on.' },
        { title: 'Live in minutes', desc: 'Set up your booking page before your next upload. No developer, no lock-in.' },
      ],
    },


    // ── FAQ (drives FAQPage schema) ───────────────────────────────────────────
    faq: [
      { q: 'What is the best booking software for content creators in India?', a: `Meeticulous lets you publish one booking page where followers, brands and clients pick a call type and a time, then pay upfront via UPI, card or netbanking. It sends automatic WhatsApp and email reminders, syncs with Google Calendar and Pro takes ${PRICES.proCut} Meeticulous platform commission on appointments.` },
      { q: 'Can I charge for 1:1 calls with my followers?', a: 'Yes. Add each call type — a content audit, a strategy session, a paid Q&A — as its own service with its own price and duration. People pay when they book, so you are paid before the call starts.' },
      { q: 'Can brands book a discovery call with me?', a: 'Yes. Add a brand or collaboration call as a service and share the link in your media kit or bio. Sponsors choose a slot from your live availability instead of going back and forth over email.' },
      { q: 'Where do I put my booking link?', a: 'Anywhere you already share links — your Instagram bio, YouTube video descriptions, link-in-bio page, newsletter or WhatsApp. People open the link, pick a slot and pay; there is no app for them to install.' },
      { q: 'How much does it cost?', a: `You can start free on Starter with a ${PRICES.starterCut} Meeticulous platform commission per paid booking, payment charge and tax included. ${PRICES.proCost} Pro takes that commission to ${PRICES.proCut}; on Pro, you pay only the payment charge and tax.` },
      GOODS_FAQ,
    ],

  },

  'educators': {
    slug: 'educators',
    label: 'Educators',
    madeFor: "India's Tutors & Educators",

    // ── Design — navy ink + red pen + pencil yellow, notebook skin (educatorSkin.jsx)
    design: {
      // Navy ink for text, dark bands and buttons; ink blue for accent text + icons;
      // red pen only for margins and marks; pencil yellow only as a highlighter
      // behind navy text. All text pairs ≥ 4.5:1.
      ink: '#1B2A4A',
      accent: '#2F4A8A',
      accentInk: '#2F4A8A',
      accentCta: '#1B2A4A',
      wash: '#EEF2FA',
      surfaceDark: '#14213D',
      canvas: '#FFFEF8',
      heroVariant: 'split',
      texture: 'none',
      wideLayout: true,
      skin: 'educator',
      footerAccent: '#F2C230',
    },

    // ── SEO (commercial intent for Google) ───────────────────────────────────
    seo: {
      title: 'Educator & Tutor Booking Software in India | Meeticulous',
      description:
        'Let students and parents book classes online. Booking software for educators in India: trial classes and coaching slots paid upfront via UPI. Free to start.',
      keywords:
        'booking software for educators, tutor booking software india, class scheduling app, online tutoring booking system, coaching class booking, tuition fee collection online, doubt clearing session booking, tutor appointment app',
      ogTitle: 'Still chasing tuition fees on WhatsApp? Let parents pay before the class.',
      ogDescription:
        'Parents and students pick a slot, pay online and get reminded — automatically. The class booking page every Indian tutor should already have, free to start.',
      ogImage: ogCard('for-educators'),
    },

    // ── Hero ──────────────────────────────────────────────────────────────────
    hero: {
      headline: 'Appointment booking software for',
      headlineAccent: 'educators.',
      headlineTail: 'Students book and pay online.',
      subline:
        'Parents and students pick a class slot, pay the fee upfront and get reminded automatically — so your evenings go to teaching, not to chasing fees and confirming timings.',
      ctaText: 'Create Your Booking Page',
      microcopy: 'Free to start · No card needed · Live in minutes',
      image: '/images/hero/educator-hero-wide.webp',
      imageAlt: 'An educator teaching a student on a laptop at a desk with books, a globe and stationery.',
      imagePosition: 'object-bottom',
      audiences: ['School tutors', 'Test-prep coaches', 'Skill trainers', 'Doubt sessions'],
      mock: {
        brand: 'Iyer Maths Classes',
        tag: 'Class 9–12 · Bengaluru · online + home',
        services: [
          { name: 'Trial Class — Maths', meta: '30 min · meet the teacher', price: '₹250' },
          { name: 'Doubt-Clearing Session', meta: '45 min · 1:1', price: '₹500' },
          { name: 'Board Exam Prep', meta: '60 min · focused revision', price: '₹900' },
        ],
      },
    },

    // ── Animated stat counters ────────────────────────────────────────────────
    stats: [
      { to: 24, suffix: '/7', label: 'Class slots booked, even while you are mid-lesson' },
      { to: 0, suffix: '%', label: 'Appointment commission on Pro' },
      { to: 5, prefix: '< ', suffix: ' min', label: 'To put your classes online' },
      { to: 0, prefix: '₹', label: `To start. Then ${PRICES.starterCut} of each paid appointment` },
    ],

    // ── Why it works — numbered principles ────────────────────────────────────
    why: {
      eyebrow: 'Why it works',
      title: 'A timetable should fill itself,',
      titleAccent: 'and bill itself.',
      lead: 'Parents want to reserve a slot in seconds, not wait for a reply between classes. Meeticulous turns your free hours into a page that books and collects the fee on its own.',
      items: [
        { title: 'Parents book in seconds', desc: 'Students and parents choose a class type and a time from your live availability — no calls, no WhatsApp ping-pong.' },
        { title: 'Fee in before the class', desc: 'The fee is collected at booking via UPI, card or netbanking. No month-end chasing.' },
        { title: 'No clashing slots', desc: 'Each slot locks the moment it is taken, and Google Calendar sync keeps your day free of surprises.' },
      ],
    },

    // ── The booking flow — numbered steps ─────────────────────────────────────
    flow: {
      eyebrow: 'How it works',
      title: 'A booking in three steps.',
      steps: [
        { title: 'Share your link', desc: 'Put one link on your website, Google profile and WhatsApp status. Nothing for parents to install.' },
        { title: 'They book & pay', desc: 'A parent or student picks a class and a time, pays online, and the slot locks instantly.' },
        { title: 'You just teach', desc: 'It lands on your Google Calendar, reminders go out automatically, and the fee is already in.' },
      ],
    },

    // ── What you get — honest feature grid ────────────────────────────────────
    whatYouGet: {
      eyebrow: 'What you get',
      title: 'Everything a teaching practice needs.',
      lead: 'One page runs trial classes, 1:1 lessons and doubt sessions — not just a calendar.',
      items: [
        { title: 'Online payments', desc: 'Collect the full fee upfront by UPI, card or netbanking.' },
        { title: 'Slot-based classes', desc: 'Offer 1:1 classes and doubt sessions, each with its own duration and price.' },
        { title: 'Trial & demo classes', desc: 'Let new students book a low-priced trial class without a phone call.' },
        { title: 'WhatsApp + email reminders', desc: 'Automatic reminders before every class cut no-shows.' },
        { title: 'Google Calendar sync', desc: 'Busy times blocked, bookings added — never double-booked.' },
        { title: 'Clear GST on fees', desc: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service.' },
        { title: 'Reviews & ratings', desc: 'Collect parent and student reviews that bring in the next enquiry.' },
        { title: 'Appear in Explore', desc: 'Once you are verified, your page can also show in Explore, where guests look for hosts.' },
      ],
      addons: ['Student accounts', 'Digital products', 'Client CRM', 'Custom booking rules'],
    },

    // ── Before / After — the core pitch, as a comparison ──────────────────────
    beforeAfter: {
      eyebrow: 'Before / after',
      title: 'From WhatsApp chaos to one clean link.',
      lead: 'Same classes, two ways to run them. One of them fills the timetable on its own.',
      before: [
        'Timings agreed over WhatsApp and forgotten by Friday',
        'Fees chased at the start of every month, some never paid',
        'Students skipping classes without a word',
        'Evenings lost to scheduling instead of teaching',
      ],
      after: [
        'One link shows your open slots to every parent',
        'Fee paid upfront, confirmed instantly',
        'Reminders go out on WhatsApp and email before each class',
        'Your evenings back for lesson prep',
      ],
    },

    // ── Why Meeticulous — numbered conviction ─────────────────────────────────
    whyUs: {
      eyebrow: 'Why Meeticulous',
      title: 'Built for how Indian educators teach.',
      items: [
        { title: `${PRICES.proCut} appointment commission on Pro`, desc: 'No Meeticulous platform commission on any class fee. You pay only the payment charge and tax.' },
        { title: 'Your students are yours', desc: 'Student and booking data stays private to you — encrypted, never sold.' },
        { title: 'UPI, GST & WhatsApp', desc: 'Payments, clear GST on fees and reminders built for India, not bolted on.' },
        { title: 'Live in minutes', desc: 'Set up your class page the same evening. No developer, no lock-in.' },
      ],
    },


    // ── FAQ (drives FAQPage schema) ───────────────────────────────────────────
    faq: [
      { q: 'What is the best booking software for educators in India?', a: `Meeticulous lets students and parents book trial classes, 1:1 sessions and coaching slots online, pay the fee upfront via UPI or card, and get automatic WhatsApp and email reminders. It syncs with Google Calendar and Pro takes ${PRICES.proCut} Meeticulous platform commission on appointments.` },
      { q: 'Can parents pay for a class before it starts?', a: 'Yes. The fee is collected when the slot is booked, via UPI, card or netbanking. You are paid before the class, not after a reminder.' },
      { q: 'Can I run group batches or workshops?', a: 'Not yet. Each slot takes one student, so group classes with shared seats are not supported today. It works best for trial classes, 1:1 lessons and doubt sessions.' },
      { q: 'Can I offer a trial class for new students?', a: 'Yes. Add a trial or demo class as its own service with a shorter duration and a lower price. New students book it themselves, with no phone call needed.' },
      { q: 'Does it work for online and in-person classes?', a: 'Yes. Add each class type as a service. You teach it online or in person as you prefer — the booking page handles the slot, the payment and the reminders either way.' },
      { q: 'How much does it cost?', a: `You can start free on Starter with a ${PRICES.starterCut} Meeticulous platform commission per paid booking, payment charge and tax included. ${PRICES.proCost} Pro takes that commission to ${PRICES.proCut}; on Pro, you pay only the payment charge and tax.` },
      GOODS_FAQ,
    ],

  },

  'musicians': {
    slug: 'musicians',
    label: 'Musicians',
    madeFor: "India's Musicians & Music Teachers",

    // ── Design — stage violet, lines texture, music skin (musicSkin.jsx) ─────
    design: {
      ink: '#1C1433',
      accent: '#7C3AED',
      accentInk: '#6D28D9',
      accentCta: '#6D28D9',
      wash: '#EFE9FC',
      surfaceDark: '#16102A',
      canvas: '#FDFBFF',
      heroVariant: 'split',
      texture: 'lines',
      wideLayout: true,
      skin: 'music',
    },

    // ── SEO (commercial intent for Google) ───────────────────────────────────
    seo: {
      title: 'Booking Software for Musicians in India | Meeticulous',
      description:
        'Take music lesson and gig bookings online. Booking software for musicians in India: lessons, studio hours and gig advances paid upfront via UPI. Free to start.',
      keywords:
        'booking software for musicians, music lesson booking app india, music teacher scheduling software, gig booking software, band booking page, studio hour booking, guitar class booking, vocal coaching booking',
      ogTitle: 'Your calendar should keep time. Take lesson and gig bookings online.',
      ogDescription:
        'Students and organisers pick a slot, pay upfront and get reminded — automatically. The booking page every Indian musician should already have.',
      ogImage: ogCard('for-musicians'),
    },

    // ── Hero ──────────────────────────────────────────────────────────────────
    hero: {
      headline: 'Appointment booking software for',
      headlineAccent: 'musicians.',
      headlineTail: 'Lessons paid before the first note.',
      subline:
        'Lessons, rehearsals, studio hours and gig enquiries, all on one link. Students and organisers pick a slot, pay upfront, and you get back to the music instead of the back-and-forth.',
      ctaText: 'Create Your Booking Page',
      microcopy: 'Free to start · No card needed · Live in minutes',
      sideImage: '/images/hero/music-hero.webp',
      imageAlt: 'Two musicians — one playing acoustic guitar, one singing into a mic — recording at a desk with a laptop.',
      audiences: ['Music teachers', 'Vocal coaches', 'Session players', 'Wedding bands', 'Producers'],
      mock: {
        brand: 'Karan Mehta Music',
        tag: 'Guitar & vocals · Delhi NCR · lessons + gigs',
        services: [
          { name: 'Guitar Lesson — 1:1', meta: '45 min · beginner to advanced', price: '₹800' },
          { name: 'Vocal Coaching', meta: '60 min · online or in studio', price: '₹1,000' },
          { name: 'Acoustic Gig — Booking Advance', meta: 'Weddings · cafes · private events', price: '₹5,000' },
        ],
      },
    },

    // ── Animated stat counters ────────────────────────────────────────────────
    stats: [
      { to: 24, suffix: '/7', label: 'Lessons and gigs booked, even mid-soundcheck' },
      { to: 0, suffix: '%', label: 'Appointment commission on Pro' },
      { to: 5, prefix: '< ', suffix: ' min', label: 'To put your music online' },
      { to: 0, prefix: '₹', label: `To start. Then ${PRICES.starterCut} of each paid appointment` },
    ],

    // ── Why it works — numbered principles ────────────────────────────────────
    why: {
      eyebrow: 'Why it works',
      title: 'Your calendar should keep time,',
      titleAccent: 'so you can keep the beat.',
      lead: 'Students want a lesson slot in ten seconds and organisers want a quick yes. Meeticulous turns your availability into a page that books, bills and reminds on its own.',
      items: [
        { title: 'Lessons, studio and gigs on one link', desc: 'Offer lesson slots, rehearsal hours and gig bookings together — each with its own price and duration.' },
        { title: 'Paid before the downbeat', desc: 'Students pay for the lesson and organisers pay your booking advance upfront, by UPI, card or netbanking.' },
        { title: 'No clashing gigs', desc: 'Google Calendar sync blocks busy times, so a lesson never lands on top of a soundcheck.' },
      ],
    },

    // ── The booking flow — numbered steps ─────────────────────────────────────
    flow: {
      eyebrow: 'How it works',
      title: 'A booking in three steps.',
      steps: [
        { title: 'Share your link', desc: 'Put one link on your Instagram, website and WhatsApp. Nothing for students or organisers to install.' },
        { title: 'They book & pay', desc: 'A student picks a lesson, or an organiser a gig slot, pays online, and the slot locks instantly.' },
        { title: 'You just play', desc: 'It lands on your Google Calendar, reminders go out automatically, and the money is already in.' },
      ],
    },

    // ── What you get — honest feature grid ────────────────────────────────────
    whatYouGet: {
      eyebrow: 'What you get',
      title: 'Everything a working musician needs.',
      lead: 'One page runs lessons, studio hours and gigs — not just a calendar.',
      items: [
        { title: 'Online payments', desc: 'Collect the full fee upfront by UPI, card or netbanking.' },
        { title: 'Lessons by the hour', desc: 'Set a price and duration for each lesson type; students book the exact slot.' },
        { title: 'Studio & rehearsal slots', desc: 'Price jam-room or studio time by the hour and let people book it themselves.' },
        { title: 'Gig booking advance', desc: 'List a service priced at your advance. The slot locks when it is paid; block the rest of the day in your calendar.' },
        { title: 'WhatsApp + email reminders', desc: 'Automatic reminders before every booking cut no-shows.' },
        { title: 'Google Calendar sync', desc: 'Busy times blocked, bookings added — never double-booked.' },
        { title: 'Clear GST on fees', desc: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service.' },
        { title: 'Reviews & discovery', desc: 'Collect student reviews and get listed on the Meeticulous Explore marketplace.' },
      ],
      addons: ['Student accounts', 'Digital products', 'Client CRM', 'Custom booking rules'],
    },

    // ── Before / After — the core pitch, as a comparison ──────────────────────
    beforeAfter: {
      eyebrow: 'Before / after',
      title: 'From scattered DMs to one clean link.',
      lead: 'Same music, two ways to run the business. One of them books itself.',
      before: [
        'Lesson timings sorted over WhatsApp and forgotten by the weekend',
        'Gig dates held on a verbal "confirmed" that never turns into money',
        'Studio hours clashing with a gig or a class',
        'Students ghosting after you reserved their slot',
      ],
      after: [
        'One link shows your lesson, studio and gig slots',
        'Fee or booking advance paid upfront, confirmed instantly',
        'Google Calendar blocks every gig and rehearsal for you',
        'Reminders cut no-shows and protect your practice time',
      ],
    },

    // ── Why Meeticulous — numbered conviction ─────────────────────────────────
    whyUs: {
      eyebrow: 'Why Meeticulous',
      title: 'Built for how Indian musicians work.',
      items: [
        { title: `${PRICES.proCut} appointment commission on Pro`, desc: 'No Meeticulous platform commission on any lesson or gig advance. You pay only the payment charge and tax.' },
        { title: 'Your students are yours', desc: 'Student, organiser and booking data stays private to you — encrypted, never sold.' },
        { title: 'UPI, GST & WhatsApp', desc: 'Payments, clear GST on fees and reminders built for India, not bolted on.' },
        { title: 'Live in minutes', desc: 'Set up your booking page before your next rehearsal. No developer, no lock-in.' },
      ],
    },


    // ── FAQ (drives FAQPage schema) ───────────────────────────────────────────
    faq: [
      { q: 'What is the best booking software for musicians in India?', a: `Meeticulous lets students book music lessons and organisers book gigs online, paying the fee or booking advance upfront via UPI or card. It sends automatic WhatsApp and email reminders, syncs with Google Calendar and Pro takes ${PRICES.proCut} Meeticulous platform commission on appointments.` },
      { q: 'Can I take lesson bookings and gig advances on the same page?', a: 'Yes. Add each as its own service — a 45-minute guitar lesson, a vocal coaching hour, a gig booking advance — each with its own price and duration. The price you list is what they pay at booking, so set the gig service at the advance and collect the rest yourself. A booking holds its own slot, up to 8 hours; block the date in your calendar to keep the full day free.' },
      { q: 'Can I rent out my studio or rehearsal room by the hour?', a: 'Yes. Add studio or jam-room time as an hourly service; people pick the exact slot and pay upfront. The slot locks instantly so it can never be double-booked. Studio hours and your lessons share one calendar.' },
      { q: 'Do students need an app to book?', a: 'No. Students and organisers open your link, pick a slot and pay. It works straight from your Instagram bio, website or WhatsApp.' },
      { q: 'How much does it cost?', a: `You can start free on Starter with a ${PRICES.starterCut} Meeticulous platform commission per paid booking, payment charge and tax included. ${PRICES.proCost} Pro takes that commission to ${PRICES.proCut}; on Pro, you pay only the payment charge and tax.` },
      GOODS_FAQ,
    ],

  },

  'language-teachers': {
    slug: 'language-teachers',
    label: 'Language Teachers',
    madeFor: "India's Language Teachers",

    // ── Design — passport green + terracotta, phrasebook skin (languageSkin.jsx) ─
    design: {
      // Passport green for dark bands + buttons, terracotta for stamps/icons (darker
      // terracotta for accent text), peach paper bands, gold foil only on the green.
      // All text pairs ≥ 4.5:1.
      ink: '#1E2A24',
      accent: '#B4532A',
      accentInk: '#963F1B',
      accentCta: '#1F5136',
      wash: '#FBEEE4',
      surfaceDark: '#16352A',
      canvas: '#FFFBF5',
      heroVariant: 'split',
      texture: 'none',
      wideLayout: true,
      skin: 'language',
      footerAccent: '#F4B184',
    },

    // ── SEO (commercial intent for Google) ───────────────────────────────────
    seo: {
      title: 'Language Teacher Booking Software in India | Meeticulous',
      description:
        'Let learners book lessons online. Booking software for language teachers in India: trial, 1:1 and exam-prep sessions paid upfront via UPI. Free to start.',
      keywords:
        'booking software for language teachers, language tutor booking app india, online language class scheduling, french tutor booking, spoken english class booking, german tutor scheduling, trial lesson booking, language teacher payment collection',
      ogTitle: 'Teaching a language, not chasing payments. Start free.',
      ogDescription:
        'Learners pick a time, pay for the lesson upfront and show up. The booking page every language tutor in India should already have.',
      ogImage: ogCard('for-language-teachers'),
    },

    // ── Hero ──────────────────────────────────────────────────────────────────
    hero: {
      image: '/images/hero/language-hero-wide.webp',
      copyWidth: 'lg:max-w-[32rem] xl:max-w-[42rem]',
      imageAlt: 'A language teacher holding a "Hello" flashcard for students in an English class, with a friendly mascot and grammar books.',
      headline: 'Appointment booking software for',
      headlineAccent: 'language teachers.',
      headlineTail: 'Lessons booked and paid online.',
      subline:
        'Learners pick a time, pay for the lesson upfront and show up — no more fixing times over WhatsApp or waiting on a transfer. Teach French, German, Japanese or English on a calendar that runs itself.',
      ctaText: 'Create Your Booking Page',
      microcopy: 'Free to start · No card needed · Live in minutes',
      audiences: ['French', 'German', 'Japanese', 'Spoken English', 'Exam prep'],
      mock: {
        brand: 'Lingua Lab by Ananya',
        tag: 'French & German · online · evenings + weekends',
        services: [
          { name: 'Trial Lesson', meta: '30 min · online · meet your tutor', price: '₹299' },
          { name: 'Conversation Practice', meta: '60 min · 1:1 speaking', price: '₹900' },
          { name: 'Exam Prep — DELF / Goethe', meta: '60 min · mock speaking + feedback', price: '₹1,200' },
        ],
      },
    },

    // ── Animated stat counters ────────────────────────────────────────────────
    stats: [
      { to: 24, suffix: '/7', label: 'Lessons booked, even while you are mid-class' },
      { to: 0, suffix: '%', label: 'Appointment commission on Pro' },
      { to: 5, prefix: '< ', suffix: ' min', label: 'To put your lessons online' },
      { to: 0, prefix: '₹', label: `To start. Then ${PRICES.starterCut} of each paid appointment` },
    ],

    // ── Why it works — numbered principles ────────────────────────────────────
    why: {
      eyebrow: 'Why it works',
      title: 'Learners should book a lesson in a tap,',
      titleAccent: 'not a long chat.',
      lead: 'A motivated learner who has to wait for a reply often drifts away. Meeticulous turns your free hours into a page that books and collects payment on its own.',
      items: [
        { title: 'Self-serve scheduling', desc: 'Learners choose a lesson type and a time from your live availability — no endless message threads about timings.' },
        { title: 'Paid before the lesson', desc: 'The fee is collected at booking via UPI, card or netbanking. No "I will transfer tonight".' },
        { title: 'A calendar that respects your day', desc: 'Google Calendar sync blocks busy times and adds every booking, so lessons never overlap.' },
      ],
    },

    // ── The booking flow — numbered steps ─────────────────────────────────────
    flow: {
      eyebrow: 'How it works',
      title: 'A booking in three steps.',
      steps: [
        { title: 'Share your link', desc: 'Put one link on your Instagram, website and WhatsApp profile. Learners book from their phone.' },
        { title: 'They book & pay', desc: 'A learner picks a lesson type and a time, pays online, and the slot locks instantly.' },
        { title: 'You just teach', desc: 'It lands on your Google Calendar, reminders go out automatically, and the fee is already in.' },
      ],
    },

    // ── What you get — honest feature grid ────────────────────────────────────
    whatYouGet: {
      eyebrow: 'What you get',
      title: 'Everything a language tutor needs.',
      lead: 'One page runs trial lessons, 1:1 classes and exam prep — not just a calendar.',
      items: [
        { title: 'Online payments', desc: 'Collect the full fee upfront by UPI, card or netbanking.' },
        { title: 'Online 1:1 lessons', desc: 'Set a price and duration for each lesson type and teach on the video app you already use.' },
        { title: 'Trial lessons', desc: 'Let new learners book a low-priced first lesson with no back-and-forth.' },
        { title: 'WhatsApp + email reminders', desc: 'Automatic reminders before every lesson cut no-shows.' },
        { title: 'Google Calendar sync', desc: 'Busy times blocked, bookings added — never double-booked.' },
        { title: 'Clear GST on fees', desc: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service.' },
        { title: 'Reviews & ratings', desc: 'Collect learner reviews that build trust with your next student.' },
        { title: 'Appear in Explore', desc: 'Once you are verified, your page can also show in Explore, where guests look for hosts.' },
      ],
      addons: ['Learner accounts', 'Digital products', 'Client CRM', 'Custom booking rules'],
    },

    // ── Before / After — the core pitch, as a comparison ──────────────────────
    beforeAfter: {
      eyebrow: 'Before / after',
      title: 'From WhatsApp admin to one clean link.',
      lead: 'Same lessons, two ways to run them. One of them fills your calendar on its own.',
      before: [
        'Lesson times renegotiated over WhatsApp every single week',
        'Fees pending until "I will transfer tonight"',
        'Learners vanishing at the last minute',
        'An hour of admin for every hour taught',
      ],
      after: [
        'One link shows every open lesson slot',
        'Lesson paid upfront, confirmed instantly',
        'WhatsApp and email reminders before every class',
        'More hours for teaching, less for admin',
      ],
    },

    // ── Why Meeticulous — numbered conviction ─────────────────────────────────
    whyUs: {
      eyebrow: 'Why Meeticulous',
      title: 'Built for how Indian tutors teach.',
      items: [
        { title: `${PRICES.proCut} appointment commission on Pro`, desc: 'No Meeticulous platform commission on any lesson. You pay only the payment charge and tax.' },
        { title: 'Your learners are yours', desc: 'Learner and booking data stays private to you — encrypted, never sold.' },
        { title: 'UPI, GST & WhatsApp', desc: 'Payments, clear GST on fees and reminders built for India, not bolted on.' },
        { title: 'Live in minutes', desc: 'Set up your lesson page the same evening. No developer, no lock-in.' },
      ],
    },


    // ── FAQ (drives FAQPage schema) ───────────────────────────────────────────
    faq: [
      { q: 'What is the best booking software for language teachers in India?', a: `Meeticulous lets learners book trial lessons, 1:1 classes and exam-prep sessions online, pay the fee upfront via UPI or card, and get automatic WhatsApp and email reminders. It syncs with Google Calendar and Pro takes ${PRICES.proCut} Meeticulous platform commission on appointments.` },
      { q: 'Can learners book a trial lesson?', a: 'Yes. Add a trial lesson as its own service with a shorter duration and a lower price. New learners book and pay for it online, with no messaging needed to find a time.' },
      { q: 'Does it work for online lessons?', a: 'Yes. Add each lesson type as a service with its own price and duration. You teach on whichever video app you already use — the booking page handles the slot, the payment and the reminders.' },
      { q: 'Can I teach more than one language from the same page?', a: 'Yes. Add each language or level — French beginner, German A1, spoken English — as a separate service with its own price, all under one link.' },
      { q: 'How much does it cost?', a: `You can start free on Starter with a ${PRICES.starterCut} Meeticulous platform commission per paid booking, payment charge and tax included. ${PRICES.proCost} Pro takes that commission to ${PRICES.proCut}; on Pro, you pay only the payment charge and tax.` },
      GOODS_FAQ,
    ],

  },
  'coworking-spaces': {
    slug: 'coworking-spaces',
    label: 'Coworking Spaces',
    madeFor: "India's Coworking Spaces",

    // ── Design — professional indigo, floor-plan skin (coworkingSkin.jsx) ────
    design: {
      ink: '#1E1B3A',
      accent: '#4F46E5',
      accentInk: '#3730A3',
      accentCta: '#4338CA',
      wash: '#EEF0FF',
      surfaceDark: '#17153A',
      canvas: '#FBFBFF',
      heroVariant: 'split',
      texture: 'none',
      wideLayout: true,
      skin: 'coworking',
    },

    // ── SEO (commercial intent for Google) ───────────────────────────────────
    seo: {
      title: 'Meeting Room Booking for Coworking Spaces | Meeticulous',
      description:
        'Let members book your meeting room online. Meeting room booking software for coworking spaces in India: paid upfront via UPI, with reminders. Free to start.',
      keywords:
        'meeting room booking software, meeting room booking system india, coworking meeting room booking, book a meeting room online, conference room scheduling, hourly meeting room booking',
      ogTitle: 'Still booking your meeting room over WhatsApp? Start free.',
      ogDescription:
        'Members book your meeting room, pay online, and get reminded — automatically. The booking page every coworking space in India should already have.',
      ogImage: ogCard('for-coworking-spaces'),
    },

    // ── Hero ──────────────────────────────────────────────────────────────────
    hero: {
      headline: 'Meeting room booking software for', // the phrase people search for, as in seo.title
      headlineAccent: 'coworking spaces.',
      headlineTail: 'Meeting rooms booked without a call.',
      subline:
        'One link takes every meeting room booking. Members pick a time, pay online, and the slot locks instantly — so your front desk stops juggling calls and your room stops sitting empty.',
      ctaText: 'Create Your Booking Page',
      microcopy: 'Free to start · No card needed · Live in minutes',
      image: '/images/hero/coworking-hero-wide.webp',
      imageAlt: 'Two colleagues chatting over a laptop at a desk in a bright coworking space.',
      imagePosition: 'object-bottom',
      audiences: ['Meeting rooms', 'Client meetings', 'Interviews', 'Team reviews', 'Training sessions'],
      mock: {
        brand: 'Eureka Coworking',
        tag: 'Baner, Pune · open now',
        services: [
          { name: 'Meeting Room, 1 hour', meta: 'Seats 6 · screen + whiteboard', price: '₹600' },
          { name: 'Meeting Room, 2 hours', meta: 'Seats 6 · screen + whiteboard', price: '₹1,100' },
          { name: 'Meeting Room, half day', meta: '4 hours · seats 6', price: '₹2,000' },
        ],
      },
    },

    // ── Animated stat counters ────────────────────────────────────────────────
    stats: [
      { to: 24, suffix: '/7', label: 'Room slots booked, even after the front desk clocks off' },
      { to: 0, suffix: '%', label: 'Appointment commission on Pro' },
      { to: 5, prefix: '< ', suffix: ' min', label: 'To put your room online' },
      { to: 0, prefix: '₹', label: `To start. Then ${PRICES.starterCut} of each paid appointment` },
    ],

    // ── Why it works — numbered principles ────────────────────────────────────
    why: {
      eyebrow: 'Why it works',
      title: 'A booking page should fill the room,',
      titleAccent: 'not just show it.',
      lead: 'Members want to reserve a room in ten seconds, not wait for a reply. Meeticulous turns your availability into a page that books and bills itself.',
      items: [
        { title: 'Self-serve booking', desc: 'Members pick a time from your live availability — no calls, no WhatsApp back-and-forth.' },
        { title: 'Paid upfront', desc: 'The fee is collected at booking via UPI, card or netbanking. No chasing payments at month-end.' },
        { title: 'Never double-booked', desc: 'A slot locks the moment it is taken, and Google Calendar sync blocks your busy times.' },
      ],
    },

    // ── The booking flow — numbered steps ─────────────────────────────────────
    flow: {
      eyebrow: 'How it works',
      title: 'A booking in three steps.',
      steps: [
        { title: 'Share your link', desc: 'Put one link on your website, Google profile and WhatsApp. No app for members to install.' },
        { title: 'They book & pay', desc: 'A member picks a time, pays the fee online, and the slot locks instantly.' },
        { title: 'You just host', desc: 'It lands on your Google Calendar, reminders go out automatically, and the money is already in.' },
      ],
    },

    // ── What you get — honest feature grid ────────────────────────────────────
    whatYouGet: {
      eyebrow: 'What you get',
      title: 'Everything your meeting room needs.',
      lead: 'One page takes the booking, the payment and the reminders — not just a calendar.',
      items: [
        { title: 'Online payments', desc: 'Collect the full fee upfront by UPI, card or netbanking.' },
        { title: 'Meeting-room booking', desc: 'Price the room by the hour or half day; members book the exact slot they need.' },
        { title: 'One room, one calendar', desc: 'Built for one bookable room per account. Each booking locks its slot so the same time can never be sold twice.' },
        { title: 'WhatsApp + email reminders', desc: 'Automatic reminders before every booking cut no-shows.' },
        { title: 'Google Calendar sync', desc: 'Busy times blocked, bookings added — never double-booked.' },
        { title: 'Clear GST on fees', desc: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service.' },
        { title: 'Reviews & ratings', desc: 'Collect member reviews that win the next booking.' },
        { title: 'Appear in Explore', desc: 'Once you are verified, your page can also show in Explore, where guests look for hosts.' },
      ],
      addons: ['Member accounts', 'Digital products', 'Client CRM', 'Custom booking rules'],
    },

    // ── Before / After — the core pitch, as a comparison ──────────────────────
    beforeAfter: {
      eyebrow: 'Before / after',
      title: 'From WhatsApp mess to one clean link.',
      lead: 'Same room, two ways to run it. One of them fills the slots on its own.',
      before: [
        'Bookings scattered across calls, DMs and a paper register',
        'Payments chased at month-end, some never collected',
        'Double-booked meeting rooms and awkward clashes',
        'Front desk tied up confirming slots all day',
      ],
      after: [
        'One link takes every meeting room booking',
        'Fee paid upfront, confirmed instantly',
        'Each slot locks the instant it is booked',
        'Front desk freed to actually host members',
      ],
    },

    // ── Why Meeticulous — numbered conviction ─────────────────────────────────
    whyUs: {
      eyebrow: 'Why Meeticulous',
      title: 'Built for how Indian spaces run.',
      items: [
        { title: `${PRICES.proCut} appointment commission on Pro`, desc: 'No Meeticulous platform commission on any booking. You pay only the payment charge and tax.' },
        { title: 'Your members are yours', desc: 'Member and booking data stays private to your space — encrypted, never sold.' },
        { title: 'UPI, GST & WhatsApp', desc: 'Payments, clear GST on fees and reminders built for India, not bolted on.' },
        { title: 'Live in minutes', desc: 'Set up your booking page the same afternoon. No developer, no lock-in.' },
      ],
    },


    // ── FAQ (drives FAQPage schema) ───────────────────────────────────────────
    faq: [
      { q: 'What is the best meeting room booking software for coworking spaces in India?', a: `Meeticulous lets your members book your meeting room online, pay the fee upfront via UPI or card, and get automatic WhatsApp and email reminders. It syncs with Google Calendar and Pro takes ${PRICES.proCut} Meeticulous platform commission on appointments.` },
      { q: 'Can members book the meeting room by the hour?', a: 'Yes. Add the room as an hourly service, plus a half-day one if you like; members pick the exact slot they need and pay for it upfront. The slot locks instantly so it can never be double-booked.' },
      { q: 'Can I manage several rooms, hot desks or cabins?', a: 'Not in parallel yet. One account has one calendar, so booking one room blocks that time for everything else on the account. Hot desks and day passes are not a good fit today. Each room you rent out needs its own account and link for now.' },
      { q: 'Do members need an app or account to book?', a: 'No. Members open your link, pick a time, and pay. It works straight from your website, Google profile or WhatsApp.' },
      { q: 'How much does it cost?', a: `You can start free on Starter with a ${PRICES.starterCut} Meeticulous platform commission per paid booking, payment charge and tax included. ${PRICES.proCost} Pro takes that commission to ${PRICES.proCut}; on Pro, you pay only the payment charge and tax.` },
    ],

  },
  'freelancers': {
    slug: 'freelancers',
    label: 'Freelancers',
    madeFor: "India's Freelancers",

    // ── Design — brand maroon + rose on cream, desktop-workspace skin ─────────
    // (freelanceSkin.jsx). Same colours as the navbar's Freelancers tile, kept as
    // in production by choice (2026-12-24). All text pairs ≥ 4.5:1.
    design: {
      ink: '#2B0A14',
      accent: '#E0506F',
      accentInk: DEFAULT_THEME_COLOR,
      accentCta: DEFAULT_THEME_COLOR,
      wash: '#FFE4EA',
      surfaceDark: '#7A0A28',
      canvas: '#FBF5F3',
      heroVariant: 'split',
      texture: 'none',
      wideLayout: true,
      skin: 'freelance',
      footerAccent: '#FF9FB0',
    },

    // ── SEO (carried over from v1) ───────────────────────────────────────────
    seo: {
      title: 'Appointment Booking Software for Freelancers | Meeticulous',
      description:
        'Let clients book calls and pay you online. Booking and payment software for freelancers: paid upfront, calendar synced, automatic reminders. Free to start.',
      keywords:
        'booking software for freelancers, freelancer scheduling app, collect payment before the call, freelance discovery call booking, freelancer booking page India, get paid upfront freelance',
      ogTitle: 'Still chasing freelance clients for payment? Start free.',
      ogDescription:
        'Clients book your call, pay upfront, and get reminded — automatically. The booking + payment link every freelancer in India should already have.',
      ogImage: ogCard('for-freelancers'),
    },

    // ── Hero ──────────────────────────────────────────────────────────────────
    hero: {
      headline: 'Appointment booking software for',
      headlineAccent: 'freelancers.',
      headlineTail: 'Clients pay before you start.',
      subline:
        'You do the work. Meeticulous handles everything around it — clients pick a slot, pay upfront, and get reminded — so your day goes to the craft, not chasing invoices.',
      ctaText: 'Create Your Booking Page',
      microcopy: 'Free to start · No card needed · Live in minutes',
      image: '/images/hero/freelancer-hero-wide.webp',
      imageAlt: 'A freelancer working on a laptop at a tidy desk with a coffee mug, plant and notebook.',
      imagePosition: 'object-bottom',
      audiences: ['Designers', 'Developers', 'Writers', 'Marketers', 'Video editors'],
      mock: {
        brand: 'Ananya Rao',
        tag: 'Freelance UX Designer',
        services: [
          { name: 'Intro / Discovery Call', meta: '30 min · Online', price: '₹1,000' },
          { name: 'Design Consultation', meta: '60 min · Online', price: '₹3,000' },
        ],
      },
    },

    // ── Animated stat counters ────────────────────────────────────────────────
    stats: [
      { to: 24, suffix: '/7', label: 'Calls booked, any hour' },
      { to: 0, suffix: '%', label: 'Meeticulous platform commission on Pro appointments' },
      { to: 0, prefix: '₹', label: `To start. Then ${PRICES.starterCut} of each paid appointment` },
      { to: 5, prefix: '< ', suffix: ' min', label: 'To go live with your page' },
    ],

    // ── The booking flow ──────────────────────────────────────────────────────
    flow: {
      title: 'A booking in three steps.',
      steps: [
        { title: 'Share your link', desc: 'Put one link on your portfolio, LinkedIn, email signature and Instagram bio. Clients need no app.' },
        { title: 'They book & pay', desc: 'A client picks a slot and pays the fee online. The slot locks once it is paid.' },
        { title: 'You do the work', desc: 'It lands on your Google Calendar, reminders go out automatically, and the money is already in.' },
      ],
    },

    // ── Services (what you get) ───────────────────────────────────────────────
    whatYouGet: {
      title: 'Everything a freelancer needs.',
      lead: 'One link runs calls, payments and reminders — not just a calendar.',
      items: [
        { title: 'Paid at booking', desc: 'Collect the full fee at booking via UPI, card or netbanking. For an advance, list a service at that price.' },
        { title: 'Live slot availability', desc: 'Clients see only the slots you have opened. Set your hours once and the page does the rest.' },
        { title: 'Paid discovery calls', desc: 'A small paid slot means only serious prospects book your time.' },
        { title: 'WhatsApp + email reminders', desc: 'Reminders send themselves before every call — you never chase a client.' },
        { title: 'Google Calendar sync', desc: 'Busy times blocked, bookings added — never double-booked across clients.' },
        { title: 'Clear GST on fees', desc: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service.' },
        { title: 'A branded booking page', desc: 'A clean page with Razorpay checkout — the polish that wins better-paying clients.' },
        { title: 'Client details stay private', desc: 'Encrypted, access-controlled and never sold. Your client list belongs to you alone.' },
      ],
      addons: ['Client accounts', 'Digital products', 'Client CRM', 'Custom booking rules'],
    },

    // ── With / without (from the v1 pain points) ──────────────────────────────
    beforeAfter: {
      title: 'From chasing invoices to getting paid upfront.',
      lead: 'Same work, two ways to run it. One of them pays you before the call.',
      before: [
        'Chasing clients for advances and unpaid invoices',
        'Scheduling calls over endless DMs and email threads',
        'Prospects ghosting your free discovery calls',
        'Sharing a UPI QR after the call — looks unprofessional',
      ],
      after: [
        'Full fee collected at booking',
        'One link — clients pick a slot themselves',
        'Paid slots and reminders, so only serious clients book',
        'A clean branded page with Razorpay checkout',
      ],
    },


    // ── FAQ (carried over from v1; drives FAQPage schema) ─────────────────────
    faq: [
      { q: 'What is the best booking and payment software for freelancers in India?', a: `Meeticulous is built for Indian freelancers — clients book calls online, pay the fee upfront via UPI or card, and get automatic reminders. It syncs with your calendar and Pro takes ${PRICES.proCut} Meeticulous platform commission on appointments.` },
      { q: 'Can I collect an advance payment when a client books?', a: 'Yes. Your fee is shown on the booking page and collected at checkout through Razorpay (UPI, cards, netbanking) before the call. The client pays the full price of the service. To take only an advance, list a service priced at the advance amount and collect the rest yourself.' },
      { q: 'Does it handle clients in other time zones?', a: 'Slots are shown in your time zone, and the page says so. Payments work best for clients in India today.' },
      { q: 'How does it reduce no-shows on discovery calls?', a: 'Automatic email and WhatsApp reminders go out before every call, and making the slot paid means only serious prospects book your time.' },
      { q: 'How much does it cost?', a: `You can start free with a ${PRICES.starterCut} commission per paid appointment, payment charge and tax included. ${PRICES.proCost} Pro takes Meeticulous platform commission on appointments to ${PRICES.proCut}; on Pro, you pay only the payment charge and tax.` },
      { q: 'Is it suitable for designers, developers, writers and consultants?', a: 'Yes. Any freelancer who sells booked time — designers, developers, writers, marketers, video editors and consultants — can use Meeticulous to run bookings and payments from one professional link.' },
    ],

  },
  'fitness': {
    slug: 'fitness',
    label: 'Fitness Trainers & Studios',
    madeFor: "India's Fitness Trainers & Studios",

    // ── Design — orange on burnt brown, gym-floor skin (fitnessSkin.jsx) ──────
    // The v1 page's own palette, unchanged. professionLandingData.js keeps the
    // old entry, but the dispatcher serves v2 first. SEO and FAQ are v1's.
    design: {
      ink: '#431407',
      accent: '#f97316',
      accentInk: '#c2410c',
      accentCta: '#c2410c',
      wash: '#fff7ed',
      surfaceDark: '#431407',
      canvas: '#ffffff',
      heroVariant: 'split',
      heroDark: 'linear-gradient(135deg, #431407, #7c2d12)',
      texture: 'none',
      wideLayout: true,
      skin: 'fitness',
      heroFill: true,
    },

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

    hero: {
      headline: 'Appointment booking software for',
      headlineAccent: 'fitness trainers.',
      headlineTail: 'Sessions paid before the warm-up.',
      subline:
        'You get clients results. Meeticulous handles everything around it — clients pick a slot, pay for the session upfront, and get reminded — so it’s more training and less admin.',
      image: '/images/hero/fitness-hero-wide.webp',
      narrowText: true, // keeps the paragraph clear of the photo
      imageAlt: 'A fitness trainer lifting a kettlebell in a gym, beside the orange Meeticulous mascot.',
      ctaText: 'Create Your Booking Page',
      microcopy: 'Free to start · No card needed · Live in minutes',
      audiences: ['Personal trainers', 'Strength coaches', 'Pilates teachers', 'Fitness studios'],
      mock: {
        brand: 'Coach Arjun',
        tag: 'Personal Trainer · Strength',
        services: [
          { name: '1:1 Training Session', meta: '45 min · In-studio', price: '₹800' },
          { name: 'Personal Training', meta: '60 min · Prepaid', price: '₹800' },
        ],
      },
    },

    stats: [
      { to: 24, suffix: '/7', label: 'Sessions booked, any hour' },
      { to: 0, suffix: '%', label: 'Meeticulous platform commission on Pro appointments' },
      { to: 0, prefix: '₹', label: `To start. Then ${PRICES.starterCut} of each paid appointment` },
      { to: 5, prefix: '< ', suffix: ' min', label: 'To go live with your page' },
    ],

    flow: {
      title: 'A booking in three sets.',
      steps: [
        { title: 'Warm-up: share your link', desc: 'Put one link in your Instagram bio, on WhatsApp or on your website. Clients need no app.' },
        { title: 'Work set: they book & pay', desc: 'A client picks an open slot and pays for the session online. The slot locks once it is booked.' },
        { title: 'Cool-down: nothing to chase', desc: 'It lands on your calendar, reminders go out automatically, and you just train.' },
      ],
    },

    whatYouGet: {
      title: 'A booking page that works like your',
      accent: 'own front desk.',
      lead: 'One page takes the bookings, the payments and the reminders while you’re on the floor.',
      items: [
        { title: 'Bookings around the clock', desc: 'Your booking page is live 24/7. Clients reserve sessions while you’re training someone else.' },
        { title: 'Sessions paid upfront', desc: 'Sell sessions prepaid via UPI, card or netbanking.' },
        { title: 'Automatic reminders', desc: 'Email and WhatsApp, before every session. On Starter, WhatsApp covers your first 14 days.' },
        { title: 'Google Calendar sync', desc: 'Busy times blocked, bookings added, so two clients never get the same hour.' },
        { title: 'A service for every session', desc: 'Personal training, assessments, online sessions — each with its own duration, fee and hours.' },
        { title: 'Online sessions too', desc: 'A Google Meet link is added to every online booking automatically.' },
        { title: 'Clear GST on fees', desc: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service.' },
        { title: 'Client details stay private', desc: 'Encrypted, access-controlled and never sold. Your client list and history belong to you alone.' },
      ],
    },

    // From the v1 "daily friction" points.
    beforeAfter: {
      title: 'Getting clients results is the job.',
      accent: 'The scheduling shouldn’t be.',
      lead: 'Same training week, logged two ways.',
      before: [
        'Booking sessions one WhatsApp message at a time',
        'No-shows wasting slots you blocked for a client',
        'Chasing clients for fees after the session',
        'Clashing PT slots',
        'Enquiries interrupting you mid-session',
        'Late-night sign-up requests lost by morning',
      ],
      after: [
        'One link. Clients book their own slot',
        'Prepaid sessions plus automatic reminders, so clients show up',
        'Sessions sold prepaid online — money’s in before the session',
        'Each slot locks the moment it is booked',
        'Your page answers “are you free at 6?” for you',
        'Someone books at midnight, you see it before your first class',
      ],
    },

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

  },

  'yoga-instructors': {
    slug: 'yoga-instructors',
    label: 'Yoga Instructors',
    madeFor: "India's Yoga Instructors",
    testimonialRoles: ['Physiotherapist'],

    // ── Design — forest + lime, sunrise-studio skin (yogaSkin.jsx) ───────────
    // The v1 page's own palette, unchanged. professionLandingData.js keeps the
    // old entry, but the dispatcher serves v2 first. SEO and FAQ are v1's.
    design: {
      ink: '#1a2e05',
      accent: '#84cc16',
      accentInk: '#4d7c0f',
      accentCta: '#4d7c0f',
      wash: '#f7fee7',
      surfaceDark: '#1a2e05',
      canvas: '#ffffff',
      heroVariant: 'split',
      heroDark: 'linear-gradient(135deg, #1a2e05, #365314)',
      texture: 'none',
      wideLayout: true,
      skin: 'yoga',
      heroFill: true,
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
      headline: 'Appointment booking software for',
      headlineAccent: 'yoga instructors.',
      headlineTail: 'Classes paid before the first asana.',
      subline:
        'You teach the practice. Meeticulous handles everything around it: students book a trial or private class, pay upfront by UPI, and get a reminder with the Meet link, so your mornings stay on the mat.',
      image: '/images/hero/yoga-hero-wide.webp',
      narrowText: true, // keeps the paragraph clear of the photo
      imageAlt: 'A yoga instructor stretching on a mat in a bright room, with the green Meeticulous mascot.',
      ctaText: 'Create Your Booking Page',
      microcopy: 'Free to start · No card needed · Live in minutes',
      audiences: ['Trial classes', 'Private classes', 'Online classes'],
      mock: {
        brand: 'Sunrise Yoga with Neha',
        tag: 'Yoga Instructor · Hatha & Vinyasa',
        services: [
          { name: 'Trial Class', meta: '45 min · Google Meet', price: 'Free' },
          { name: 'Private Session', meta: '60 min · In-person', price: '₹800' },
        ],
      },
    },

    stats: [
      { to: 24, suffix: '/7', label: 'Trial and private classes booked, any hour' },
      { to: 24, suffix: 'h', label: 'Reminder before every class' },
      { to: 0, suffix: '%', label: 'Appointment commission on Pro' },
      { to: 0, prefix: '₹', label: 'To start on the free Starter plan' },
    ],

    flow: {
      title: 'A booking in three breaths.',
      steps: [
        { title: 'Inhale: share your link', desc: 'Put one link in your Instagram bio, on WhatsApp or on your website. Students see your open slots.' },
        { title: 'Hold: they book & pay', desc: 'A student picks a time, books a free trial or pays the class fee by UPI, card or netbanking.' },
        { title: 'Exhale: you just teach', desc: 'The class is on your calendar, the reminder goes out, and there is no fee left to chase.' },
      ],
    },

    whatYouGet: {
      title: 'A booking page that works like your',
      accent: 'own studio desk.',
      lead: 'Trials, private classes, fees and reminders, all from one calm page.',
      items: [
        { title: 'Trials and classes, one link', desc: 'Offer a free trial beside paid classes. Students book from Instagram, WhatsApp or your website.' },
        { title: 'Fees paid upfront by UPI', desc: 'Collect each class fee at booking via UPI, card or netbanking.' },
        { title: 'Reminders on time', desc: 'Email and WhatsApp, before every class. On Starter, WhatsApp covers your first 14 days.' },
        { title: 'Know your regulars', desc: 'On Pro, your client list keeps each student’s booking history and notes, and shows who has not booked in a while.' },
        { title: 'Meet links, sent for you', desc: 'Every online class gets its own Google Meet link, sent with the confirmation and the reminder.' },
        { title: 'Your practice stays yours', desc: 'Set weekly hours, block dates and sync Google Calendar, so students only see times you are free.' },
        { title: 'Clear GST on fees', desc: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service.' },
        { title: 'Student details stay private', desc: 'Encrypted, access-controlled and never sold. Your student list belongs to you alone.' },
      ],
    },

    // From the v1 "daily friction" points.
    beforeAfter: {
      title: 'Teaching a good class is the job.',
      accent: 'Fee follow-ups shouldn’t be.',
      lead: 'The same teaching week, two ways to breathe through it.',
      before: [
        'Answering “what are your timings?” on WhatsApp all day',
        'Chasing fees and UPI screenshots every month',
        'Trial students who book and never turn up',
        'Sending Meet links to every student before class',
        'Private sessions clashing with your own practice and family time',
        'Late-night enquiries lost by morning',
      ],
      after: [
        'One link shows your open slots, and students pick a time',
        'Students pay when they book, so nothing is left to chase',
        'Trials booked with a verified phone number, plus a reminder 24 hours before',
        'Every online booking gets its own Google Meet link',
        'Students only see the times you are free',
        'A student signs up at night, you see it before your first class',
      ],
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
        a: `You can start free on the Starter plan, which charges ${PRICES.starterCut} per paid booking, payment charge and tax included. ${PRICES.proCost} Pro has ${PRICES.proCut} commission on bookings, where you pay only the payment charge and tax. Students pay a ${PRICES.platformFee} Platform Fee, GST included, at checkout for paid classes of ${PRICES.feeFloor} or more, on both plans.`,
      },
      GOODS_FAQ,
    ],
  },

  'therapists': {
    slug: 'therapists',
    label: 'Therapists & Counsellors',
    madeFor: "India's Therapists & Counsellors",
    testimonialRoles: ['Physiotherapist'],

    // ── Design — ocean blue, quiet-room skin (therapistSkin.jsx)
    // The v1 page's own palette, unchanged. professionLandingData.js keeps the
    // old entry, but the dispatcher serves v2 first. SEO and FAQ are v1's.
    design: {
      ink: '#082f49',
      accent: '#0ea5e9',
      accentInk: '#0369a1',
      accentCta: '#0369a1',
      wash: '#f0f9ff',
      surfaceDark: '#082f49',
      canvas: '#ffffff',
      heroVariant: 'split',
      heroDark: 'linear-gradient(135deg, #082f49, #0c4a6e)',
      texture: 'none',
      wideLayout: true,
      skin: 'therapist',
      heroFill: true,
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
      headline: 'Appointment booking software for',
      headlineAccent: 'therapists.',
      headlineTail: 'Sessions paid before they begin.',
      subline:
        'You hold the space. Meeticulous handles everything around it: clients pick a private slot, pay upfront by UPI, and get a reminder with the Meet link, so your hours go to clients and the scheduling runs itself.',
      image: '/images/hero/therapists-hero-wide.webp',
      narrowText: true, // keeps the paragraph clear of the photo
      imageAlt: 'A friendly counsellor sitting in an armchair in a calm, plant-filled room, beside the green Meeticulous mascot.',
      ctaText: 'Create Your Booking Page',
      microcopy: 'Free to start · No card needed · Live in minutes',
      audiences: ['Psychologists', 'Counsellors', 'Therapists'],
      mock: {
        brand: 'Kavya’s Counselling Practice',
        tag: 'Counselling Psychologist · Online & In-person',
        services: [
          { name: 'First Session', meta: '60 min · Google Meet', price: '₹1,500' },
          { name: 'Follow-up Session', meta: '50 min · Online', price: '₹1,200' },
        ],
      },
    },

    stats: [
      { to: 24, suffix: '/7', label: 'Clients book a private slot, any hour' },
      { to: 24, suffix: 'h', label: 'Reminder before every session' },
      { to: 0, suffix: '%', label: 'Appointment commission on Pro' },
      { to: 0, prefix: '₹', label: 'To start on the free Starter plan' },
    ],

    flow: {
      title: 'A booking in three exchanges.',
      steps: [
        { title: 'You share one link', desc: 'Put it on your website, in your email signature or on WhatsApp. Clients see only the times you have opened.' },
        { title: 'They book a private time', desc: 'A client picks a slot and pays upfront by UPI, card or netbanking. The booking confirms on payment.' },
        { title: 'You hold the session', desc: 'The reminder and the Meet link have already gone out, and the fee is settled. You just begin.' },
      ],
    },

    whatYouGet: {
      title: 'A booking page that works like your',
      accent: 'own quiet front desk.',
      lead: 'Private slots, upfront fees and gentle reminders, all from one link.',
      items: [
        { title: 'Weekly slots, easy to rebook', desc: 'Set your weekly hours and blocked dates once. Clients rebook their usual slot from your link.' },
        { title: 'Sessions paid upfront', desc: 'Clients pay by UPI, card or netbanking at booking. The booking confirms on payment.' },
        { title: 'Confidential by default', desc: 'Encrypted, access-controlled and never sold. Your client list and session history belong to you alone.' },
        { title: 'Reminders, sent for you', desc: 'Email and WhatsApp, before every session. On Starter, WhatsApp covers your first 14 days.' },
        { title: 'A Meet link for every session', desc: 'Online sessions get their own Google Meet link, sent with the confirmation and the reminder.' },
        { title: 'Private notes on Pro', desc: 'A client record keeps private notes and booking history, so you pick up where you left off.' },
        { title: 'Your calendar, protected', desc: 'Google Calendar busy times are blocked, so clients only see times you are free.' },
        { title: 'Clear GST on fees', desc: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service.' },
      ],
    },

    // From the v1 "daily friction" points.
    beforeAfter: {
      title: 'Holding space for clients is the job.',
      accent: 'The scheduling shouldn’t be.',
      lead: 'The same practice, two kinds of conversation.',
      before: [
        'Fixing session times over long WhatsApp threads',
        'Awkward fee conversations at the end of a session',
        'Late cancellations and no-shows on weekly slots',
        'Starting every session from memory',
        'Worrying about where client details live',
        'Sending video links by hand before every session',
      ],
      after: [
        'One link, and clients pick a free slot themselves',
        'Clients pay when they book, so the session ends on the work',
        'Prepaid sessions, reminders and one clear refund policy',
        'On Pro, private notes and history in one client record',
        'Details encrypted, access-controlled and never sold',
        'Each online booking gets its own Google Meet link',
      ],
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
        a: `You can start free on the Starter plan, which charges ${PRICES.starterCut} per paid appointment, payment charge and tax included. ${PRICES.proCost} Pro has ${PRICES.proCut} commission on appointments, where you pay only the payment charge and tax. Clients pay a ${PRICES.platformFee} Platform Fee, GST included, on appointments of ${PRICES.feeFloor} or more, on both plans.`,
      },
    ],
  },

  'tutors': {
    slug: 'tutors',
    label: 'Tutors & Educators',
    madeFor: "India's Tutors & Educators",
    testimonialRoles: [],

    // ── Design — ink indigo, blackboard skin (tutorSkin.jsx)
    // The v1 page's own palette, unchanged. professionLandingData.js keeps the
    // old entry, but the dispatcher serves v2 first. SEO and FAQ are v1's.
    design: {
      ink: '#1e1b4b',
      accent: '#6366f1',
      accentInk: '#4338ca',
      accentCta: '#4338ca',
      wash: '#eef2ff',
      surfaceDark: '#1e1b4b',
      canvas: '#ffffff',
      heroVariant: 'split',
      heroDark: 'linear-gradient(135deg, #1e1b4b, #312e81)',
      texture: 'none',
      wideLayout: true,
      skin: 'tutor',
      heroFill: true,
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
      headline: 'Appointment booking software for',
      headlineAccent: 'tutors.',
      headlineTail: 'Lessons paid before the bell.',
      subline:
        'You teach. Meeticulous handles everything around it — students and parents pick a slot, pay the fee upfront, and get reminded — so your time goes to lessons, not the timetable.',
      image: '/images/hero/tutors-hero-wide.webp',
      narrowText: true, // keeps the paragraph clear of the photo
      imageAlt: 'A smiling tutor at a desk with a laptop, notes and bookshelves, beside the purple Meeticulous mascot.',
      ctaText: 'Create Your Booking Page',
      microcopy: 'Free to start · No card needed · Live in minutes',
      audiences: ['Home tutors', 'Exam-prep coaches', 'Online educators'],
      mock: {
        brand: 'Priya’s Maths Class',
        tag: 'Maths Tutor · Grades 9–12',
        services: [
          { name: 'Demo Class', meta: '30 min · Online', price: 'Free' },
          { name: '1:1 Maths Lesson', meta: '60 min · Online', price: '₹600' },
        ],
      },
    },

    stats: [
      { to: 24, suffix: '/7', label: 'Lessons & demos booked, any hour' },
      { to: 0, suffix: '%', label: 'Meeticulous platform commission on Pro appointments' },
      { to: 0, prefix: '₹', label: `To start. Then ${PRICES.starterCut} of each paid appointment` },
      { to: 5, prefix: '< ', suffix: ' min', label: 'To go live with your page' },
    ],

    flow: {
      title: 'A booking, worked out.',
      steps: [
        { title: 'Step 1: share your link', desc: 'Send one link to parents on WhatsApp, or put it on your website and Instagram.' },
        { title: 'Step 2: they book & pay', desc: 'A student or parent picks a demo or a lesson and pays the fee online. The slot locks once it is taken.' },
        { title: 'Answer: you just teach', desc: 'It lands on your calendar, reminders go out automatically, and there is no fee left to chase.' },
      ],
    },

    whatYouGet: {
      title: 'A booking page that works like your',
      accent: 'own class coordinator.',
      lead: 'Demos, lessons, fees and reminders, sorted before the bell.',
      items: [
        { title: 'Bookings around the clock', desc: 'Your booking page is live 24/7. Students book demos and 1:1 lessons while you’re teaching.' },
        { title: 'Fees paid upfront', desc: 'Collect the fee for each lesson via UPI, card or netbanking.' },
        { title: 'Automatic reminders', desc: 'Email and WhatsApp, before every class. On Starter, WhatsApp covers your first 14 days.' },
        { title: 'A service per subject', desc: 'Separate services per subject and level, so students book exactly the right class.' },
        { title: 'Online lessons, link included', desc: 'A Google Meet link is added to every online booking automatically.' },
        { title: 'Google Calendar sync', desc: 'Busy times blocked, bookings added, so two students never get the same hour.' },
        { title: 'Clear GST on fees', desc: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service.' },
        { title: 'Student details stay private', desc: 'Encrypted, access-controlled and never sold. Your student list and history belong to you alone.' },
      ],
    },

    // From the v1 "daily friction" points.
    beforeAfter: {
      title: 'Teaching well is the job.',
      accent: 'The timetable shouldn’t be.',
      lead: 'The same week of classes, worked out two ways.',
      before: [
        'Fixing class timings over endless parent WhatsApps',
        'Chasing monthly fees class after class',
        'Students booking demos and never turning up',
        'Demo classes and 1:1 slots clashing',
        'Juggling students across boards, grades and subjects',
        'Enquiries after class hours lost by morning',
      ],
      after: [
        'One link, and students and parents pick a slot themselves',
        'Each lesson is paid for online when it is booked',
        'Reminders plus a paid or confirmed slot, so serious learners show up',
        'Every slot locks the moment it’s taken',
        'Separate services per subject and level',
        'A parent books at night, you see it before the first bell',
      ],
    },

    faq: [
      { q: 'What is the best booking software for tutors and coaching classes in India?', a: `Meeticulous is built for Indian tutors and educators — students and parents book demo classes and 1:1 lessons online, pay the fee upfront via UPI or card, and get automatic reminders that cut no-shows. Pro takes ${PRICES.proCut} Meeticulous platform commission on appointments.` },
      { q: 'Can I collect class fees when students book?', a: 'Yes. Your fee is shown on the booking page and collected at checkout through Razorpay (UPI, cards, netbanking) before the class. Each lesson is booked and paid for on its own.' },
      { q: 'Can I run both batches and 1:1 lessons?', a: 'Not yet. Each slot takes one student, so group batches with shared seats are not supported today. It works best for demo classes and 1:1 lessons.' },
      { q: 'How does it reduce demo-class no-shows?', a: 'Automatic email and WhatsApp reminders go out before every class, and making demos confirmed or paid means only serious students book your time.' },
      { q: 'How much does it cost?', a: `You can start free with a ${PRICES.starterCut} commission per paid appointment, payment charge and tax included. ${PRICES.proCost} Pro takes Meeticulous platform commission on appointments to ${PRICES.proCut}; on Pro, you pay only the payment charge and tax.` },
      { q: 'Is it suitable for coaching institutes and online educators?', a: 'Yes, for one teacher’s calendar per account. Tutors, music and language teachers, exam-prep coaches and online educators can take 1:1 bookings and payments from one link. If your institute has several teachers, each one runs their own account and link for now.' },
      GOODS_FAQ,
    ],
  },

  'photographers': {
    slug: 'photographers',
    label: 'Photographers',
    madeFor: "India's Photographers",
    testimonialRoles: [],

    // ── Design — studio magenta, gallery-wall skin (photographerSkin.jsx)
    // The v1 page's own palette, unchanged. professionLandingData.js keeps the
    // old entry, but the dispatcher serves v2 first. SEO and FAQ are v1's.
    design: {
      ink: '#4a044e',
      accent: '#d946ef',
      accentInk: '#a21caf',
      accentCta: '#a21caf',
      wash: '#fdf4ff',
      surfaceDark: '#4a044e',
      canvas: '#ffffff',
      heroVariant: 'split',
      texture: 'none',
      wideLayout: true,
      skin: 'photographer',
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
      headline: 'Appointment booking software for',
      headlineAccent: 'photographers.',
      headlineTail: 'Shoots paid before you pack the gear.',
      subline:
        'You make great images. Meeticulous handles everything around it — clients pick a slot, pay upfront, and get reminded — so you stay behind the lens, not in your inbox.',
      ctaText: 'Create Your Booking Page',
      microcopy: 'Free to start · No card needed · Live in minutes',
      audiences: ['Wedding', 'Portrait', 'Product', 'Events'],
    },

    stats: [
      { to: 24, suffix: '/7', label: 'Shoots booked, even between sessions' },
      { to: 0, suffix: '%', label: 'Meeticulous platform commission on Pro appointments' },
      { to: 0, prefix: '₹', label: `To start. Then ${PRICES.starterCut} of each paid appointment` },
      { to: 5, prefix: '< ', suffix: ' min', label: 'To go live with your page' },
    ],

    flow: {
      title: 'A booking in three settings.',
      steps: [
        { title: 'Share your link', desc: 'One link in your Instagram bio, on WhatsApp or on your portfolio takes every booking.' },
        { title: 'They book & pay', desc: 'A client picks a slot and pays the full fee online. The slot locks the moment it is paid for.' },
        { title: 'You just shoot', desc: 'It lands on your calendar, the reminder goes out, and the money is already in.' },
      ],
    },

    whatYouGet: {
      title: 'Appointment booking software that works like your',
      accent: 'own studio manager.',
      lead: 'Shoots, fees and reminders, handled while you’re on set.',
      items: [
        { title: 'Bookings around the clock', desc: 'Your booking page is live 24/7. Clients reserve shoots while you’re on set or editing.' },
        { title: 'Paid upfront', desc: 'Collect the full fee via UPI, card or netbanking. For an advance, list a service at that price.' },
        { title: 'Reminders, sent for you', desc: 'Email and WhatsApp, before every shoot. On Starter, WhatsApp covers your first 14 days.' },
        { title: 'No double-booked dates', desc: 'Every slot locks once it’s paid for, and Google Calendar busy times are blocked too.' },
        { title: 'A service per shoot', desc: 'Portrait, pre-wedding, product — each with its own duration and fee, up to a full day.' },
        { title: 'A page that looks the part', desc: 'A clean branded page with Razorpay checkout — the polish premium clients expect.' },
        { title: 'Clear GST on fees', desc: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service.' },
        { title: 'Client details stay private', desc: 'Encrypted, access-controlled and never sold. Your client list and shoots belong to you alone.' },
      ],
    },

    // From the v1 "daily friction" points.
    beforeAfter: {
      title: 'Making great images is the job.',
      accent: 'The booking shouldn’t be.',
      lead: 'The same shoot calendar, out of focus and in focus.',
      before: [
        'Shoot bookings buried in Instagram and WhatsApp DMs',
        'Clients backing out after you’ve blocked the time',
        'Double-booking two shoots at the same time',
        'Sharing a UPI QR for the advance feels unprofessional',
        'Enquiries at all hours you can’t always answer',
        'No-shows for portfolio and trial sessions',
      ],
      after: [
        'One link in your bio takes every booking',
        'Payment at booking secures the slot',
        'Every slot locks the moment it’s paid for',
        'A clean branded page with Razorpay checkout',
        'A couple books their shoot at midnight while you edit',
        'Reminders plus upfront payment, so clients turn up',
      ],
    },

    faq: [
      { q: 'What is the best booking software for photographers in India?', a: `Meeticulous is built for Indian photographers — clients book shoots online, pay upfront via UPI or card, and get automatic reminders. It syncs with your calendar and Pro takes ${PRICES.proCut} Meeticulous platform commission on appointments.` },
      { q: 'Can I collect payment when a client books?', a: 'Yes. The client pays the full fee at checkout through Razorpay (UPI, cards, netbanking) before the shoot.' },
      { q: 'Does it stop double-booking?', a: 'Yes, slot by slot. The slot locks the moment it is paid for, and Google Calendar busy times are blocked too. To hold a full day, list a full-day service (up to 8 hours) or block the date in your calendar.' },
      { q: 'How does it reduce cancellations and no-shows?', a: 'Requiring payment upfront filters out flaky enquiries, and automatic reminders before every shoot keep confirmed clients showing up.' },
      { q: 'Do clients need an app to book?', a: 'No. Clients open your link, pick a slot and pay — no app or account needed. It works straight from your Instagram bio or website.' },
      { q: 'Is it suitable for wedding, portrait and event photographers?', a: 'Yes. Wedding, portrait, product, event and pre-wedding photographers, plus videographers and studios, can all use Meeticulous for shoot bookings and payments.' },
    ],
  },

  'events': {
    slug: 'events',
    label: 'Event Organisers',
    madeFor: "India's Event Planners",
    testimonialRoles: [],

    // ── Design — celebration purple, invitation skin (eventSkin.jsx)
    // The v1 page's own palette, unchanged. professionLandingData.js keeps the
    // old entry, but the dispatcher serves v2 first. SEO and FAQ are v1's.
    design: {
      ink: '#3b0764',
      accent: '#a855f7',
      accentInk: '#7e22ce',
      accentCta: '#7e22ce',
      wash: '#faf5ff',
      surfaceDark: '#3b0764',
      canvas: '#ffffff',
      heroVariant: 'split',
      heroDark: 'linear-gradient(135deg, #3b0764, #581c87)',
      texture: 'none',
      wideLayout: true,
      skin: 'event',
      heroFill: true,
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
      headline: 'Appointment booking software for',
      headlineAccent: 'event planners.',
      headlineTail: 'Consultations paid before you meet.',
      subline:
        'You create the celebration. Meeticulous handles everything around it — clients book a consultation, pay upfront, and get reminded — so you plan events, not your calendar.',
      image: '/images/hero/events-hero-wide.webp',
      narrowText: true, // keeps the paragraph clear of the photo
      imageAlt: 'An event planner holding a clipboard beside a large floral arrangement and the purple Meeticulous mascot.',
      ctaText: 'Create Your Booking Page',
      microcopy: 'Free to start · No card needed · Live in minutes',
      audiences: ['Wedding planners', 'Event organisers', 'Decorators'],
      mock: {
        brand: 'Celebrations by Neha',
        tag: 'Wedding & Event Planner',
        services: [
          { name: 'Planning Consultation', meta: '45 min · Online', price: '₹1,500' },
          { name: 'Event Day Advance', meta: '8-hour slot · Prepaid', price: '₹10,000' },
        ],
      },
    },

    stats: [
      { to: 24, suffix: '/7', label: 'Consultations booked, any hour' },
      { to: 0, suffix: '%', label: 'Meeticulous platform commission on Pro appointments' },
      { to: 0, prefix: '₹', label: `To start. Then ${PRICES.starterCut} of each paid appointment` },
      { to: 5, prefix: '< ', suffix: ' min', label: 'To go live with your page' },
    ],

    flow: {
      title: 'A booking, lit up in three.',
      steps: [
        { title: 'Share your link', desc: 'Put one link in your Instagram bio, on WhatsApp or on your website. Every enquiry starts there.' },
        { title: 'They book & pay', desc: 'A client picks a consultation or an event-day slot and pays online. The slot locks once it is paid for.' },
        { title: 'You plan the party', desc: 'It lands on your calendar, the reminder goes out, and you walk into the meeting already paid.' },
      ],
    },

    whatYouGet: {
      title: 'Appointment booking software that works like your',
      accent: 'own event coordinator.',
      lead: 'Consultations, advances and reminders, handled while you run the event.',
      items: [
        { title: 'Bookings around the clock', desc: 'Your booking page is live 24/7. Clients book consultations while you’re running an event.' },
        { title: 'Fees paid upfront', desc: 'Collect the consultation fee via UPI, card or netbanking.' },
        { title: 'Automatic reminders', desc: 'Email and WhatsApp, before every meeting. On Starter, WhatsApp covers your first 14 days.' },
        { title: 'Take an advance', desc: 'List a service priced at your advance, and clients pay it online to hold their slot.' },
        { title: 'Hold a full event day', desc: 'List a full-day service of up to 8 hours, or block the date in your calendar.' },
        { title: 'No clashing dates', desc: 'Every slot locks once it’s paid for, and Google Calendar busy times are blocked too.' },
        { title: 'Clear GST on fees', desc: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service.' },
        { title: 'Client details stay private', desc: 'Encrypted, access-controlled and never sold. Your client list and events belong to you alone.' },
      ],
    },

    // From the v1 "daily friction" points.
    beforeAfter: {
      title: 'Creating memorable events is the job.',
      accent: 'Event scheduling shouldn’t be.',
      lead: 'The same guest list of enquiries, seated two ways.',
      before: [
        'Endless calls just to lock a consultation time',
        'Dates held on a promise, then lost to no advance',
        'Two clients chasing the same peak-season date',
        'Enquiries scattered across calls, DMs and email',
        'No-shows for planning meetings you prepped for',
        'Late-night enquiries lost before you reply',
      ],
      after: [
        'One link, and clients pick a slot themselves',
        'An advance paid online, so only committed clients take your time',
        'A slot locks the moment it is paid for',
        'Every enquiry becomes a booked consultation from one link',
        'Reminders plus a paid consultation, so serious clients turn up',
        'A couple books at midnight, you see it at breakfast',
      ],
    },

    faq: [
      { q: 'What is the best booking software for event planners in India?', a: `Meeticulous is built for Indian event planners — clients book consultations online, pay upfront via UPI or card, and get automatic reminders. It syncs with your calendar and Pro takes ${PRICES.proCut} Meeticulous platform commission on appointments.` },
      { q: 'Can clients pay an advance to hold their date?', a: 'Clients pay the full price of the service when they book, through Razorpay (UPI, cards, netbanking). To take only an advance, list a service priced at the advance amount and collect the rest yourself. The booking holds its own time slot, up to 8 hours.' },
      { q: 'Does it prevent double-booking peak dates?', a: 'It prevents double-booked slots. The slot locks the moment it is paid for, and Google Calendar busy times are blocked too. To hold a full day, list a full-day service (up to 8 hours) or block the date in your calendar.' },
      { q: 'How does it reduce no-shows for planning meetings?', a: 'Automatic email and WhatsApp reminders go out before every consultation, and paid consultations mean serious clients actually attend.' },
      { q: 'How much does it cost?', a: `You can start free with a ${PRICES.starterCut} commission per paid appointment, payment charge and tax included. ${PRICES.proCost} Pro takes Meeticulous platform commission on appointments to ${PRICES.proCut}; on Pro, you pay only the payment charge and tax.` },
      { q: 'Is it suitable for wedding planners and decorators?', a: 'Yes. Wedding and event planners, decorators, caterers and venue managers can all use Meeticulous for consultation bookings and payments from one link.' },
    ],
  },

  'agencies': {
    slug: 'agencies',
    label: 'Agencies & Studios',
    madeFor: "India's Agencies & Studios",
    testimonialRoles: [],

    // ── Design — deep cyan, studio-board skin (agencySkin.jsx)
    // The v1 page's own palette, unchanged. professionLandingData.js keeps the
    // old entry, but the dispatcher serves v2 first. SEO and FAQ are v1's.
    design: {
      ink: '#083344',
      accent: '#06b6d4',
      accentInk: '#0e7490',
      accentCta: '#0e7490',
      wash: '#ecfeff',
      surfaceDark: '#083344',
      canvas: '#ffffff',
      heroVariant: 'split',
      heroDark: 'linear-gradient(135deg, #083344, #164e63)',
      texture: 'none',
      wideLayout: true,
      skin: 'agency',
      heroFill: true,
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
      headline: 'Appointment booking software for',
      headlineAccent: 'agencies.',
      headlineTail: 'Calls booked without the email thread.',
      subline:
        'Your team does the work. Meeticulous handles everything around it — clients pick a slot, pay if you charge, and get reminded — so your team pitches, not schedules.',
      image: '/images/hero/agencies-hero-wide.webp',
      narrowText: true, // keeps the paragraph clear of the photo
      imageAlt: 'A designer at a studio desk choosing from colour swatches, with a colour wheel, laptop and the blue Meeticulous mascot.',
      ctaText: 'Create Your Booking Page',
      microcopy: 'Free to start · No card needed · Live in minutes',
      audiences: ['Design studios', 'Marketing agencies', 'Dev shops'],
      mock: {
        brand: 'Northlight Studio',
        tag: 'Design & Brand Agency',
        services: [
          { name: 'Discovery Call', meta: '30 min · Online', price: 'Free' },
          { name: 'Paid Strategy Session', meta: '60 min · Online', price: '₹5,000' },
        ],
      },
    },

    stats: [
      { to: 24, suffix: '/7', label: 'Discovery calls booked, any hour' },
      { to: 0, suffix: '%', label: 'Meeticulous platform commission on Pro appointments' },
      { to: 0, prefix: '₹', label: `To start. Then ${PRICES.starterCut} of each paid appointment` },
      { to: 5, prefix: '< ', suffix: ' min', label: 'To go live with your page' },
    ],

    flow: {
      title: 'A booking in three frames.',
      steps: [
        { title: 'Share your link', desc: 'Drop one link on your website, in proposals and in your email signature. Prospects pick from your open slots.' },
        { title: 'They book, or book & pay', desc: 'Discovery calls can be free. Strategy sessions and audits are paid online before the call.' },
        { title: 'Your team pitches', desc: 'The call lands on your calendar with a Meet link, and reminders keep prospects turning up.' },
      ],
    },

    whatYouGet: {
      title: 'Appointment booking software that works like your',
      accent: 'own client-services lead.',
      lead: 'Calls, paid sessions and reminders, off your team’s plate.',
      items: [
        { title: 'Bookings around the clock', desc: 'Your page is live 24/7. Prospects book calls while your team is deep in delivery.' },
        { title: 'Paid sessions upfront', desc: 'Charge for strategy sessions, audits or workshops via UPI, card or netbanking.' },
        { title: 'Reminders that cut no-shows', desc: 'Email and WhatsApp, before every call. On Starter, WhatsApp covers your first 14 days.' },
        { title: 'Serious leads only', desc: 'Paid strategy slots filter tyre-kickers before they reach your calendar.' },
        { title: 'Google Calendar sync', desc: 'Busy times are blocked, so a prospect only sees slots you can actually take.' },
        { title: 'Meet links included', desc: 'A Google Meet link is added to every online booking automatically.' },
        { title: 'Clear GST on fees', desc: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service.' },
        { title: 'Client details stay private', desc: 'Encrypted, access-controlled and never sold. Your pipeline and client list belong to you alone.' },
      ],
    },

    // From the v1 "daily friction" points.
    beforeAfter: {
      title: 'Winning great clients is the job.',
      accent: 'Client scheduling shouldn’t be.',
      lead: 'The same discovery call, arranged two ways.',
      before: [
        'Discovery calls scheduled across long email chains',
        'Discovery calls booked into a clashing calendar',
        'Unqualified leads eating your team’s time',
        'Paid workshops and audits invoiced after the fact',
        'Prospects no-showing booked pitch calls',
        'Leads lost to slow scheduling',
      ],
      after: [
        'One link, and prospects pick a slot themselves',
        'Busy times blocked, so they only see slots you can take',
        'Paid slots filter leads before they reach the calendar',
        'Paid sessions charged upfront, before the call',
        'Automatic reminders before every call',
        'Bookings 24/7, even while your team sleeps',
      ],
    },

    faq: [
      { q: 'What is the best booking software for agencies and studios in India?', a: `Meeticulous is built for Indian agencies and studios — prospects book discovery calls online, pay for paid sessions upfront via UPI or card, and get automatic reminders. It syncs with Google Calendar and Pro takes ${PRICES.proCut} Meeticulous platform commission on appointments.` },
      { q: 'Can I route calls to different team members?', a: 'Not yet. Meeticulous is built for one bookable calendar per account, so team routing and multiple team members on one page are not available today. Each person who takes calls can run their own account and booking link.' },
      { q: 'Can I charge for paid strategy sessions or audits?', a: 'Yes. You can offer free discovery calls and paid sessions side by side, collecting fees at checkout through Razorpay.' },
      { q: 'Can I filter out unqualified leads?', a: 'Yes. Making strategy slots paid filters out tyre-kickers before they ever reach your calendar.' },
      { q: 'How much does it cost?', a: `You can start free with a ${PRICES.starterCut} commission per paid appointment, payment charge and tax included. ${PRICES.proCost} Pro takes Meeticulous platform commission on appointments to ${PRICES.proCut}; on Pro, you pay only the payment charge and tax.` },
      { q: 'Is it suitable for design, marketing and dev studios?', a: 'Yes. Design, branding, marketing, development and creative studios can use Meeticulous to take discovery calls and collect payments from one link, with one calendar per account.' },
    ],
  },
};

export const getV2Landing = (slug) =>
  (slug && V2_LANDING[slug.toLowerCase()]) || null;

export default V2_LANDING;
