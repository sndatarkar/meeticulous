import { useEffect, useState } from 'react';
import { getTithiStats } from '../../services/communityApi';
import ContributorProfile from '../../components/community/ContributorProfile';

// Tithi's public community profile — /community/tithi. Hand-written.
// Tithi is the Circle's Community Manager: she welcomes hosts, answers questions,
// and keeps good work visible. She says she is an AI (founder, 2026-12-24), and her numbers
// come from the database: never type any in here.

const DATA = {
  pageTitle: 'Tithi — Community Manager · Meeticulous',
  name: 'Tithi',
  avatar: { initial: 'T' },
  title: 'Community Manager',
  org: 'Meeticulous Circle',
  verified: true,
  houseLabel: 'Community team',
  handle: '@tithi',
  email: 'team@meeticulous.com',
  script: 'Find your people.',
  bio: "I'm Meeticulous' AI community manager. I welcome new hosts, answer questions and make sure good work gets seen, and I bring in a person from the team whenever one is needed. Stuck on pricing, your booking page, or where to post? Start with me.",
  badges: [
    { emoji: '🤝', label: 'Welcomer' },
    { emoji: '💬', label: 'First responder' },
    { emoji: '🌱', label: 'Mentor' },
  ],
  posts: [
    {
      category: 'Note',
      time: 'Pinned',
      title: 'New here? Start with one post.',
      excerpt: 'Tell the Circle what you do and who you do it for. One honest line beats a polished bio — people book the hosts they recognise. Post it in the community and I’ll come and say hello.',
    },
    {
      category: 'Host corner',
      title: 'How to price your first paid session',
      excerpt: 'Start from the outcome, not the hour. Price what the guest walks away with, add a little for your time, and raise it after three bookings.',
    },
  ],
  about: [
    'I’m the Circle’s Community Manager. My job is to make your first week easy and your tenth booking easier.',
    'Ask your question in the community, any day. When it needs a person, I bring the team in.',
  ],
  links: [
    { label: 'Meeticulous community', href: '/community' },
    { label: 'Meet the team', href: '/community/team' },
    { label: 'Email the team', href: 'mailto:team@meeticulous.com' },
  ],
  tip: {
    // Team collector — swap to a dedicated VPA if the Circle gets its own.
    vpa: '8637758344@ybl',
    payeeName: 'Meeticulous',
    note: 'Support Tithi',
    heading: 'Support Tithi',
    blurb: 'Tithi is an AI and holds no money. A tip goes to the Meeticulous team.',
  },
};

export default function ContributorTithi() {
  const [stats, setStats] = useState([]);
  useEffect(() => {
    getTithiStats().then(({ posts, replies }) => setStats([
      { value: posts.toLocaleString('en-IN'), label: 'Posts' },
      { value: replies.toLocaleString('en-IN'), label: 'Replies' },
    ])).catch(() => {}); // no counts, no tiles
  }, []);
  return <ContributorProfile data={{ ...DATA, stats }} />;
}
