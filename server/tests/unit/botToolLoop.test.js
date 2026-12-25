// Tithi's agentic account tool-loop (authenticated thread only).
//   Slice 1 — read-only status tools.
//   Slice 2 — the 3 email writes as tools behind a confirmation gate.
// Anthropic SDK, Supabase, budget and supportActions are mocked; no live API / email.

jest.mock('../../services/ai/anthropicClient', () => {
  const create = jest.fn();
  return {
    __create: create,
    MODELS: { generate: 'gen' },
    isConfigured: jest.fn(() => true),
    getClient: () => ({ messages: { create } }),
  };
});
const mockRpc = jest.fn();
jest.mock('../../config/supabase', () => {
  const chain = {};
  for (const m of ['insert', 'select', 'eq', 'order', 'limit']) chain[m] = jest.fn(() => chain);
  chain.single = jest.fn().mockResolvedValue({ data: { id: 'row' }, error: null });
  return { supabaseAdmin: { rpc: (...a) => mockRpc(...a), from: () => chain } };
});
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn(async (k) => k !== 'tithi_saved_answers') }));
jest.mock('../../services/ai/voyageClient', () => ({ isConfigured: () => false }));
jest.mock('../../services/bot/institutionalMemory', () => ({ recall: async () => [] }));
jest.mock('../../lib/botBudget', () => ({ tryConsume: jest.fn().mockResolvedValue({ allowed: true, reason: null }) }));
jest.mock('../../services/supportActions', () => ({
  latestBooking: jest.fn(),
  runAction: jest.fn(),
  detectAction: jest.fn(),
  cancelLinkInfo: jest.fn(),
}));

const client = require('../../services/ai/anthropicClient');
const botBudget = require('../../lib/botBudget');
const supportActions = require('../../services/supportActions');
const bt = require('../../services/bot/botTools');
const { runToolLoop, askBot } = require('../../services/botService');

const hostCtx = {
  kind: 'host',
  profile: { plan: 'premium' },
  host: { kyc: { status: 'approved' }, listingActive: true, payoutLinked: true },
  bookings: [{ ref: 'BK1', service: 'Yoga', status: 'confirmed', payment_status: 'paid', when: '2026-11-20T09:30:00Z' }],
};
const guestCtx = { kind: 'guest', bookings: [{ ref: 'BK9', status: 'confirmed', payment_status: 'paid' }] };
const identity = { userId: 'u1', guestPhone: null, isHost: true };

// Anthropic response shapes
const toolUse = (name, input = {}, id = 't1') => ({ content: [{ type: 'tool_use', id, name, input }] });
const textReply = (text) => ({ content: [{ type: 'text', text }] });

beforeEach(() => {
  client.__create.mockReset();
  mockRpc.mockReset().mockResolvedValue({ data: [], error: null });
  client.isConfigured.mockReturnValue(true);
  botBudget.tryConsume.mockResolvedValue({ allowed: true, reason: null });
  supportActions.latestBooking.mockReset().mockResolvedValue({ service_title: 'Yoga', scheduled_at: '2026-11-20T09:30:00Z', guest_email: 'g@x.com' });
  supportActions.runAction.mockReset().mockResolvedValue({ ok: true, message: 'Sent — your invoice is on its way to g@x.com.' });
  supportActions.cancelLinkInfo.mockReset().mockResolvedValue({ ok: true, label: 'Yoga on 20 Nov', email: 'g@x.com', tierText: 'a 50% refund of the service price' });
});

describe('botTools — specs are scoped to the caller', () => {
  test('host sees the 5 read tools + 4 write tools', () => {
    const names = bt.toolSpecsFor(hostCtx).map((t) => t.name).sort();
    expect(names).toEqual([
      'get_booking_status', 'get_listing_status', 'get_payout_status', 'get_plan_status', 'get_refund_status',
      'resend_calendar', 'resend_confirmation', 'resend_invoice', 'send_cancel_link',
    ].sort());
  });
  test('guest sees only non-host reads + the writes (writes act on own booking)', () => {
    const names = bt.toolSpecsFor(guestCtx).map((t) => t.name).sort();
    expect(names).toEqual(['get_booking_status', 'get_refund_status', 'resend_calendar', 'resend_confirmation', 'resend_invoice', 'send_cancel_link'].sort());
  });
  test('no ctx never exposes a host-only read tool', () => {
    expect(bt.toolSpecsFor(null).map((t) => t.name)).not.toContain('get_payout_status');
  });
  test('isWriteTool flags only the resend tools', () => {
    expect(bt.isWriteTool('resend_invoice')).toBe(true);
    expect(bt.isWriteTool('get_booking_status')).toBe(false);
  });
});

