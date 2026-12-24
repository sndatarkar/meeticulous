'use strict';
// tithi.js — release-note publisher. AI is mocked OFF so the deterministic (fallback)
// path runs: no model stubbing, every assertion stable.

// AI defaults OFF (deterministic fallback path) so the existing suite is untouched; a
// test opts the model IN by setting mockAiConfigured and the text it should return.
let mockAiConfigured = false;
let mockAiResponse = '';
let mockAiCalls = 0;
process.env.AI_EXTRAS_ENABLED = 'true'; // these features are off by default (lib/aiExtras.js)
jest.mock('../../../services/ai/anthropicClient', () => ({
  isConfigured: () => mockAiConfigured,
  getClient: () => ({ messages: { create: async () => { mockAiCalls += 1; return { content: [{ type: 'text', text: mockAiResponse }] }; } } }),
  MODELS: { generate: 'haiku', listing: 'sonnet' },
}));
jest.mock('../../../lib/botBudget', () => ({ tryConsume: async () => ({ allowed: true }) }));
jest.mock('../../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn() }));
jest.mock('../../../services/community/store', () => ({
  getPostBySlug: jest.fn(),
  getSpaceByKey: jest.fn(),
  insertPost: jest.fn(),
  refreshIndexable: jest.fn(),
  getProfile: jest.fn(),
  countCommentsByAuthorOnPost: jest.fn(),
  countReplies: jest.fn(),
  countRepliesByAuthor: jest.fn(),
  insertComment: jest.fn(),
  getPost: jest.fn(),
  listCommentsBefore: jest.fn(),
  listHeldNotes: jest.fn(),
  updatePost: jest.fn(),
  addReaction: jest.fn(),
}));
const mockSeen = { about: 'First name: Asha.', images: [], recent: [] };
jest.mock('../../../services/community/tithiContext', () => ({ postContext: jest.fn(async () => mockSeen) }));
jest.mock('../../../services/botService', () => ({
  askBot: jest.fn(), answerWithoutAi: jest.fn(),
  redactPii: (s) => String(s ?? '').replace(/\b[6-9]\d{9}\b/g, '[phone]'),
}));
jest.mock('../../../services/community/replyGate', () => ({ decide: jest.fn(), classify: jest.fn(), asksSomething: jest.fn(() => true), appendCta: jest.fn((a) => a) }));
jest.mock('../../../services/bot/escalationService', () => ({ recordAndNotify: jest.fn() }));
jest.mock('../../../services/bot/freeTalk', () => ({ isOn: jest.fn(async () => false) }));
jest.mock('../../../lib/talkLimit', () => ({ take: jest.fn(async () => ({ allowed: true })) }));
jest.mock('../../../services/community/notify', () => ({ onMentions: jest.fn(), onComment: jest.fn() }));

const { isFeatureEnabled } = require('../../../services/featureFlags');
const botService = require('../../../services/botService');
const escalationService = require('../../../services/bot/escalationService');
const notify = require('../../../services/community/notify');
const store = require('../../../services/community/store');
const tithi = require('../../../services/community/tithi');
const replyGate = require('../../../services/community/replyGate');
const freeTalk = require('../../../services/bot/freeTalk');
const talkLimit = require('../../../lib/talkLimit');

const PR = { number: 412, title: 'feat: faster booking confirmations', body: 'Cuts confirm time from 8s to 2s.' };
// Same PR but the author left a Community brief — the deterministic (AI-off) path then
// has safe copy to post, so the store-reaching tests below don't trip the needsReview gate.
const PR_B = { ...PR, body: `${PR.body}\n\nCommunity: Confirmations are near-instant now.` };

beforeEach(() => {
  jest.clearAllMocks();
  process.env.COMMUNITY_TITHI_USER_ID = 'tithi-uuid';
  isFeatureEnabled.mockResolvedValue(true);
  mockAiConfigured = false;
  mockAiResponse = '';
  mockAiCalls = 0;
  tithi._resetNoteMemory();
});

// The poll re-offers every PR merged in the last 24h on each 5-minute tick. On 2026-12-16
// that was ~1,300 Sonnet calls for ~10 posts, and it emptied the Anthropic credits.
describe('the 5-minute poll does not pay twice for the same PR', () => {
  beforeEach(() => {
    mockAiConfigured = true;
    store.getPostBySlug.mockResolvedValue(null);
    store.getSpaceByKey.mockResolvedValue({ id: 'space-1' });
    store.insertPost.mockResolvedValue({ id: 'post-1' });
  });
  afterEach(() => { jest.restoreAllMocks(); });

  test('already posted -> duplicate with no model call', async () => {
    mockAiResponse = 'Headline\n\nBody.';
    store.getPostBySlug.mockResolvedValue({ id: 'existing' });
    expect(await tithi.publishReleaseNote({ pr: PR, release: '2026-11' })).toEqual({ skipped: 'duplicate' });
    expect(mockAiCalls).toBe(0);
  });

  test('judged not live -> asked once, then remembered', async () => {
    mockAiResponse = '[[SKIP]]';
    for (let i = 0; i < 3; i += 1) {
      expect(await tithi.publishReleaseNote({ pr: PR, release: '2026-11' })).toEqual({ skipped: 'not_live' });
    }
    expect(mockAiCalls).toBe(1);
  });

  test('editing the PR (e.g. adding a Community line) asks again', async () => {
    mockAiResponse = '[[SKIP]]';
    await tithi.publishReleaseNote({ pr: PR, release: '2026-11' });
    const res = await tithi.publishReleaseNote({ pr: PR_B, release: '2026-11' });
    expect(res.held).toBe(true);
    expect(mockAiCalls).toBe(2);
  });

  test('a failed write waits an hour before it is retried', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const t0 = Date.now();
    const clock = jest.spyOn(Date, 'now').mockReturnValue(t0);
    mockAiResponse = ''; // empty reply -> no safe copy
    expect((await tithi.publishReleaseNote({ pr: PR, release: '2026-11' })).needsReview).toBe(true);
    expect(await tithi.publishReleaseNote({ pr: PR, release: '2026-11' })).toEqual({ skipped: 'retry_later' });
    expect(mockAiCalls).toBe(1);

    clock.mockReturnValue(t0 + 60 * 60 * 1000 + 1);
    mockAiResponse = 'Headline\n\nBody.';
    expect((await tithi.publishReleaseNote({ pr: PR, release: '2026-11' })).held).toBe(true);
    expect(mockAiCalls).toBe(2);
  });
});

describe('[[SKIP]] — model declines a not-live change instead of posting the hedge', () => {
  test('model returns [[SKIP]] (no brief) -> skipped not_live, nothing written', async () => {
    mockAiConfigured = true;
    mockAiResponse = '[[SKIP]]';
    store.getPostBySlug.mockResolvedValue(null);
    const res = await tithi.publishReleaseNote({ pr: PR, release: '2026-11' });
    expect(res).toEqual({ skipped: 'not_live' });
    expect(store.insertPost).not.toHaveBeenCalled();
  });

  test('[[SKIP]] never leaks into a published post', async () => {
    mockAiConfigured = true;
    mockAiResponse = 'Something shipped\n\n[[SKIP]] actually not sure';
    store.getPostBySlug.mockResolvedValue(null);
    const res = await tithi.publishReleaseNote({ pr: PR, release: '2026-11' });
    expect(res).toEqual({ skipped: 'not_live' });
    expect(store.insertPost).not.toHaveBeenCalled();
  });

  test('an explicit author brief overrides [[SKIP]] — their copy is posted', async () => {
    mockAiConfigured = true;
    mockAiResponse = '[[SKIP]]';
    store.getPostBySlug.mockResolvedValue(null);
    store.getSpaceByKey.mockResolvedValue({ id: 'space-1' });
    store.insertPost.mockResolvedValue({ id: 'post-1' });
    const res = await tithi.publishReleaseNote({ pr: PR_B, release: '2026-11' });
    expect(res.held).toBe(true);
    expect(store.insertPost).toHaveBeenCalled();
  });

  test('writeReleaseNote returns the MODEL_SKIP sentinel for a not-live PR with no brief', async () => {
    mockAiConfigured = true;
    mockAiResponse = '[[SKIP]]';
    const note = await tithi.writeReleaseNote(PR, 'feature', 'November', null);
    expect(note).toBe(tithi.MODEL_SKIP);
  });
});

