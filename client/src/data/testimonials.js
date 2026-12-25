import { WALL_STORIES } from './wallOfLove.js';

/**
 * Real-host testimonials — single source of truth for the homepage carousel
 * AND landing-page social proof. Quotes reflect each profession's use of
 * Meeticulous. Avatars are self-hosted in client/public/images/testimonials
 * (112px webp; were 256px JPGs on the .in CDN — PageSpeed image-delivery);
 * the TAvatar component falls back to initials if an image is missing.
 *
 * COMPLIANCE — endorsement/testimonial rules (FTC 16 CFR Part 255, ASCI code):
 * every entry here is published as a REAL named person's endorsement. Each one
 * must be a genuine quote from that host, kept only with their documented
 * consent to be used publicly. Do NOT add invented, composite, or
 * "placeholder" people to this list — fabricated endorsements are unlawful.
 * Before adding/keeping an entry, confirm the quote is real and consent is on
 * file; remove anyone who withdraws consent.
 */
// One record per person: whoever is also on /wall-of-love is read from there, note included,
// so nobody is quoted in two versions. Render `note` under the quote wherever it exists.
const fromWall = (name) => {
  const s = WALL_STORIES.find((w) => w.name === name);
  return { quote: s.text, name: s.name, role: s.role, avatar: s.photo, ...(s.note && { note: s.note }) };
};

export const TESTIMONIALS = [
  { quote: "Half my day used to go in 'is a cabin free at 4?' WhatsApps. Now people just book it themselves.", name: "Mukesh Tidke", role: "Coworking Space Owner", avatar: "/images/testimonials/mukesh-tidke.webp" },
  fromWall('Ar. Pranav Kadoo'),
  { quote: "I send the link, they pick a slot, payment's sorted before the call. No more awkward money talk.", name: "Vishal Chaware", role: "Salesforce Developer", avatar: "/images/testimonials/vishal-chaware.webp" },
  { quote: "Set up my weekend mentoring in one evening and kind of forgot about it. Slots fill, money's already in.", name: "Sangharata Somkuvar", role: "DevOps Engineer", avatar: "/images/testimonials/sangharata-somkuvar.webp" },
  fromWall('Dr. Yukta Bawankar'),
  { quote: "Stuck the link in my Insta bio. Looks way better than sending a GPay QR after the call.", name: "Happy Singh", role: "Creative Lead", avatar: "/images/testimonials/happy-singh.webp" },
  fromWall('Arjun Ravikumar'),
  { quote: "I run mentoring calls on the side — slots fill, payment's sorted, zero admin after work hours.", name: "Tushar Malvi", role: "Management Trainee, ECL", avatar: "/images/testimonials/tushar-malvi.webp" },
];

/**
 * Real testimonials for a page, best role match first. `roles` are TESTIMONIALS
 * roles to lead with (e.g. ['Physiotherapist']); the rest fill up to `n`.
 * `company` is set so layouts that print "role · company" stay clean.
 * Pages must use this (or TESTIMONIALS) instead of writing their own quotes:
 * invented quotes were removed site-wide on 2026-12-10 (search readiness P0).
 */
export const pickTestimonials = (roles = [], n = 3) => {
  const want = new Set(roles);
  const ordered = [...TESTIMONIALS.filter((t) => want.has(t.role)), ...TESTIMONIALS.filter((t) => !want.has(t.role))];
  return ordered.slice(0, n).map((t) => ({ ...t, company: 'Meeticulous host' }));
};