describe('botTools — read executor is safe', () => {
  test('booking status reads the host booking', async () => {
    expect(await bt.runTool('get_booking_status', hostCtx)).toMatch(/BK1/);
  });
  test('a host-only tool called for a guest returns NONE', async () => {
    expect(await bt.runTool('get_payout_status', guestCtx)).toBe(bt.NONE);
  });
  test('unknown tool returns NONE and never throws', async () => {
    expect(await bt.runTool('definitely_not_a_tool', hostCtx)).toBe(bt.NONE);
  });
  test('no matching record returns NONE', async () => {
    expect(await bt.runTool('get_refund_status', guestCtx)).toBe(bt.NONE);
  });
});

describe('botTools — write executor is gated', () => {
  test('confirmed=false previews and sends NOTHING', async () => {
    const out = await bt.runTool('resend_invoice', hostCtx, identity, { confirmed: false });
    expect(out).toMatch(/PREVIEW/);
    expect(out).toMatch(/g@x\.com/);
    expect(supportActions.runAction).not.toHaveBeenCalled();
  });
  test('confirmed=true performs the action with the server-resolved identity', async () => {
    const out = await bt.runTool('resend_invoice', hostCtx, identity, { confirmed: true });
    expect(supportActions.runAction).toHaveBeenCalledWith('resend_invoice', identity);
    expect(out).toMatch(/on its way/);
  });
  test('a write with no identity refuses and never calls the action', async () => {
    expect(await bt.runTool('resend_invoice', hostCtx, null, { confirmed: true })).toBe(bt.NO_IDENTITY);
    expect(supportActions.runAction).not.toHaveBeenCalled();
  });
  test('missing input is treated as not-confirmed (preview, no send)', async () => {
    await bt.runTool('resend_calendar', hostCtx, identity, null);
    expect(supportActions.runAction).not.toHaveBeenCalled();
  });
});

describe('botTools — send_cancel_link (safe split: bot never cancels/refunds)', () => {
  test('preview discloses the refund tier and sends nothing', async () => {
    const out = await bt.runTool('send_cancel_link', hostCtx, identity, { confirmed: false });
    expect(out).toMatch(/50% refund/);
    expect(out).toMatch(/does NOT cancel/i);
    expect(supportActions.runAction).not.toHaveBeenCalled();
    expect(supportActions.cancelLinkInfo).toHaveBeenCalled();
  });
  test('preview surfaces a not-cancellable reason', async () => {
    supportActions.cancelLinkInfo.mockResolvedValueOnce({ ok: false, message: 'That booking is already completed.' });
    expect(await bt.runTool('send_cancel_link', hostCtx, identity, { confirmed: false })).toBe('That booking is already completed.');
    expect(supportActions.runAction).not.toHaveBeenCalled();
  });
  test('confirmed=true emails the secure link (no cancel performed by the bot)', async () => {
    supportActions.runAction.mockResolvedValueOnce({ ok: true, message: "Done — I've emailed your secure cancel link to g@x.com." });
    const out = await bt.runTool('send_cancel_link', hostCtx, identity, { confirmed: true });
    expect(supportActions.runAction).toHaveBeenCalledWith('send_cancel_link', identity);
    expect(out).toMatch(/secure cancel link/);
  });
  test('no identity refuses', async () => {
    expect(await bt.runTool('send_cancel_link', hostCtx, null, { confirmed: true })).toBe(bt.NO_IDENTITY);
    expect(supportActions.runAction).not.toHaveBeenCalled();
  });
});