describe('writeReleaseNote logs why it wrote nothing', () => {
  test('no API key -> null plus a no_api_key log line', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const note = await tithi.writeReleaseNote(PR, 'feature', 'December', null);
    expect(note).toBeNull();
    expect(warn).toHaveBeenCalledWith('[tithi] release note not written', expect.objectContaining({ pr: 412, reason: 'no_api_key' }));
    warn.mockRestore();
  });

  test('empty model reply -> null plus an empty_reply log line', async () => {
    mockAiConfigured = true;
    mockAiResponse = '';
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const note = await tithi.writeReleaseNote(PR, 'feature', 'December', null);
    expect(note).toBeNull();
    expect(warn).toHaveBeenCalledWith('[tithi] release note not written', expect.objectContaining({ reason: 'empty_reply' }));
    warn.mockRestore();
  });
});

describe('pure helpers', () => {
  test('kindFromPrefix maps conventional prefixes', () => {
    expect(tithi.kindFromPrefix('feat: x')).toBe('feature');
    expect(tithi.kindFromPrefix('fix(bot): y')).toBe('fix');
    expect(tithi.kindFromPrefix('chore: deps')).toBe('upgrade');
    expect(tithi.kindFromPrefix('random title')).toBeNull();
  });

  test('releaseLabel resolves the month', () => {
    expect(tithi.releaseLabel('release/2026-11')).toBe('November');
    expect(tithi.releaseLabel('2026-01')).toBe('January');
    expect(tithi.releaseLabel('garbage')).toBe('next');
  });

  test('cleanTitle strips the commit prefix', () => {
    expect(tithi.cleanTitle('feat(booking)!: faster confirmations')).toBe('faster confirmations');
  });

  test('prSlug is deterministic and PR-suffixed (the dedup key)', () => {
    expect(tithi.prSlug(PR, 'feature')).toBe('faster-booking-confirmations-pr-412');
    expect(tithi.prSlug(PR, 'feature')).toBe(tithi.prSlug(PR, 'feature'));
  });

  test('cleanTitle strips a test(scope) prefix (the #211 leak)', () => {
    expect(tithi.cleanTitle('test(dashboard): fold revamped pages')).toBe('fold revamped pages');
  });

  test('truncateWords cuts on a word boundary, never mid-word', () => {
    const s = 'release notes plus first-responder replies for members';
    expect(tithi.truncateWords(s, 30)).not.toMatch(/responde$/);
    expect(s.startsWith(tithi.truncateWords(s, 30))).toBe(true);
    expect(tithi.truncateWords(s, 30).endsWith(' ')).toBe(false);
  });

  test('parseCommunityBlock pulls the author brief; empty/absent -> null', () => {
    expect(tithi.parseCommunityBlock('body\n\nCommunity: Payouts are faster now.')).toBe('Payouts are faster now.');
    expect(tithi.parseCommunityBlock('no block here')).toBeNull();
    expect(tithi.parseCommunityBlock('Community:   ')).toBeNull();
    // last occurrence wins (author may use the word while explaining above)
    expect(tithi.parseCommunityBlock('Community: draft one\n\nCommunity: final line')).toBe('final line');
  });

  // Live on 2026-12-24: "Hosts can now pick a style for their member passes and a".
  test.each([
    ['Hosts can now pick a style for their member passes and a colour for each tier, right up until the first member joins.',
      'Hosts can now pick a style for their member passes and a colour for each tier'],
    ["Your memberships now live in folders as member passes, so you can see what you've joined, when it renews and what to do next in one place.",
      "Your memberships now live in folders as member passes, so you can see what you've joined"],
    ['Tithi now reads your whole post before she answers, title and all. She can explain refunds.',
      'Tithi now reads your whole post before she answers, title and all'],
    ['When you reschedule, the slot is checked before the fee is charged so you never pay for a time that has already gone',
      'When you reschedule, the slot is checked before the fee is charged so you never pay for…'],
  ])('a long first line becomes a whole headline: %s', (line, want) => {
    expect(tithi.briefNote(line).headline).toBe(want);
    expect(want.length).toBeLessThanOrEqual(90);
  });

  test('briefNote posts the author copy as-is', () => {
    const { headline, body } = tithi.briefNote('Confirmations are near-instant now.');
    expect(body).toBe('Confirmations are near-instant now.');
    expect(headline).toBe('Confirmations are near-instant now.');
  });

  test('announceDecision gates by prefix, and a brief always opts in', () => {
    expect(tithi.announceDecision({ title: 'feat: x', body: '' }).announce).toBe(true);
    expect(tithi.announceDecision({ title: 'docs: x', body: '' })).toEqual({ announce: false, reason: 'not_announce' });
    expect(tithi.announceDecision({ title: 'test(ui): x', body: '' })).toEqual({ announce: false, reason: 'not_announce' });
    expect(tithi.announceDecision({ title: 'random title', body: '' })).toEqual({ announce: false, reason: 'not_announce' });
    expect(tithi.announceDecision({ title: 'chore: x', body: 'Community: this matters' })).toEqual({ announce: true, brief: 'this matters' });
    expect(tithi.announceDecision({ title: 'feat: x', body: 'Community: SKIP' })).toEqual({ announce: false, reason: 'author_skip' });
  });
});

describe('classifyPr (AI off)', () => {
  test('uses the prefix with no model call', async () => {
    expect(await tithi.classifyPr(PR)).toBe('feature');
  });
  test('defaults to upgrade when there is no prefix and no AI', async () => {
    expect(await tithi.classifyPr({ title: 'tidy up', body: '' })).toBe('upgrade');
  });
});

describe('voice guardrails survive the humour layer', () => {
  // Founder decision 2026-12-23: honest about being AI. She does not bring it up, and never denies it.
  test('VOICE is honest about being AI and forbids fabrication', () => {
    expect(tithi.VOICE).not.toMatch(/unmistakably human|never say or imply you are an ai|brush it off/i);
    expect(tithi.VOICE).toMatch(/never claim to be human/i);
    expect(tithi.VOICE).toMatch(/never invent/i);
    // one person everywhere, and no famous name in her instructions (docs/tithi-voice.md says why)
    expect(tithi.VOICE).toContain(require('../../../services/community/tithiVoice').STYLE);
    expect(tithi.VOICE).not.toMatch(/trevor|shakespeare|deshpande|zakir|kapil|vivekananda|kalam|vajpayee|srivastav|murty/i);
    expect(tithi.VOICE).toMatch(/community manager/i);
  });
});

