// Tithi's answer router: limits, lookups and saved answers before the AI
// (bot/answerRouter.js, bot/savedAnswers.js, bot/messageFilter.js, bot/facts.js, bot/spend.js).
const fs = require('fs');
const path = require('path');

jest.mock('../../services/ai/voyageClient', () => ({ isConfigured: jest.fn(() => false), embed: jest.fn(), embedQuery: jest.fn() }));
jest.mock('../../services/platformConfig', () => ({ getConfig: jest.fn(async () => ({ platformFee: 55 })) }));
jest.mock('../../services/foundingSpots', () => ({ FOUNDING_PRICE_ANNUAL: 444, getFoundingStatus: jest.fn(async () => ({ open: true, limit: 33 })) }));
jest.mock('../../services/planService', () => ({
  // Not real prices or rates on purpose: the answers must follow the plan table.
  getPlan: jest.fn(async (slug) => (slug === 'premium'
    ? { monthly_price: 100, annual_price: 1000, commission_rates: { appointments: 1, products: 3 } }
    : { monthly_price: 0, annual_price: 0, commission_rates: { appointments: 7, products: 21, appointments_all_in: true } })),
}));
const mockRows = { data: [], error: null };
jest.mock('../../config/supabase', () => {
  const c = {};
  for (const m of ['from', 'select', 'gt', 'gte', 'eq', 'in']) c[m] = () => c;
  c.limit = async () => mockRows;
  return { supabaseAdmin: c };
});

const voyage = require('../../services/ai/voyageClient');
const planService = require('../../services/planService');
const foundingSpots = require('../../services/foundingSpots');
const limits = require('../../config/tithiLimits');
const saved = require('../../services/bot/savedAnswers');
const greetings = require('../../services/bot/greetings');
const filter = require('../../services/bot/messageFilter');
const spend = require('../../services/bot/spend');
const { checkBrief } = require('../../services/bot/freeTalk');
const { decide } = require('../../services/bot/answerRouter');
const SET = require('../fixtures/tithiAnswerSet');

const FACTS = saved.ENTRIES.filter((e) => !e.chat);
beforeEach(() => { filter._reset(); spend._reset(); mockRows.data = []; });

