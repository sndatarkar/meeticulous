'use strict';
// AI_EXTRAS_ENABLED unset (the prod default): none of the "extra" features may reach
// Claude, and each one still does its no-AI job. See lib/aiExtras.js.

const mockCreate = jest.fn(async () => ({ content: [{ type: 'text', text: 'model text' }] }));
jest.mock('../../services/ai/anthropicClient', () => ({
  isConfigured: () => true, // a working key: only the switch may stop these calls
  getClient: () => ({ messages: { create: mockCreate } }),
  MODELS: { generate: 'haiku', listing: 'sonnet' },
}));
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: () => { throw new Error('no db in this test'); } } }));
jest.mock('../../lib/botBudget', () => ({ tryConsume: async () => ({ allowed: true }), _reset: () => {} }));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn(async () => true) }));
jest.mock('../../services/botService', () => ({ answerWithoutAi: jest.fn(async () => null), askBot: jest.fn() }));
jest.mock('../../services/bot/gapResolver', () => ({ resolveCoveredGaps: jest.fn() }));
jest.mock('../../services/community/notify', () => ({ onMentions: jest.fn() }));
jest.mock('../../services/community/store', () => ({
  listFeedRows: jest.fn(),
  getProfile: jest.fn(async () => ({ id: 'm1', is_host: true })),
  countRepliesByAuthor: jest.fn(async () => 0),
  countCommentsByAuthorOnPost: jest.fn(async () => 0),
  insertComment: jest.fn(async () => ({ id: 'r1' })),
}));

const { askBot } = require('../../services/botService');
const store = require('../../services/community/store');

beforeEach(() => {
  jest.clearAllMocks();
  delete process.env.AI_EXTRAS_ENABLED;
  process.env.COMMUNITY_TITHI_USER_ID = 'tithi-uuid';
});
afterEach(() => { expect(mockCreate).not.toHaveBeenCalled(); });

test('community sweep replies to nobody and reads nothing', async () => {
  const { runReplySweep } = require('../../services/community/tithiWorker');
  expect(await runReplySweep()).toEqual({ replied: 0, skipped: 0 });
  expect(store.listFeedRows).not.toHaveBeenCalled();
});

test('an @tithi mention goes to the team without asking the bot', async () => {
  const escalation = require('../../services/bot/escalationService');
  const record = jest.spyOn(escalation, 'recordAndNotify').mockResolvedValue({});
  const { replyToMention } = require('../../services/community/tithi');
  const res = await replyToMention({
    item: { id: 'p1', slug: 's', author_id: 'm1', body: 'hi', status: 'visible' },
    comment: { id: 'c1', author_id: 'm1', body: '@tithi how do I add a service?', status: 'visible' },
  });
  expect(res).toMatchObject({ replied: true, escalated: true, tagged: true });
  expect(askBot).not.toHaveBeenCalled();
  expect(record).toHaveBeenCalledTimes(1);
  expect(store.insertComment.mock.calls[0][0].body).toMatch(/pulling in the team[\s\S]*@team/i);
});

test('an @tithi question the docs can answer is answered, and nobody is tagged', async () => {
  const bot = require('../../services/botService');
  bot.answerWithoutAi.mockResolvedValueOnce('You can delete your account.\n\nThe full answer is here: meeticulous.com/help/docs/deleting-your-account');
  const record = jest.spyOn(require('../../services/bot/escalationService'), 'recordAndNotify').mockResolvedValue({});
  record.mockClear(); store.insertComment.mockClear();
  const res = await require('../../services/community/tithi').replyToMention({
    item: { id: 'p1', slug: 's', author_id: 'm1', body: 'hi', status: 'visible' },
    comment: { id: 'c3', author_id: 'm1', body: '@tithi how to remove my host account', status: 'visible' },
  });
  expect(res).toMatchObject({ replied: true, escalated: false, tagged: false });
  expect(bot.answerWithoutAi).toHaveBeenLastCalledWith('how to remove my host account', { community: true });
  expect(record).not.toHaveBeenCalled();
  expect(store.insertComment.mock.calls[0][0].body).toContain('/help/docs/deleting-your-account');
});

