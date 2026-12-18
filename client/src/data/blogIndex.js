// client/src/data/blogIndex.js
// What the /blog list page groups posts by. Titles, art and dates come from the API;
// a slug listed here that the API does not return is simply not shown.
import { POST_TAGS } from './blogClusters.js';

// First match wins, by the tags in blogClusters.js, so a newly tagged post files itself.
const TOPICS = [
  { key: 'products', label: 'Sell products', tags: ['dp-pillar'] },
  { key: 'reviews', label: 'Reviews', tags: ['client-reviews'] },
  { key: 'start', label: 'Start out', tags: ['start-practice', 'earn-online'] },
  { key: 'clients', label: 'Get clients', tags: ['get-clients'] },
  { key: 'marketing', label: 'Market yourself', tags: ['marketing'] },
];
const TOPIC_BY_SLUG = {
  'get-started-with-meeticulous': 'start',
  'introducing-free-ai-appointment-booking-app': 'start',
};
const OTHER = { key: 'more', label: 'More' };

// Button order on the page.
export const BLOG_TOPICS = ['clients', 'products', 'reviews', 'marketing', 'start']
  .map((key) => TOPICS.find((t) => t.key === key)).concat(OTHER);

export const topicOf = (slug) => {
  const tags = POST_TAGS[slug] || [];
  return TOPICS.find((t) => t.key === TOPIC_BY_SLUG[slug])
    || TOPICS.find((t) => t.tags.some((tag) => tags.includes(tag)))
    || OTHER;
};

// "Start here": picked by the founder, 2026-12-17.
export const START_HERE = [
  'get-started-with-meeticulous',
  'how-to-ask-customers-for-reviews',
  'how-to-ask-clients-for-feedback',
  'how-to-thank-customers-for-feedback',
];

// Offered when a search finds nothing close.
export const HELPFUL = ['get-started-with-meeticulous', 'how-to-get-clients', 'how-to-ask-customers-for-reviews'];

// Every word named here must find a guide (tested).
export const SEARCH_HINT = 'Try yoga, lawyer or reviews';

// "Guides for your work": `cards` get a picture, `links` are the buttons under them.
export const BY_PROFESSION = {
  cards: [
    { label: 'Yoga teachers', slug: 'how-to-start-online-yoga-classes' },
    { label: 'Personal trainers', slug: 'how-to-become-freelance-personal-trainer' },
    { label: 'Coaches', slug: 'how-to-get-coaching-clients' },
    { label: 'Architects', slug: 'digital-marketing-for-architects' },
    { label: 'Interior designers', slug: 'how-to-get-interior-design-clients' },
    { label: 'Lawyers', slug: 'seo-marketing-for-law-firms' },
  ],
  links: [
    { label: 'Consultants', slug: 'how-to-get-clients-as-a-consultant' },
    { label: 'Financial advisors', slug: 'content-marketing-for-financial-advisors' },
    { label: 'CA firms', slug: 'how-to-get-clients-for-ca-firm' },
    { label: 'Freelancers', slug: 'how-to-get-clients-as-a-freelancer' },
    { label: 'Web developers', slug: 'how-to-get-clients-for-web-development' },
    { label: 'Digital marketers', slug: 'how-to-get-clients-for-digital-marketing' },
    { label: 'Working abroad', slug: 'how-to-get-international-clients' },
  ],
};

// The digital products pillar, in reading order.
export const PRODUCT_STEPS = [
  { label: 'Learn what counts as one', slug: 'digital-products' },
  { label: 'Pick an idea', slug: 'digital-product-ideas-india' },
  { label: 'Make it', slug: 'how-to-create-digital-products' },
  { label: 'Choose where to sell', slug: 'best-platform-to-sell-digital-products-india' },
  { label: 'Put it on sale', slug: 'how-to-sell-digital-products-online' },
  { label: 'Find buyers', slug: 'how-to-market-digital-products' },
];

// `words` bring a tool up in search, in the singular.
export const FREE_TOOLS = [
  { label: 'Earnings calculator', to: '/earnings-calculator', text: 'See what your hours could bring in.', words: ['earning', 'earn', 'income', 'calculator', 'price', 'pricing', 'fee', 'charge', 'rate'] },
  { label: 'No-show cost calculator', to: '/tools/no-show-cost-calculator', text: 'See what missed bookings cost.', words: ['noshow', 'missed', 'cancellation', 'calculator'] },
  { label: 'GST calculator', to: '/tools/gst-calculator', text: 'Work out GST on what you charge.', words: ['gst', 'tax', 'calculator'] },
];
