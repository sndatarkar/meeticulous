// Declarative Open Graph card & route-meta manifest for all public non-blog routes.
//
// Pure, zero-dependency ESM so three environments share one source of truth:
//   1. scripts/generateOgCards.mjs — renders every 1200x630 JPEG into public/og/
//   2. client/middleware.js (Vercel Edge) — serves instant <head> OG tags to
//      social link scrapers (WhatsApp, LinkedIn, X, Facebook, Slack, Discord,
//      Telegram) without requiring Puppeteer build-time prerendering
//   3. scripts/checkOgImages.mjs — verifies every card exists on disk (<300 KB)

import { OG_BASE, ogCard } from './ogImages.js';
import { PRICES } from '../data/plans.js';

export const SITE_URL = 'https://meeticulous.com';

// ── 1. Card visual definitions (1200x630 poster system) ──────────────────────
// Archetypes:
//   - 'crimson'   : #960D32 Maroon stage + inverse wordmark + Pink ee ribbon + 3D plush asset
//   - 'studio'    : Light studio frame + 10px Maroon top bar + Rose ee ribbon + hero photo or framed 3D studio scene
//   - 'gallery'   : #FFE4EA Blush (or #FBF5F3 Cream) mat + rounded #FFFFFF inner stage + Maroon ee ribbon + 3D plush diorama
//   - 'monograph' : #2B0A14 Ink (or #FBF5F3 Archival Cream) poster + official ds illustration or editorial specimen mark

