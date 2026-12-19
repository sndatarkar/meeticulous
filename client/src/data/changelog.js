// /changelog releases — public "What's New". Marketing-facing product updates.
// Pure ESM data (no JSX/lucide) so scripts/prerender.mjs can import it to bake
// every /changelog/:version page. History starts at the Nov 1, 2026 launch;
// add new releases on top.
//
// `version` is semver (major.minor.patch) and doubles as the URL slug:
// /changelog/1.0.0. KEEP IN SYNC with CHANGELOG_VERSIONS in
// server/services/sitemapService.js (mirrored by hand, like MOMENT_SLUGS).
//
// The FIRST tag picks the road sign on /changelog:
//   New → destination board · Improved → KM stone · Fixed → turn sign · Security → shield.
export const RELEASES = [
  {
    version: '2.6.0',
    date: 'Dec 19, 2026',
    title: 'One checkout for everything, a new footer and fairer plans',
    tags: ['New', 'Improved'],
    points: [
      'One calm checkout — booking a service, buying a product or course, joining a membership and upgrading to Pro now share the same clean checkout.',
      'Fairer plans — social links and testimonials are unlimited on every plan, Pro keeps working for 3 days while a renewal payment is retried, and every plan limit now shows you the way to Pro.',
      'Safer products and courses — downloads from a linked file work, an expired link points straight to “Get your link again”, and a course or product that has sold can no longer be deleted by mistake.',
      'A new footer — six tidy columns across the site, every profession page on it, a short footer on host pages, and a new newsletter page.',
    ],
  },
  {
    version: '2.5.0',
    date: 'Dec 17, 2026',
    title: 'A new Explore, badge pages and a fresh blog',
    tags: ['New', 'Improved'],
    points: [
      'One Explore page — search hosts, services, courses and products in one place, with filters, suggestions and a start page as simple as a search box.',
      'Badge pages — every badge has its own public page, with a podium for the first hosts to earn it.',
      'A fresh blog — a new list page with search and topics, and sharper images that load faster on phones.',
      'Smarter help — Tithi now answers from our help articles before handing you to the team.',
      'Smoother on phones — six reported display bugs fixed, plus a calmer post composer in the community.',
    ],
  },
  {
    version: '2.4.0',
    date: 'Dec 16, 2026',
    title: 'Redesigned emails, a new invoice and the Pro offer up front',
    tags: ['Improved', 'New'],
    points: [
      'Every email redesigned — more than 100 booking, payment, community and reminder emails now share one clean new look.',
      'A redesigned GST tax invoice, easier to read and file.',
      'Blog posts you can talk back to — comments and reactions from verified readers.',
      'Richer course and product pages — overviews, outcomes, what’s included and FAQs, and a sticky price bar on phones.',
      'Prices read the Indian way — amounts like ₹1,00,000 everywhere.',
      'Starter hosts now see what Pro adds before the plan table.',
    ],
  },
  {
    version: '2.3.0',
    date: 'Dec 12, 2026',
    title: 'Product coupons and a faster homepage',
    tags: ['New', 'Improved'],
    points: [
      'Coupons on digital products — your discount codes now work on products too.',
      'Signed-in buyers skip the extra verification code when buying a product.',
      'A faster, steadier homepage — right-sized images and fonts that no longer make the page jump as it loads.',
    ],
  },
  {
    version: '2.2.0',
    date: 'Dec 11, 2026',
    title: 'Member passes, a new course page and faster pages',
    tags: ['New', 'Improved'],
    points: [
      'Member passes — every membership tier now has its own colourful pass, with a full tier page and a one-page checkout that keeps your pass in view.',
      'Join in one step — subscribe to a membership right from the host’s page, verifying your WhatsApp number in place.',
      'A new course page — a clearer course page and checkout, delivery options, a compare-at price and course promo codes.',
      'Notifications grouped by day, smoother on-brand toasts and a public Report a bug page.',
      'Faster pages — a much lighter homepage and calmer font loading, plus page transitions and swipe-to-close sheets on phones.',
    ],
  },
  {
    version: '2.1.0',
    date: 'Dec 8, 2026',
    title: 'Fresher emails and a calmer checkout',
    tags: ['Improved', 'New'],
    points: [
      'Redesigned emails — every booking, payment and reminder email now shares one clean Meeticulous look, with help and policy links in the footer.',
      'A calmer product checkout — pick your state from a searchable list, see your billing address on the GST invoice, and the Platform Fee and its GST shown on separate lines.',
      'Clearer plans everywhere — Starter is 9% on appointments; Pro is 0% Meeticulous platform commission on appointments.',
      'Say hello to the crew — our four mascots now have names: Tara, Rupy, Ankur and Pal.',
    ],
  },
  {
    version: '2.0.0',
    date: 'Nov 25, 2026',
    title: 'Meeticulous 2.0 — it all comes together',
    tags: ['New'],
    points: [
      'A premium host home — a redesigned Today that shows your whole day at a glance, with what needs you up front.',
      'Everything since 1.1, together — memberships, Creator Intelligence, the new community, Tithi, courses, coupons, cancellation policies and more, now in one polished place.',
      'A fresh coat throughout — rounder cards, calmer colours and quicker pages, end to end.',
    ],
  },
  {
    version: '1.7.0',
    date: 'Nov 23, 2026',
    title: 'A smoother booking, and sharing the credit',
    tags: ['Improved', 'New'],
    points: [
      'A smoother booking flow — a clearer two-column time step, a tidier calendar and an up-front price breakdown.',
      'Share the credit — tag up to two collaborators on a community post, shown on the post and on their profile.',
      'A redesigned host profile — a warmer creator card, grid cards and a community feed.',
      'Cleaner forms everywhere — simpler, lighter fields across sign-in, booking and your dashboard.',
    ],
  },
  {
    version: '1.6.0',
    date: 'Nov 19, 2026',
    title: 'A redesigned dashboard',
    tags: ['Improved', 'New'],
    points: [
      'A redesigned host dashboard — cleaner Today, Bookings, Catalog, Clients, Money, Schedule and Settings, all on your real data.',
      'A rebuilt community feed — one clean layout, smoother reactions and spaces.',
      'Membership upgrades that pro-rate — move a member up a tier and we only charge the difference.',
    ],
  },
  {
    version: '1.5.0',
    date: 'Nov 17, 2026',
    title: 'Memberships and Creator Intelligence',
    tags: ['New', 'Improved'],
    points: [
      'Memberships — turn your regulars into a paid membership with recurring billing and member-only spaces and content.',
      'Creator Intelligence (Pro) — a dashboard that shows where your bookings come from, who your audience is, what’s in demand and how your revenue is tracking.',
      'Clearer tax handling — statutory, correctly-calculated tax on every booking.',
    ],
  },
  {
    version: '1.4.0',
    date: 'Nov 14, 2026',
    title: 'Sell more — courses, codes and proof',
    tags: ['New', 'Improved'],
    points: [
      'Discount codes — create coupons and let guests apply them at checkout.',
      'Video courses (Pro) — sell on-demand video courses right from your page.',
      'Cancellation policies (Pro) — pick a per-service policy, shown to guests up front at checkout.',
      'Booking caps (Pro) — set how many bookings you’ll take in a day so you never over-commit.',
      'A testimonials wall — collect and show client proof on your page.',
      'A redesigned confirmation email — clearer details to cut no-shows.',
      'A friendlier dashboard — a setup checklist, cleaner stat cards, and your assigned account manager in view.',
    ],
  },
  {
    version: '1.3.0',
    date: 'Nov 11, 2026',
    title: 'Meet Tithi, a mobile home screen and warmer emails',
    seoTitle: 'Meeticulous v1.3.0 — Meet Tithi and a mobile home screen',
    tags: ['New', 'Improved', 'Security'],
    points: [
      'Meet Tithi, your Chief of Staff — in-thread help that answers questions, handles reschedules and cancellations, and loops in a human the moment she can’t.',
      'A native-app feel on mobile — a bottom tab bar and pull-to-refresh on both the host and guest dashboards.',
      'Smarter, warmer emails — gentle win-back notes, review nudges and festival greetings, now on WhatsApp too.',
      'A fresh community — a mobile-first feed with threaded replies, @mentions, contributor profiles and a UPI tip jar.',
      'Safer by default — a top-to-bottom security pass that locks down your data and payouts.',
    ],
  },
  {
    version: '1.2.1',
    date: 'Nov 9, 2026',
    title: 'Smoother sign-in and faster support',
    tags: ['Improved', 'Fixed'],
    points: [
      'A tidier sign-in — one-time codes now drop into clean digit slots.',
      'Faster help — we alert the team the moment a support chat has been waiting too long.',
      'Polished home, careers and about pages.',
      'Community tidy-up — clearer house rules and smoother replies.',
    ],
  },
  {
    version: '1.2.0',
    date: 'Nov 5, 2026',
    title: 'Gifting, LinkedIn and a palette of your own',
    tags: ['New', 'Improved'],
    points: [
      'Sign in with LinkedIn — hosts can now join and sign in with LinkedIn, alongside Google.',
      'Gift Pro — send someone complimentary Pro, extend it, or pay it forward.',
      'Make your page yours — a 16-colour profile palette for Pro hosts.',
      'Steadier payouts — behind-the-scenes work so your money reaches you reliably.',
      'Bigger uploads — profile and service images up to 5MB.',
    ],
  },
  {
    version: '1.1.0',
    date: 'Nov 2, 2026',
    title: 'A fresh new look',
    tags: ['Improved', 'New'],
    points: [
      'A whole new look — our home, about, careers and pricing pages now wear the new Meeticulous design.',
      'Pro pricing in US dollars — visiting from outside India? You now see Pro priced in USD.',
      'Simpler plans — it’s just Starter and Pro now; the old Host+ and Studio names are gone.',
      'Friendlier emails — booking and account emails now open with an illustrated header.',
      'New dashboard icons — the host dashboard sidebar has a fresh, easier-to-scan icon set.',
      'Cleaner sign-in pages — signing in and signing up now match the new design.',
    ],
  },
  {
    version: '1.0.0',
    date: 'Nov 1, 2026',
    title: 'Meeticulous is here',
    tags: ['New'],
    points: [
      'Your own booking page — one link that shows who you are and what people can book with you.',
      'Get paid when people book — guests pay online with UPI or card, and the money comes to you.',
      'Calendar sync and reminders — bookings land on your Google Calendar, and everyone gets a reminder before the session.',
    ],
  },
];

