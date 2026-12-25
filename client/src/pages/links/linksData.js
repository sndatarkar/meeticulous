// Content of /links, Meeticulous's own link-in-bio page (designs/link-in-bio/HANDOFF.md).
// The commission rate comes from plans.js, never typed here.
import { STARTER_COMMISSION_PCT } from '../../data/plans.js';

const ICONS = '/icons/links';

export const DEMO = { username: 'team', slug: 'book-a-demo-for-meeticulous' };

export const SOCIALS = [
  { label: 'Instagram', icon: `${ICONS}/social-instagram.svg`, href: 'https://www.instagram.com/meeticulousapp/' },
  { label: 'LinkedIn', icon: `${ICONS}/social-linkedin.svg`, href: 'https://www.linkedin.com/company/meeticulous/' },
  { label: 'YouTube', icon: `${ICONS}/social-youtube.svg`, href: 'https://www.youtube.com/@Meeticulous' },
  { label: 'WhatsApp', icon: `${ICONS}/nav-chat-active.svg`, href: 'https://wa.me/15559708785?text=Hi%2C%20I%20want%20to%20talk%20about%20Meeticulous' },
  { label: 'Guides', icon: `${ICONS}/social-guides.svg`, to: '/blog' },
];

export const LINKS = [
  { primary: true, icon: `${ICONS}/nav-bookings-onbrand.svg`, title: 'Get your booking link', sub: `Free to start · ${STARTER_COMMISSION_PCT}%, and that's the whole bill`, to: '/become-a-host' },
  { icon: `${ICONS}/nav-services-active.svg`, title: 'Explore live host pages', sub: 'See how others sell their time on Meeticulous', to: '/explore/hosts' },
  { icon: `${ICONS}/nav-courses-active.svg`, title: 'Read the setup guide', sub: 'From an empty page to your first booking, step by step', to: '/blog/get-started-with-meeticulous' },
];

export const SPOTLIGHT = {
  badge: 'New',
  overline: 'Latest release',
  title: 'Memberships with a member pass',
  desc: 'Free or paid tiers, members-only posts and a pass your regulars can keep.',
  cta: 'Explore memberships',
  to: '/features/memberships',
  icon: `${ICONS}/nav-memberships-onbrand.svg`,
};

const profileTile = (name, href, tone) => [{ kicker: 'Profile', tone, title: `Follow us on ${name}`, foot: 'Open', href }];

// Guides are live /blog posts (linksPage.test.jsx checks each slug exists). The other tabs hold one tile that
// opens the real profile until there are real posts to show: add tiles with `href` here.
export const FEEDS = [
  { key: 'instagram', label: 'Instagram', items: profileTile('Instagram', SOCIALS[0].href, 'maroon') },
  { key: 'linkedin', label: 'LinkedIn', items: profileTile('LinkedIn', SOCIALS[1].href, 'blush') },
  { key: 'youtube', label: 'YouTube', items: profileTile('YouTube', SOCIALS[2].href, 'ink') },
  {
    key: 'guides',
    label: 'Guides',
    items: [
      { kicker: 'Clients', tone: 'maroon', title: 'How to get clients', foot: '11 min read', slug: 'how-to-get-clients', body: 'Seven channels for coaches, tutors, consultants and freelancers in India, ranked by effort and speed.' },
      { kicker: 'Payments', tone: 'white', title: 'Take UPI before the appointment', foot: '7 min read', slug: 'accept-upi-payment-before-appointment', body: 'Three ways to collect UPI before a client books, with the steps, costs and pitfalls of each.' },
      { kicker: 'Reminders', tone: 'blush', title: 'WhatsApp reminder templates', foot: '7 min read', slug: 'whatsapp-appointment-reminders-india', body: 'Copy-ready reminder messages in English and Hindi, and when to send them.' },
      { kicker: 'Reviews', tone: 'blush', title: 'How to ask for reviews', foot: '9 min read', slug: 'how-to-ask-customers-for-reviews', body: 'When to ask, word-for-word WhatsApp scripts, and what Google and Indian rules forbid.' },
      { kicker: 'Members', tone: 'ink', title: 'Set up a paid membership', foot: '8 min read', slug: 'paid-membership-platform-india', body: 'How coaches in India set up a monthly membership that renews by UPI AutoPay.' },
      { kicker: 'Products', tone: 'white', title: 'Create a digital product', foot: '8 min read', slug: 'how-to-create-digital-products', body: 'Start from work you already do: pick one problem, test it on WhatsApp, build it small and price it.' },
    ],
  },
];