export const OG_CARDS = {
  // ── Category 1: Core Product & Flagship Conversion (Archetype: crimson) ───
  home: {
    archetype: 'crimson',
    line1: 'Get booked. Get paid.',
    line2: 'Skip asking for anything and everything.',
    fontSize: 64,
    copyWidth: 640, // the long signature line, beside one mascot instead of the group
    asset: 'home/hero-pal.webp',
    assetWidth: 420,
  },
  'appointment-booking-software': {
    archetype: 'crimson',
    kicker: 'Booking Software · India',
    line1: 'One link',
    line2: 'for every booking.',
    asset: 'features/online schedule.png',
    assetWidth: 500,
  },
  pricing: {
    archetype: 'crimson',
    kicker: 'Simple Pricing',
    line1: `${PRICES.proCut} commission`,
    line2: 'on Pro appointments.',
    asset: 'home/pay.webp',
    assetWidth: 380,
  },
  'how-it-works': {
    archetype: 'crimson',
    kicker: 'How It Works',
    line1: 'Share one link.',
    line2: 'Get booked & paid.',
    asset: 'features/bookable.png',
    assetWidth: 500,
  },
  'become-a-host': {
    archetype: 'crimson',
    kicker: 'Become a Host',
    line1: 'Your booking page,',
    line2: 'live in minutes.',
    asset: 'images/careers/grow-with-us.webp',
    assetWidth: 440,
  },
  enterprise: {
    archetype: 'crimson',
    kicker: 'Meeticulous Enterprise',
    line1: 'Every booking, paid.',
    line2: 'Built for scale.',
    asset: 'home/hero-mascots.webp',
    assetWidth: 535,
  },
  explore: {
    archetype: 'crimson',
    kicker: 'Explore Professionals',
    line1: 'Book trusted pros',
    line2: 'across India.',
    asset: 'features/client-management.png',
    assetWidth: 485,
  },
  agents: {
    archetype: 'crimson',
    kicker: 'The Server Room Crew',
    line1: 'Four helpers,',
    line2: 'always on duty.',
    asset: 'home/hero-mascots.webp',
    assetWidth: 540,
  },
  opening: {
    archetype: 'crimson',
    kicker: 'The Opening',
    line1: 'Cut the ribbon.',
    line2: 'Claim your name.',
    asset: 'images/careers/ship-fast.webp',
    assetWidth: 430,
  },
  inaugurators: {
    archetype: 'crimson',
    kicker: 'The Inaugurators',
    line1: 'First builders',
    line2: 'on Meeticulous.',
    asset: 'about/mascot-tara.png',
    assetWidth: 390,
  },
  invite: {
    archetype: 'crimson',
    kicker: 'Personal Invitation',
    line1: 'Your booking link',
    line2: 'is waiting.',
    asset: 'about/mascot-ankur.png',
    assetWidth: 390,
  },

  // ── Category 2: Product Features (Archetype: gallery · Cream mat) ─────────
  'features-online-scheduling': {
    archetype: 'gallery',
    mat: '#FBF5F3',
    kicker: 'Feature · Online Scheduling',
    line1: 'Open your slots,',
    line2: 'skip the chat.',
    asset: 'features/scheduling.png',
    assetWidth: 525,
  },
  features: {
    archetype: 'monograph',
    tone: 'cream',
    kicker: 'All features',
    line1: 'Everything you sell,',
    line2: 'on one page.',
    illo: 'brand/ds/04-illustrations/mt-illo-availability-light.svg',
  },
  'features-cancellations-and-refunds': {
    archetype: 'monograph',
    tone: 'cream',
    kicker: 'Cancellations and refunds',
    line1: 'When plans change,',
    line2: 'everyone knows the rules.',
    illo: 'brand/ds/04-illustrations/mt-illo-reschedule-light.svg',
  },
  'features-payments': {
    archetype: 'gallery',
    mat: '#FBF5F3',
    kicker: 'Feature · UPI & Payments',
    line1: 'Paid upfront,',
    line2: 'before you meet.',
    asset: 'features/payment.png',
    assetWidth: 535,
  },
  'features-booking-pages': {
    archetype: 'gallery',
    mat: '#FBF5F3',
    kicker: 'Feature · Booking Pages',
    line1: 'One clean page',
    line2: 'with your name.',
    asset: 'features/bookable.png',
    assetWidth: 520,
  },
  'features-availability': {
    archetype: 'gallery',
    mat: '#FBF5F3',
    kicker: 'Feature · Availability',
    line1: 'Your real hours,',
    line2: 'guarded with buffers.',
    asset: 'features/availablity.png',
    assetWidth: 510,
  },
  'features-google-calendar': {
    archetype: 'gallery',
    mat: '#FBF5F3',
    kicker: 'Feature · Google Calendar',
    line1: 'Two-way sync,',
    line2: 'zero double-books.',
    asset: 'features/google-calendar.png',
    assetWidth: 530,
  },
  'features-notifications': {
    archetype: 'gallery',
    mat: '#FBF5F3',
    kicker: 'Feature · Reminders',
    line1: 'WhatsApp & email',
    line2: 'sent on time.',
    asset: 'features/notification.png',
    assetWidth: 535,
  },
  'features-client-management': {
    archetype: 'gallery',
    mat: '#FBF5F3',
    kicker: 'Feature · Client Directory',
    line1: 'Every client note,',
    line2: 'in one place.',
    asset: 'features/client-management.png',
    assetWidth: 515,
  },
  'features-digital-products': {
    archetype: 'gallery',
    mat: '#FBF5F3',
    kicker: 'Feature · Digital Products',
    line1: 'Sell guides & files',
    line2: 'from your link.',
    asset: 'features/digital-products.png',
    assetWidth: 535,
  },
  'features-courses': {
    archetype: 'gallery',
    kicker: 'Feature · Video Courses',
    line1: 'Sell courses',
    line2: 'from your link.',
    asset: 'about/mascot-tara.png',
    assetWidth: 400,
  },
  'features-memberships': {
    archetype: 'gallery',
    kicker: 'Feature · Memberships',
    line1: 'Your regulars,',
    line2: 'as members.',
    asset: 'about/mascot-pal.png',
    assetWidth: 400,
  },
  'features-reviews': {
    archetype: 'gallery',
    mat: '#FBF5F3',
    kicker: 'Feature · Verified Reviews',
    line1: 'Real proof from',
    line2: 'completed bookings.',
    asset: 'features/green_review_character.png',
    assetWidth: 420,
  },
  'features-analytics': {
    archetype: 'gallery',
    mat: '#FBF5F3',
    kicker: 'Feature · Host Insights',
    line1: 'See what books,',
    line2: 'grow what earns.',
    asset: 'images/careers/grow-with-us.webp',
    assetWidth: 445,
  },

  // ── Category 3: Competitor Comparisons (Archetype: gallery · Blush mat) ───
  compare: {
    archetype: 'gallery',
    mat: '#FFE4EA',
    kicker: 'Compare Scheduling Tools',
    line1: 'Built for India,',
    line2: 'side by side.',
    asset: 'features/digital-products.png',
    assetWidth: 535,
  },
  'lp-calendly-alternative': {
    archetype: 'gallery',
    mat: '#FFE4EA',
    kicker: 'Calendly Alternative · India',
    line1: 'Built for UPI,',
    line2: 'not USD cards.',
    asset: 'features/payment.png',
    assetWidth: 535,
  },
  'lp-topmate-alternative': {
    archetype: 'gallery',
    mat: '#FFE4EA',
    kicker: 'Topmate Alternative · India',
    line1: `${PRICES.proCut} commission`,
    line2: 'on Pro appointments.',
    asset: 'images/careers/grow-with-us.webp',
    assetWidth: 445,
  },
  'lp-bookasloth-vs-meeticulous': {
    archetype: 'gallery',
    mat: '#FFE4EA',
    kicker: 'BookASloth → Meeticulous',
    line1: 'New name,',
    line2: 'same team.',
    asset: 'images/careers/ship-fast.webp',
    assetWidth: 440,
  },
  'lp-setmore-alternative': {
    archetype: 'gallery',
    mat: '#FFE4EA',
    kicker: 'Setmore Alternative · India',
    line1: 'Native UPI &',
    line2: 'WhatsApp nudges.',
    asset: 'features/notification.png',
    assetWidth: 530,
  },
  'lp-acuity-alternative': {
    archetype: 'gallery',
    mat: '#FFE4EA',
    kicker: 'Acuity Alternative · India',
    line1: 'Fast setup,',
    line2: 'Indian rupee billing.',
    asset: 'features/scheduling.png',
    assetWidth: 520,
  },
  'lp-simplybook-alternative': {
    archetype: 'gallery',
    mat: '#FFE4EA',
    kicker: 'SimplyBook Alternative',
    line1: 'Zero plugin bloat.',
    line2: 'Just clean bookings.',
    asset: 'features/bookable.png',
    assetWidth: 515,
  },
  'lp-zoho-bookings-alternative': {
    archetype: 'gallery',
    mat: '#FFE4EA',
    kicker: 'Zoho Bookings Alternative',
    line1: 'Solo-friendly,',
    line2: 'live in minutes.',
    asset: 'features/online schedule.png',
    assetWidth: 510,
  },
  'lp-cal-com-alternative': {
    archetype: 'gallery',
    kicker: 'Cal.com Alternative · India',
    line1: 'Paid by UPI',
    line2: 'when they book.',
    asset: 'features/payment.png',
    assetWidth: 510,
  },
  'lp-tidycal-alternative': {
    archetype: 'gallery',
    kicker: 'TidyCal Alternative · India',
    line1: 'Take UPI,',
    line2: 'priced in rupees.',
    asset: 'features/scheduling.png',
    assetWidth: 520,
  },

  // ── Category 4: Profession Hubs & All 36 /for/* Pages (Archetype: studio) ─
  solutions: {
    archetype: 'studio',
    mode: 'framed',
    kicker: 'Solutions by Profession',
    line1: '36 professions.',
    line2: 'One booking link.',
    asset: 'images/professions/doctors.webp',
  },
  services: {
    archetype: 'studio',
    mode: 'framed',
    kicker: 'Services Directory',
    line1: 'Find the right pro,',
    line2: 'book a real slot.',
    asset: 'images/professions/business-consultant.webp',
  },
  'services-directory': {
    archetype: 'studio',
    mode: 'framed',
    kicker: 'Verified Professionals',
    line1: 'Browse services,',
    line2: 'book online.',
    asset: 'images/professions/coaches.webp',
  },
  'for-doctors': {
    archetype: 'studio',
    bg: '#FDFAFE',
    kicker: 'For Doctors & Clinics',
    line1: 'Booked & paid,',
    line2: 'before OPD.',
    asset: 'images/hero/doctor-hero-wide.webp',
  },
  'for-dentists': {
    archetype: 'studio',
    bg: '#FFFFFF',
    kicker: 'For Dental Clinics',
    line1: 'Every chair filled,',
    line2: 'fewer no-shows.',
    asset: 'images/hero/dentist-hero-wide.webp',
  },
  'for-dermatologists': {
    archetype: 'studio',
    bg: '#FFFFFF',
    kicker: 'For Dermatologists',
    line1: 'Skin consults,',
    line2: 'booked on time.',
    asset: 'images/hero/dermat-hero-wide.webp',
  },
  'for-pediatricians': {
    archetype: 'studio',
    bg: '#FFFFFF',
    kicker: 'For Pediatricians',
    line1: 'Clinic visits, booked',
    line2: 'by busy parents.',
    asset: 'images/hero/pediatrician-hero-wide.webp',
  },
  'for-gynecologists': {
    archetype: 'studio',
    bg: '#FFFFFF',
    kicker: 'For Gynecologists',
    line1: 'Private appointments,',
    line2: 'confirmed upfront.',
    asset: 'images/hero/gynaec-hero-wide.webp',
  },
  'for-physiotherapists': {
    archetype: 'studio',
    bg: '#F4F0EF',
    kicker: 'For Physiotherapists',
    line1: 'Rehab sessions,',
    line2: 'kept on track.',
    asset: 'images/hero/physiotherapist-hero-wide.webp',
  },
  'for-ent-specialists': {
    archetype: 'studio',
    bg: '#FFFFFF',
    kicker: 'For ENT Specialists',
    line1: 'Orderly OPD slots,',
    line2: 'paid via UPI.',
    asset: 'images/hero/ent-hero-wide.webp',
  },
  'for-ophthalmologists': {
    archetype: 'studio',
    bg: '#FAF8FD',
    kicker: 'For Eye Clinics',
    line1: 'Eye checkups,',
    line2: 'scheduled cleanly.',
    asset: 'images/hero/ophthalmologist-hero-wide.webp',
  },
  'for-veterinarians': {
    archetype: 'studio',
    bg: '#FCF9FC',
    kicker: 'For Vet Clinics',
    line1: 'Pet visits booked,',
    line2: 'without phone queues.',
    asset: 'images/hero/vet-hero-wide.webp',
  },
  'for-therapists': {
    archetype: 'studio',
    mode: 'framed',
    kicker: 'For Therapists',
    line1: 'Private sessions,',
    line2: 'protected boundaries.',
    asset: 'images/professions/therapists.webp',
  },
  'for-lawyers': {
    archetype: 'studio',
    bg: '#FFFFFF',
    kicker: 'For Lawyers & Advocates',
    line1: 'Paid consultations,',
    line2: 'before the call.',
    asset: 'images/hero/lawyer-hero-wide.webp',
  },
  'for-chartered-accountants': {
    archetype: 'studio',
    bg: '#FFFFFF',
    kicker: 'For Chartered Accountants',
    line1: 'Tax & advisory calls,',
    line2: 'paid upfront.',
    asset: 'images/hero/ca-hero-wide.webp',
  },
  'for-business-consultant': {
    archetype: 'studio',
    bg: '#FFFFFF',
    kicker: 'For Business Consultants',
    line1: 'Strategy sessions,',
    line2: 'confirmed via UPI.',
    asset: 'images/hero/consultant-hero-wide.webp',
  },
  'for-architects': {
    archetype: 'studio',
    bg: '#FFFFFF',
    kicker: 'For Architects & Studios',
    line1: 'Site & design reviews,',
    line2: 'booked cleanly.',
    asset: 'images/hero/architect-hero-wide.webp',
  },
  'for-coaches': {
    archetype: 'studio',
    bg: '#FCF9FC',
    kicker: 'For Coaches & Mentors',
    line1: '1:1 sessions,',
    line2: 'without DM tag.',
    asset: 'images/hero/coach-hero-wide.webp',
  },
  'for-life-coaches': {
    archetype: 'studio',
    bg: '#FFFFFF',
    kicker: 'For Life Coaches',
    line1: 'Focused coaching,',
    line2: 'paid before it starts.',
    asset: 'images/hero/life-coach-hero-wide.webp',
  },
  'for-nutritionists': {
    archetype: 'studio',
    bg: '#FDFCFE',
    kicker: 'For Nutritionists',
    line1: 'Diet consults &',
    line2: 'follow-ups on time.',
    asset: 'images/hero/nutritionist-hero-wide.webp',
  },
  'for-yoga-instructors': {
    archetype: 'studio',
    mode: 'framed',
    kicker: 'For Yoga Instructors',
    line1: 'Morning classes,',
    line2: 'booked & reminded.',
    asset: 'images/professions/yoga-instructors.webp',
  },
  'for-astrologers': {
    archetype: 'studio',
    bg: '#FFFFFF',
    kicker: 'For Astrologers',
    line1: 'Paid readings,',
    line2: 'zero WhatsApp chaos.',
    asset: 'images/hero/astro-hero-wide.webp',
  },
  'for-tutors': {
    archetype: 'studio',
    mode: 'framed',
    kicker: 'For Tutors',
    line1: '1:1 lessons,',
    line2: 'paid before class.',
    asset: 'images/professions/tutors.webp',
  },
  'for-educators': {
    archetype: 'studio',
    bg: '#FCF9FE',
    kicker: 'For Educators',
    line1: 'Office hours &',
    line2: 'mentoring slots.',
    asset: 'images/hero/educator-hero-wide.webp',
  },
  'for-language-teachers': {
    archetype: 'studio',
    bg: '#FFFFFF',
    kicker: 'For Language Teachers',
    line1: 'Speaking lessons,',
    line2: 'across time zones.',
    asset: 'images/hero/language-hero-wide.webp',
  },
  'for-content-creators': {
    archetype: 'studio',
    bg: '#FCF9FC',
    kicker: 'For Content Creators',
    line1: 'Turn your bio link',
    line2: 'into paid calls.',
    asset: 'images/hero/creator-hero-wide.webp',
  },
  'for-musicians': {
    archetype: 'studio',
    bg: '#FCF9FE',
    kicker: 'For Music Teachers',
    line1: 'Music lessons &',
    line2: 'jam slots, sorted.',
    asset: 'images/hero/music-hero.webp',
  },
  'for-photographers': {
    archetype: 'studio',
    bg: '#FFFFFF',
    kicker: 'For Photographers',
    line1: 'Shoot dates locked,',
    line2: 'paid via UPI.',
    asset: 'images/hero/photographer-hero-wide.webp',
  },
  'for-salon': {
    archetype: 'studio',
    bg: '#FFFFFF',
    kicker: 'For Salons & Stylists',
    line1: 'Chair appointments,',
    line2: 'without phone calls.',
    asset: 'images/hero/salon-hero-wide.webp',
  },
  'for-spa': {
    archetype: 'studio',
    bg: '#FDFAFE',
    kicker: 'For Spas & Wellness',
    line1: 'Spa appointments,',
    line2: 'confirmed upfront.',
    asset: 'images/hero/spa-hero-wide.webp',
  },
  'for-fitness': {
    archetype: 'studio',
    mode: 'framed',
    kicker: 'For Fitness Trainers',
    line1: 'PT sessions,',
    line2: 'booked & committed.',
    asset: 'images/professions/fitness.webp',
  },
  'for-sports-turf': {
    archetype: 'studio',
    mode: 'framed',
    kicker: 'For Sports Turfs & Courts',
    line1: 'Hourly turf slots,',
    line2: 'paid before kickoff.',
    asset: 'images/professions/sports-turf.webp',
  },
  'for-coworking-spaces': {
    archetype: 'studio',
    bg: '#FAF6FD',
    kicker: 'For Coworking Spaces',
    line1: 'Day passes & rooms,',
    line2: 'self-booked.',
    asset: 'images/hero/coworking-hero-wide.webp',
  },
  'for-conference-halls': {
    archetype: 'studio',
    bg: '#FFFFFF',
    kicker: 'For Conference Rooms',
    line1: 'Boardrooms booked,',
    line2: 'zero slot clashes.',
    asset: 'images/hero/conference-hero-wide.jpg',
  },
  'for-photo-studios': {
    archetype: 'studio',
    bg: '#FFFFFF',
    kicker: 'For Photo Studios',
    line1: 'Studio floor hours,',
    line2: 'locked & paid.',
    asset: 'images/hero/photostudio-hero-wide.webp',
  },
  'for-driving-schools': {
    archetype: 'studio',
    bg: '#FFFFFF',
    kicker: 'For Driving Schools',
    line1: 'Road lesson slots,',
    line2: 'right on schedule.',
    asset: 'images/hero/driving-hero-wide.jpg',
  },
  'for-freelancers': {
    archetype: 'studio',
    bg: '#F7F4FC',
    kicker: 'For Freelancers',
    line1: 'Discovery calls',
    line2: 'on your hours.',
    asset: 'images/hero/freelancer-hero-wide.webp',
  },
  'for-agencies': {
    archetype: 'studio',
    mode: 'framed',
    kicker: 'For Agencies',
    line1: 'Client briefs &',
    line2: 'review calls, sorted.',
    asset: 'images/professions/agencies.webp',
  },
  'for-events': {
    archetype: 'studio',
    mode: 'framed',
    kicker: 'For Event Planners',
    line1: 'Venue & client calls,',
    line2: 'booked and paid.',
    asset: 'images/professions/events.webp',
  },

  // ── Category 5: Free Calculators, Templates & Knowledge Hubs ──────────────
  tools: {
    archetype: 'gallery',
    mat: '#FFE4EA',
    kicker: 'Free Host Calculators',
    line1: 'Know your numbers,',
    line2: 'price with clarity.',
    asset: 'features/payment.png',
    assetWidth: 530,
  },
  'earnings-calculator': {
    archetype: 'gallery',
    mat: '#FFE4EA',
    kicker: 'Earnings Calculator',
    line1: 'Model your slots,',
    line2: 'see net take-home.',
    asset: 'features/payment.png',
    assetWidth: 530,
  },
  'tools-no-show-calculator': {
    archetype: 'gallery',
    mat: '#FFE4EA',
    kicker: 'No-Show Cost Calculator',
    line1: 'Count empty slots,',
    line2: 'win them back.',
    asset: 'features/notification.png',
    assetWidth: 525,
  },
  'tools-gst-calculator': {
    archetype: 'gallery',
    mat: '#FFE4EA',
    kicker: 'Indian GST Calculator',
    line1: 'CGST, SGST & IGST,',
    line2: 'split in seconds.',
    asset: 'about/mascot-rupy.png',
    assetWidth: 385,
  },
  templates: {
    archetype: 'gallery',
    mat: '#FFE4EA',
    kicker: 'Free Host Templates',
    line1: 'Ready-to-send lines',
    line2: 'for every client.',
    asset: 'images/careers/creators-first.webp',
    assetWidth: 460,
  },
  glossary: {
    archetype: 'monograph',
    tone: 'ink',
    kicker: 'Scheduling Glossary',
    line1: 'Every booking term,',
    line2: 'plainly explained.',
    mark: 'Aa',
  },
  'glossary-term': {
    archetype: 'monograph',
    tone: 'cream',
    kicker: 'Glossary Definition',
    line1: 'Clear terms for',
    line2: 'getting booked.',
    mark: 'Aa',
  },
  help: {
    archetype: 'monograph',
    tone: 'cream',
    kicker: 'Help Center',
    line1: 'Clear answers,',
    line2: 'real human backup.',
    illo: 'brand/ds/04-illustrations/mt-illo-live-light.svg',
  },
  'help-article': {
    archetype: 'monograph',
    tone: 'cream',
    kicker: 'Help Guide',
    line1: 'Step-by-step help',
    line2: 'for hosts & guests.',
    illo: 'brand/ds/04-illustrations/mt-illo-availability-light.svg',
  },
  support: {
    archetype: 'monograph',
    tone: 'cream',
    kicker: 'Meeticulous Support',
    line1: 'Need a hand?',
    line2: 'We are right here.',
    illo: 'brand/ds/04-illustrations/mt-illo-reminder-light.svg',
  },

  // ── Category 6: Brand Story, Proof, Releases & Moments ────────────────────
  // Share card for one blog post (set as its ogImage); no route meta, the post page owns its head.
  'blog-paid-appointment-booking-apps-india': {
    archetype: 'monograph',
    tone: 'cream',
    kicker: 'Compared in ₹ · December 2026',
    line1: 'Paid booking apps',
    line2: 'for Indian pros.',
    illo: 'brand/ds/04-illustrations/mt-illo-payment-light.svg',
  },
  'blog-cal-com-alternatives-india': {
    archetype: 'monograph',
    tone: 'cream',
    kicker: '8 tools compared · 2027',
    line1: 'Cal.com alternatives',
    line2: 'for India.',
    illo: 'brand/ds/04-illustrations/mt-illo-availability-light.svg',
  },
  'blog-index': {
    archetype: 'monograph',
    tone: 'cream',
    kicker: 'The Meeticulous Journal',
    line1: 'Practical guides for',
    line2: 'independent pros.',
    asset: 'images/careers/creators-first.webp',
    assetWidth: 440,
  },
  about: {
    archetype: 'gallery',
    mat: '#FBF5F3',
    kicker: 'About Meeticulous',
    line1: 'Crafted in India,',
    line2: 'for independent pros.',
    asset: 'images/careers/mascot-team.webp',
    assetWidth: 525,
  },
  careers: {
    archetype: 'gallery',
    mat: '#FFE4EA',
    kicker: 'Careers at Meeticulous',
    line1: 'Small team.',
    line2: 'Serious craft.',
    asset: 'images/careers/mascot-team.webp',
    assetWidth: 525,
  },
  'wall-of-love': {
    archetype: 'gallery',
    mat: '#FFE4EA',
    kicker: 'Wall of Love',
    line1: 'Real words from',
    line2: 'hosts across India.',
    asset: 'features/blue_review_character.png',
    assetWidth: 425,
  },
  press: {
    archetype: 'monograph',
    tone: 'ink',
    kicker: 'Press & Media Kit',
    line1: 'Official marks,',
    line2: 'facts & story.',
    illo: 'brand/ds/04-illustrations/mt-camcal-pink.svg',
  },
  security: {
    archetype: 'monograph',
    tone: 'cream',
    kicker: 'Payments, data and privacy',
    line1: 'Your money and data,',
    line2: 'explained plainly.',
    illo: 'brand/ds/04-illustrations/mt-illo-payment-light.svg',
  },
  stats: {
    archetype: 'monograph',
    tone: 'ink',
    kicker: 'By the Numbers',
    line1: 'Live platform facts,',
    line2: 'kept honest.',
    illo: 'brand/ds/04-illustrations/mt-illo-payment-dark.svg',
  },
  newsletter: {
    archetype: 'monograph',
    tone: 'cream',
    kicker: 'The Meeticulous newsletter',
    line1: 'Plain notes on',
    line2: 'getting paid.',
    illo: 'brand/ds/04-illustrations/mt-illo-reminder-light.svg',
  },
  links: {
    archetype: 'monograph',
    tone: 'ink',
    kicker: 'meeticulous.com/links',
    line1: 'Get booked. Get paid.',
    line2: 'Skip asking for anything and everything.',
    illo: 'brand/ds/04-illustrations/mt-illo-reminder-dark.svg',
  },
  contact: {
    archetype: 'monograph',
    tone: 'cream',
    kicker: 'Contact Meeticulous',
    line1: 'Write to us.',
    line2: 'Real people read it.',
    illo: 'brand/ds/04-illustrations/mt-illo-group-light.svg',
  },
  changelog: {
    archetype: 'monograph',
    tone: 'ink',
    kicker: 'Product Changelog',
    line1: 'What shipped,',
    line2: 'week after week.',
    asset: 'images/careers/ship-fast.webp',
    assetWidth: 420,
  },
  moments: {
    archetype: 'monograph',
    tone: 'ink',
    kicker: 'Meeticulous Moments',
    line1: 'Quiet stories of',
    line2: 'craft & patience.',
    mark: '✦',
  },
  'moments-diwali-2026': {
    archetype: 'monograph',
    tone: 'ink',
    kicker: 'Moments · Diwali 2026',
    line1: 'One patient lamp',
    line2: 'against the dark.',
    mark: '✦',
  },
  'agent-tithi': {
    archetype: 'monograph',
    tone: 'cream',
    kicker: 'Community Manager · Tithi',
    line1: 'Grounded answers,',
    line2: 'in the community.',
    illo: 'brand/ds/04-illustrations/mt-illo-live-light.svg',
  },

  // ── Category 7: Legal & Trust Policies (Archetype: monograph · Cream) ─────
  privacy: {
    archetype: 'monograph',
    tone: 'cream',
    kicker: 'Legal · Privacy Policy',
    line1: 'Your data stays',
    line2: 'yours alone.',
    mark: '§',
  },
  terms: {
    archetype: 'monograph',
    tone: 'cream',
    kicker: 'Legal · Terms of Use',
    line1: 'Clear rules,',
    line2: 'plain English.',
    mark: '§',
  },
  refund: {
    archetype: 'monograph',
    tone: 'cream',
    kicker: 'Legal · Refunds & Cancels',
    line1: 'Fair cancellations',
    line2: 'for both sides.',
    mark: '§',
  },
  'guest-terms': {
    archetype: 'monograph',
    tone: 'cream',
    kicker: 'Legal · Guest Booking Terms',
    line1: 'What to expect',
    line2: 'when you book.',
    mark: '§',
  },
  'host-agreement': {
    archetype: 'monograph',
    tone: 'cream',
    kicker: 'Legal · Host Agreement',
    line1: 'How hosting works',
    line2: 'on Meeticulous.',
    mark: '§',
  },
  'host-fees': {
    archetype: 'monograph',
    tone: 'cream',
    kicker: 'Legal · Host Fee Schedule',
    line1: 'Every fee & tax,',
    line2: 'spelled out.',
    mark: '₹',
  },

  // ── Category 8: Dynamic Marketplace, Lists, Badges & Community Fallbacks ──
  'host-profile-default': {
    archetype: 'crimson',
    kicker: 'Book on Meeticulous',
    line1: 'Calendar is open.',
    line2: 'Pick your slot.',
    asset: 'features/availablity.png',
    assetWidth: 485,
  },
  'service-booking-default': {
    archetype: 'crimson',
    kicker: 'Online Booking',
    line1: 'Pick a time.',
    line2: 'Confirmed in seconds.',
    asset: 'features/bookable.png',
    assetWidth: 495,
  },
  'digital-product-default': {
    archetype: 'monograph',
    tone: 'cream',
    kicker: 'Digital Download',
    line1: 'Instant access,',
    line2: 'straight from the host.',
    illo: 'brand/ds/04-illustrations/mt-illo-payment-light.svg',
  },
  'online-course-default': {
    archetype: 'monograph',
    tone: 'cream',
    kicker: 'Online Course',
    line1: 'Learn directly',
    line2: 'at your own pace.',
    illo: 'brand/ds/04-illustrations/mt-illo-live-light.svg',
  },
  'membership-pass-default': {
    archetype: 'monograph',
    tone: 'ink',
    kicker: 'Host Membership',
    line1: 'Ongoing access,',
    line2: 'one simple pass.',
    illo: 'brand/ds/04-illustrations/mt-illo-group-dark.svg',
  },
  'lists-default': {
    archetype: 'monograph',
    tone: 'ink',
    kicker: 'Weekly Ranked Lists',
    line1: 'Top professionals,',
    line2: 'ranked by real bookings.',
    illo: 'brand/ds/04-illustrations/mt-illo-live-dark.svg',
  },
  'leaderboard-default': {
    archetype: 'monograph',
    tone: 'ink',
    kicker: 'Live Karma Leaderboard',
    line1: 'Earned by sessions,',
    line2: 'never bought.',
    asset: 'images/careers/grow-with-us.webp',
    assetWidth: 430,
  },
  'badges-default': {
    archetype: 'monograph',
    tone: 'ink',
    kicker: 'Host Milestones & Badges',
    line1: 'Every badge,',
    line2: 'who earned it first.',
    aboutAsset: 'about/mascot-tara.png',
    asset: 'about/mascot-tara.png',
    assetWidth: 380,
  },
  'community-default': {
    archetype: 'monograph',
    tone: 'cream',
    kicker: 'Meeticulous Community',
    line1: 'Questions, craft &',
    line2: 'honest host notes.',
    illo: 'brand/ds/04-illustrations/mt-illo-group-light.svg',
  },
};