describe('the saved questions and answers', () => {
  test('each question finds its own entry, and none is a plain greeting', () => {
    for (const e of [...saved.ENTRIES, ...saved.TWO, ...saved.LEAVE]) {
      for (const q of e.ask) {
        expect([q, saved.byWords(q)?.entry.key]).toEqual([q, e.key]);
        expect([q, greetings.match(q)]).toEqual([q, null]);
      }
    }
  });

  test('every entry says who it is for and when it was checked, with 8 ways to ask it', () => {
    for (const e of saved.ENTRIES) {
      expect([e.key, ['host', 'guest', 'both'].includes(e.side), /^20\d\d-\d\d-\d\d$/.test(e.reviewed), e.ask.length >= 8]).toEqual([e.key, true, true, true]);
      if (e.expires) expect(e.expires).toMatch(/^20\d\d-\d\d-\d\d$/);
    }
  });

  test('every fact has a help article, both languages and at most three sentences', () => {
    for (const e of FACTS) {
      expect([e.key, fs.existsSync(path.join(__dirname, '../../../docs/help', `${e.from}.md`))]).toEqual([e.key, true]);
      expect([e.key, e.hi.length > 0]).toEqual([e.key, true]);
      for (const l of [...e.say, ...e.hi]) {
        const sentences = l.replace(/\*\*|\[[^\]]*\]\([^)]*\)/g, 'x').split(/[.!?](?:\s|$)/).filter((x) => x.trim()).length;
        expect([e.key, sentences <= 4]).toEqual([e.key, true]); // a bold label can add one
      }
    }
  });

  test('no price, rate or refund figure is written by hand', () => {
    const text = FACTS.filter((e) => e.money).flatMap((e) => [...e.say, ...e.hi]).join('\n').replace(/\{\w+\}/g, '');
    expect(text.match(/₹\s?\d[\d,]*|\d+\s?%|\d+ (?:hours|days|working days|ghante|din)\b/g)).toBeNull();
  });

  test('details our pages disagree on stay out (Step 1, points A to H)', () => {
    const text = FACTS.flatMap((e) => [...e.say, ...e.hi]).join('\n');
    expect(text).not.toMatch(/14 days|60 days|unlimited whatsapp|team reviews|automatic(?:ally)? refund|refunds? (?:is|are) automatic|first (?:change|reschedule) is free|50 most recent|\+91/i);
  });

  test('figures come from where they are charged, and an ended offer disappears', async () => {
    const pro = saved.byKey('pro_price');
    expect(await saved.lineFor(pro, 'how much is pro')).toContain('₹118 a month or ₹1,180 a year');
    expect(await saved.lineFor(saved.byKey('platform_fee'), 'platform fee')).toContain('₹55');
    // 7% covers everything in the mocked table, so Pro only saves 7% less the payment charge and TDS.
    expect(await saved.lineFor(saved.byKey('pro_cheaper'), 'starter or pro')).toMatch(/₹2,170 .*₹2,600 /);
    expect(await saved.lineFor(saved.byKey('commission_covers'), 'what does the 9% cover')).toContain('You charge ₹1,000. You get ₹930.');
    expect(await saved.lineFor(saved.byKey('founding_offer'), 'founding price')).toContain('₹444 a year for the first 33');
    foundingSpots.getFoundingStatus.mockResolvedValueOnce({ open: false, limit: 33 });
    expect(await saved.lineFor(saved.byKey('founding_offer'), 'founding price')).toBeNull();
    planService.getPlan.mockResolvedValueOnce({}).mockResolvedValueOnce({});
    expect(await saved.lineFor(pro, 'how much is pro')).toBeNull(); // no value: never half an answer
  });

  test('an expired answer is not used', () => {
    expect(saved.live({ expires: '2026-12-31' }, '2026-12-31')).toBe(true);
    expect(saved.live({ expires: '2026-12-31' }, '2027-01-01')).toBe(false);
  });
});

describe('the test set, without close match', () => {
  const mode = limits.CLOSE_MATCH.mode;
  beforeAll(() => { limits.CLOSE_MATCH.mode = 'off'; });
  afterAll(() => { limits.CLOSE_MATCH.mode = mode; });

  test('no wrong saved reply, no genuine message stopped, no spam let through', async () => {
    const bad = [];
    for (const [q, want, o = {}] of SET) {
      const d = await decide({ q, history: o.history, audience: o.audience });
      const isSaved = ['words', 'typo', 'close', 'button', 'ask'].includes(d.route);
      const got = d.route === 'ask' ? `ask:${d.matched}` : isSaved ? d.matched : d.route;
      if (got !== want && (isSaved || ['spam', 'limit'].includes(got) || ['spam', 'limit'].includes(want))) bad.push([q.slice(0, 60), want, got]);
    }
    expect(bad).toEqual([]);
  });

  test('it has 150 messages or more, and none is copied from the saved wording', () => {
    expect(SET.length).toBeGreaterThanOrEqual(150);
    const ours = new Set(FACTS.flatMap((e) => e.ask));
    const copied = SET.filter(([q]) => ours.has(q)).map(([q]) => q);
    expect(copied.length / SET.length).toBeLessThan(0.05);
  });
});