describe('publishReleaseNote gating', () => {
  test('flag off -> skipped, nothing written', async () => {
    isFeatureEnabled.mockResolvedValue(false);
    expect(await tithi.publishReleaseNote({ pr: PR, release: '2026-11' })).toEqual({ skipped: 'flag_off' });
    expect(store.insertPost).not.toHaveBeenCalled();
  });

  test('no identity -> skipped', async () => {
    delete process.env.COMMUNITY_TITHI_USER_ID;
    expect(await tithi.publishReleaseNote({ pr: PR, release: '2026-11' })).toEqual({ skipped: 'no_identity' });
  });

  test('already posted (slug exists) -> duplicate, no insert', async () => {
    store.getPostBySlug.mockResolvedValue({ id: 'existing' });
    expect(await tithi.publishReleaseNote({ pr: PR_B, release: '2026-11' })).toEqual({ skipped: 'duplicate' });
    expect(store.insertPost).not.toHaveBeenCalled();
  });

  test('approveFirst -> draft, never touches the DB', async () => {
    const res = await tithi.publishReleaseNote({ pr: PR_B, release: '2026-11', approveFirst: true });
    expect(res.draft).toBe(true);
    expect(res.kind).toBe('feature');
    expect(store.getPostBySlug).not.toHaveBeenCalled();
    expect(store.insertPost).not.toHaveBeenCalled();
  });

  test('tables missing -> skipped unavailable, not thrown', async () => {
    store.getPostBySlug.mockResolvedValue(null);
    const err = new Error('relation does not exist'); err.code = 'COMMUNITY_UNAVAILABLE';
    store.getSpaceByKey.mockRejectedValue(err);
    expect(await tithi.publishReleaseNote({ pr: PR_B, release: '2026-11' })).toEqual({ skipped: 'unavailable' });
  });

  // ── The gate: the whole point of this change ──────────────────────────────
  test('non-announce prefix with no brief -> skipped, nothing written (the #195/#217 garbage)', async () => {
    const docsPr = { number: 195, title: 'docs: email journey map', body: 'internal notes' };
    expect(await tithi.publishReleaseNote({ pr: docsPr, release: '2026-11' })).toEqual({ skipped: 'not_announce' });
    expect(store.getPostBySlug).not.toHaveBeenCalled();
    expect(store.insertPost).not.toHaveBeenCalled();
  });

  test('Community: SKIP -> author_skip, nothing written', async () => {
    const pr = { number: 1, title: 'feat: thing', body: 'Community: SKIP' };
    expect(await tithi.publishReleaseNote({ pr, release: '2026-11' })).toEqual({ skipped: 'author_skip' });
    expect(store.insertPost).not.toHaveBeenCalled();
  });

  test('announce-worthy but no brief + no model -> needsReview, NEVER a raw-title post', async () => {
    store.getPostBySlug.mockResolvedValue(null);
    store.getSpaceByKey.mockResolvedValue({ id: 'updates-space-id' });
    // PR (feat, no Community line); AI is mocked off -> no safe copy.
    const res = await tithi.publishReleaseNote({ pr: PR, release: '2026-11' });
    expect(res).toEqual({ needsReview: true, kind: 'feature', pr: { number: 412, title: PR.title } });
    expect(store.insertPost).not.toHaveBeenCalled();
  });

  test('a chore with a Community brief DOES post (author opt-in)', async () => {
    store.getPostBySlug.mockResolvedValue(null);
    store.getSpaceByKey.mockResolvedValue({ id: 'updates-space-id', key: 'updates' });
    store.insertPost.mockResolvedValue({ id: 'chore-post' });
    const pr = { number: 50, title: 'chore: bump deps', body: 'Community: Everything is a little snappier today.' };
    const res = await tithi.publishReleaseNote({ pr, release: '2026-11' });
    expect(res.held).toBe(true);
    const [row] = store.insertPost.mock.calls[0];
    expect(row.body).toBe('Everything is a little snappier today.');
  });
});

describe('replyToPost (first responder, legacy: gate explicitly off)', () => {
  const POST = { id: 'post-1', author_id: 'member-1', body: 'how do payouts work?', slug: 'p-slug', status: 'visible' };

  afterEach(() => { delete process.env.COMMUNITY_REPLY_GATE_ENABLED; });
  beforeEach(() => {
    process.env.COMMUNITY_REPLY_GATE_ENABLED = 'false';
    store.countCommentsByAuthorOnPost.mockResolvedValue(0);
    store.getProfile.mockResolvedValue({ id: 'member-1', is_host: true, name: 'Asha' });
    store.insertComment.mockResolvedValue({ id: 'comment-1' });
    botService.askBot.mockResolvedValue({ answer: 'Payouts clear in 24-48h.', escalate: false });
  });

  test('flag off -> skipped, no model call', async () => {
    isFeatureEnabled.mockResolvedValue(false);
    expect(await tithi.replyToPost({ post: POST })).toEqual({ skipped: 'flag_off' });
    expect(botService.askBot).not.toHaveBeenCalled();
  });

  test('never replies to herself', async () => {
    expect(await tithi.replyToPost({ post: { ...POST, author_id: 'tithi-uuid' } })).toEqual({ skipped: 'self' });
  });

  test('one reply per post (dedup)', async () => {
    store.countCommentsByAuthorOnPost.mockResolvedValue(1);
    expect(await tithi.replyToPost({ post: POST })).toEqual({ skipped: 'already_replied' });
    expect(store.insertComment).not.toHaveBeenCalled();
  });

  test('grounded answer is posted as a Tithi comment with the author audience, no tag', async () => {
    const res = await tithi.replyToPost({ post: POST });
    expect(res).toEqual({ replied: true, commentId: 'comment-1', escalated: false, tagged: false });
    expect(botService.askBot).toHaveBeenCalledWith({ question: POST.body, audience: 'host', channel: 'community' });
    expect(store.insertComment).toHaveBeenCalledWith(expect.objectContaining({
      post_id: 'post-1', author_id: 'tithi-uuid', body: 'Payouts clear in 24-48h.', status: 'visible',
    }));
    expect(escalationService.recordAndNotify).not.toHaveBeenCalled();
    expect(notify.onMentions).not.toHaveBeenCalled();
  });

  test('escalation: holding reply tags a human in-thread AND emails the team', async () => {
    botService.askBot.mockResolvedValue({ answer: "I'm getting a human on this.", escalate: true, escalateReason: 'sensitive' });
    const res = await tithi.replyToPost({ post: POST });
    expect(res).toEqual({ replied: true, commentId: 'comment-1', escalated: true, tagged: true });
    // the reply body carries the @mention so it's visible in-thread
    expect(store.insertComment).toHaveBeenCalledWith(expect.objectContaining({ body: expect.stringContaining('@team') }));
    expect(escalationService.recordAndNotify).toHaveBeenCalledTimes(1);
    // and the human is pinged via the community mention path
    expect(notify.onMentions).toHaveBeenCalledWith(expect.objectContaining({ usernames: ['team'], actorId: 'tithi-uuid' }));
  });

  test('a removed post is not answered', async () => {
    expect(await tithi.replyToPost({ post: { ...POST, status: 'removed' } })).toEqual({ skipped: 'not_visible' });
  });
});

describe('replyToPost — relevance gate (COMMUNITY_REPLY_GATE_ENABLED)', () => {
  const POST = { id: 'p2', author_id: 'member-9', body: 'can you do recurring bookings like Calendly?', slug: 's', status: 'visible', comment_count: 0 };

  beforeEach(() => {
    process.env.COMMUNITY_REPLY_GATE_ENABLED = 'true';
    store.countCommentsByAuthorOnPost.mockResolvedValue(0);
    store.getProfile.mockResolvedValue({ id: 'member-9', is_host: true });
    store.insertComment.mockResolvedValue({ id: 'c9' });
    botService.askBot.mockResolvedValue({ answer: 'Not yet — single bookings only for now.', escalate: false });
    replyGate.appendCta.mockImplementation((a) => a);
  });
  afterEach(() => { delete process.env.COMMUNITY_REPLY_GATE_ENABLED; });

  test('gate says skip → stays silent, no model answer, no comment', async () => {
    replyGate.decide.mockResolvedValue({ act: false, route: 'not_for_us', reason: 'not_a_question' });
    expect(await tithi.replyToPost({ post: POST })).toEqual({ skipped: 'gate', reason: 'not_a_question' });
    expect(botService.askBot).not.toHaveBeenCalled();
    expect(store.insertComment).not.toHaveBeenCalled();
  });

  test('a member already answered → silent, gate not even consulted', async () => {
    replyGate.decide.mockResolvedValue({ act: true, route: 'support' });
    expect(await tithi.replyToPost({ post: { ...POST, comment_count: 1 } })).toEqual({ skipped: 'human_answered' });
    expect(replyGate.decide).not.toHaveBeenCalled();
    expect(botService.askBot).not.toHaveBeenCalled();
  });

  test('comparison intent → grounded answer gets ONE pitch CTA', async () => {
    replyGate.decide.mockResolvedValue({ act: true, route: 'comparison' });
    replyGate.appendCta.mockImplementation((a) => `${a}\n\n[See plans & pricing](/pricing)`);
    const res = await tithi.replyToPost({ post: POST });
    expect(res.replied).toBe(true);
    expect(replyGate.appendCta).toHaveBeenCalledWith('Not yet — single bookings only for now.', 'comparison');
    expect(store.insertComment).toHaveBeenCalledWith(expect.objectContaining({ body: expect.stringContaining('/pricing') }));
  });

  test("can't ground it → honest community handoff + human tag, escalates", async () => {
    replyGate.decide.mockResolvedValue({ act: true, route: 'feature' });
    botService.askBot.mockResolvedValue({ answer: '', escalate: true, escalateReason: 'no_match' });
    const res = await tithi.replyToPost({ post: POST });
    expect(res).toEqual({ replied: true, commentId: 'c9', escalated: true, tagged: true });
    const [row] = store.insertComment.mock.calls[0];
    expect(row.body).toMatch(/pulling in the team/i);
    expect(row.body).toContain('@team');
    expect(escalationService.recordAndNotify).toHaveBeenCalledTimes(1);
  });
});

