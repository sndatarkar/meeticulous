// Content model carries the evidence the rendered page shows (audit T-1 follow-up):
// service prices/durations, hero stats, rating summary and review text in quotes.
const { build } = require('../../services/seo/pageContentModel');

const host = { name: 'Asha Rao', username: 'asha', profession: 'Career Coach', booking_count: 23 };
const services = [
  { title: 'Mock Interview', slug: 'mock', price: 1499, duration: 60, booking_count: 5 },
  { title: 'Code review', slug: 'code', price: 0, duration: 30 },
];
const reviews = [{ rating: 5, comment: 'Good session, follow-up notes arrived the same day.' }, { rating: 4, comment: null }];

describe('pageContentModel evidence', () => {
  test('host: service price/duration, stats, rating and quoted review text', () => {
    const m = build('host', { host, services, reviews, avgRating: 4.5 });
    expect(m.bodyText).toContain('Mock Interview · 60 min · Online · ₹1,499 · Booked 5×');
    expect(m.bodyText).toContain('Code review · 30 min · Online · Free');
    expect(m.bodyText).toContain('2 services, 23 bookings.');
    expect(m.bodyText).toContain('Rated 4.5 out of 5 from 2 reviews.');
    expect(m.bodyText).toContain('“Good session, follow-up notes arrived the same day.”');
  });

  test('service: meta line, rating breakdown, recommend share, host stats, quoted reviews', () => {
    const m = build('service', {
      service: { title: 'SEO Consultation', price: 0, duration: 30, included_items: ['Live screen-share review'] },
      vendor: { name: 'Asha Rao', username: 'asha' },
      reviews, avgRating: 4.5, totalBookings: 13, totalServices: 4,
      ratingBreakdown: [{ star: 5, count: 1 }, { star: 4, count: 1 }, { star: 3, count: 0 }, { star: 2, count: 0 }, { star: 1, count: 0 }],
    });
    expect(m.bodyText).toContain('SEO Consultation · 30 min · Online · Free');
    expect(m.bodyText).toContain('Live screen-share review');
    expect(m.bodyText).toContain('Asha Rao: 13 booked, 4 services.');
    expect(m.bodyText).toContain('5 star 50%, 4 star 50%');
    expect(m.bodyText).toContain('100% of guests recommend this session.');
    expect(m.bodyText).toContain('“Good session, follow-up notes arrived the same day.”');
  });

  test('never invents: no reviews → no rating line, no recommend share', () => {
    const m = build('service', { service: { title: 'X', price: 500 }, vendor: {}, reviews: [], avgRating: 0 });
    expect(m.bodyText).not.toMatch(/Rated|recommend|\d star/);
    expect(m.bodyText).toContain('X · Online · ₹500');
  });
});