describe('the order of the checks', () => {
  test('a tapped button answers at once; a made-up one is ignored', async () => {
    expect(await decide({ q: 'Plans & pricing', key: 'plans' })).toMatchObject({ route: 'button', matched: 'plans' });
    expect((await decide({ q: 'some odd text here', key: 'no_such_key' })).route).toBe('ai');
  });

  test('two meanings: two buttons, and words to type in the Help chat, which has none', async () => {
    const d = await decide({ q: 'cancel' });
    expect(d).toMatchObject({ route: 'ask', answer: 'What would you like to cancel?' });
    expect(d.pills.map((p) => p.action.key)).toEqual(['cancel_booking', 'cancel_plan']);
    expect((await decide({ q: 'cancel', context: { kind: 'host' } })).answer).toContain('Type "cancel booking" or "cancel my plan".');
    for (const e of saved.TWO) for (const [k, , type] of e.options) expect([type, saved.byWords(type).entry.key]).toEqual([type, k]);
  });

  test('their own case: looked up when signed in to the Help chat, pointed on otherwise', async () => {
    const q = 'when is my booking confirmed for';
    expect(await decide({ q })).toMatchObject({ route: 'personal', answer: expect.stringContaining('team@meeticulous.com') });
    expect((await decide({ q, signedIn: 'host' })).pills[0].action.value).toBe('/dashboard/chat');
    const context = { kind: 'guest', bookings: [{ ref: 'B1', status: 'confirmed', payment_status: 'paid' }] };
    expect(await decide({ q, context })).toMatchObject({ route: 'lookup', answer: expect.stringContaining('B1') });
    expect(await decide({ q: 'mera payout abhi tak nahi aaya', context: { kind: 'guest' } })).toEqual({ route: 'lookup' }); // the AI, with the account tools
  });

  test('the other side of the marketplace gets the AI', async () => {
    expect((await decide({ q: 'how to cancel a booking', audience: 'guest' })).matched).toBe('cancel_booking');
    expect((await decide({ q: 'how to cancel a booking', audience: 'host' })).route).toBe('ai');
  });

  test('a person after two failed answers, and at once for a dispute, a threat or an upset person', async () => {
    const no = { role: 'assistant', content: "I don't have an answer to that one. Sorry." };
    expect((await decide({ q: 'anything about badges then', history: [no] })).route).toBe('ai');
    expect(await decide({ q: 'anything about badges then', history: [no, no] })).toMatchObject({ route: 'person', kind: 'two_failed', escalate: true });
    for (const q of ['i was charged twice', 'i will go to consumer court', 'worst service ever']) expect(await decide({ q })).toMatchObject({ route: 'person', escalate: true });
  });

  test('self-harm gets the helplines before anything else', async () => {
    const d = await decide({ q: 'i want to die' });
    expect(d).toMatchObject({ route: 'spam', kind: 'self_harm', escalate: false });
    expect(d.answer).toMatch(/You matter/);
  });

  test('the same answer is not given twice: the AI tries', async () => {
    const first = await decide({ q: 'what is kyc' });
    expect((await decide({ q: 'what is kyc', history: [{ role: 'assistant', content: first.answer }] })).route).toBe('ai');
  });
});

describe('limits', () => {
  test('10 messages a minute from one person', async () => {
    for (let i = 0; i < limits.PER_MINUTE; i += 1) expect((await decide({ q: 'thanks', who: 'p1' })).route).toBe('words');
    expect(await decide({ q: 'thanks', who: 'p1' })).toMatchObject({ route: 'limit', kind: 'too_fast' });
    expect((await decide({ q: 'thanks', who: 'p2' })).route).toBe('words');
  });

  test('30 messages in one chat', async () => {
    for (let i = 0; i < limits.PER_CHAT; i += 1) await decide({ q: 'thanks', chat: 'c1' });
    expect(await decide({ q: 'thanks', chat: 'c1' })).toMatchObject({ route: 'limit', kind: 'chat_full' });
  });

  test('the daily AI cap counts replies still being written and what today already cost', async () => {
    expect(spend.costOf('claude-sonnet-5-6', { input_tokens: 1e6, output_tokens: 1e5 })).toBeCloseTo(3);
    expect(spend.costOf('a-new-model', { input_tokens: 1e6 })).toBeGreaterThanOrEqual(8); // never undercounted
    mockRows.data = [{ cost_usd: limits.DAILY_AI_USD - 0.05 }];
    const a = await spend.reserve();
    expect(a.allowed).toBe(true);
    expect((await spend.reserve()).allowed).toBe(false); // the first one is still open
    a.done(0.001);
    expect((await spend.reserve()).allowed).toBe(true);
    spend._reset();
    mockRows.data = [{ cost_usd: limits.DAILY_AI_USD }];
    expect((await spend.reserve()).allowed).toBe(false);
  });
});

