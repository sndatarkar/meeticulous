'use strict';
// Tithi's own two posts a day: when, about what, and what may never go out.
const mockTalk = jest.fn();
jest.mock('../../../services/bot/freeTalk', () => ({ talk: (...a) => mockTalk(...a) }));
const mockStore = {
  getPostBySlug: jest.fn(), countShipPosts: jest.fn(), listOwnPosts: jest.fn(), insertPost: jest.fn(), insertPoll: jest.fn(), updatePost: jest.fn(),
};
jest.mock('../../../services/community/store', () => mockStore);
let mockFlags;
jest.mock('../../../services/featureFlags', () => ({ isFeatureEnabled: async (k) => !!mockFlags[k] }));
let mockIdeas;
const mockSaved = jest.fn();
jest.mock('../../../config/supabase', () => ({ supabaseAdmin: { from: () => ({
  select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: mockIdeas === null ? null : { value: mockIdeas }, error: null }) }) }),
  upsert: async (row) => { mockSaved(row); mockIdeas = row.value; return { error: null }; },
}) } }));

const posts = require('../../../services/community/tithiPosts');
const at = (ist) => new Date(`${ist}:00+05:30`);
const TIP = 'Before you sleep tonight, send one old client a two line message. Not an offer, just a hello and one thing you remember about them. People book the person who remembered.';
const wrote = (answer, over = {}) => ({ answer, cited_sources: [], escalate: false, ...over });
const brief = (i = 0) => mockTalk.mock.calls[i][0].question;

beforeEach(() => {
  jest.clearAllMocks();
  posts._reset();
  process.env.COMMUNITY_TITHI_USER_ID = 'tithi';
  mockFlags = { community_tithi: true, tithi_posts: true };
  mockIdeas = null;
  mockTalk.mockResolvedValue(wrote(TIP));
  mockStore.getPostBySlug.mockResolvedValue(null);
  mockStore.countShipPosts.mockResolvedValue(0);
  mockStore.listOwnPosts.mockResolvedValue([]);
  mockStore.insertPost.mockImplementation(async (row, slug) => ({ ...row, id: 'new', slug: slug() }));
  mockStore.updatePost.mockResolvedValue({ id: 'new' });
});

test.each([
  ['2026-12-28T09:59', null], ['2026-12-28T10:00', 'tithi-2026-12-28-tip'], ['2026-12-28T11:59', 'tithi-2026-12-28-tip'], ['2026-12-28T12:00', null],
  ['2026-12-28T18:29', null], ['2026-12-28T18:30', 'tithi-2026-12-28-talk'], ['2026-12-28T20:31', null], ['2026-12-28T02:00', null],
])('at %s India time the slot is %s', (time, slug) => { expect(posts.slotAt(at(time))?.slug ?? null).toBe(slug); });

test('she posts the tip of the day, once', async () => {
  expect(await posts.runPostSlot(at('2026-12-28T10:03'))).toEqual({ posted: 'tithi-2026-12-28-tip' });
  expect(brief()).toMatch(/getting bookings/);
  expect(mockTalk.mock.calls[0][0]).toMatchObject({ channel: 'post' });
  expect(mockStore.insertPost.mock.calls[0][0]).toMatchObject({ author_id: 'tithi', kind: 'post', format: 'text', body: TIP, status: 'visible', is_indexable: false });
  expect(await posts.runPostSlot(at('2026-12-28T10:08'))).toEqual({ skipped: 'settled' });
  posts._reset(); // a restart
  mockStore.getPostBySlug.mockResolvedValue({ id: 'new' });
  expect(await posts.runPostSlot(at('2026-12-28T10:13'))).toEqual({ skipped: 'already_posted' });
  expect(mockTalk).toHaveBeenCalledTimes(1);
});

test('two servers in the same slot: the second one stands down', async () => {
  mockStore.insertPost.mockRejectedValue(Object.assign(new Error('duplicate'), { code: '23505' }));
  expect(await posts.runPostSlot(at('2026-12-28T10:03'))).toEqual({ skipped: 'already_posted' });
});

test('nothing without the switch, and nothing outside a slot', async () => {
  mockFlags.tithi_posts = false;
  expect(await posts.runPostSlot(at('2026-12-28T10:03'))).toEqual({ skipped: 'flag_off' });
  expect(await posts.runPostSlot(at('2026-12-28T15:00'))).toEqual({ skipped: 'no_slot' });
  expect(mockTalk).not.toHaveBeenCalled();
});

test('on the day of a ship, the "just went live" post is her evening post', async () => {
  mockStore.countShipPosts.mockResolvedValue(1);
  expect(await posts.runPostSlot(at('2026-12-28T18:35'))).toEqual({ skipped: 'ship_day' });
  expect(mockStore.countShipPosts).toHaveBeenCalledWith('tithi', '2026-12-27T18:30:00.000Z');
  expect(await posts.runPostSlot(at('2026-12-29T10:05'))).toEqual({ posted: 'tithi-2026-12-29-tip' });
});

test('Wednesday\'s tip about Meeticulous must come from a help article', async () => {
  const fact = `${TIP} On Meeticulous you find it under Settings.`;
  mockTalk.mockResolvedValue(wrote(fact));
  expect(await posts.runPostSlot(at('2026-12-30T10:05'))).toEqual({ skipped: 'not_good_enough' });
  posts._reset();
  mockTalk.mockResolvedValue(wrote(fact, { cited_sources: [{ source_file: 'docs/help/custom-domain.md' }] }));
  expect(await posts.runPostSlot(at('2026-12-30T10:05'))).toMatchObject({ posted: expect.any(String) });
});

