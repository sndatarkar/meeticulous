'use strict';

process.env.AI_EXTRAS_ENABLED = 'true'; // these features are off by default (lib/aiExtras.js)
jest.mock('../../../services/community/tithi', () => ({
  publishReleaseNote: jest.fn(),
  replyToPost: jest.fn(),
  replyToComment: jest.fn(),
  _tithiUserId: () => 'tithi-uuid',
}));
jest.mock('../../../services/community/store', () => ({ listFeedRows: jest.fn(), listRecentTopLevelComments: jest.fn() }));
jest.mock('../../../utils/sendEmail', () => jest.fn());
jest.mock('../../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn().mockResolvedValue(true) }));
jest.mock('../../../utils/notificationDedupe', () => ({ alreadyNotified: jest.fn().mockResolvedValue(false) }));
const mockLogInsert = jest.fn().mockResolvedValue({ error: null });
jest.mock('../../../config/supabase', () => ({ supabaseAdmin: { from: () => ({ insert: mockLogInsert }) } }));

const tithi = require('../../../services/community/tithi');
const store = require('../../../services/community/store');
const sendEmail = require('../../../utils/sendEmail');
const { isFeatureEnabled } = require('../../../services/featureFlags');
const { alreadyNotified } = require('../../../utils/notificationDedupe');
const worker = require('../../../services/community/tithiWorker');

afterEach(() => { jest.clearAllMocks(); delete global.fetch; delete process.env.COMMUNITY_GH_REPO; delete process.env.COMMUNITY_RELEASE_BRANCH; delete process.env.COMMUNITY_REPLY_GATE_ENABLED; });

describe('releaseBranch', () => {
  test('env override wins', () => {
    process.env.COMMUNITY_RELEASE_BRANCH = 'release/2026-11';
    expect(worker.releaseBranch()).toBe('release/2026-11');
  });
  test('derives release/<YYYY-MM> otherwise', () => {
    expect(worker.releaseBranch()).toMatch(/^release\/\d{4}-\d{2}$/);
  });
});

describe('runReleaseNotePoll', () => {
  test('no repo configured -> clean no-op', async () => {
    expect(await worker.runReleaseNotePoll()).toEqual({ posted: 0, drafted: 0, skipped: 0, scanned: 0 });
    expect(tithi.publishReleaseNote).not.toHaveBeenCalled();
  });

  test('posts one note per recently-merged PR', async () => {
    process.env.COMMUNITY_GH_REPO = 'owner/repo';
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        { number: 1, title: 'feat: a', body: '', merged_at: new Date().toISOString() },
        { number: 2, title: 'fix: b', body: '', merged_at: null }, // not merged -> filtered
      ],
    });
    tithi.publishReleaseNote.mockResolvedValue({ posted: true });
    const r = await worker.runReleaseNotePoll();
    expect(r).toMatchObject({ posted: 1, scanned: 1 });
    expect(tithi.publishReleaseNote).toHaveBeenCalledTimes(1);
  });

  test('approve-first draft is emailed to the team', async () => {
    process.env.COMMUNITY_GH_REPO = 'owner/repo';
    global.fetch = jest.fn().mockResolvedValue({
      ok: true, json: async () => [{ number: 7, title: 'feat: c', body: '', merged_at: new Date().toISOString() }],
    });
    tithi.publishReleaseNote.mockResolvedValue({ draft: true, kind: 'feature', headline: 'New: c', body: 'coming soon' });
    const r = await worker.runReleaseNotePoll();
    expect(r).toMatchObject({ drafted: 1 });
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  test('needs-review alert is emailed once per PR and logged', async () => {
    process.env.COMMUNITY_GH_REPO = 'owner/repo';
    global.fetch = jest.fn().mockResolvedValue({
      ok: true, json: async () => [{ number: 604, title: 'fix: d', body: '', merged_at: new Date().toISOString() }],
    });
    tithi.publishReleaseNote.mockResolvedValue({ needsReview: true, kind: 'fix', pr: { number: 604 } });
    await worker.runReleaseNotePoll();
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(mockLogInsert).toHaveBeenCalledWith(expect.objectContaining({
      event_key: 'TITHI_NEEDS_COMMUNITY_NOTE',
      payload: expect.objectContaining({ dedupe_key: 'TITHI_NEEDS_COMMUNITY_NOTE:pr-604' }),
    }));
  });

  test('needs-review alert already sent -> next tick sends nothing', async () => {
    process.env.COMMUNITY_GH_REPO = 'owner/repo';
    global.fetch = jest.fn().mockResolvedValue({
      ok: true, json: async () => [{ number: 604, title: 'fix: d', body: '', merged_at: new Date().toISOString() }],
    });
    tithi.publishReleaseNote.mockResolvedValue({ needsReview: true, kind: 'fix', pr: { number: 604 } });
    alreadyNotified.mockResolvedValue(true);
    await worker.runReleaseNotePoll();
    expect(sendEmail).not.toHaveBeenCalled();
    expect(mockLogInsert).not.toHaveBeenCalled();
    alreadyNotified.mockResolvedValue(false);
  });

  test('draft already sent -> PR is skipped without calling the model', async () => {
    alreadyNotified.mockImplementation(async ({ event }) => event === 'TITHI_RELEASE_NOTE_DRAFT');
    const r = await worker.handleMergedPr({ number: 7, title: 'feat: c', body: '' }, 'release/2026-12');
    expect(r).toEqual({ skipped: 'already_drafted' });
    expect(tithi.publishReleaseNote).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
    alreadyNotified.mockResolvedValue(false);
  });

  test('GitHub error -> no-op, never throws', async () => {
    process.env.COMMUNITY_GH_REPO = 'owner/repo';
    global.fetch = jest.fn().mockRejectedValue(new Error('network'));
    expect(await worker.runReleaseNotePoll()).toMatchObject({ scanned: 0 });
  });
});

