'use strict';
const { tierRank, requiredRank, isUnlocked, postToTeaser, maxTierRank, PAID_BASE } =
  require('../../../services/community/entitlement');

const free = { type: 'free', price_inr: null };
const pro = { type: 'paid', price_inr: 299 };
const premium = { type: 'paid', price_inr: 999 };
const tierById = { tf: free, tp: pro, tx: premium };

describe('tierRank ladder', () => {
  test('public < free < pro < premium', () => {
    expect(tierRank(null)).toBe(0);
    expect(tierRank(free)).toBeLessThan(tierRank(pro));
    expect(tierRank(pro)).toBeLessThan(tierRank(premium));
    expect(tierRank(free)).toBeLessThan(PAID_BASE); // any paid beats any free
  });
});

describe('requiredRank', () => {
  test('public=0, free_subscribers=free rank, tier=that tier rank', () => {
    expect(requiredRank({ audience: 'public' }, tierById)).toBe(0);
    expect(requiredRank({ audience: 'free_subscribers' }, tierById)).toBe(tierRank(free));
    expect(requiredRank({ audience: 'tier', audience_tier_id: 'tx' }, tierById)).toBe(tierRank(premium));
  });
  test('missing tier and unknown audience fail closed to paid floor', () => {
    expect(requiredRank({ audience: 'tier', audience_tier_id: 'gone' }, tierById)).toBe(PAID_BASE);
    expect(requiredRank({ audience: 'weird' }, tierById)).toBe(PAID_BASE);
  });
});

describe('isUnlocked matrix', () => {
  const premiumPost = { audience: 'tier', audience_tier_id: 'tx' };
  const freePost = { audience: 'free_subscribers' };
  const publicPost = { audience: 'public' };
  test('public viewer sees only public', () => {
    expect(isUnlocked(publicPost, 0, tierById)).toBe(true);
    expect(isUnlocked(freePost, 0, tierById)).toBe(false);
    expect(isUnlocked(premiumPost, 0, tierById)).toBe(false);
  });
  test('free subscriber unlocks public + free, not paid', () => {
    const r = tierRank(free);
    expect(isUnlocked(freePost, r, tierById)).toBe(true);
    expect(isUnlocked(premiumPost, r, tierById)).toBe(false);
  });
  test('pro member sees premium as LOCKED (below tier)', () => {
    expect(isUnlocked(premiumPost, tierRank(pro), tierById)).toBe(false);
  });
  test('premium member unlocks everything below incl. free + pro', () => {
    const r = tierRank(premium);
    expect(isUnlocked(publicPost, r, tierById)).toBe(true);
    expect(isUnlocked(freePost, r, tierById)).toBe(true);
    expect(isUnlocked({ audience: 'tier', audience_tier_id: 'tp' }, r, tierById)).toBe(true);
    expect(isUnlocked(premiumPost, r, tierById)).toBe(true);
  });
});

describe('postToTeaser withholds gated content', () => {
  const item = {
    id: '1', title: 'Secret', body: 'the real body text that must not leak',
    audience: 'tier', comment_count: 7,
    media: [{ url: 'https://cdn/secret.jpg' }],
  };
  const t = postToTeaser(item, { requiredTier: { name: 'Premium' }, teaserLine: 'Join to read' });
  test('no body, no media bytes reach the teaser', () => {
    expect(t.body).toBe('');
    expect(t.media).toEqual([]);
    expect(JSON.stringify(t)).not.toContain('the real body text');
    expect(JSON.stringify(t)).not.toContain('secret.jpg');
  });
  test('keeps lock chip + teaser preview, marks locked', () => {
    expect(t.locked).toBe(true);
    expect(t.lock.tier_name).toBe('Premium');
    expect(t.teaser).toBe('Join to read');
  });
  test('no teaser line: says so, and shows none of the body', () => {
    const t2 = postToTeaser(item, { requiredTier: { name: 'Premium' } });
    expect(t2.teaser).toBe('Members-only post');
    expect(JSON.stringify(t2)).not.toContain(item.body.slice(0, 20));
  });
});

describe('postToTeaser lock details', () => {
  const words = (n) => Array(n).fill('secretword').join(' ');
  const item = { id: '1', audience: 'tier', body: words(450), media: [{ url: 'https://cdn/a.jpg' }, { url: 'https://cdn/b.jpg' }] };
  test('counts photos and reading time before the content is withheld', () => {
    const t = postToTeaser(item, { requiredTier: { ...pro, name: 'Pro' }, tierOpen: true, memberCount: 12 });
    expect(t.lock).toEqual({ audience: 'tier', tier_name: 'Pro', tier_price_inr: 299, tier_open: true, media_count: 2, read_minutes: 2, member_count: 12 });
    expect(t.body).toBe('');
    expect(t.media).toEqual([]);
    expect(JSON.stringify(t)).not.toMatch(/secretword|cdn/);
  });
  test('an empty or very short post is one minute, with no photos', () => {
    expect(postToTeaser({ id: '1' }).lock).toMatchObject({ read_minutes: 1, media_count: 0 });
    expect(postToTeaser({ id: '1', body: 'hi', media: null }).lock).toMatchObject({ read_minutes: 1, media_count: 0 });
  });
  test('a tier nobody can join yet keeps its name but shows no price', () => {
    expect(postToTeaser(item, { requiredTier: { ...pro, name: 'Pro' }, tierOpen: false }).lock).toMatchObject({ tier_name: 'Pro', tier_price_inr: null, tier_open: false });
    expect(postToTeaser(item, { requiredTier: { ...free, name: 'Free' }, tierOpen: false }).lock).toMatchObject({ tier_price_inr: null, tier_open: false });
  });
  test('an unknown tier, or a post for free subscribers, does not claim to be open or closed', () => {
    expect(postToTeaser(item).lock.tier_open).toBeNull();
    expect(postToTeaser({ id: '1', audience: 'free_subscribers' }, { tierOpen: false }).lock.tier_open).toBeNull();
  });
  test('a free tier costs 0; an unknown tier or count is null, never a made-up number', () => {
    expect(postToTeaser(item, { requiredTier: { ...free, name: 'Free' } }).lock.tier_price_inr).toBe(0);
    expect(postToTeaser(item).lock).toMatchObject({ tier_name: null, tier_price_inr: null, member_count: null });
    expect(postToTeaser(item, { memberCount: 0 }).lock.member_count).toBe(0);
  });
});

describe('maxTierRank query', () => {
  const fakeDb = (rows, error = null) => ({
    from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ in: () => ({ data: rows, error }) }) }) }) }),
  });
  test('returns highest current tier rank', async () => {
    const db = fakeDb([{ tier: free }, { tier: premium }]);
    expect(await maxTierRank(db, { hostId: 'h', viewerId: 'v' })).toBe(tierRank(premium));
  });
  test('no viewer, no rows, or error -> public rank 0 (fail closed)', async () => {
    expect(await maxTierRank(fakeDb([]), { hostId: 'h', viewerId: 'v' })).toBe(0);
    expect(await maxTierRank(fakeDb(null, { message: 'boom' }), { hostId: 'h', viewerId: 'v' })).toBe(0);
    expect(await maxTierRank(fakeDb([{ tier: premium }]), { hostId: 'h', viewerId: null })).toBe(0);
  });
});