describe('the poll', () => {
  const q = 'Your client writes "running 5 minutes late". Be honest now, how long is that really, in your experience as the one who waits?';
  test('is shown only once its options are saved', async () => {
    mockTalk.mockResolvedValue(wrote(`${q}\n\nOPTIONS: Five, truly | Fifteen | Half a film`));
    await posts.runPostSlot(at('2026-12-29T18:35'));
    expect(mockStore.insertPost.mock.calls[0][0]).toMatchObject({ format: 'poll', status: 'hidden', body: q });
    expect(mockStore.insertPoll).toHaveBeenCalledWith('new', ['Five, truly', 'Fifteen', 'Half a film'], expect.any(String));
    expect(mockStore.updatePost).toHaveBeenCalledWith('new', { status: 'visible' }, { status: 'hidden' });
  });
  test('options that cannot be saved: no half poll is left behind', async () => {
    mockTalk.mockResolvedValue(wrote(`${q}\nOPTIONS: Five | Fifteen`));
    mockStore.insertPoll.mockRejectedValue(new Error('db'));
    await expect(posts.runPostSlot(at('2026-12-29T18:35'))).rejects.toThrow('db');
    expect(mockStore.updatePost).toHaveBeenCalledWith('new', expect.objectContaining({ status: 'deleted' }));
  });
});

describe('the founder\'s ideas', () => {
  test('come before the table, are used once, and ideas added meanwhile are kept', async () => {
    mockIdeas = JSON.stringify(['Yoga hosts: offer a 15 minute trial at ₹99', 'Second idea']);
    mockTalk.mockImplementation(async () => { mockIdeas = JSON.stringify(['Yoga hosts: offer a 15 minute trial at ₹99', 'Second idea', 'New one']); return wrote(`${TIP} Try ₹99.`); });
    expect(await posts.runPostSlot(at('2026-12-28T10:03'))).toMatchObject({ posted: expect.any(String) });
    expect(brief()).toContain('IDEA: Yoga hosts: offer a 15 minute trial at ₹99');
    expect(JSON.parse(mockIdeas)).toEqual(['Second idea', 'New one']);
  });
  test('an idea stays on the list when its post did not go out', async () => {
    mockIdeas = JSON.stringify(['An idea']);
    mockTalk.mockResolvedValue(null);
    expect(await posts.runPostSlot(at('2026-12-28T10:03'))).toEqual({ skipped: 'ai_unavailable' });
    expect(await posts.runPostSlot(at('2026-12-28T10:08'))).toEqual({ skipped: 'ai_unavailable' }); // tried again
    expect(mockSaved).not.toHaveBeenCalled();
  });
  test('an idea she cannot turn into a post goes last, and the day\'s topic is posted instead', async () => {
    mockIdeas = JSON.stringify(['Share my number 9876543210', 'Second idea']);
    mockTalk.mockImplementation(async ({ question }) => wrote(question.includes('IDEA:') ? `${TIP} Call 9876543210.` : TIP));
    expect(await posts.runPostSlot(at('2026-12-28T10:03'))).toMatchObject({ posted: expect.any(String) });
    expect(brief(2)).toMatch(/getting bookings/);
    expect(JSON.parse(mockIdeas)).toEqual(['Second idea', 'Share my number 9876543210']);
  });
  test('empty lines and very long lines are tidied', async () => {
    expect(await posts.saveIdeas(['  a  b ', '', null, 'x'.repeat(900)])).toEqual(['a b', 'x'.repeat(400)]);
  });
});

test('a text that fails a check is written once more, told why, then the slot is let go', async () => {
  mockTalk.mockResolvedValue(wrote(`${TIP} 73% of clients agree.`));
  expect(await posts.runPostSlot(at('2026-12-28T10:03'))).toEqual({ skipped: 'not_good_enough' });
  expect(mockTalk).toHaveBeenCalledTimes(2);
  expect(brief(1)).toMatch(/could not be used: no numbers/);
  expect(mockStore.insertPost).not.toHaveBeenCalled();
});

test.each([
  ['a tag', `${TIP} Right @asha?`, /tags/], ['a hashtag', `${TIP} #hosts`, /hashtags/], ['a link', `${TIP} See https://x.com`, /links/],
  ['a competitor link', `${TIP} See calendly.com/x`, /links/], ['a phone number', `${TIP} Call 9876543210.`, /contact/], ['markdown', `**Tip** ${TIP}`, /plain/], ['a price', `${TIP} Charge ₹500.`, /numbers/],
  ['too short', 'Rest today.', /words/], ['a gap where a placeholder was', `${TIP} Say: I reply between  and , so wait for me.`, /in full/], ['a blank to fill in', `${TIP} Say: I reply by ____.`, /in full/], ['a product claim', `${TIP} Meeticulous sends it for you.`, /looking it up/],
  ['options nobody asked for', TIP, /not a poll/, ['a', 'b']],
])('never posted: %s', (_n, body, why, options = null) => { expect(posts.problemWith({ body, options })).toMatch(why); });

test('a pause with dots is not a gap', () => {
  expect(posts.problemWith({ body: `${TIP} And then ... silence.` })).toBeNull();
});

test('never the same post twice in other clothes', () => {
  expect(posts.problemWith({ body: TIP }, { recent: [TIP.replace('tonight', 'today')] })).toMatch(/too close/);
  expect(posts.problemWith({ body: TIP }, { recent: ['What is on your plate this week? One word is enough, mine is questions.'] })).toBeNull();
});