describe('runToolLoop — reads', () => {
  test('calls the tool, feeds the result back, returns the composed answer', async () => {
    client.__create
      .mockResolvedValueOnce(toolUse('get_booking_status'))
      .mockResolvedValueOnce(textReply('Your booking BK1 (Yoga) is confirmed and paid.'));
    const out = await runToolLoop('is my appointment confirmed?', hostCtx, identity, null);
    expect(out).toMatchObject({ answer: 'Your booking BK1 (Yoga) is confirmed and paid.', didWrite: false });
    expect(client.__create).toHaveBeenCalledTimes(2);
    const secondMsgs = client.__create.mock.calls[1][0].messages;
    const toolResult = secondMsgs[secondMsgs.length - 1].content[0];
    expect(toolResult).toMatchObject({ type: 'tool_result', tool_use_id: 't1' });
    expect(toolResult.content).toMatch(/BK1/);
  });
  test('a direct answer with no tool call needs only one model call', async () => {
    client.__create.mockResolvedValueOnce(textReply('Happy to help — what would you like to check?'));
    const out = await runToolLoop('hey there', hostCtx, identity, null);
    expect(out).toMatchObject({ answer: 'Happy to help — what would you like to check?', didWrite: false });
    expect(client.__create).toHaveBeenCalledTimes(1);
  });
});

describe('runToolLoop — writes behind the confirm gate', () => {
  test('first ask → preview only, nothing sent, didWrite false', async () => {
    client.__create
      .mockResolvedValueOnce(toolUse('resend_invoice', { confirmed: false }))
      .mockResolvedValueOnce(textReply('I can resend your invoice to g@x.com — want me to?'));
    const out = await runToolLoop('resend my invoice', hostCtx, identity, null);
    expect(out.didWrite).toBe(false);
    expect(supportActions.runAction).not.toHaveBeenCalled();
    expect(out.answer).toMatch(/want me to/i);
  });
  test('after the user confirms → the write runs, didWrite true', async () => {
    client.__create
      .mockResolvedValueOnce(toolUse('resend_invoice', { confirmed: true }))
      .mockResolvedValueOnce(textReply('Done — sent to g@x.com.'));
    const history = [
      { role: 'user', content: 'resend my invoice' },
      { role: 'assistant', content: 'I can resend your invoice to g@x.com — want me to?' },
    ];
    const out = await runToolLoop('yes please', hostCtx, identity, history);
    expect(supportActions.runAction).toHaveBeenCalledWith('resend_invoice', identity);
    expect(out.didWrite).toBe(true);
    expect(out.answer).toMatch(/Done/);
  });
});

describe('runToolLoop — guards', () => {
  test('over budget → null (caller falls back to the regex path)', async () => {
    botBudget.tryConsume.mockResolvedValue({ allowed: false, reason: 'cap' });
    expect(await runToolLoop('where is my booking?', hostCtx, identity, null)).toBeNull();
    expect(client.__create).not.toHaveBeenCalled();
  });
  test('empty model text → null', async () => {
    client.__create.mockResolvedValueOnce(textReply('   '));
    expect(await runToolLoop('where is my booking?', hostCtx, identity, null)).toBeNull();
  });
  test('a model error → null, never throws', async () => {
    client.__create.mockRejectedValueOnce(new Error('boom'));
    expect(await runToolLoop('where is my booking?', hostCtx, identity, null)).toBeNull();
  });
});