describe('runReplySweep', () => {
  test('replies to recent posts, skips stale ones', async () => {
    const now = Date.now();
    store.listFeedRows.mockResolvedValue([
      { id: 'fresh', created_at: new Date(now - 60 * 1000).toISOString() },
      { id: 'stale', created_at: new Date(now - 48 * 60 * 60 * 1000).toISOString() },
    ]);
    tithi.replyToPost.mockResolvedValue({ replied: true, commentId: 'c' });
    const r = await worker.runReplySweep();
    expect(tithi.replyToPost).toHaveBeenCalledTimes(1);
    expect(tithi.replyToPost).toHaveBeenCalledWith({ post: expect.objectContaining({ id: 'fresh' }) });
    expect(r).toEqual({ replied: 1, skipped: 0 });
  });

  test('tables missing -> no-op', async () => {
    const err = new Error('missing'); err.code = 'COMMUNITY_UNAVAILABLE';
    store.listFeedRows.mockRejectedValue(err);
    expect(await worker.runReplySweep()).toEqual({ replied: 0, skipped: 0 });
  });

  test('gate on: also sweeps top-level comments, sharing the per-sweep budget', async () => {
    process.env.COMMUNITY_REPLY_GATE_ENABLED = 'true';
    const fresh = new Date(Date.now() - 60 * 1000).toISOString();
    store.listFeedRows.mockResolvedValue([{ id: 'p1', author_id: 'a1', created_at: fresh }]);
    store.listRecentTopLevelComments.mockResolvedValue([{ id: 'cm1', author_id: 'a2', created_at: fresh }]);
    tithi.replyToPost.mockResolvedValue({ replied: true });
    tithi.replyToComment.mockResolvedValue({ replied: true });
    const r = await worker.runReplySweep();
    expect(tithi.replyToPost).toHaveBeenCalledTimes(1);
    expect(tithi.replyToComment).toHaveBeenCalledWith({ comment: expect.objectContaining({ id: 'cm1' }) });
    expect(r).toEqual({ replied: 2, skipped: 0 });
  });

  test('gate off: comments are never swept (legacy, posts only)', async () => {
    process.env.COMMUNITY_REPLY_GATE_ENABLED = 'false';
    store.listFeedRows.mockResolvedValue([{ id: 'p1', author_id: 'a1', created_at: new Date().toISOString() }]);
    store.listRecentTopLevelComments.mockResolvedValue([{ id: 'cm1', author_id: 'a2', created_at: new Date().toISOString() }]);
    tithi.replyToPost.mockResolvedValue({ replied: true });
    await worker.runReplySweep();
    expect(tithi.replyToComment).not.toHaveBeenCalled();
    expect(store.listRecentTopLevelComments).not.toHaveBeenCalled();
  });
});

describe('runDailyDigest', () => {
  test('flag off -> skipped, no email', async () => {
    isFeatureEnabled.mockResolvedValueOnce(false);
    expect(await worker.runDailyDigest()).toEqual({ skipped: 'flag_off' });
    expect(sendEmail).not.toHaveBeenCalled();
  });

  test('counts recent member posts, Tithi posts and unanswered, and emails the team', async () => {
    const now = Date.now();
    const iso = (ms) => new Date(now - ms).toISOString();
    store.listFeedRows.mockResolvedValue([
      { author_id: 'm1', created_at: iso(1000), comment_count: 0, slug: 'a', title: 'A', kind: 'post' },
      { author_id: 'm2', created_at: iso(2000), comment_count: 3, slug: 'b', title: 'B', kind: 'post' },
      { author_id: 'tithi-uuid', created_at: iso(3000), comment_count: 0, slug: 'c', title: 'C', kind: 'post' },
      { author_id: 'm3', created_at: iso(48 * 3600 * 1000), comment_count: 0, slug: 'old', title: 'old', kind: 'post' }, // >24h, excluded
    ]);
    const r = await worker.runDailyDigest();
    expect(r).toEqual({ newPosts: 2, tithiPosts: 1, unanswered: 1 });
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });
});