// Sort by date, newest first. `new Date('Jul 19, 2026')` parses the display
// string fine; sort is stable so same-day entries keep their authored order.
export const SORTED_RELEASES = [...RELEASES].sort((a, b) => new Date(b.date) - new Date(a.date));

// ISO yyyy-mm-dd for markup (<time dateTime>, JSON-LD). Built from the display
// string by hand (no Date) so a timezone can never shift the day. Returns
// undefined when the date does not parse, so a release is never given a
// made-up date.
const MONTHS = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
export const releaseIso = (r) => {
  const m = /^([A-Z][a-z]{2}) (\d{1,2}), (\d{4})$/.exec(r?.date || '');
  if (!m || !MONTHS[m[1]]) return undefined;
  return `${m[3]}-${String(MONTHS[m[1]]).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
};

export const findRelease = (version) => SORTED_RELEASES.find((r) => r.version === version);

// People who worked on a release: credited on /changelog/:version and as a face
// stack beside the version number on each road sign. Photos are the person's own
// Meeticulous profile photo, copied into /public/changelog/people (Tithi's is the
// team image). No photo -> initials. `href` = their public Meeticulous page.
export const PEOPLE = {
  shubham: { name: 'Shubham Datarkar', role: 'Principal Engineer', photo: '/changelog/people/shubham.webp', href: '/sndatarkar' },
  aastha: { name: 'Aastha Nikhare', role: 'Product Designer', photo: '/changelog/people/aastha.webp', href: '/aastha-nikhare' },
  mohini: { name: 'Mohini Daf', role: 'Web Designer' },
  tithi: { name: 'Tithi', role: 'Chief of Staff', photo: '/images/team/tithi.webp', href: '/tithi' },
};

// Every release credits the core team. Releases that upgraded Tithi (the chatbot)
// also credit the chatbot crew: Mohini and Tithi herself.
// A release can list its own people with `people: ['shubham', …]`.
const CORE_TEAM = ['shubham', 'aastha'];
const CHATBOT_CREW = ['mohini', 'tithi'];
const TITHI_RELEASES = new Set(['2.6.0', '2.5.0', '2.4.0', '2.0.0', '1.4.0', '1.3.0']);

export const peopleFor = (r) => {
  const keys = r?.people || [...CORE_TEAM, ...(TITHI_RELEASES.has(r?.version) ? CHATBOT_CREW : [])];
  return keys.map((k) => PEOPLE[k]).filter(Boolean);
};

export const initialsOf = (name) => String(name || '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