describe('replyToPost — gate is ON by default (the CHAT-000000 flood)', () => {
  // A plain community intro, the kind that was landing in the human support queue.
  const INTRO = { id: 'p-intro', author_id: 'member-5', body: 'Hello everyone! Every day is a new opportunity to learn something new.', slug: 'hello-abc', status: 'visible', comment_count: 0 };

  beforeEach(() => {
    delete process.env.COMMUNITY_REPLY_GATE_ENABLED; // unset, as on Render today
    store.countCommentsByAuthorOnPost.mockResolvedValue(0);
    store.getProfile.mockResolvedValue({ id: 'member-5', is_host: true });
    store.insertComment.mockResolvedValue({ id: 'c-x' });
    botService.askBot.mockResolvedValue({ answer: '', escalate: true, escalateReason: 'no_match' });
  });
  afterEach(() => { delete process.env.COMMUNITY_REPLY_GATE_ENABLED; });

  test('flag unset -> gate runs; a non-question post stays silent and is NOT handed to support', async () => {
    replyGate.decide.mockResolvedValue({ act: false, route: 'not_for_us', reason: 'not_for_us' });
    expect(await tithi.replyToPost({ post: INTRO })).toEqual({ skipped: 'gate', reason: 'not_for_us' });
    expect(replyGate.decide).toHaveBeenCalledWith({ body: INTRO.body, social: true });
    expect(botService.askBot).not.toHaveBeenCalled();
    expect(store.insertComment).not.toHaveBeenCalled();
    expect(escalationService.recordAndNotify).not.toHaveBeenCalled();
  });

  test('flag explicitly "false" -> legacy path (the documented off switch still works)', async () => {
    process.env.COMMUNITY_REPLY_GATE_ENABLED = 'false';
    const res = await tithi.replyToPost({ post: INTRO });
    expect(replyGate.decide).not.toHaveBeenCalled();
    expect(res).toMatchObject({ replied: true, escalated: true });
    expect(escalationService.recordAndNotify).toHaveBeenCalledTimes(1);
  });
});

describe('replyToComment (Phase 2 — questions in thread comments)', () => {
  const COMMENT = { id: 'cm1', post_id: 'post-1', parent_id: null, author_id: 'member-2', body: 'how do I enable reminders?', status: 'visible' };

  beforeEach(() => {
    process.env.COMMUNITY_REPLY_GATE_ENABLED = 'true';
    store.countRepliesByAuthor.mockResolvedValue(0);
    store.countReplies.mockResolvedValue(0);
    store.getProfile.mockResolvedValue({ id: 'member-2', is_host: false });
    store.insertComment.mockResolvedValue({ id: 'reply-1' });
    botService.askBot.mockResolvedValue({ answer: 'Reminders are on by default.', escalate: false });
    replyGate.decide.mockResolvedValue({ act: true, route: 'support' });
    replyGate.appendCta.mockImplementation((a) => a);
  });
  afterEach(() => { delete process.env.COMMUNITY_REPLY_GATE_ENABLED; });

  test('answers a top-level question, nested under it (parent_id)', async () => {
    const res = await tithi.replyToComment({ comment: COMMENT });
    expect(res).toEqual({ replied: true, commentId: 'reply-1', escalated: false, tagged: false });
    expect(botService.askBot).toHaveBeenCalledWith({ question: COMMENT.body, audience: 'guest', channel: 'community' });
    expect(store.insertComment).toHaveBeenCalledWith(expect.objectContaining({
      post_id: 'post-1', parent_id: 'cm1', author_id: 'tithi-uuid', status: 'visible',
    }));
  });

  test('never answers herself', async () => {
    expect(await tithi.replyToComment({ comment: { ...COMMENT, author_id: 'tithi-uuid' } })).toEqual({ skipped: 'self' });
  });

  test('skips a nested (non-top-level) comment', async () => {
    expect(await tithi.replyToComment({ comment: { ...COMMENT, parent_id: 'other' } })).toEqual({ skipped: 'not_top_level' });
  });

  test('one reply per comment (dedup on Tithi reply)', async () => {
    store.countRepliesByAuthor.mockResolvedValue(1);
    expect(await tithi.replyToComment({ comment: COMMENT })).toEqual({ skipped: 'already_replied' });
    expect(botService.askBot).not.toHaveBeenCalled();
  });

  test('a member already replied → silent', async () => {
    store.countReplies.mockResolvedValue(1);
    expect(await tithi.replyToComment({ comment: COMMENT })).toEqual({ skipped: 'human_answered' });
    expect(replyGate.decide).not.toHaveBeenCalled();
  });

  test('gate silences a non-question comment', async () => {
    replyGate.decide.mockResolvedValue({ act: false, route: 'not_for_us', reason: 'not_a_question' });
    expect(await tithi.replyToComment({ comment: COMMENT })).toEqual({ skipped: 'gate', reason: 'not_a_question' });
    expect(store.insertComment).not.toHaveBeenCalled();
  });

  test("can't ground → honest handoff + human tag, escalates", async () => {
    botService.askBot.mockResolvedValue({ answer: '', escalate: true, escalateReason: 'no_match' });
    const res = await tithi.replyToComment({ comment: COMMENT });
    expect(res).toMatchObject({ replied: true, escalated: true, tagged: true });
    const [row] = store.insertComment.mock.calls[0];
    expect(row.body).toMatch(/pulling in the team/i);
    expect(row.body).toContain('@team');
    expect(escalationService.recordAndNotify).toHaveBeenCalledTimes(1);
  });
});

describe('replyToMention (@tithi anywhere in a thread)', () => {
  const POST = { id: 'post-1', slug: 'hello-abc123', author_id: 'member-1', title: '', body: 'Intro post', status: 'visible' };
  // The live miss: a reply nested two deep (under a reply to Tithi's own comment).
  const NESTED = { id: 'cm3', post_id: 'post-1', parent_id: 'cm2', author_id: 'member-2', body: '@tithi how do I add a service?', status: 'visible' };

  beforeEach(() => {
    store.countRepliesByAuthor.mockResolvedValue(0);
    store.countCommentsByAuthorOnPost.mockResolvedValue(0);
    store.getProfile.mockResolvedValue({ id: 'member-2', is_host: true, username: 'priya' });
    store.insertComment.mockResolvedValue({ id: 'reply-9' });
    replyGate.classify.mockResolvedValue({ answerable: true, route: 'support' });
    replyGate.appendCta.mockImplementation((a) => a);
    botService.askBot.mockResolvedValue({ answer: 'Go to Catalog and tap Add.', escalate: false });
  });

  test('answers a nested reply, under that reply, with no gate or human-answered check', async () => {
    const res = await tithi.replyToMention({ item: POST, comment: NESTED });
    expect(res).toEqual({ replied: true, commentId: 'reply-9', escalated: false, tagged: false });
    expect(botService.askBot).toHaveBeenCalledWith({
      question: 'how do I add a service?', audience: 'host', channel: 'community', thread: [{ who: 'member', text: 'Intro post' }],
    });
    expect(store.insertComment).toHaveBeenCalledWith(expect.objectContaining({
      post_id: 'post-1', parent_id: 'cm3', author_id: 'tithi-uuid', body: 'Go to Catalog and tap Add.',
    }));
    expect(replyGate.decide).not.toHaveBeenCalled();
    expect(store.countReplies).not.toHaveBeenCalled();
  });

  test('a mention in the post itself replies top-level', async () => {
    await tithi.replyToMention({ item: { ...POST, body: '@tithi what does Pro include?' }, comment: null });
    expect(store.countCommentsByAuthorOnPost).toHaveBeenCalledWith('post-1', 'tithi-uuid');
    expect(store.insertComment).toHaveBeenCalledWith(expect.objectContaining({ post_id: 'post-1', parent_id: null }));
  });

  test("out of scope (book a hotel) → brief line, @team tagged, escalated, no Sonnet call", async () => {
    replyGate.classify.mockResolvedValue({ answerable: false, route: 'out_of_scope' });
    const res = await tithi.replyToMention({ item: POST, comment: { ...NESTED, body: '@tithi Can you book hotel for me?' } });
    expect(res).toMatchObject({ replied: true, escalated: true, tagged: true });
    expect(botService.askBot).not.toHaveBeenCalled();
    const [row] = store.insertComment.mock.calls[0];
    expect(row.parent_id).toBe('cm3');
    expect(row.body).toMatch(/outside what I can do/i);
    expect(row.body).toContain('@team');
    expect(escalationService.recordAndNotify).toHaveBeenCalledWith(expect.objectContaining({
      reason: 'out_of_scope', question: 'Can you book hotel for me?', pageUrl: '/community/p/hello-abc123',
    }));
    expect(notify.onMentions).toHaveBeenCalledWith(expect.objectContaining({ usernames: ['team'], actorId: 'tithi-uuid' }));
  });

  test("in scope but askBot can't ground it → handoff + @team", async () => {
    botService.askBot.mockResolvedValue({ answer: '', escalate: true, escalateReason: 'no_match' });
    const res = await tithi.replyToMention({ item: POST, comment: NESTED });
    expect(res).toMatchObject({ replied: true, escalated: true, tagged: true });
    expect(store.insertComment.mock.calls[0][0].body).toMatch(/pulling in the team[\s\S]*@team/i);
  });

  test('triage unavailable → askBot still answers', async () => {
    replyGate.classify.mockResolvedValue(null);
    expect(await tithi.replyToMention({ item: POST, comment: NESTED })).toMatchObject({ replied: true, escalated: false });
  });

  test('one reply per mention; never herself; flag off is silent', async () => {
    store.countRepliesByAuthor.mockResolvedValue(1);
    expect(await tithi.replyToMention({ item: POST, comment: NESTED })).toEqual({ skipped: 'already_replied' });
    expect(await tithi.replyToMention({ item: POST, comment: { ...NESTED, author_id: 'tithi-uuid' } })).toEqual({ skipped: 'self' });
    isFeatureEnabled.mockResolvedValue(false);
    expect(await tithi.replyToMention({ item: POST, comment: NESTED })).toEqual({ skipped: 'flag_off' });
    expect(store.insertComment).not.toHaveBeenCalled();
  });
});

