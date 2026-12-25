// The saved answers between a person and the AI (services/bot/savedAnswers.js).
const fs = require('fs');
const path = require('path');

jest.mock('../../services/ai/voyageClient', () => ({ isConfigured: jest.fn(() => false), embed: jest.fn(), embedQuery: jest.fn() }));
jest.mock('../../services/planService', () => ({
  // Not real prices or rates on purpose: the answers must follow the plan table.
  getPlan: jest.fn(async (slug) => (slug === 'premium'
    ? { monthly_price: 100, annual_price: 1000, commission_rates: { appointments: 0, products: 3 } }
    : { monthly_price: 0, annual_price: 0, commission_rates: { appointments: 7, products: 21 } })),
}));

const voyage = require('../../services/ai/voyageClient');
const planService = require('../../services/planService');
const saved = require('../../services/bot/savedAnswers');
const greetings = require('../../services/bot/greetings');

const key = async (q, opts) => (await saved.answer(q, opts))?.key || null;

describe('the saved questions and answers', () => {
  test('no question belongs to two entries, and none is a plain greeting', () => {
    const owner = {};
    for (const e of saved.ENTRIES) {
      for (const q of e.ask) {
        const k = greetings.canon(q);
        expect([q, owner[k] || e.key]).toEqual([q, e.key]);
        expect([q, greetings.match(q)]).toEqual([q, null]);
        owner[k] = e.key;
      }
    }
  });

  test('every fact names a help article that exists', () => {
    for (const e of saved.ENTRIES.filter((x) => !x.chat)) {
      expect([e.key, fs.existsSync(path.join(__dirname, '../../../docs/help', `${e.from}.md`))]).toEqual([e.key, true]);
    }
  });

  test('no plan price or commission rate is written by hand', () => {
    const text = saved.ENTRIES.filter((e) => !e.chat).flatMap((e) => [...e.say, ...e.hi]).join('\n');
    expect(text).not.toMatch(/₹(?:199|899|1,?199)\b|\b(?:9|12|6)%/);
  });
});

describe('matching by wording', () => {
  test.each([
    ['Tell me a joke!!', 'joke'], ['hey tithi, are you a bot?', 'are_you_bot'], ['How do I book a service?', 'how_to_book'],
    ['otp nahi aa raha', 'otp'], ['PAISA KAB MILEGA', 'payouts'], ['What is your refund policy?', 'refund_rules'],
  ])('%s', async (q, k) => { expect(await key(q)).toBe(k); });

  test.each([
    'refund me', 'my refund has not arrived', 'I paid but my booking is not confirmed', 'i was charged twice', 'pull someone from the team',
    'tell me a joke about my boss who shouted at me today', 'कोई जोक सुनाओ',
  ])('left to the AI or a person: %s', async (q) => { expect(await key(q)).toBeNull(); });

  test('Hinglish gets Hinglish', async () => {
    const e = saved.ENTRIES.find((x) => x.key === 'joke');
    expect(e.hi).toContain((await saved.answer('ek joke sunao')).answer);
  });

  test('prices and rates come from the plan table', async () => {
    const { answer } = await saved.answer('how much is pro', { random: () => 0 });
    expect(answer).toContain('₹118 a month or ₹1,180 a year');
    expect(answer).toContain('to 3%');
    const covers = await saved.answer('what does the 9% cover', { random: () => 0 });
    expect(covers).toMatchObject({ key: 'commission_covers' });
    expect(covers.answer).toContain('You charge ₹1,000. You get ₹930.'); // 7% in the mocked table
    expect((await saved.answer('9% mein kya kya shamil hai')).answer).toContain('₹930');
    planService.getPlan.mockResolvedValueOnce({}).mockResolvedValueOnce({});
    expect(await saved.answer('how much is pro')).toBeNull(); // no value → the AI answers
  });
});

describe('knowing when to stay quiet', () => {
  test('the other side of the marketplace gets the AI', async () => {
    expect(await key('how to cancel a booking', { audience: 'guest' })).toBe('cancel_booking');
    expect(await key('how to cancel a booking', { audience: 'host' })).toBeNull();
  });

  test('signed in, a question about their own booking is looked up instead', async () => {
    expect(await key('how do i cancel my booking')).toBe('cancel_booking');
    expect(await key('how do i cancel my booking', { signedIn: true })).toBeNull();
  });

  test('"ok" right after she asked something is an answer, not small talk', async () => {
    expect(await key('ok')).toBe('okay');
    expect(await key('ok', { history: [{ role: 'assistant', content: 'Shall I pass it to the team?' }] })).toBeNull();
  });

  test('a line is never repeated, and after two in a row the AI takes over the small talk', async () => {
    const history = [];
    for (let i = 0; i < 2; i += 1) {
      const a = await saved.answer('tell me a joke', { history });
      expect(history.map((m) => m.content)).not.toContain(a.answer);
      history.push({ role: 'user', content: 'tell me a joke' }, { role: 'assistant', content: a.answer });
    }
    expect(await saved.answer('tell me a joke', { history })).toBeNull();
  });
});

describe('matching by meaning', () => {
  // A tiny stand-in for Voyage: each saved question gets its own direction.
  let find;
  const near = (q, lean = 1, other = null) => {
    const v = new Array(2000).fill(0);
    v[index[q]] = lean;
    if (other) v[index[other]] = Math.sqrt(1 - lean * lean);
    return v;
  };
  const index = {};
  beforeAll(async () => {
    voyage.isConfigured.mockReturnValue(true);
    voyage.embed.mockImplementation(async (texts) => texts.map((t) => { index[t] ??= Object.keys(index).length; return near(t); }));
    await saved.warm();
    find = (q, v) => { voyage.embedQuery.mockResolvedValueOnce(v); return saved.answer(q, { random: () => 0 }); };
  });

  test('close to one saved question → its answer', async () => {
    expect((await find('which way do people pay here', near('how can i pay', 0.95))).key).toBe('payment_methods');
  });
  test('two entries almost as close, or nothing close → the AI', async () => {
    expect(await find('which way do people pay here', near('how can i pay', 0.71, 'commission'))).toBeNull();
    expect(await find('which way do people pay here', new Array(2000).fill(0.02))).toBeNull();
  });
  test('closest to a look-alike → the AI', async () => {
    expect(await find('is a booking I cancelled movable', near('can i reschedule a cancelled booking', 0.99))).toBeNull();
  });
  test('Voyage down or slow → the AI, with no error', async () => {
    voyage.embedQuery.mockRejectedValueOnce(new Error('down'));
    expect(await saved.answer('which way do people pay here')).toBeNull();
    voyage.embedQuery.mockReturnValueOnce(new Promise(() => {}));
    expect(await saved.answer('which way do people pay here', { timeoutMs: 5 })).toBeNull();
  });
});
