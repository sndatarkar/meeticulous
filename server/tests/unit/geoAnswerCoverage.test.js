// Answer coverage in the GEO score: without enough Search Console data a page is judged
// on the questions it really answers, never on a fixed ceiling no edit could lift.
const v2 = require('../../services/seo/scoring');
const contentModel = require('../../services/seo/pageContentModel');

const answers = (page, ctx = {}) => v2.scorePage(page, ctx).geo.dimensions.find((d) => d.key === 'answer_coverage');
const hostDataPage = (type, model) => ({ page_type: type, url: 'https://meeticulous.com/x', title: 'X', raw_signals: { contentModel: model } });

const host = { name: 'Asha Rao', username: 'asha', profession: 'Dietitian', location: 'Pune', bio: 'I plan meals for people with diabetes.' };
const consult = { title: 'Diet plan', slug: 'diet-plan', duration: 30, price: 500 };
const hostPage = (h = host, services = [consult]) => hostDataPage('host', contentModel.build('host', { host: h, services }));

const service = { ...consult, description: 'We go through what you eat in a normal week, your reports and your medicines, and you leave with a written plan for the next month that fits your kitchen and your budget.' };
const servicePage = (s = service) => hostDataPage('service', contentModel.build('service', { service: s, vendor: host }));

const staticPage = (raw = {}) => ({
  page_type: 'static', url: 'https://meeticulous.com/p', title: 'P', word_count: 900,
  raw_signals: { headings: [{ tag: 'h1', text: 'P' }, { tag: 'h2', text: 'A' }, { tag: 'h2', text: 'B' }], links: {}, jsonLd: [], bodyText: 'Text.', ...raw },
});
const faqLd = (n, text = 'A real answer.') => [{ '@type': 'FAQPage', mainEntity: Array.from({ length: n }, (_, i) => ({ '@type': 'Question', name: `Q${i}?`, acceptedAnswer: { '@type': 'Answer', text } })) }];

describe('answer coverage without search data: pages built from host data', () => {
  it('gives a profile full marks when it answers who, what, cost and how to book', () => {
    expect(answers(hostPage())).toMatchObject({ score: 100, lost: 0, fix: null });
  });
  it('names the missing answer when a profile has no profession', () => {
    const d = answers(hostPage({ ...host, profession: null }));
    expect(d.score).toBe(75);
    expect(d.fix).toMatch(/profession/i);
  });
  it('does not count "price on request" as a cost answer', () => {
    const d = answers(hostPage(host, [{ ...consult, price: 0, price_on_request: true }]));
    expect(d.score).toBe(75);
    expect(d.fix).toMatch(/cost/i);
  });
  it('counts a free session as a cost answer', () => {
    expect(answers(hostPage(host, [{ ...consult, price: 0 }])).score).toBe(100);
  });
  it('does not credit booking or cost on a profile with nothing to book', () => {
    expect(answers(hostPage(host, [])).score).toBe(25);
  });
  it('gives a described, priced, timed service full marks', () => {
    expect(answers(servicePage()).score).toBe(100);
  });
  it('marks down a service with no real description', () => {
    const d = answers(servicePage({ ...service, description: 'Nothing' }));
    expect(d.score).toBe(75);
    expect(d.fix).toMatch(/covers/i);
  });
  it('marks down a service whose own FAQ never says how to book', () => {
    const d = answers(servicePage({ ...service, faqs: [{ question: 'Is it for beginners?', answer: 'Yes.' }] }));
    expect(d.score).toBe(75);
    expect(d.fix).toMatch(/book/i);
  });
  it('only expects a cancel answer from a paid membership', () => {
    const page = (text) => hostDataPage('membership', { headings: [{ tag: 'h2', text: 'What do members get?' }, { tag: 'h2', text: 'How membership works' }], bodyText: text, wordCount: 60, links: {} });
    expect(answers(page('Joining is free.')).score).toBe(100);
    const paid = answers(page('Gold is ₹499/month.'));
    expect(paid.score).toBe(75);
    expect(paid.fix).toMatch(/cancel/i);
  });
  it('does not guess when the page text could not be read', () => {
    const d = answers({ page_type: 'host', url: 'https://meeticulous.com/x', title: 'X', raw_signals: {} });
    expect(d.score).toBe(35);
    expect(d.reason).toMatch(/could not be read/i);
  });
});

describe('answer coverage without search data: website pages and articles', () => {
  it('gives full marks for three answered questions in the FAQ data', () => {
    expect(answers(staticPage({ jsonLd: faqLd(3) })).score).toBe(100);
  });
  it('ignores questions that have no answer', () => {
    expect(answers(staticPage({ jsonLd: faqLd(3, '') })).score).toBe(60);
  });
  it('counts question headings on the page', () => {
    const headings = ['What is it?', 'Who is it for?', 'What does it cost?'].map((text) => ({ tag: 'h2', text }));
    expect(answers(staticPage({ headings })).score).toBe(100);
  });
  it('does not count one question twice when it is a heading and in the FAQ data', () => {
    const headings = [{ tag: 'h1', text: 'P' }, { tag: 'h2', text: 'Q0?' }, { tag: 'h2', text: 'B' }];
    expect(answers(staticPage({ headings, jsonLd: faqLd(1) })).score).toBe(73);
  });
  it('keeps the structure score and says what to add when no question is answered', () => {
    const d = answers(staticPage());
    expect(d.score).toBe(60);
    expect(d.fix).toMatch(/3 or more questions/i);
  });
});

describe('answer coverage: when search data takes over', () => {
  const q = (query, impressions) => ({ query, impressions });
  it('ignores a single stray search', () => {
    expect(answers(hostPage(), { queries: [q('zebra crossing', 1)] }).score).toBe(100);
  });
  it('ignores three searches with almost no views', () => {
    expect(answers(hostPage(), { queries: [q('zebra', 1), q('giraffe', 1), q('hippo', 1)] }).score).toBe(100);
  });
  it('uses real searches once there are 3 of them with 10 views in all', () => {
    const d = answers(hostPage(), { queries: [q('zebra', 6), q('giraffe', 2), q('dietitian pune', 2)] });
    expect(d.score).toBe(33);
    expect(d.reason).toMatch(/top ranking queries/);
  });
});