// Live 2026-12-23: with no help articles in front of her, she told a host that a Pro refund
// "depends on when you're within your billing cycle". Nothing we publish says that.
describe('signed-in chat reads the help articles', () => {
  const article = { id: 'k1', source_file: 'docs/help/deleting-your-account.md', heading: 'Deleting your account', content: 'Email team@ from the address on your account.', rank: 0.9 };
  const toolResult = (i) => client.__create.mock.calls[i][0].messages.at(-1).content[0].content;

  test('she can look things up, and answers with the article in front of her', async () => {
    mockRpc.mockResolvedValue({ data: [article], error: null });
    client.__create
      .mockResolvedValueOnce(toolUse('search_help', { query: 'What happens to current bookings when I delete my account?' }))
      .mockResolvedValueOnce(textReply('Cancel them first, then email the team.'));
    expect(await runToolLoop('and what will happen to current ones', hostCtx, identity, null)).toMatchObject({ answer: 'Cancel them first, then email the team.', didWrite: false });
    expect(client.__create.mock.calls[0][0].tools.map((t) => t.name)).toContain('search_help');
    expect(mockRpc).toHaveBeenCalledWith('search_kb_chunks', expect.objectContaining({ query_text: 'What happens to current bookings when I delete my account?' }));
    expect(toolResult(1)).toContain('Email team@ from the address on your account.');
  });

  test('she may look twice before answering, and never a third time', async () => {
    client.__create
      .mockResolvedValueOnce(toolUse('get_booking_status'))
      .mockResolvedValueOnce(toolUse('send_cancel_link', { confirmed: false }, 't2'))
      .mockResolvedValueOnce(textReply('I can email a secure cancel link to g@x.com. Shall I?'));
    expect(await runToolLoop('I want to cancel my booking', hostCtx, identity, null)).toMatchObject({ answer: 'I can email a secure cancel link to g@x.com. Shall I?', didWrite: false });
    expect(client.__create).toHaveBeenCalledTimes(3);
    expect(client.__create.mock.calls[2][0].tool_choice).toEqual({ type: 'none' });
  });

  test('a preview can never be followed by the real thing in the same turn', async () => {
    client.__create
      .mockResolvedValueOnce(toolUse('resend_invoice', { confirmed: false }))
      .mockResolvedValueOnce(toolUse('resend_invoice', { confirmed: true }, 't2'))
      .mockResolvedValueOnce(textReply('Shall I send it to g@x.com?'));
    expect(await runToolLoop('resend my invoice', hostCtx, identity, null)).toMatchObject({ didWrite: false });
    expect(supportActions.runAction).not.toHaveBeenCalled();
  });

  test('a failed or empty search says so, instead of leaving her to guess', async () => {
    mockRpc.mockRejectedValueOnce(new Error('db down'));
    client.__create.mockResolvedValueOnce(toolUse('search_help', { query: 'x' })).mockResolvedValueOnce(textReply('[[ESCALATE]]'));
    const quiet = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(await runToolLoop('how do I use Audience?', hostCtx, identity, null)).toEqual({ escalate: true, didWrite: false });
    quiet.mockRestore();
    expect(toolResult(1)).toMatch(/No article found/);
  });

  test('her words and our notes stay apart; KYC and payout status are not offered as reasons', async () => {
    client.__create.mockResolvedValueOnce(textReply('You are on Pro.'));
    await runToolLoop('what plan am I on?', { ...hostCtx, host: { kyc: { status: 'pending' }, listingActive: true, payoutLinked: false } }, identity, null);
    const call = client.__create.mock.calls[0][0];
    expect(call.messages.at(-1).content).toBe('what plan am I on?');
    expect(call.system).toMatch(/Account context[\s\S]*Plan: premium/);
    expect(call.system).not.toMatch(/KYC: pending|Payout linked/);
  });

  // Live: "Let me get this to a human on our support team." was said and nobody was told.
  test('when she says a person will take it, a person is told', async () => {
    client.__create.mockResolvedValueOnce(textReply("I can't see why from here. Let me pull in a teammate to look at your dashboard."));
    const out = await askBot({ question: 'the demand page is blank', context: hostCtx, identity });
    expect(out).toMatchObject({ escalate: true, answer: "I can't see why from here. Let me pull in a teammate to look at your dashboard." });
  });
  test('offering a person is not a handoff', async () => {
    client.__create.mockResolvedValueOnce(textReply('No refund on record. Want me to pull in a teammate?'));
    expect(await askBot({ question: 'where is my refund', context: hostCtx, identity })).toMatchObject({ escalate: false, source: 'tool' });
  });

  test('neither articles nor tools cover it → a person, not a guess', async () => {
    client.__create.mockResolvedValueOnce(textReply('[[ESCALATE]]'));
    const out = await askBot({ question: "why can't I open audience and demand on my plan?", context: hostCtx, identity });
    expect(out).toMatchObject({ escalate: true, source: 'escalation' });
    expect(out.answer).not.toMatch(/ESCALATE/);
    expect(client.__create).toHaveBeenCalledTimes(1);
  });

  test('asking for their own money back goes to a person without the model', async () => {
    const out = await askBot({ question: 'I need a refund on my subscription i bought one month back', context: hostCtx, identity });
    expect(out).toMatchObject({ escalate: true });
    expect(client.__create).not.toHaveBeenCalled();
  });

  test('refund status and the cancel link still use the account tools', async () => {
    client.__create.mockResolvedValue(textReply('Your refund is on its way.'));
    expect(await askBot({ question: 'where is my refund', context: hostCtx, identity })).toMatchObject({ escalate: false, source: 'tool' });
    expect(await askBot({ question: 'just cancel it and refund my money', context: hostCtx, identity })).toMatchObject({ escalate: false, source: 'tool' });
  });
});