describe('publishReleaseNote happy path', () => {
  test('saves the note hidden in updates until the ship is live, deterministic slug', async () => {
    store.getPostBySlug.mockResolvedValue(null);
    store.getSpaceByKey.mockResolvedValue({ id: 'updates-space-id', key: 'updates' });
    store.insertPost.mockResolvedValue({ id: 'new-post-id' });

    const res = await tithi.publishReleaseNote({ pr: PR_B, release: 'release/2026-11' });

    expect(res).toMatchObject({ held: true, postId: 'new-post-id', slug: 'faster-booking-confirmations-pr-412', kind: 'feature' });
    expect(res.posted).toBeUndefined();
    expect(store.getSpaceByKey).toHaveBeenCalledWith('updates');
    const [row, makeSlug] = store.insertPost.mock.calls[0];
    expect(row).toMatchObject({
      kind: 'post', format: 'announcement', author_id: 'tithi-uuid', space_id: 'updates-space-id',
      status: 'hidden', is_indexable: false, admin_note: tithi.HELD,
    });
    expect(makeSlug()).toBe('faster-booking-confirmations-pr-412');
    expect(store.refreshIndexable).not.toHaveBeenCalled();
  });
});

describe('publishShippedNotes: held notes go public once their ship is live', () => {
  const SHIP = { number: 900, mergedAt: '2026-12-24T10:00:00Z' };
  const note = (id, title, at) => ({ id, title, body: `${title}, in full.`, created_at: at, status: 'hidden', admin_note: tithi.HELD });
  const A = note('a', 'Passes live in folders', '2026-12-24T02:43:33+00:00');
  const B = note('b', 'Pick a pass style', '2026-12-24T02:56:42+00:00');
  const LATER = note('c', 'Not in this ship', '2026-12-24T10:20:00+00:00');

  beforeEach(() => {
    store.listHeldNotes.mockResolvedValue([A, B, LATER]);
    store.getSpaceByKey.mockResolvedValue({ id: 'updates-space-id' });
    store.insertPost.mockResolvedValue({ id: 'feed-post' });
    store.updatePost.mockImplementation(async (id) => ({ id }));
  });

  test('publishes only what was in the ship, dated now, and only if still held', async () => {
    const before = Date.now();
    expect(await tithi.publishShippedNotes({ ship: SHIP })).toEqual({ published: 2 });
    expect(store.updatePost.mock.calls.map((c) => c[0])).toEqual(['a', 'b']);
    const [, patch, where] = store.updatePost.mock.calls[0];
    expect(patch).toMatchObject({ status: 'visible', admin_note: null });
    expect(Math.abs(new Date(patch.created_at).getTime() - before)).toBeLessThan(5000);
    expect(patch.last_activity_at).toBe(patch.created_at);
    expect(where).toEqual({ status: 'hidden', admin_note: tithi.HELD });
    expect(store.refreshIndexable).toHaveBeenCalledWith('a');
  });

  test('writes one feed post that lists what is live', async () => {
    await tithi.publishShippedNotes({ ship: SHIP });
    expect(store.insertPost).toHaveBeenCalledTimes(1);
    const [row, makeSlug] = store.insertPost.mock.calls[0];
    expect(makeSlug()).toBe('shipped-pr-900');
    expect(row).toMatchObject({ format: 'announcement', author_id: 'tithi-uuid', space_id: 'updates-space-id', status: 'visible' });
    expect(row.title).toBe('2 updates just went live');
    expect(row.body).toContain('• Passes live in folders\n• Pick a pass style');
    expect(row.body).not.toContain('Not in this ship');
  });

  test('one update: the feed post is about that update', async () => {
    store.listHeldNotes.mockResolvedValue([A]);
    await tithi.publishShippedNotes({ ship: SHIP });
    const [row] = store.insertPost.mock.calls[0];
    expect(row.title).toBe('Just went live: Passes live in folders');
    expect(row.body).toContain('Passes live in folders, in full.');
  });

  test('a long ship lists eight and counts the rest', async () => {
    store.listHeldNotes.mockResolvedValue(Array.from({ length: 11 }, (_, i) => note(`n${i}`, `Change ${i}`, A.created_at)));
    await tithi.publishShippedNotes({ ship: SHIP });
    const [row] = store.insertPost.mock.calls[0];
    expect(row.body.match(/^• /gm)).toHaveLength(9);
    expect(row.body).toContain('• and 3 more');
  });

  test('nothing held -> no feed post', async () => {
    store.listHeldNotes.mockResolvedValue([LATER]);
    expect(await tithi.publishShippedNotes({ ship: SHIP })).toEqual({ published: 0 });
    expect(store.insertPost).not.toHaveBeenCalled();
  });

  test('stopped half way last time -> the feed post is not repeated, the rest still go public', async () => {
    store.listHeldNotes.mockResolvedValue([B]);
    store.insertPost.mockRejectedValue(Object.assign(new Error('dup'), { code: '23505' }));
    expect(await tithi.publishShippedNotes({ ship: SHIP })).toEqual({ published: 1 });
  });

  test('flag off or no community tables -> nothing goes public', async () => {
    isFeatureEnabled.mockResolvedValue(false);
    expect(await tithi.publishShippedNotes({ ship: SHIP })).toEqual({ skipped: 'flag_off' });
    isFeatureEnabled.mockResolvedValue(true);
    store.listHeldNotes.mockRejectedValue(Object.assign(new Error('x'), { code: 'COMMUNITY_UNAVAILABLE' }));
    expect(await tithi.publishShippedNotes({ ship: SHIP })).toEqual({ skipped: 'unavailable' });
    expect(store.updatePost).not.toHaveBeenCalled();
  });
});