test('community replies have their own switch', () => {
  const { aiExtrasEnabled, communityRepliesEnabled } = require('../../lib/aiExtras');
  expect([aiExtrasEnabled(), communityRepliesEnabled()]).toEqual([false, false]);
  process.env.COMMUNITY_AI_REPLIES_ENABLED = 'true';
  expect([aiExtrasEnabled(), communityRepliesEnabled()]).toEqual([false, true]);
  delete process.env.COMMUNITY_AI_REPLIES_ENABLED;
});

test('thanking or greeting Tithi gets no reply and no support request', async () => {
  const escalation = require('../../services/bot/escalationService');
  const record = jest.spyOn(escalation, 'recordAndNotify').mockResolvedValue({});
  record.mockClear(); store.insertComment.mockClear();
  const { replyToMention } = require('../../services/community/tithi');
  const item = { id: 'p1', slug: 's', author_id: 'm1', body: 'hi', status: 'visible' };
  for (const body of ['thanks @tithi!', 'goooood morningggg @tithi', '@tithi this is great', '@tithi welcome to our community 🎉']) {
    expect(await replyToMention({ item, comment: { id: 'c2', author_id: 'm1', body, status: 'visible' } })).toEqual({ skipped: 'not_a_question' });
  }
  expect(record).not.toHaveBeenCalled();
  expect(store.insertComment).not.toHaveBeenCalled();
});

test('anyone who asks for something still reaches a person', () => {
  const { asksSomething } = require('../../services/community/replyGate');
  // The first five are real comments that tagged her.
  for (const t of ['Can you book hotel for me?', 'Can you help', 'How to get more appointments?', "isn't helping either", 'can you help',
    'refund?', 'please call me', 'is my booking confirmed', 'money got deducted twice', 'delete my account', 'login nahi ho raha']) {
    expect([t, asksSomething(t)]).toEqual([t, true]);
  }
});

test('handoff summary is the visitor\'s own first line', async () => {
  const { summarize } = require('../../services/bot/escalationService');
  expect(await summarize('c1', 'Need a GST invoice', [{ role: 'user', content: 'x' }])).toBe('Need a GST invoice');
});

test('agent brief, pills and gap stub return nothing', async () => {
  expect(await require('../../services/supportBrief').generateBrief({ id: 't1' })).toBeNull();
  expect(await require('../../services/bot/pills').llmPills({ question: 'q', answer: 'a' })).toEqual([]);
  expect(await require('../../services/bot/gapDigest').draftStub({ questions: ['q'] })).toBeNull();
});

test('weekly gap report does not re-ask old questions', async () => {
  await require('../../services/bot/gapDigest').runGapDigest();
  expect(require('../../services/bot/gapResolver').resolveCoveredGaps).not.toHaveBeenCalled();
});

describe('sales replies: a plain opt-out still counts without AI', () => {
  const { classifyReply, isConfidentOptOut } = require('../../services/crm/replyClassifier');
  test.each(['unsubscribe', 'Please unsubscribe me.', 'STOP', 'please stop emailing me', "Don't contact me again", 'Remove me from your list', 'opt out',
    'Unsubscribe\n\nOn Mon, Tithi wrote:\n> hello'])('%j opts out', async (text) => {
    expect(isConfidentOptOut(await classifyReply({ text }))).toBe(true);
  });
  test.each(['Yes, call me tomorrow', 'Stop by tomorrow at 5', "Don't stop, tell me more", 'How do guests unsubscribe?',
    'Sounds good\n\n> Unsubscribe'])('%j does not', async (text) => {
    expect(isConfidentOptOut(await classifyReply({ text }))).toBe(false);
  });
});
