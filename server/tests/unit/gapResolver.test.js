'use strict';
// gapResolver.checkQuestion: a gap closes only when the grounded pipeline answers from a
// cited HELP DOC. The bot pipeline is injected, so no DB / model / Voyage is touched.
jest.mock('../../services/ai/anthropicClient', () => ({ isConfigured: jest.fn(() => true) }));
jest.mock('../../lib/botBudget', () => ({ tryConsume: jest.fn(async () => ({ allowed: true })) }));

const anthropicClient = require('../../services/ai/anthropicClient');
const botBudget = require('../../lib/botBudget');
const { checkQuestion } = require('../../services/bot/gapResolver');

const doc = { source_file: 'docs/help/booking-a-service.md', content: 'All slots use IST.' };
const community = { source_file: 'community', content: 'someone said IST' };
const fakeBot = (modelOut, chunks = [doc]) => ({
  embedRetrievalQuery: jest.fn(async () => null),
  retrieve: jest.fn(async () => chunks),
  callModel: jest.fn(async () => modelOut),
  redactPii: (s) => s,
  sanitizeAnswer: (t) => ({ text: t, safe: true, escalate: false }),
});

test('answered from a cited help doc → resolvable', async () => {
  const out = await checkQuestion('what time zone are slots in?', fakeBot({ answer: 'IST.', escalate: false, source_numbers: [1] }));
  expect(out).toEqual({ answered: true, answer: 'IST.', sources: ['docs/help/booking-a-service.md'] });
});

test('model still escalates → stays open', async () => {
  const out = await checkQuestion('delete my data', fakeBot({ answer: '', escalate: true, source_numbers: [] }));
  expect(out.answered).toBe(false);
});

test('answered only from a community recall row → stays open (needs a doc)', async () => {
  const out = await checkQuestion('time zone?', fakeBot({ answer: 'IST.', escalate: false, source_numbers: [1] }, [community]));
  expect(out.answered).toBe(false);
});

test('no retrieval hits → stays open without a model call', async () => {
  const bot = fakeBot({ answer: 'x', escalate: false, source_numbers: [1] }, []);
  expect((await checkQuestion('??', bot)).answered).toBe(false);
  expect(bot.callModel).not.toHaveBeenCalled();
});

test('out of budget / no key → null so the run stops early', async () => {
  botBudget.tryConsume.mockResolvedValueOnce({ allowed: false });
  expect(await checkQuestion('q', fakeBot({}))).toBeNull();
  anthropicClient.isConfigured.mockReturnValueOnce(false);
  expect(await checkQuestion('q', fakeBot({}))).toBeNull();
});
