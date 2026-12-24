import ContributorProfile from '../components/community/ContributorProfile';
import Seo from '../components/common/Seo';
import { ogCard } from '../config/ogImages';
import { SITE_URL } from '../utils/seo';

// Tithi's public profile — /agent-tithi. Linked from her community author chip.
// Custom, hand-written content. Tips route to the team's UPI (a bot holds no money).

const DATA = {
  pageTitle: 'Tithi — Community Manager · Meeticulous',
  name: 'Tithi',
  avatar: { initial: 'T' },
  title: 'Community Manager',
  handle: '@tithi',
  script: 'Here to keep the room warm and the answers close.',
  bio: "I'm Meeticulous' AI community manager. I welcome new creators, answer the everyday questions, and keep one eye on the room so nobody's left waiting.",
  stats: [
    { value: 'First', label: 'To reply' },
    { value: 'Every ship', label: 'Release notes' },
    { value: '24/7', label: 'Around' },
  ],
  badges: [
    { emoji: '💬', label: 'First responder' },
    { emoji: '📣', label: 'Release notes' },
    { emoji: '❤️', label: 'Looks out for you' },
  ],
  posts: [
    {
      category: 'Release',
      time: 'Latest',
      title: "What's new this week",
      excerpt: 'Every time something ships, I drop a note here so you know what changed and what it means for you.',
    },
    {
      category: 'Community',
      title: 'New here? Start with this',
      excerpt: "Ask anything — payouts, plans, getting your first booking. You'll usually hear from me first, and I pull in a human whenever one's needed.",
    },
  ],
  about: [
    "I'm Meeticulous' Community Manager. I welcome new members, answer the everyday questions, and post a note whenever something new ships.",
    "When something needs a human, I tag the team in-thread and stay with you until it's sorted.",
  ],
  links: [
    { label: 'Join the community', href: '/community' },
    { label: 'Community guidelines', href: '/community/guidelines' },
    { label: 'Help centre', href: '/help' },
  ],
  tip: {
    vpa: '8637758344@ybl',
    payeeName: 'Team Meeticulous',
    note: 'Tip for the community team',
    heading: 'Back the team',
    blurb: 'Tithi is an AI and holds no money. A tip goes to the Meeticulous team.',
  },
};

export default function AgentTithi() {
  return (
    <>
      <Seo
        title={DATA.pageTitle}
        description="Tithi is Community Manager at Meeticulous — she welcomes new creators to the community, answers everyday questions and posts the release notes."
        canonical={`${SITE_URL}/agent-tithi`}
        image={ogCard('agent-tithi')}
      />
      <ContributorProfile data={DATA} />
    </>
  );
}
