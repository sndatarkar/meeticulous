// Weekly lists (/lists/<slug>): naming, the Saturday-night due rule, and the bot HTML.
jest.mock('../../config/supabase', () => ({ supabaseAdmin: {} }));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn(async () => true) }));
jest.mock('../../services/lists/listSnapshots', () => ({ tenure: jest.requireActual('../../services/lists/listSnapshots').tenure, getList: jest.fn(), indexableLists: jest.fn(async () => [{ slug: 'best-professionals-in-india', h1: 'Best Professionals in India', host_count: 7 }]), weekOf: jest.requireActual('../../services/lists/listSnapshots').weekOf }));

const { listSlug, listSeo, pluralize } = require('../../services/lists/listNaming');
const { isDue, lastWindowStart } = require('../../services/weeklyMaintenance');
const { getList, weekOf, tenure } = require('../../services/lists/listSnapshots');
const { resolveList, resolveIndex } = require('../../controllers/prerenderLists');
const { isFeatureEnabled } = require('../../services/featureFlags');

describe('list naming', () => {
  test('slug reads like the search', () => {
    expect(listSlug('Physiotherapist', 'nagpur')).toBe('best-physiotherapists-in-nagpur');
    expect(listSlug('Life Coach', null)).toBe('best-life-coaches-in-india');
    expect(listSlug('', 'delhi')).toBe('best-professionals-in-delhi');
    expect(pluralize('CAREER COUNSELLING')).toBe('Career Counselling Experts');
  });

  test('H1 = query, title ≤ 60 with Top N, real price-range FAQ only with ≥ 2 prices', () => {
    const hosts = [
      { name: 'Asha', rating: 4.9, review_count: 12, from_price: 800 },
      { name: 'Ravi', from_price: 1500 }, { name: 'Meera' },
    ];
    const s = listSeo({ professionLabel: 'Physiotherapist', cityName: 'nagpur', hosts, total: 7, weekOf: '2026-12-13' });
    expect(s.h1).toBe('Best Physiotherapists in Nagpur');
    expect(s.title).toBe('Best Physiotherapists in Nagpur: Top 7 This Week');
    expect(s.title.length).toBeLessThanOrEqual(60);
    expect(s.h2How).toBe('How the top physiotherapists in Nagpur list is made');
    expect(s.phrase).toBe('top physiotherapists in Nagpur');
    expect(s.description.length).toBeLessThanOrEqual(170);
    expect(s.faqs[0].a).toMatch(/^Asha is ranked #1 in Nagpur .*rated 4\.9 out of 5 by 12 guests/);
    expect(s.faqs[1].q).toBe('How much does a physiotherapist session cost in Nagpur?');
    expect(s.faqs[1].a).toMatch(/₹800 .*₹1,500/);
    const one = listSeo({ professionLabel: 'Dentist', cityName: 'Pune', hosts: [{ name: 'A', from_price: 500 }], total: 1 });
    expect(one.faqs.some((f) => /cost/.test(f.q))).toBe(false);
    expect(one.h2Top).toBe('Top-ranked dentist in Pune this week');
    expect(one.description).toMatch(/book an appointment online/);
  });
});

describe('Saturday 23:50 IST window (due-based)', () => {
  // 2026-12-12 is a Saturday. 23:50 IST = 18:20 UTC.
  test('window start is the most recent Saturday 23:50 IST', () => {
    expect(lastWindowStart(new Date('2026-12-12T18:30:00Z')).toISOString()).toBe('2026-12-12T18:20:00.000Z');
    expect(lastWindowStart(new Date('2026-12-12T18:00:00Z')).toISOString()).toBe('2026-12-05T18:20:00.000Z'); // Sat 23:30 IST
    expect(lastWindowStart(new Date('2026-12-15T05:00:00Z')).toISOString()).toBe('2026-12-12T18:20:00.000Z'); // Tue
  });

  test('runs once per week, catches up after a sleeping instance', () => {
    const sunMorning = new Date('2026-12-13T04:00:00Z');
    expect(isDue(null, sunMorning)).toBe(true);
    expect(isDue('2026-12-06T02:00:00Z', sunMorning)).toBe(true);   // last week's run → due
    expect(isDue('2026-12-12T18:25:00Z', sunMorning)).toBe(false);  // already ran this window
    expect(isDue('2026-12-12T18:25:00Z', new Date('2026-12-19T18:21:00Z'))).toBe(true); // next Saturday
  });

  test('week_of is the IST Sunday', () => {
    expect(weekOf(new Date('2026-12-12T18:30:00Z'))).toBe('2026-12-13'); // Sun 00:00 IST
    expect(weekOf(new Date('2026-12-16T10:00:00Z'))).toBe('2026-12-13');
    expect(weekOf(new Date('2026-12-12T18:22:00Z'))).toBe('2026-12-13'); // Sat 23:52 IST run
    expect(weekOf(new Date('2026-12-11T10:00:00Z'))).toBe('2026-12-06'); // Friday: last Sunday's list
  });
});

describe('bot HTML for /lists/<slug>', () => {
  const list = {
    slug: 'best-physiotherapists-in-nagpur', indexable: true, week_of: '2026-12-13', updated_at: '2026-12-13T00:00:00Z',
    title: 'Best Physiotherapists in Nagpur: Top 5 This Week', h1: 'Best Physiotherapists in Nagpur',
    description: 'The top 5 physiotherapists in Nagpur this week.',
    data: {
      visit: 'session', h2: { top: 'Top 3 physiotherapists in Nagpur this week', how: 'How this list is made', faq: 'Questions' },
      hosts: [{ name: 'Asha <b>', username: 'asha', karma: 300, level: { name: 'Rising' }, rating: null, review_count: 0, service: { title: 'Back pain', slug: 'back-pain', price: 800, duration: 45 } }],
      faqs: [{ q: 'Who is the best physiotherapist in Nagpur?', a: 'Asha is ranked #1.' }],
      related: [{ slug: 'best-professionals-in-nagpur', h1: 'Best Professionals in Nagpur' }],
    },
  };

  test('renders H1, ranked list, FAQ, schema; escapes names; indexable', async () => {
    getList.mockResolvedValue(list);
    const m = await resolveList(list.slug);
    expect(m.status).toBe(200);
    const a = m.buildHtmlArgs;
    expect(a.robots).toBe('index,follow');
    expect(a.canonical).toMatch(/\/lists\/best-physiotherapists-in-nagpur$/);
    expect(a.bodyHtml).toContain('<h1>Best Physiotherapists in Nagpur</h1>');
    expect(a.bodyHtml).toContain('Asha &lt;b&gt;');
    expect(a.bodyHtml).toContain('Services start from ₹800');
    expect(a.bodyHtml).toContain('0/5 Ratings');
    expect(a.jsonLd['@graph'][1]).toMatchObject({ '@type': 'Organization', sameAs: expect.any(Array) });
    expect(a.jsonLd['@graph'][0].mainEntity.itemListElement[0]).toMatchObject({ position: 1, url: expect.stringMatching(/\/asha$/) });
    expect(a.faqJsonLd['@type']).toBe('FAQPage');
    expect(JSON.stringify(a)).not.toMatch(/aggregateRating/); // ratings stay on host pages (real reviews only)
  });

  test('thin list renders noindex; flag off or bad slug 404s', async () => {
    getList.mockResolvedValue({ ...list, indexable: false });
    expect((await resolveList(list.slug)).buildHtmlArgs.robots).toBe('noindex,follow');
    expect((await resolveList('../etc')).status).toBe(404);
    isFeatureEnabled.mockResolvedValueOnce(false);
    expect((await resolveList(list.slug)).status).toBe(404);
  });

  test('breadcrumb is Home → Lists → page; /lists index lists published lists', async () => {
    getList.mockResolvedValue(list);
    const m = await resolveList(list.slug);
    expect(m.buildHtmlArgs.breadcrumbJsonLd.itemListElement.map((i) => i.name)).toEqual(['Home', 'Lists', list.h1]);
    const idx = await resolveIndex();
    expect(idx.status).toBe(200);
    expect(idx.buildHtmlArgs.robots).toBe('index,follow');
    expect(idx.buildHtmlArgs.bodyHtml).toContain('/lists/best-professionals-in-india');
  });

  test('time on Meeticulous reads in days, months, then years', () => {
    const now = new Date('2026-12-11T00:00:00Z');
    expect(tenure('2026-12-01T00:00:00Z', now)).toBe('10 days');
    expect(tenure('2026-04-01T00:00:00Z', now)).toBe('8 months');
    expect(tenure('2023-12-01T00:00:00Z', now)).toBe('3 years');
  });
});
