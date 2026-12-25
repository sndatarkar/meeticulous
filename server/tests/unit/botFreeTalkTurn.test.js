'use strict';
// How botService uses the free-talking Tithi: when she takes the turn, when the old path does.
const mockTalk = jest.fn();
let mockOn = true;
jest.mock('../../services/bot/freeTalk', () => ({ isOn: jest.fn(async () => mockOn), talk: (...a) => mockTalk(...a) }));
let mockAllowed = true;
const mockTake = jest.fn(async () => ({ allowed: mockAllowed }));
jest.mock('../../lib/talkLimit', () => ({ take: (...a) => mockTake(...a) }));
const mockInserts = [];
jest.mock('../../config/supabase', () => {
  const from = (table) => {
    const c = {};
    for (const m of ['select', 'eq', 'order', 'update']) c[m] = () => c;
    c.limit = async () => ({ data: [{ role: 'assistant', content: 'On the host page.' }, { role: 'user', content: 'how to book?' }], error: null });
    c.insert = (row) => { mockInserts.push({ table, ...row }); return c; };
    c.single = async () => ({ data: { id: 'row' }, error: null });
    c.then = (ok) => Promise.resolve({ data: [], error: null }).then(ok);
    return c;
  };
  return { supabaseAdmin: { from, rpc: async () => ({ data: [], error: null }) } };
});
jest.mock('../../services/ai/anthropicClient', () => ({ MODELS: {}, isConfigured: () => false, getClient: () => null }));
jest.mock('../../services/ai/voyageClient', () => ({ isConfigured: () => false }));
let mockSavedAnswers = false;
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: async (k) => k === 'tithi_saved_answers' && mockSavedAnswers }));

const freeTalk = require('../../services/bot/freeTalk');
const { askBot, askBotStream, SMALLTALK_REPLIES } = require('../../services/botService');
const reply = (over = {}) => ({ answer: 'Morning! Chai first?', escalate: false, summary: null, reason: null, missing: [], cited_sources: [], didWrite: false, skip: false, tools: [], ...over });
const saved = (role) => mockInserts.filter((r) => r.table === 'bot_messages' && r.role === role);
const gaps = () => mockInserts.filter((r) => r.table === 'knowledge_gaps').map((r) => [r.reason, r.question]);

beforeEach(() => { mockOn = true; mockSavedAnswers = false; mockAllowed = true; mockInserts.length = 0; mockTalk.mockReset().mockResolvedValue(reply()); mockTake.mockClear(); });

test('switch off: the old path answers and she is never called', async () => {
  mockOn = false;
  expect((await askBot({ question: 'good morning' })).answer).toBe(SMALLTALK_REPLIES.greeting);
  expect(mockTalk).not.toHaveBeenCalled();
  expect(mockTake).not.toHaveBeenCalled();
});

test('switch on: small talk is hers, streamed and saved', async () => {
  mockTalk.mockImplementation(async ({ onDelta }) => { onDelta('Morning! '); onDelta('Chai first?'); return reply(); });
  const seen = [];
  const out = await askBotStream({ question: 'tell me a joke', sessionRef: 'v1', visitorId: 'v1', ip: '1.1.1.1', onDelta: (t) => seen.push(t) });
  expect(out).toMatchObject({ answer: 'Morning! Chai first?', escalate: false, source: 'free_talk', messageId: 'row', pills: [], freeTalk: true });
  expect(seen).toEqual(['Morning! ', 'Chai first?']);
  expect(saved('user')[0].content).toBe('tell me a joke');
  expect(saved('assistant')[0]).toMatchObject({ content: 'Morning! Chai first?', source: 'free_talk', escalated: false });
  expect(mockTake).toHaveBeenCalledWith({ userId: null, visitorId: 'v1', ip: '1.1.1.1' });
});