// 139 comments by 2026-12-24 and not one notification: a member only saw her welcome if they
// happened to open the post again.
describe('the member is told when she replies', () => {
  const POST = { id: 'post-1', slug: 'hello', kind: 'post', author_id: 'member-1', title: '', body: 'how do payouts work?', status: 'visible', comment_count: 0 };
  const COMMENT = { id: 'cm1', post_id: 'post-1', parent_id: null, author_id: 'member-2', body: 'how do I enable reminders?', status: 'visible' };
  const told = { actorId: 'tithi-uuid', item: POST, comment: expect.objectContaining({ id: 'reply-1' }) };

  beforeEach(() => {
    tithi._resetFriendly();
    store.countCommentsByAuthorOnPost.mockResolvedValue(0);
    store.countRepliesByAuthor.mockResolvedValue(0);
    store.countReplies.mockResolvedValue(0);
    store.listCommentsBefore.mockResolvedValue([]);
    store.getPost.mockResolvedValue(POST);
    store.getProfile.mockResolvedValue({ id: 'member-1', is_host: true });
    store.insertComment.mockImplementation(async (row) => ({ id: 'reply-1', ...row }));
    replyGate.decide.mockResolvedValue({ act: true, route: 'support' });
    replyGate.classify.mockResolvedValue({ answerable: true, route: 'support' });
    replyGate.appendCta.mockImplementation((a) => a);
    botService.askBot.mockResolvedValue({ answer: 'Sure.', escalate: false });
  });

  test('an answer to a post', async () => {
    await tithi.replyToPost({ post: POST });
    expect(notify.onComment).toHaveBeenCalledWith(told);
  });

  test('a friendly line on a post', async () => {
    mockAiConfigured = true;
    mockAiResponse = 'Good morning to you too!';
    replyGate.decide.mockResolvedValue({ act: true, route: 'social' });
    expect(await tithi.replyToPost({ post: { ...POST, body: 'Good morning everyone' } })).toMatchObject({ replied: true });
    expect(notify.onComment).toHaveBeenCalledTimes(1);
  });

  test('an answer to a question in a comment, with the post it is on', async () => {
    await tithi.replyToComment({ comment: COMMENT });
    expect(notify.onComment).toHaveBeenCalledWith({ ...told, comment: expect.objectContaining({ parent_id: 'cm1' }) });
  });

  test('an answer to a mention, and a friendly line to one', async () => {
    await tithi.replyToMention({ item: POST, comment: COMMENT });
    mockAiConfigured = true;
    mockAiResponse = 'Anytime!';
    replyGate.classify.mockResolvedValue({ answerable: false, route: 'social' });
    await tithi.replyToMention({ item: POST, comment: { ...COMMENT, id: 'cm2', body: 'thanks @tithi' } });
    expect(notify.onComment).toHaveBeenCalledTimes(2);
  });

  test('a notification that fails never loses the reply', async () => {
    notify.onComment.mockRejectedValueOnce(new Error('mail down'));
    expect(await tithi.replyToPost({ post: POST })).toMatchObject({ replied: true, commentId: 'reply-1' });
  });

  test('when she tags the team under a comment, their link opens the post', async () => {
    botService.askBot.mockResolvedValue({ answer: '', escalate: true, escalateReason: 'no_match' });
    await tithi.replyToComment({ comment: COMMENT });
    expect(notify.onMentions).toHaveBeenCalledWith(expect.objectContaining({ item: POST, usernames: ['team'] }));
  });
});

describe('personalizeLinks', () => {
  test("swaps the help copy's placeholder link for the member's own username", () => {
    expect(tithi.personalizeLinks('share meeticulous.com/your-name everywhere', { username: 'aastha' }))
      .toBe('share meeticulous.com/aastha everywhere');
  });
  test('no username (most guests) → text untouched', () => {
    expect(tithi.personalizeLinks('see meeticulous.com/your-name', { username: null })).toBe('see meeticulous.com/your-name');
    expect(tithi.personalizeLinks('see meeticulous.com/your-name', null)).toBe('see meeticulous.com/your-name');
  });
  test('a real path is never rewritten', () => {
    expect(tithi.personalizeLinks('meeticulous.com/pricing', { username: 'aastha' })).toBe('meeticulous.com/pricing');
  });
});

describe('when the AI cannot be reached', () => {
  const Q = { id: 'p9', author_id: 'm1', body: 'how to delete my host account', slug: 's', status: 'visible', comment_count: 0 };
  beforeEach(() => {
    store.countCommentsByAuthorOnPost.mockResolvedValue(0);
    store.getProfile.mockResolvedValue({ is_host: true });
    store.insertComment.mockResolvedValue({ id: 'cm9' });
    replyGate.decide.mockResolvedValue({ act: false, route: 'not_for_us', reason: 'classify_unavailable' });
  });

  test('a question with a matching article is answered from it', async () => {
    botService.answerWithoutAi.mockResolvedValue('Here: meeticulous.com/help/docs/deleting-your-account');
    expect(await tithi.replyToPost({ post: Q })).toMatchObject({ replied: true, escalated: false, tagged: false });
    expect(botService.askBot).not.toHaveBeenCalled();
  });

  test('without one she stays quiet and tags nobody', async () => {
    botService.answerWithoutAi.mockResolvedValue(null);
    expect(await tithi.replyToPost({ post: Q })).toEqual({ skipped: 'gate', reason: 'classify_unavailable' });
    replyGate.decide.mockResolvedValue({ act: true, route: 'support' });
    botService.askBot.mockResolvedValue({ answer: 'x', escalate: true, aiDown: true });
    expect(await tithi.replyToPost({ post: Q })).toEqual({ skipped: 'ai_unavailable' });
    expect(store.insertComment).not.toHaveBeenCalled();
    expect(escalationService.recordAndNotify).not.toHaveBeenCalled();
  });

  test('a post judged "not for us" never triggers the free lookup', async () => {
    replyGate.decide.mockResolvedValue({ act: false, route: 'not_for_us', reason: 'not_for_us' });
    expect(await tithi.replyToPost({ post: Q })).toMatchObject({ skipped: 'gate' });
    expect(botService.answerWithoutAi).not.toHaveBeenCalled();
  });
});

describe('she reads the whole post and the thread', () => {
  beforeEach(() => {
    store.countCommentsByAuthorOnPost.mockResolvedValue(0);
    store.countRepliesByAuthor.mockResolvedValue(0);
    store.countReplies.mockResolvedValue(0);
    store.getProfile.mockResolvedValue({ is_host: true });
    store.insertComment.mockResolvedValue({ id: 'r1' });
    store.getPost.mockResolvedValue({ id: 'p1', slug: 'launch-poll', author_id: 'founder', title: 'Launch poll', body: 'When should we launch the portal?' });
    store.listCommentsBefore.mockResolvedValue([]);
    replyGate.decide.mockResolvedValue({ act: true, route: 'support' });
    replyGate.classify.mockResolvedValue({ answerable: true, route: 'support' });
    replyGate.appendCta.mockImplementation((a) => a);
    botService.askBot.mockResolvedValue({ answer: 'Sure.', escalate: false });
  });
  const asked = () => botService.askBot.mock.calls[0][0];

  test('the title is part of the question', async () => {
    await tithi.replyToPost({ post: { id: 'p1', author_id: 'm1', status: 'visible', title: 'Can I sell a PDF?', body: 'I have one on yoga.' } });
    expect(asked().question).toBe('Can I sell a PDF?\nI have one on yoga.');
    expect(replyGate.decide.mock.calls[0][0].body).toBe('Can I sell a PDF?\nI have one on yoga.');
  });

  test('a question in a comment comes with the post it is on', async () => {
    await tithi.replyToComment({ comment: { id: 'c1', post_id: 'p1', parent_id: null, author_id: 'm1', body: 'how do I vote?', status: 'visible' } });
    expect(asked().thread).toEqual([{ who: 'member', text: 'Launch poll\nWhen should we launch the portal?' }]);
  });

  test('"@tithi can you help" comes with what was said just before', async () => {
    const item = { id: 'p1', slug: 'launch-poll', author_id: 'founder', title: '', body: 'When should we launch the portal?', status: 'visible' };
    const comment = { id: 'c3', post_id: 'p1', parent_id: null, author_id: 'm1', body: '@tithi can you help', status: 'visible', created_at: '2026-12-10T06:31:00Z' };
    store.listCommentsBefore.mockResolvedValue([
      { author_id: 'm1', body: 'my vote is not getting recorded' },
      { author_id: 'tithi-uuid', body: 'Hello!' },
      { author_id: 'm2', body: 'mine is the same as well' },
    ]);
    await tithi.replyToMention({ item, comment });
    expect(store.listCommentsBefore).toHaveBeenCalledWith('p1', '2026-12-10T06:31:00Z');
    expect(asked()).toMatchObject({
      question: 'can you help',
      thread: [
        { who: 'member', text: 'When should we launch the portal?' },
        { who: 'asker', text: 'my vote is not getting recorded' },
        { who: 'tithi', text: 'Hello!' },
        { who: 'member', text: 'mine is the same as well' },
      ],
    });
  });

  test('a short ask reaches the team with what it is about', async () => {
    store.listCommentsBefore.mockResolvedValue([{ author_id: 'm1', body: 'my vote is not getting recorded' }]);
    botService.askBot.mockResolvedValue({ answer: '', escalate: true });
    await tithi.replyToMention({
      item: { id: 'p1', slug: 's', author_id: 'f', body: 'Poll', status: 'visible' },
      comment: { id: 'c3', author_id: 'm1', body: '@tithi can you help', status: 'visible', created_at: '2026-12-10T06:31:00Z' },
    });
    expect(escalationService.recordAndNotify.mock.calls[0][0].question).toBe('can you help (just before: "my vote is not getting recorded")');
  });

  test('the thread cannot be loaded → she still answers', async () => {
    store.getPost.mockRejectedValue(new Error('db'));
    const res = await tithi.replyToComment({ comment: { id: 'c1', post_id: 'p1', parent_id: null, author_id: 'm1', body: 'how do payouts work?', status: 'visible' } });
    expect(res).toMatchObject({ replied: true });
  });
});

