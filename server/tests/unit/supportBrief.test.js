// AI brief on assign/reopen (audit M11): a 4-line brief for the agent from the
// redacted transcript + non-PII account facts. Model, budget, chat, context mocked.

process.env.AI_EXTRAS_ENABLED = 'true'; // these features are off by default (lib/aiExtras.js)
jest.mock('../../services/ai/anthropicClient', () => ({
  MODELS: { generate: 'haiku-test' }, isConfigured: jest.fn(() => true), getClient: jest.fn(),
}));
jest.mock('../../lib/botBudget', () => ({ tryConsume: jest.fn() }));
jest.mock('../../services/botService', () => ({ redactPii: jest.fn((t) => String(t).replace(/\+?\d[\d\s]{8,}\d/g, '[phone]')) }));
jest.mock('../../services/supportChatService', () => ({ listMessages: jest.fn(), setBrief: jest.fn() }));
jest.mock('../../services/supportContextService', () => ({ getSupportContext: jest.fn() }));

const anthropic = require('../../services/ai/anthropicClient');
const budget = require('../../lib/botBudget');
const chat = require('../../services/supportChatService');
const context = require('../../services/supportContextService');
const { generateBrief, refreshBrief } = require('../../services/supportBrief');

const create = jest.fn();
const thread = { id: 't1', user_id: 'u1', participant_type: 'host', ai_summary: 'Payout missing, call me on +91 98765 43210', status: 'assigned' };
const BRIEF = 'Issue: payout for 3 Dec not received\nTithi tried: explained T+2 settlement\nAccount: Pro, KYC approved\nThey want: the payout released';

beforeEach(() => {
  jest.clearAllMocks();
  anthropic.isConfigured.mockReturnValue(true);
  anthropic.getClient.mockReturnValue({ messages: { create } });
  budget.tryConsume.mockResolvedValue({ allowed: true });
  create.mockResolvedValue({ content: [{ type: 'text', text: BRIEF }] });
  chat.listMessages.mockResolvedValue([
    { sender: 'user', body: 'my payout is missing, phone 9876543210' },
    { sender: 'bot', body: 'Payouts settle T+2.' },
    { sender: 'system', body: 'Handed over' },
    { sender: 'user', attachment_url: 'https://s/a', body: '' },
  ]);
  context.getSupportContext.mockResolvedValue({
    kind: 'host',
    profile: { name: 'Rahul Verma', phone: '+919876543210', plan: 'Pro', isVerified: true, onboardingCompleted: true },
    bookings: [{ ref: 'BK-1', guest: 'Asha Rao', status: 'completed', payment_status: 'paid', service: 'Yoga' }],
    host: { listingActive: true, kyc: { status: 'approved', activation: 'activated' }, payoutLinked: true },
    tickets: [],
  });
});

test('brief prompt carries the redacted transcript and only non-PII account facts', async () => {
  const out = await generateBrief(thread);
  expect(out).toBe(BRIEF);
  const call = create.mock.calls[0][0];
  expect(call.model).toBe('haiku-test');
  expect(call.max_tokens).toBe(220);
  const prompt = call.messages[0].content;
  expect(prompt).toContain('Customer: my payout is missing, phone [phone]');
  expect(prompt).toContain('Tithi: Payouts settle T+2.');
  expect(prompt).not.toContain('Handed over');
  expect(prompt).toContain('[phone]');
  expect(prompt).toMatch(/plan: Pro/);
  expect(prompt).toMatch(/KYC: approved/);
  expect(prompt).toMatch(/latest booking: completed, payment paid/);
  for (const pii of ['Rahul', 'Verma', 'Asha', '9876543210', 'Yoga']) expect(prompt).not.toContain(pii);
  expect(call.system).toMatch(/Issue:.*Tithi tried:.*Account:.*They want:/s);
});

test('no budget → null, model never called', async () => {
  budget.tryConsume.mockResolvedValue({ allowed: false });
  expect(await generateBrief(thread)).toBeNull();
  expect(create).not.toHaveBeenCalled();
});

test('no API key → null', async () => {
  anthropic.isConfigured.mockReturnValue(false);
  expect(await generateBrief(thread)).toBeNull();
  expect(create).not.toHaveBeenCalled();
});

test('model error → null, never throws', async () => {
  create.mockRejectedValue(new Error('overloaded'));
  expect(await generateBrief(thread)).toBeNull();
});

test('a failed context lookup still briefs from the transcript', async () => {
  context.getSupportContext.mockRejectedValue(new Error('db'));
  expect(await generateBrief(thread)).toBe(BRIEF);
});

test('refreshBrief writes the brief; writes nothing when there is none', async () => {
  await refreshBrief(thread);
  expect(chat.setBrief).toHaveBeenCalledWith('t1', BRIEF);
  chat.setBrief.mockClear();
  budget.tryConsume.mockResolvedValue({ allowed: false });
  await refreshBrief(thread);
  expect(chat.setBrief).not.toHaveBeenCalled();
});

test('refreshBrief swallows a write failure (pre-v3.239 column missing)', async () => {
  chat.setBrief.mockRejectedValue(new Error('column "ai_brief" does not exist'));
  await expect(refreshBrief(thread)).resolves.toBeNull();
});