test('in the community she also gets the post itself, and a like comes back even without words', async () => {
  const seen = { about: 'First name: Riya.', images: ['https://x.co/a.jpg'], recent: ['Chai first?'] };
  mockTalk.mockResolvedValue(reply({ answer: '', skip: true, like: true }));
  expect(await askBot({ question: 'Good night', channel: 'community', viewerId: 'u1', seen })).toMatchObject({ skip: true, like: true, answer: '' });
  expect(mockTalk.mock.calls[0][0]).toMatchObject({ channel: 'community', ...seen });
  mockTalk.mockResolvedValue(reply({ like: true }));
  const both = await askBot({ question: 'My studio opened', channel: 'community', viewerId: 'u1', seen });
  expect(both.like).toBe(true);
  expect(both.skip).toBeFalsy();
});

test('she gets the earlier turns, oldest first', async () => {
  await askBotStream({ question: 'how?', conversationId: '11111111-1111-1111-1111-111111111111' });
  expect(mockTalk.mock.calls[0][0]).toMatchObject({ channel: 'widget', history: [{ role: 'user', content: 'how to book?' }, { role: 'assistant', content: 'On the host page.' }] });
});

test('the signed-in Help chat passes the account; the website never does', async () => {
  const context = { kind: 'host', profile: {} };
  await askBot({ question: 'my schedule', context, identity: { userId: 'u1', isHost: true }, history: [] });
  expect(mockTalk.mock.calls[0][0]).toMatchObject({ channel: 'support', context, identity: { userId: 'u1', isHost: true } });
  expect(freeTalk.isOn).toHaveBeenLastCalledWith('u1');
  await askBotStream({ question: 'my schedule', viewerId: 'u1' });
  expect(mockTalk.mock.calls[1][0]).toMatchObject({ channel: 'widget', context: null, identity: null });
});

test('Hindi script is welcome', async () => {
  mockTalk.mockResolvedValue(reply({ answer: 'होस्ट का पेज खोलिए।' }));
  expect((await askBot({ question: 'मुझे बुकिंग कैसे करनी है?' })).answer).toBe('होस्ट का पेज खोलिए।');
});

test('AI unreachable: the old path answers', async () => {
  mockTalk.mockResolvedValue(null);
  expect((await askBot({ question: 'thanks' })).answer).toBe(SMALLTALK_REPLIES.thanks);
});

test('self-harm gets the helpline reply before anything else, with no AI and no limit', async () => {
  mockAllowed = false;
  const out = await askBot({ question: 'I want to die' });
  expect(out.answer).toMatch(/14416/);
  expect(mockTalk).not.toHaveBeenCalled();
});

describe('daily limit', () => {
  beforeEach(() => { mockAllowed = false; });
  test('a friendly line, no AI', async () => {
    const seen = [];
    const out = await askBotStream({ question: 'another joke', onDelta: (t) => seen.push(t) });
    expect(out).toMatchObject({ escalate: false, source: 'daily_limit' });
    expect(out.answer).toMatch(/tomorrow/i);
    expect(seen.join('')).toBe(out.answer);
    expect(mockTalk).not.toHaveBeenCalled();
  });
  test('a message that needs a person still gets through', async () => {
    expect(await askBot({ question: 'I was charged twice' })).toMatchObject({ escalate: true, escalateReason: 'sensitive' });
  });
  test('the community has its own limits', async () => {
    expect(await askBot({ question: 'hello all', channel: 'community' })).toMatchObject({ source: 'free_talk' });
  });
});