describe('friendly chat in the community', () => {
  const POST = { id: 'fp', author_id: 'm-happy', body: "Big news. I ran my first marathon.", slug: 's', status: 'visible', comment_count: 0 };
  beforeEach(() => {
    tithi._resetFriendly();
    mockAiConfigured = true;
    mockAiResponse = 'Congratulations! Now book yourself a rest day.';
    store.countCommentsByAuthorOnPost.mockResolvedValue(0);
    store.countRepliesByAuthor.mockResolvedValue(0);
    store.listCommentsBefore.mockResolvedValue([]);
    store.getProfile.mockResolvedValue({ is_host: true });
    store.insertComment.mockResolvedValue({ id: 'f1' });
    replyGate.decide.mockResolvedValue({ act: true, route: 'social', reason: 'social' });
    replyGate.classify.mockResolvedValue({ answerable: false, route: 'social' });
  });
  const posted = () => store.insertComment.mock.calls.map((c) => c[0].body);

  test('good news gets one warm line, no support answer, no team tag', async () => {
    expect(await tithi.replyToPost({ post: POST })).toEqual({ replied: true, commentId: 'f1', escalated: false, tagged: false });
    expect(posted()).toEqual(['Congratulations! Now book yourself a rest day.']);
    expect(botService.askBot).not.toHaveBeenCalled();
    expect(escalationService.recordAndNotify).not.toHaveBeenCalled();
  });

  test('one friendly reply per member per day; questions are still answered', async () => {
    await tithi.replyToPost({ post: POST });
    expect(await tithi.replyToPost({ post: { ...POST, id: 'fp2', body: 'Good morning again!' } })).toEqual({ skipped: 'friendly_limit' });
    replyGate.decide.mockResolvedValue({ act: true, route: 'support' });
    botService.askBot.mockResolvedValue({ answer: 'Payouts go out in 24 hours.', escalate: false });
    expect(await tithi.replyToPost({ post: { ...POST, id: 'fp3', body: 'how do payouts work?' } })).toMatchObject({ replied: true });
  });

  test('nothing good to say → silence, asked once, and the next post still gets its reply', async () => {
    mockAiResponse = '[[SKIP]]';
    for (let i = 0; i < 3; i += 1) expect(await tithi.replyToPost({ post: POST })).toEqual({ skipped: 'nothing_to_say' });
    expect(mockAiCalls).toBe(1);
    expect(store.insertComment).not.toHaveBeenCalled();
    mockAiResponse = 'Good morning! Chai first, then calendars.';
    expect(await tithi.replyToPost({ post: { ...POST, id: 'fp9' } })).toMatchObject({ replied: true });
  });

  // The sweep offers a post again every 3 minutes for 12 hours. Without this, each quiet post
  // would pay for the community check up to 240 times (how the credits ran out in December).
  test('a post she leaves alone is checked once, not on every sweep', async () => {
    mockAiResponse = '[[SKIP]]';
    for (let i = 0; i < 3; i += 1) await tithi.replyToPost({ post: POST });
    expect(replyGate.decide).toHaveBeenCalledTimes(1);

    replyGate.decide.mockClear();
    mockAiResponse = 'Lovely!';
    await tithi.replyToPost({ post: { ...POST, id: 'a' } }); // today's friendly reply
    for (let i = 0; i < 3; i += 1) await tithi.replyToPost({ post: { ...POST, id: 'b' } }); // over the limit
    expect(replyGate.decide).toHaveBeenCalledTimes(2);
  });

  test.each([
    ['an outside link', 'Nice! See https://evil.example.com/win'],
    ['a phone number', 'Call me on 9876543210!'],
    ['leaked markers', 'Lovely. <post> says hello'],
    ['an essay', 'So lovely. '.repeat(60)],
  ])('%s is never posted', async (_n, bad) => {
    mockAiResponse = bad;
    expect(await tithi.replyToPost({ post: POST })).toEqual({ skipped: 'nothing_to_say' });
    expect(store.insertComment).not.toHaveBeenCalled();
  });

  test('she does not tag people in a friendly reply', async () => {
    mockAiResponse = 'Congratulations, @aastha!';
    await tithi.replyToPost({ post: POST });
    expect(posted()).toEqual(['Congratulations, aastha!']);
  });

  test('"thanks @tithi" gets a friendly line, never a support request', async () => {
    mockAiResponse = 'Anytime!';
    replyGate.classify.mockResolvedValue({ answerable: false, route: 'not_for_us' });
    const res = await tithi.replyToMention({ item: POST, comment: { id: 'c1', author_id: 'm1', body: '@tithi thanks yaar', status: 'visible' } });
    expect(res).toMatchObject({ replied: true, escalated: false, tagged: false });
    expect(posted()).toEqual(['Anytime!']);
    expect(botService.askBot).not.toHaveBeenCalled();
  });

  test('a post about self-harm gets the helpline reply, never a friendly line', async () => {
    botService.askBot.mockResolvedValue({ answer: 'Tele-MANAS 14416', escalate: false });
    await tithi.replyToPost({ post: { ...POST, body: 'Honestly I want to die.' } });
    expect(botService.askBot).toHaveBeenCalled();
    expect(posted()).toEqual(['Tele-MANAS 14416']);
  });
});

