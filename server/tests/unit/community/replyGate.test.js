'use strict';
// replyGate — the cheapest-first community relevance gate. AI + budget are mocked so the
// Tier-0 heuristic, routing and fail-safes are asserted without a live model.

let mockConfigured = true;
let mockTriage = { answerable: true, route: 'support' };
let mockThrow = false;
const mockCreateSpy = jest.fn();
jest.mock('../../../services/ai/anthropicClient', () => ({
  isConfigured: () => mockConfigured,
  getClient: () => ({
    messages: {
      create: async (args) => {
        mockCreateSpy(args);
        if (mockThrow) throw new Error('boom');
        // A full verdict is 51-55 output tokens (measured on Haiku, 2026-12-23). Below that
        // the API stops mid-answer and the route never arrives, exactly as it did live.
        if (args.max_tokens < 55) {
          return { stop_reason: 'max_tokens', content: [{ type: 'tool_use', name: 'triage', input: { answerable: mockTriage.answerable } }] };
        }
        return { stop_reason: 'tool_use', content: [{ type: 'tool_use', name: 'triage', input: mockTriage }] };
      },
    },
  }),
  MODELS: { generate: 'haiku' },
}));
let mockBudget = { allowed: true };
jest.mock('../../../lib/botBudget', () => ({ tryConsume: async () => mockBudget }));

const gate = require('../../../services/community/replyGate');

beforeEach(() => {
  mockConfigured = true;
  mockTriage = { answerable: true, route: 'support' };
  mockThrow = false;
  mockBudget = { allowed: true };
  mockCreateSpy.mockClear();
  gate._resetSilenced();
});

describe('looksLikeQuestion (Tier 0, free)', () => {
  test('question / problem text passes', () => {
    expect(gate.looksLikeQuestion('how do payouts work?')).toBe(true);
    expect(gate.looksLikeQuestion('my calendar is not syncing')).toBe(true);
    expect(gate.looksLikeQuestion('can Meeticulous do recurring bookings like Calendly?')).toBe(true);
  });
  test('announcements / showcase / chit-chat / too-short fall out free', () => {
    expect(gate.looksLikeQuestion('Just shipped my new booking page, so proud!')).toBe(false);
    expect(gate.looksLikeQuestion('loving this community lately')).toBe(false);
    expect(gate.looksLikeQuestion('hi')).toBe(false);
    expect(gate.looksLikeQuestion('')).toBe(false);
  });
});

describe('decide (Tier 0 → Tier 1)', () => {
  test('a post judged not for us is not re-classified on the next sweep', async () => {
    mockTriage = { answerable: false, route: 'not_for_us' };
    const body = 'what a lovely week this is';
    const silent = { act: false, route: 'not_for_us', reason: 'not_for_us' };
    expect(await gate.decide({ body })).toEqual(silent);
    expect(await gate.decide({ body })).toEqual(silent);
    expect(mockCreateSpy).toHaveBeenCalledTimes(1);
  });
  test('a classifier failure is not remembered', async () => {
    mockThrow = true;
    const body = 'how do refunds work?';
    expect((await gate.decide({ body })).reason).toBe('classify_unavailable');
    mockThrow = false;
    expect((await gate.decide({ body })).act).toBe(true);
  });
  test('a non-question short-circuits WITHOUT any model call', async () => {
    const res = await gate.decide({ body: 'Just shipped my page!' });
    expect(res).toEqual({ act: false, route: 'not_for_us', reason: 'not_a_question' });
    expect(mockCreateSpy).not.toHaveBeenCalled();
  });
  test('answerable support question → act, route support', async () => {
    mockTriage = { answerable: true, route: 'support' };
    expect(await gate.decide({ body: 'how do I set up payouts?' })).toEqual({ act: true, route: 'support', reason: 'support' });
    expect(mockCreateSpy).toHaveBeenCalledTimes(1);
  });
  test('comparison routed for pitch', async () => {
    mockTriage = { answerable: true, route: 'comparison' };
    expect(await gate.decide({ body: 'can you do recurring bookings like Calendly?' })).toMatchObject({ act: true, route: 'comparison' });
  });
  test('classifier says not_for_us → silent', async () => {
    mockTriage = { answerable: false, route: 'not_for_us' };
    expect(await gate.decide({ body: 'is anyone else loving the new colours?' })).toMatchObject({ act: false });
  });
  test('out_of_scope stays silent for the unprompted first-responder (mentions handle it)', async () => {
    mockTriage = { answerable: true, route: 'out_of_scope' };
    expect(await gate.decide({ body: 'can you book a hotel for me?' })).toMatchObject({ act: false, route: 'not_for_us' });
  });
  test('AI off → silent (fail-safe)', async () => {
    mockConfigured = false;
    expect(await gate.decide({ body: 'how do I add a service?' })).toMatchObject({ act: false, reason: 'classify_unavailable' });
    expect(mockCreateSpy).not.toHaveBeenCalled();
  });
  test('budget spent → silent', async () => {
    mockBudget = { allowed: false };
    expect(await gate.decide({ body: 'how do I add a service?' })).toMatchObject({ act: false });
    expect(mockCreateSpy).not.toHaveBeenCalled();
  });
  test('model error → silent', async () => {
    mockThrow = true;
    expect(await gate.decide({ body: 'how do I add a service?' })).toMatchObject({ act: false });
  });
});