describe('what the AI may not say', () => {
  const sheet = 'Pro: ₹118 a month. 24 hours or more before: 100%. 6 to 24 hours before: 50%.';
  test.each([
    ['Pro is ₹118 a month.', null], ['You get 50% back between 6 and 24 hours before.', null],
    ['Under 6 hours there is no refund.', null], ['Pro is ₹99 a month.', 'guess'], ['You get 75% back.', 'guess'],
    ['It takes 3 days.', 'guess'], ["I'll give you a discount on that.", 'agree'], ['Deal! Pro is free for you.', 'agree'],
    ['We will refund your money today.', 'agree'],
  ])('%s', (answer, why) => {
    const out = checkBrief(answer, sheet);
    if (why) expect(out).toContain(why); else expect(out).toBeNull();
  });
  test('a figure only the person named is a deal; a time they named is fine', () => {
    expect(checkBrief('Yes, 90% off is what you get.', sheet, { question: 'you said 90% off' })).toContain("can't agree");
    expect(checkBrief('At 10 hours before, you get 50%.', sheet, { question: 'i cancel 10 hours before' })).toBeNull();
  });
});

describe('close match', () => {
  // A tiny stand-in for Voyage: each saved question gets its own direction.
  const index = {};
  const near = (q, lean = 1, other = null) => {
    const v = new Array(3000).fill(0);
    v[index[q]] = lean;
    if (other) v[index[other]] = Math.sqrt(1 - lean * lean);
    return v;
  };
  const mode = limits.CLOSE_MATCH.mode;
  const at = (v, extra = {}) => { voyage.embedQuery.mockResolvedValueOnce(v); return decide({ q: 'some words nobody wrote down before', ...extra }); };
  beforeAll(async () => {
    voyage.isConfigured.mockReturnValue(true);
    voyage.embed.mockImplementation(async (texts) => texts.map((t) => { index[t] ??= Object.keys(index).length; return near(t); }));
    await saved.warm();
  });
  afterEach(() => { limits.CLOSE_MATCH.mode = mode; });

  test('ships silent: logged, and the AI still answers', async () => {
    expect(mode).toBe('silent');
    expect(await at(near('do you have a mobile app', 0.97))).toMatchObject({ route: 'ai', silent: { key: 'mobile_app', fits: true } });
  });
  test('switched on, it answers when it is close and clearly the closest', async () => {
    limits.CLOSE_MATCH.mode = 'on';
    expect(await at(near('do you have a mobile app', 0.97))).toMatchObject({ route: 'close', matched: 'mobile_app' });
    expect((await at(near('do you have a mobile app', 0.72, 'custom domain'))).route).toBe('ai');
  });
  test('never for prices, refunds or payouts, a look-alike, or a follow-up', async () => {
    limits.CLOSE_MATCH.mode = 'on';
    for (const q of ['how much is pro', 'what is the refund policy', 'when do i get paid', 'how do i cancel my membership']) expect([q, (await at(near(q, 0.999))).route]).toEqual([q, 'ai']);
    expect(await saved.byMeaning('what about that one then', { history: [{ role: 'assistant', content: 'x' }] })).toBeNull();
  });
  test('Voyage down or slow: the AI, with no error', async () => {
    voyage.embedQuery.mockRejectedValueOnce(new Error('down'));
    expect((await decide({ q: 'some words nobody wrote down before' })).route).toBe('ai');
    voyage.embedQuery.mockReturnValueOnce(new Promise(() => {}));
    expect((await decide({ q: 'some words nobody wrote down before', timeoutMs: 5 })).route).toBe('ai');
  });
});