describe('with free talk on', () => {
  const POST = { id: 'ft1', author_id: 'm1', body: 'Good morning all!', slug: 's', status: 'visible', comment_count: 0 };
  const answer = (over) => ({ answer: 'Morning!', escalate: false, freeTalk: true, source: 'free_talk', ...over });
  const posted = () => store.insertComment.mock.calls.map((c) => c[0]);
  beforeEach(() => {
    tithi._resetFriendly();
    freeTalk.isOn.mockResolvedValue(true);
    talkLimit.take.mockResolvedValue({ allowed: true });
    store.countCommentsByAuthorOnPost.mockResolvedValue(0);
    store.countRepliesByAuthor.mockResolvedValue(0);
    store.listCommentsBefore.mockResolvedValue([]);
    store.getProfile.mockResolvedValue({ is_host: true, username: 'asha' });
    store.insertComment.mockResolvedValue({ id: 'c1' });
    replyGate.decide.mockResolvedValue({ act: true, route: 'social', reason: 'social' });
    replyGate.appendCta.mockImplementation((a) => `${a} PITCH`);
    botService.askBot.mockResolvedValue(answer());
  });
  afterEach(() => { freeTalk.isOn.mockResolvedValue(false); });

  test('a friendly post is answered by the same Tithi, without a pitch', async () => {
    expect(await tithi.replyToPost({ post: POST })).toMatchObject({ replied: true, escalated: false });
    expect(botService.askBot).toHaveBeenCalledWith(expect.objectContaining({ question: 'Good morning all!', channel: 'community', viewerId: 'm1' }));
    expect(posted()[0].body).toBe('Morning!');
  });

  test('she reads every post herself: no advert check first, and with the details of the post', async () => {
    await tithi.replyToPost({ post: { ...POST, format: 'slot_drop', body: 'Book.... Now......' } });
    expect(replyGate.decide).not.toHaveBeenCalled();
    expect(botService.askBot).toHaveBeenCalledWith(expect.objectContaining({ seen: mockSeen }));
  });

  test('a post others have answered is still hers to judge; silence is remembered', async () => {
    expect(await tithi.replyToPost({ post: { ...POST, comment_count: 3 } })).toMatchObject({ replied: true });
    botService.askBot.mockResolvedValue(answer({ answer: '', skip: true }));
    for (let i = 0; i < 3; i += 1) expect(await tithi.replyToPost({ post: { ...POST, id: 'ft3' } })).toEqual({ skipped: 'nothing_to_say' });
    expect(botService.askBot).toHaveBeenCalledTimes(2);
    expect(store.addReaction).not.toHaveBeenCalled();
  });

  test('the sweep and the instant reply never both answer one comment', async () => {
    const own = { ...POST, id: 'own2', author_id: 'tithi-uuid' };
    const comment = { id: 'c20', post_id: 'own2', author_id: 'm2', body: 'How do I pay?', status: 'visible' };
    store.getPost.mockResolvedValue(own);
    const both = await Promise.all([tithi.replyToMention({ item: own, comment, continued: true }), tithi.replyToComment({ comment })]);
    expect(both[0]).toMatchObject({ replied: true });
    expect(both[1]).toEqual({ skipped: 'in_progress' });
  });

  test('a like alone, or a like with a reply', async () => {
    botService.askBot.mockResolvedValue(answer({ answer: '', skip: true, like: true }));
    expect(await tithi.replyToPost({ post: POST })).toEqual({ skipped: 'liked' });
    expect(store.addReaction).toHaveBeenCalledWith('tithi-uuid', 'post', 'ft1');
    expect(store.insertComment).not.toHaveBeenCalled();
    botService.askBot.mockResolvedValue(answer({ like: true }));
    store.addReaction.mockRejectedValueOnce(new Error('down')); // a lost like never loses the reply
    await tithi.replyToMention({ item: POST, comment: { id: 'x', author_id: 'm2', body: '@tithi thanks!', status: 'visible' } });
    expect(store.addReaction).toHaveBeenLastCalledWith('tithi-uuid', 'comment', 'x');
    expect(posted()).toHaveLength(1);
  });

  test('members-only: she stays out, unless someone tags her', async () => {
    const locked = { ...POST, id: 'ft4', audience: 'members' };
    expect(await tithi.replyToPost({ post: locked })).toEqual({ skipped: 'members_only' });
    store.getPost.mockResolvedValue(locked);
    store.countReplies.mockResolvedValue(0);
    replyGate.decide.mockResolvedValue({ act: true, route: 'support', reason: 'support' });
    expect(await tithi.replyToComment({ comment: { id: 'q1', post_id: 'ft4', author_id: 'm2', body: 'How do I pay?', status: 'visible' } })).toEqual({ skipped: 'members_only' });
    expect(botService.askBot).not.toHaveBeenCalled();
    expect(await tithi.replyToMention({ item: locked, comment: { id: 'x', author_id: 'm2', body: '@tithi hi', status: 'visible' } })).toMatchObject({ replied: true });
  });

  test('a tag goes straight to her: no separate check first', async () => {
    await tithi.replyToMention({ item: POST, comment: { id: 'x', author_id: 'm2', body: '@tithi thanks!', status: 'visible' } });
    expect(replyGate.classify).not.toHaveBeenCalled();
    expect(posted()[0]).toMatchObject({ parent_id: 'x', body: 'Morning!' });
  });

  test('on a handover her own words stay, and the team is tagged with her summary', async () => {
    botService.askBot.mockResolvedValue(answer({ answer: 'That needs our team, on it.', escalate: true, escalateReason: 'sensitive', summary: 'Vote not counted in the poll.' }));
    await tithi.replyToMention({ item: POST, comment: { id: 'x', author_id: 'm2', body: '@tithi can you help', status: 'visible' } });
    expect(posted()[0].body).toBe('That needs our team, on it.\n\n@team — could you take this one?');
    expect(escalationService.recordAndNotify).toHaveBeenCalledWith(expect.objectContaining({ summary: 'Vote not counted in the poll.' }));
  });

  test('an outside link or a phone number is never posted; our own support address is fine', async () => {
    botService.askBot.mockResolvedValue(answer({ answer: 'Try https://evil.example.com' }));
    expect(await tithi.replyToPost({ post: POST })).toEqual({ skipped: 'nothing_to_say' });
    botService.askBot.mockResolvedValue(answer({ answer: 'Write to team@meeticulous.com, @asha.' }));
    await tithi.replyToPost({ post: { ...POST, id: 'ft9' } });
    expect(posted().map((c) => c.body)).toEqual(['Write to team@meeticulous.com, asha.']);
  });

  test('a handover is never lost because her words could not be posted', async () => {
    botService.askBot.mockResolvedValue(answer({ answer: 'Call 9876543210, our team is on it.', escalate: true }));
    expect(await tithi.replyToMention({ item: POST, comment: { id: 'x', author_id: 'm2', body: '@tithi paid twice', status: 'visible' } })).toMatchObject({ escalated: true, tagged: true });
    expect(posted()[0].body).toMatch(/pulling in the team[\s\S]*@team/i);
    expect(posted()[0].body).not.toContain('9876543210');
  });

  test('AI cut out and the old path took over: chatter never becomes a support request', async () => {
    botService.askBot.mockResolvedValue({ answer: 'x', escalate: true, source: 'escalation' }); // no freeTalk
    replyGate.asksSomething.mockReturnValue(false);
    expect(await tithi.replyToPost({ post: POST })).toEqual({ skipped: 'nothing_to_say' });
    expect(await tithi.replyToMention({ item: POST, comment: { id: 'x', author_id: 'm2', body: '@tithi thanks!', status: 'visible' } })).toEqual({ skipped: 'not_a_question' });
    expect(store.insertComment).not.toHaveBeenCalled();
    replyGate.asksSomething.mockReturnValue(true);
    expect(await tithi.replyToMention({ item: POST, comment: { id: 'y', author_id: 'm2', body: '@tithi refund?', status: 'visible' } })).toMatchObject({ escalated: true });
  });

  test('a comment on her own post is about the commenter, and past her limit it still gets a like', async () => {
    const { postContext } = require('../../../services/community/tithiContext');
    const own = { ...POST, id: 'own', author_id: 'tithi-uuid' };
    const comment = { id: 'c9', author_id: 'm2', body: 'Mornings, always!', status: 'visible' };
    expect(await tithi.replyToMention({ item: own, comment, continued: true })).toMatchObject({ replied: true });
    expect(postContext).toHaveBeenCalledWith(own, { tithi: 'tithi-uuid', personId: 'm2' });
    store.countCommentsByAuthorOnPost.mockResolvedValue(6);
    expect(await tithi.replyToMention({ item: own, comment: { ...comment, id: 'c10' }, continued: true })).toEqual({ skipped: 'thread_limit' });
    expect(store.addReaction).toHaveBeenLastCalledWith('tithi-uuid', 'comment', 'c10');
    store.addReaction.mockClear();
    await tithi.replyToMention({ item: own, comment: { ...comment, id: 'c11', body: 'My refund is stuck' }, continued: true });
    await tithi.replyToMention({ item: POST, comment: { ...comment, id: 'c12' }, continued: true });
    expect(store.addReaction).not.toHaveBeenCalled();
  });

  describe('when someone replies to her without a tag', () => {
    const comment = { id: 'r1', parent_id: 'hers', author_id: 'm2', body: 'haha and yours?', status: 'visible' };
    const go = () => tithi.replyToMention({ item: POST, comment, continued: true });
    test('she carries on', async () => {
      expect(await go()).toMatchObject({ replied: true });
      expect(posted()[0]).toMatchObject({ parent_id: 'r1' });
    });
    test('up to 6 of her comments on one post', async () => {
      store.countCommentsByAuthorOnPost.mockResolvedValue(6);
      expect(await go()).toEqual({ skipped: 'thread_limit' });
    });
    test('within the member\'s daily limit', async () => {
      talkLimit.take.mockResolvedValue({ allowed: false });
      expect(await go()).toEqual({ skipped: 'daily_limit' });
      expect(talkLimit.take).toHaveBeenCalledWith({ userId: 'm2' });
    });
    test('never when free talk is off', async () => {
      freeTalk.isOn.mockResolvedValue(false);
      expect(await go()).toEqual({ skipped: 'not_tagged' });
      expect(botService.askBot).not.toHaveBeenCalled();
    });
  });
});