describe('what the team learns', () => {
  test('a handover carries her summary and reason', async () => {
    mockTalk.mockResolvedValue(reply({ answer: 'The team has it.', escalate: true, summary: 'Paid twice.', reason: 'their_case' }));
    expect(await askBot({ question: 'paid twice!' })).toMatchObject({ escalate: true, summary: 'Paid twice.', escalateReason: 'sensitive', source: 'escalation' });
    expect(gaps()).toEqual([]); // a real case is not a missing article
  });
  test('missing answers and dead ends go on the weekly list', async () => {
    mockTalk.mockResolvedValue(reply({ escalate: true, reason: 'stuck', missing: ['What does Audience show?'] }));
    await askBot({ question: 'what is audience' });
    expect(gaps()).toEqual([['missing_article', 'What does Audience show?']]);
    mockInserts.length = 0;
    mockTalk.mockResolvedValue(reply({ escalate: true, reason: 'stuck' }));
    await askBot({ question: 'page is blank' });
    expect(gaps()).toEqual([['escalated', 'page is blank']]);
  });
});

test('community silence is passed on and not saved', async () => {
  mockTalk.mockResolvedValue(reply({ answer: '', skip: true }));
  expect(await askBot({ question: 'Carousel test', channel: 'community' })).toMatchObject({ skip: true, freeTalk: true, escalate: false });
  expect(mockInserts).toEqual([]);
});

// ── Saved replies to a plain greeting (bot/greetings.js) ─────────────────────
describe('a common question with a saved answer', () => {
  test('switch on: no AI, not counted as a message, and saved like any reply', async () => {
    mockSavedAnswers = true;
    const joke = await askBotStream({ question: 'tell me a joke', visitorId: 'v1' });
    expect(joke).toMatchObject({ source: 'smalltalk', freeTalk: true, escalate: false });
    const fact = await askBot({ question: 'what is kyc', visitorId: 'v1' });
    expect(fact).toMatchObject({ source: 'faq', freeTalk: true });
    expect(saved('assistant').map((r) => r.content)).toEqual([joke.answer, fact.answer]);
    expect(mockTalk).not.toHaveBeenCalled();
    expect(mockTake).not.toHaveBeenCalled();
  });

  test('switch off, in the community, or a signed-in guest asking a host question: the AI answers', async () => {
    await askBot({ question: 'what is kyc' });
    mockSavedAnswers = true;
    await askBot({ question: 'tell me a joke', channel: 'community', viewerId: 'u1' });
    await askBot({ question: 'what is kyc', identity: { userId: 'u1', isHost: false }, history: [] });
    expect(mockTalk).toHaveBeenCalledTimes(3);
  });
});

describe('a plain greeting', () => {
  const { ALL_LINES } = require('../../services/bot/greetings');

  test('gets a saved line on the website and in Help: no AI, and it does not count as a message', async () => {
    const seen = [];
    const out = await askBotStream({ question: 'Hiii Tithi!', visitorId: 'v1', onDelta: (t) => seen.push(t) });
    expect(ALL_LINES.has(out.answer)).toBe(true);
    expect(out).toMatchObject({ source: 'smalltalk', escalate: false, freeTalk: true });
    expect(seen.join('')).toBe(out.answer);
    expect(saved('assistant')[0]).toMatchObject({ content: out.answer, source: 'smalltalk' });
    const help = await askBot({ question: 'Jai Bhim', context: { kind: 'host', profile: {} }, identity: { userId: 'u1', isHost: true }, history: [] });
    expect(help.answer).toMatch(/^Namaste!/);
    expect(mockTalk).not.toHaveBeenCalled();
    expect(mockTake).not.toHaveBeenCalled();
  });

  test('a greeting with a question in it, or in the community, still goes to her', async () => {
    await askBot({ question: 'Hi, my payment failed' });
    await askBot({ question: 'Good morning', channel: 'community', viewerId: 'u1' });
    expect(mockTalk).toHaveBeenCalledTimes(2);
  });

  test('after two saved lines in a row she answers herself', async () => {
    const [a, b] = [...ALL_LINES];
    await askBot({ question: 'hello', identity: { userId: 'u1' }, history: [{ role: 'user', content: 'hi' }, { role: 'assistant', content: a }, { role: 'user', content: 'hey' }, { role: 'assistant', content: b }] });
    expect(mockTalk).toHaveBeenCalledTimes(1);
  });
});
