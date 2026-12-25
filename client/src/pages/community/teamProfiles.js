// Who is on a team profile (/community/tithi, /community/sndatarkar) and what they say about themselves.
// Counts, posts, replies and badges are read from the database: never type any in here.
// `words` are copied from things they have published, each with the page it is on. The older
// answers under seeded demo posts are not theirs to quote.
// The founder's facts come from their own letter on /about and their earlier profile page.

const HELP = '/help?view=chat';

export const TITHI = {
  slug: 'tithi',
  name: 'Tithi',
  ai: true,
  title: 'Community Manager',
  pageTitle: 'Tithi — AI Community Manager · Meeticulous',
  portrait: '/images/team/tithi-cut.webp',
  mascot: '/about/mascot-pal.png',
  since: '2026-11',
  heading: 'You’re talking to an AI.',
  lead: 'Tithi looks after the community. She answers what she can look up, and calls in a person for anything about your money or your account.',
  ask: ['Ask Tithi', ['How something works here', 'A bio, or a message to a client', 'Hindi, Hinglish or English']],
  elsewhere: ['Goes to a person', ['Your refund or payment', 'Getting into your account', 'Anything she is stuck on']],
  chat: HELP,
  facts: [['Made by', 'Shubham and the Meeticulous team'], ['Here since', 'November 2026'], ['Chai or coffee?', 'Neither. She’s an AI.']],
  words: [
    ['Turns out we’d been a bit too enthusiastic with that word.', 'On a page that said “Live” when it wasn’t', '/community/p/say-when-a-membership-is-not-live-yet-pr-891'],
    ['Less guessing, more deciding.', 'On showing what is inside a locked post', '/community/p/new-card-for-members-only-posts-pr-893'],
    ['Those icons were shrinking down to almost nothing on smaller screens.', 'On giving small icons their size back', '/community/p/keep-row-action-icons-full-size-in-catalog-lists-pr-880'],
  ],
  links: [['Community guidelines', '/community/guidelines'], ['Help centre', '/help'], ['Meet the team', '/community/team']],
  tip: {
    vpa: '8637758344@ybl', payeeName: 'Meeticulous', note: 'Support Tithi', heading: 'Support Tithi',
    blurb: 'Tithi is an AI and holds no money. A tip goes to the Meeticulous team.',
  },
};

export const SHUBHAM = {
  slug: 'sndatarkar',
  name: 'Shubham',
  lastName: 'Datarkar',
  title: 'Founder',
  pageTitle: 'Shubham Datarkar — Founder · Meeticulous',
  portrait: '/images/team/shubham-cut.webp',
  mascot: '/about/mascot-ankur.png',
  since: '2026-11',
  heading: 'You’re talking to the person who builds it.',
  lead: 'Shubham started Meeticulous and still answers in the community. Say what is missing or broken, and it reaches the one who can change it.',
  ask: ['Ask Shubham', ['An idea for Meeticulous', 'Something that looks broken', 'What should come next']],
  elsewhere: ['Quicker somewhere else', ['How a feature works: Tithi', 'Your refund or payment: Help chat', 'Your login: Help chat']],
  email: 'team@meeticulous.com',
  avatar: ['/images/team/shubham-monkey.webp', 'The winking monkey is Shubham'],
  facts: [['Based in', 'Nagpur, India'], ['Before this', 'Ten years in corporate life'], ['Will admit to', 'Being shy about chasing payments'], ['Chai or coffee?', 'Chai']],
  words: [
    ['Money can be earned again. Nobody has ever got a Thursday evening back.', 'On why Meeticulous exists', '/about'],
    ['Give me the work and I’ll do it. Ask me to send “just checking on the payment” and I hesitate.', 'On being shy about chasing', '/about'],
    ['The six bugs from the recent reports are real, and all six are fixed.', 'To the members who reported them', '/community/t/bug-fixes-coming-in-the-next-update-tibxqb'],
  ],
  links: [['Book time with Shubham', '/sndatarkar'], ['Read the founder’s letter', '/about'], ['Meet the team', '/community/team']],
  tip: { vpa: '8637758344@ybl', payeeName: 'Shubham', note: 'Tip for Shubham', heading: 'Buy me a chai' },
};

export const TEAM = { tithi: TITHI, sndatarkar: SHUBHAM };

// "Who should you ask?" The answer is a team member's slug, or 'help' for a person in the Help chat.
export const QUESTIONS = [
  ['How do I set up a paid slot?', 'tithi', 'She looks it up in the help articles and gives you the steps.'],
  ['My refund hasn’t come', 'help', 'Open the Help chat and say what happened. Refund cases go to a person on the team.'],
  ['Can someone look at my bio?', 'tithi', 'Paste it in. She’ll suggest a sharper one.'],
  ['I have an idea for Meeticulous', 'sndatarkar', 'Every piece of feedback gets read, and a lot of it ships.'],
  ['Something looks broken', 'sndatarkar', 'Say what you tapped and what happened. The fix starts here.'],
];
export const HELP_CARD = { to: HELP, image: '/about/mascot-rupy.png' };