// ── 2. Route → OG Metadata Resolver (Edge + Static Head Stamper) ─────────────

const humanizeSlug = (s) =>
  String(s || '')
    .replace(/[-_]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());

const EXACT_ROUTES = {
  '/': {
    card: 'home',
    title: 'Meeticulous: Paid Appointment Booking for India',
    description: 'Clients pick a time and pay upfront by UPI. Meeticulous confirms the booking, updates your calendar and sends the reminders for you. Free to start.',
  },
  '/appointment-booking-software': {
    card: 'appointment-booking-software',
    title: 'AI-Powered Free Appointment Booking Software | Meeticulous',
    description: 'Appointment booking software for professionals in India. Clients book online and pay by UPI, with automatic reminders and Google Calendar sync. Free plan.',
  },
  '/pricing': {
    card: 'pricing',
    title: `Pricing: Start Free, ${PRICES.starterCut} Is the Whole Bill | Meeticulous`,
    description: `Start free on Starter: ${PRICES.starterCut} of each paid appointment covers the payment charge, GST, TDS and TCS. Pro takes ${PRICES.proCut} commission on appointments.`,
  },
  '/how-it-works': {
    card: 'how-it-works',
    title: 'How Meeticulous Works — One Link to Book & Get Paid',
    description: 'Set your hours, share your meeticulous.com link, collect fees upfront over UPI or card, and let reminders go out automatically.',
  },
  '/become-a-host': {
    card: 'become-a-host',
    title: 'Become a Host — Create Your Booking Page | Meeticulous',
    description: 'Claim your booking link in minutes. Offer 1:1 sessions, digital products and courses with upfront UPI payments and automatic reminders.',
  },
  '/enterprise': {
    card: 'enterprise',
    title: 'Meeticulous Enterprise — Scheduling for Growing Organizations',
    description: 'Dedicated onboarding, SLA support, security controls and custom workflows for high-volume practices and organizations.',
  },
  '/explore': {
    card: 'explore',
    title: 'Explore Verified Professionals, Courses & Products | Meeticulous',
    description: 'Discover and book verified doctors, lawyers, coaches, consultants, tutors and creators across India on Meeticulous.',
  },
  '/explore/services': {
    card: 'explore',
    title: 'Explore Bookable Services Across India | Meeticulous',
    description: 'Browse verified 1:1 consultations, appointments and sessions you can book online with instant confirmation.',
  },
  '/explore/hosts': {
    card: 'explore',
    title: 'Explore Verified Hosts & Professionals | Meeticulous',
    description: 'Find independent professionals, educators, clinicians and advisors taking online bookings on Meeticulous.',
  },
  '/explore/courses': {
    card: 'online-course-default',
    title: 'Explore Online Courses from Independent Experts | Meeticulous',
    description: 'Browse practical self-paced and guided courses taught directly by practitioners on Meeticulous.',
  },
  '/explore/products': {
    card: 'digital-product-default',
    title: 'Explore Digital Products, Guides & Templates | Meeticulous',
    description: 'Instant-download templates, guides, toolkits and resources created by verified hosts on Meeticulous.',
  },
  '/agents': {
    card: 'agents',
    title: 'Meet the Server Room Crew — Pal, Rupy, Ankur & Tara | Meeticulous',
    description: 'Meet the four tactile helpers quietly keeping slots, payments, growth and reminders running smoothly on Meeticulous.',
  },
  '/agent-tithi': {
    card: 'agent-tithi',
    title: 'Tithi — Community Manager at Meeticulous',
    description: 'Grounded support, release notes and practical answers for hosts and guests across Meeticulous.',
  },
  '/solutions': {
    card: 'solutions',
    title: 'Booking Solutions for 36+ Professions in India | Meeticulous',
    description: 'Tailored appointment, session and venue booking pages for doctors, lawyers, CAs, coaches, tutors, salons, studios and more.',
  },
  '/services': {
    card: 'services',
    title: 'Browse Bookable Services by Profession | Meeticulous',
    description: 'Explore verified hosts and bookable services organized by profession across India.',
  },
  '/compare': {
    card: 'compare',
    title: 'Compare Meeticulous vs Calendly, Topmate, Setmore & Acuity',
    description: 'Honest side-by-side comparisons of UPI payments, WhatsApp reminders, Indian pricing and platform commissions.',
  },
  '/compare/calendly-alternative': {
    card: 'lp-calendly-alternative',
    title: 'Best Calendly Alternative for India (UPI + WhatsApp) | Meeticulous',
    description: 'Why Indian professionals switch from Calendly to Meeticulous: native UPI payments, WhatsApp reminders and rupee pricing.',
  },
  '/compare/topmate-alternative': {
    card: 'lp-topmate-alternative',
    title: `Topmate Alternative: ${PRICES.starterCut} Is the Whole Bill | Meeticulous`,
    description: `Topmate takes 10%, then adds GST and a payment charge. Meeticulous Starter takes ${PRICES.starterCut} of an appointment with all of that included. Compare the two bills.`,
  },
  '/compare/bookasloth-vs-meeticulous': {
    card: 'lp-bookasloth-vs-meeticulous',
    title: 'BookASloth is Now Meeticulous — What Changed & Why',
    description: 'Same team, new name: see everything upgraded in the move from BookASloth to Meeticulous.',
  },
  '/compare/setmore-alternative': {
    card: 'lp-setmore-alternative',
    title: 'Setmore Alternative for India — UPI & WhatsApp Ready | Meeticulous',
    description: 'Compare Setmore vs Meeticulous for Indian clinics, salons and solo practices.',
  },
  '/compare/acuity-alternative': {
    card: 'lp-acuity-alternative',
    title: 'Acuity Scheduling Alternative for India | Meeticulous',
    description: 'An Acuity Scheduling alternative with Razorpay UPI checkout and Indian rupee plans.',
  },
  '/compare/simplybook-alternative': {
    card: 'lp-simplybook-alternative',
    title: 'SimplyBook.me Alternative — Clean Booking Without Plugin Limits',
    description: 'Skip plugin limits and complex setup. Compare SimplyBook.me vs Meeticulous for service professionals.',
  },
  '/compare/zoho-bookings-alternative': {
    card: 'lp-zoho-bookings-alternative',
    title: 'Zoho Bookings Alternative for Independent Pros | Meeticulous',
    description: 'Standalone booking, UPI payments and WhatsApp reminders without needing an enterprise suite.',
  },
  '/compare/cal-com-alternative': {
    card: 'lp-cal-com-alternative',
    title: 'Cal.com Alternative for India | Meeticulous',
    description: 'Compare Cal.com and Meeticulous on price, commission, UPI payments and WhatsApp reminders.',
  },
  '/compare/tidycal-alternative': {
    card: 'lp-tidycal-alternative',
    title: 'TidyCal Alternative for India | Meeticulous',
    description: 'Compare TidyCal and Meeticulous on lifetime and monthly pricing, commission, UPI payments and WhatsApp reminders.',
  },
  '/tools': {
    card: 'tools',
    title: 'Free Calculators for Independent Professionals | Meeticulous',
    description: 'Free earnings, no-show recovery and Indian GST calculators built for consultants, clinics, coaches and freelancers.',
  },
  '/earnings-calculator': {
    card: 'earnings-calculator',
    title: 'Creator & Consultant Earnings Calculator | Meeticulous',
    description: 'Model your weekly slots, session fee and net take-home earnings across Starter and Pro.',
  },
  '/tools/no-show-cost-calculator': {
    card: 'tools-no-show-calculator',
    title: 'No-Show Cost Calculator — Measure Missed Appointment Loss',
    description: 'See how much unpaid no-shows cost your practice each year and how upfront booking & WhatsApp reminders recover it.',
  },
  '/tools/gst-calculator': {
    card: 'tools-gst-calculator',
    title: 'Free Indian GST Calculator (CGST, SGST & IGST) | Meeticulous',
    description: 'Add or extract 18% GST for professional services in seconds with clean CGST/SGST and IGST breakdowns.',
  },
  '/templates': {
    card: 'templates',
    title: 'Free Booking, Reminder & Policy Templates | Meeticulous',
    description: 'Copy-ready WhatsApp confirmation, reschedule, cancellation policy and follow-up message templates for hosts.',
  },
  '/glossary': {
    card: 'glossary',
    title: 'Appointment Scheduling & Booking Glossary | Meeticulous',
    description: 'Plain-English definitions of 30 essential booking, calendar, UPI payment and practice-management terms.',
  },
  '/help': {
    card: 'help',
    title: 'Help Center — Guides & Support | Meeticulous',
    description: 'Answers for guests booking a slot and hosts running their calendar, payments and reminders on Meeticulous.',
  },
  '/help/docs': {
    card: 'help',
    title: 'Help Articles & Step-by-Step Guides | Meeticulous',
    description: 'Browse every step-by-step guide for booking, hosting, Google Calendar sync, payouts and account settings.',
  },
  '/support': {
    card: 'support',
    title: 'Support — Get Help from Meeticulous',
    description: 'Reach Meeticulous support for booking, payout, account or technical questions.',
  },
  '/contact': {
    card: 'contact',
    title: 'Contact Meeticulous — Talk to Our Team',
    description: 'Questions, partnerships or support — write to the Meeticulous team and hear back from a real person.',
  },
  '/report-a-bug': {
    card: 'contact',
    title: 'Report a Bug | Meeticulous',
    description: 'Found something broken on Meeticulous? Send steps or a screenshot straight to the engineering team.',
  },
  '/blog': {
    card: 'blog-index',
    title: 'The Meeticulous Blog — Guides for Independent Professionals',
    description: 'Practical playbooks on pricing your time, cutting no-shows, getting booked and running a solo practice.',
  },
  '/about': {
    card: 'about',
    title: 'About Meeticulous: Appointment Booking Infrastructure',
    description: 'Meet the team building appointment booking infrastructure for coaches, clinics, consultants and independent professionals in India.',
  },
  '/careers': {
    card: 'careers',
    title: 'Careers at Meeticulous: Build the Link That Does the Asking',
    description: 'Open engineering, growth and product roles at Meeticulous. Small team, high ownership, real customer craft.',
  },
  '/wall-of-love': {
    card: 'wall-of-love',
    title: 'Wall of Love — What Hosts Say About Meeticulous',
    description: 'Verified stories and reviews from doctors, consultants, coaches, lawyers and creators hosting on Meeticulous.',
  },
  '/press': {
    card: 'press',
    title: 'Press & Media Kit — Logos, Facts & Brand Assets | Meeticulous',
    description: 'Official Meeticulous wordmarks, product facts, founder bio and brand guidelines for press and partners.',
  },
  '/security': {
    card: 'security',
    title: 'Is Meeticulous Safe? Payments, Data and Privacy',
    description: 'Who takes the payment, when you are paid, what we store, who we share it with, and how to leave with your clients.',
  },
  '/features': {
    card: 'features',
    title: 'All Features: Booking, Payments, Products and Courses',
    description: 'Appointments, products, courses and memberships, UPI payments, reminders, calendar sync, client list and analytics.',
  },
  '/features/cancellations-and-refunds': {
    card: 'features-cancellations-and-refunds',
    title: 'Cancellations, Rescheduling and Refunds | Meeticulous',
    description: 'What a client gets back when they cancel, what happens after a no-show, and how to move a session instead.',
  },
  '/stats': {
    card: 'stats',
    title: 'Meeticulous by the Numbers — Live Platform Fast Facts',
    description: 'Transparent, up-to-date platform facts, feature counts and product milestones for Meeticulous.',
  },
  '/newsletter': {
    card: 'newsletter',
    title: 'Newsletter — Quiet Notes for Independent Pros | Meeticulous',
    description: 'Occasional, practical essays and product updates on selling your time without burnout.',
  },
  '/links': {
    card: 'links',
    title: 'Meeticulous Links: Book a Demo, Guides & Socials',
    description: 'Every Meeticulous link in one place: get your booking page, pick a live demo time, read guides on clients and payments, and follow us.',
  },
  '/changelog': {
    card: 'changelog',
    title: 'Changelog — New Features & Improvements | Meeticulous',
    description: 'Every release, improvement and fix shipped across booking, payments, courses, memberships and calendar sync.',
  },
  '/moments': {
    card: 'moments',
    title: 'Moments — Quiet Stories of Craft & Patience | Meeticulous',
    description: 'A curated archive of festival reflections and cultural moments celebrated by the Meeticulous team.',
  },
  '/moments/diwali-2026': {
    card: 'moments-diwali-2026',
    title: 'Diwali 2026 — The Festival of Lights | Meeticulous Moments',
    description: 'On the darkest night of the year, millions light a single lamp. Light over darkness, one patient flame at a time.',
  },
  '/opening': {
    card: 'opening',
    title: 'The Opening — Meeticulous',
    description: 'Cut the ribbon. Open Meeticulous. Put your name in stone, forever.',
  },
  '/inaugurators': {
    card: 'inaugurators',
    title: 'The Inaugurators — Founding Community | Meeticulous',
    description: 'The founding hosts and early supporters who opened Meeticulous together.',
  },
  '/privacy': {
    card: 'privacy',
    title: 'Privacy Policy | Meeticulous',
    description: 'How Meeticulous collects, protects and handles personal data for hosts and guests.',
  },
  '/terms': {
    card: 'terms',
    title: 'Terms of Use | Meeticulous',
    description: 'Terms of Use governing access to the Meeticulous appointment booking and creator commerce platform.',
  },
  '/refund': {
    card: 'refund',
    title: 'Refund & Cancellation Policy | Meeticulous',
    description: 'Clear cancellation, reschedule and refund rules for bookings, digital products and plans on Meeticulous.',
  },
  '/guest-terms': {
    card: 'guest-terms',
    title: 'Guest Booking Terms | Meeticulous',
    description: 'Booking, payment, attendance and refund terms for guests scheduling with hosts on Meeticulous.',
  },
  '/host-agreement': {
    card: 'host-agreement',
    title: 'Host Agreement | Meeticulous',
    description: 'Commercial terms, payout rules and responsibilities for hosts offering services and products on Meeticulous.',
  },
  '/host-fees': {
    card: 'host-fees',
    title: 'Host Fee Schedule | Meeticulous',
    description: 'What Meeticulous charges hosts on each plan, what each rate covers, and worked examples of what you receive.',
  },
  '/leaderboard': {
    card: 'leaderboard-default',
    title: 'Live Host Karma Leaderboard | Meeticulous',
    description: 'Independent professionals ranked by completed sessions, repeat clients and verified reviews — never by plan or ad spend.',
  },
};