// Live 2026-12-15 to 12-23: the verdict was cut at 40 tokens, so every real question lost
// its route, counted as "not for us", and Tithi never answered the community on her own.
describe('a cut-off verdict', () => {
  test('is a failed check, not "not for us", and is asked again next sweep', async () => {
    mockTriage = { answerable: true }; // no route
    const body = 'how do I get more bookings?';
    expect(await gate.decide({ body })).toMatchObject({ act: false, reason: 'classify_unavailable' });
    mockTriage = { answerable: true, route: 'support' };
    expect(await gate.decide({ body })).toMatchObject({ act: true, route: 'support' });
  });
});

describe('friendly posts (route social)', () => {
  beforeEach(() => { mockTriage = { answerable: false, route: 'social' }; });
  test('a greeting or good news on a post gets a friendly reply', async () => {
    expect(await gate.decide({ body: 'Good Morning!', social: true })).toEqual({ act: true, route: 'social', reason: 'social' });
    expect(await gate.decide({ body: "Big news. I ran my first marathon.", social: true })).toMatchObject({ act: true, route: 'social' });
  });
  test('without the social option (comments) she stays out of member chatter', async () => {
    expect(await gate.decide({ body: 'what a week, right?' })).toMatchObject({ act: false, route: 'not_for_us' });
  });
  test('a post with no words costs nothing', async () => {
    for (const body of ['...', '@', '🎉🎉', '.........']) {
      expect(await gate.decide({ body, social: true })).toMatchObject({ act: false, reason: 'not_a_question' });
    }
    expect(mockCreateSpy).not.toHaveBeenCalled();
  });
  test('AI down: a friendly post is not offered a ready-made support answer', async () => {
    mockConfigured = false;
    expect(await gate.decide({ body: 'Good Morning!', social: true })).toMatchObject({ act: false, reason: 'not_a_question' });
  });
});

describe('appendCta (plain-text pitch — comparison + feature)', () => {
  test('comparison gets one plain pricing CTA (no markdown)', () => {
    const out = gate.appendCta('We do that too.', 'comparison');
    expect(out).toBe('We do that too.\n\nSee how the plans stack up: meeticulous.com/pricing');
    expect(out).not.toMatch(/[[\]()*`]/); // no markdown link/emphasis syntax
  });
  test('feature answers get a product CTA (no more dead-ends)', () => {
    expect(gate.appendCta('Yes, GST invoices are built in.', 'feature'))
      .toBe('Yes, GST invoices are built in.\n\nHave a look at everything you can do: meeticulous.com');
  });
  test('support answers are untouched', () => {
    expect(gate.appendCta('Here is how.', 'support')).toBe('Here is how.');
  });
  test('not_for_us gets no CTA', () => {
    expect(gate.appendCta('Nice work!', 'not_for_us')).toBe('Nice work!');
  });
  test('no double-link when the answer already points at meeticulous.com', () => {
    const base = 'Yep — see meeticulous.com/pricing.';
    expect(gate.appendCta(base, 'comparison')).toBe(base);
  });
});