/**
 * Resolve Open Graph metadata for any static or parameterized public marketing/platform route.
 * Returns `null` for dynamic DB-driven routes (`/blog/:slug`, `/:username*`, `/community*`,
 * `/lists*`, `/badges*`) or private app consoles (`/dashboard*`, `/admin*`, `/user*`), so
 * those keep their dedicated server/baked handlers.
 */
export function resolveStaticOgMeta(rawPathname, siteUrl = SITE_URL) {
  const site = String(siteUrl || SITE_URL).replace(/\/+$/, '');
  const pathname = rawPathname === '/' ? '/' : String(rawPathname || '/').replace(/\/+$/, '');

  const exact = EXACT_ROUTES[pathname];
  if (exact) {
    return {
      card: exact.card,
      image: `${OG_BASE}/${exact.card}.jpg`,
      title: exact.title,
      description: exact.description,
      canonical: `${site}${pathname}`,
    };
  }

  // /features/:slug
  const feat = /^\/features\/([a-z0-9-]+)$/.exec(pathname);
  if (feat) {
    const cardName = `features-${feat[1]}`;
    if (OG_CARDS[cardName]) {
      const label = humanizeSlug(feat[1]);
      return {
        card: cardName,
        image: ogCard(cardName),
        title: `${label} — Online Booking & Scheduling | Meeticulous`,
        description: `${OG_CARDS[cardName].line1} ${OG_CARDS[cardName].line2} Built into every Meeticulous booking page with native UPI and reminders.`,
        canonical: `${site}${pathname}`,
      };
    }
  }

  // /for/:profession
  const forMatch = /^\/for\/([a-z0-9-]+)$/.exec(pathname);
  if (forMatch) {
    const slug = forMatch[1];
    const cardName = OG_CARDS[`for-${slug}`] ? `for-${slug}` : 'solutions';
    const def = OG_CARDS[cardName];
    const label = def.kicker ? def.kicker.replace(/^For\s+/i, '') : humanizeSlug(slug);
    return {
      card: cardName,
      image: ogCard(cardName),
      title: `Appointment Booking Software for ${label} | Meeticulous`,
      description: `${def.line1} ${def.line2} Let clients pick a slot, pay upfront via UPI and get automatic WhatsApp & email reminders.`,
      canonical: `${site}${pathname}`,
    };
  }

  // /services/:profession
  const svcDir = /^\/services\/([a-z0-9-]+)$/.exec(pathname);
  if (svcDir) {
    const slug = svcDir[1];
    const label = humanizeSlug(slug);
    const cardName = OG_CARDS[`for-${slug}`] ? `for-${slug}` : 'services-directory';
    return {
      card: cardName,
      image: ogCard(cardName),
      title: `Book Verified ${label} Online | Meeticulous`,
      description: `Compare verified ${label.toLowerCase()} on Meeticulous, check live slot availability and book online with instant confirmation.`,
      canonical: `${site}${pathname}`,
    };
  }

  // /glossary/:slug
  const gl = /^\/glossary\/([a-z0-9-]+)$/.exec(pathname);
  if (gl) {
    const term = humanizeSlug(gl[1]);
    return {
      card: 'glossary-term',
      image: ogCard('glossary-term'),
      title: `What is ${term}? — Scheduling Glossary | Meeticulous`,
      description: `Plain-English definition of ${term}, why it matters for appointment-based businesses in India, and how Meeticulous handles it.`,
      canonical: `${site}${pathname}`,
    };
  }

  // /help/docs/:slug
  const hd = /^\/help\/docs\/([a-z0-9-]+)$/.exec(pathname);
  if (hd) {
    const topic = humanizeSlug(hd[1]);
    return {
      card: 'help-article',
      image: ogCard('help-article'),
      title: `${topic} — Meeticulous Help Center`,
      description: `Step-by-step guide on ${topic.toLowerCase()} for hosts and guests using Meeticulous.`,
      canonical: `${site}${pathname}`,
    };
  }

  // /careers/:jobSlug
  const job = /^\/careers\/([a-z0-9-]+)$/.exec(pathname);
  if (job) {
    const role = humanizeSlug(job[1]);
    return {
      card: 'careers',
      image: ogCard('careers'),
      title: `${role} — Careers at Meeticulous`,
      description: `Join the Meeticulous team as ${role}. Help build booking and payment software for India.`,
      canonical: `${site}${pathname}`,
    };
  }

  // /changelog/:version
  const rel = /^\/changelog\/([0-9a-z.-]+)$/i.exec(pathname);
  if (rel) {
    return {
      card: 'changelog',
      image: ogCard('changelog'),
      title: `Release v${rel[1]} — Meeticulous Changelog`,
      description: `See what shipped in Meeticulous v${rel[1]} across scheduling, UPI checkout, courses, memberships and reminders.`,
      canonical: `${site}${pathname}`,
    };
  }

  // /moments/:slug
  const mom = /^\/moments\/([a-z0-9-]+)$/.exec(pathname);
  if (mom) {
    const cardName = OG_CARDS[`moments-${mom[1]}`] ? `moments-${mom[1]}` : 'moments';
    const label = humanizeSlug(mom[1]);
    return {
      card: cardName,
      image: ogCard(cardName),
      title: `${label} — Meeticulous Moments`,
      description: 'Quiet stories of craft, patience and light from the Meeticulous archive.',
      canonical: `${site}${pathname}`,
    };
  }

  // /invite/:slug
  const inv = /^\/invite\/([a-z0-9_-]+)$/i.exec(pathname);
  if (inv) {
    return {
      card: 'invite',
      image: ogCard('invite'),
      title: "You're invited to Meeticulous",
      description: 'Claim your personal Meeticulous booking page and start taking paid sessions in minutes.',
      canonical: `${site}${pathname}`,
    };
  }

  // /leaderboard/:profession or /leaderboard/:profession/:city
  const lb = /^\/leaderboard\/([a-z0-9-]+)(?:\/([a-z0-9-]+))?$/.exec(pathname);
  if (lb) {
    const prof = lb[1] === 'all' ? 'Professionals' : humanizeSlug(lb[1]);
    const city = lb[2] ? ` in ${humanizeSlug(lb[2])}` : '';
    return {
      card: 'leaderboard-default',
      image: ogCard('leaderboard-default'),
      title: `Top ${prof}${city} — Live Karma Leaderboard | Meeticulous`,
      description: `Live karma rankings of ${prof.toLowerCase()}${city} based on completed bookings, repeat clients and verified reviews.`,
      canonical: `${site}${pathname}`,
    };
  }

  return null;
}

const escHtml = (s) =>
  String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

/**
 * Minimal, standards-compliant HTML <head> shell for non-JS social link scrapers.
 */
export function buildStaticOgHtml({ title, description, image, canonical, robots = 'index,follow' }) {
  const t = escHtml(title);
  const d = escHtml(description);
  const img = escHtml(image);
  const url = escHtml(canonical);
  const rob = escHtml(robots);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${t}</title>
<meta name="description" content="${d}">
<meta name="robots" content="${rob}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Meeticulous">
<meta property="og:locale" content="en_IN">
<meta property="og:title" content="${t}">
<meta property="og:description" content="${d}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${img}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${t}">
<meta name="twitter:description" content="${d}">
<meta name="twitter:image" content="${img}">
</head>
<body>
<h1>${t}</h1>
<p>${d}</p>
<p><a href="${url}">Open on Meeticulous</a></p>
</body>
</html>`;
}
