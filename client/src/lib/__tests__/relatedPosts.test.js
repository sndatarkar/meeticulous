// client/src/lib/__tests__/relatedPosts.test.js
import { describe, it, expect } from 'vitest';
import { selectRelated } from '../relatedPosts';
import { BLOG_POSTS as ALL_POSTS } from '../../data/blogPosts';
import { isRetiredPath } from '../../data/retiredPosts';

const BLOG_POSTS = ALL_POSTS.filter((p) => !isRetiredPath(`/blog/${p.slug}`));

describe('selectRelated', () => {
  it('returns at most 4, never the current slug, no dupes', () => {
    for (const p of BLOG_POSTS) {
      const r = selectRelated(p.slug);
      expect(r.length).toBeLessThanOrEqual(4);
      expect(r).not.toContain(p.slug);
      expect(new Set(r).size).toBe(r.length);
    }
  });

  it('puts the primary cluster pillar first for a spoke', () => {
    expect(selectRelated('how-to-create-digital-products')[0]).toBe('digital-products');
  });

  it('does not self-link when the post is its own pillar', () => {
    const r = selectRelated('digital-products');
    expect(r).not.toContain('digital-products');
    expect(r.length).toBeGreaterThan(0);
  });

  it('never suggests a retired post, and a retired post has no suggestions', () => {
    const picks = BLOG_POSTS.flatMap((p) => selectRelated(p.slug));
    expect(picks.filter((s) => isRetiredPath(`/blog/${s}`))).toEqual([]);
    expect(selectRelated('zero-commission-bet')).toEqual([]);
  });

  it('returns [] for an unknown slug', () => {
    expect(selectRelated('does-not-exist')).toEqual([]);
  });

  it('leaves no published post an internal-link orphan', () => {
    const incoming = new Map(BLOG_POSTS.map((p) => [p.slug, 0]));
    for (const p of BLOG_POSTS) for (const s of selectRelated(p.slug)) incoming.set(s, (incoming.get(s) || 0) + 1);
    const orphans = [...incoming].filter(([, n]) => n === 0).map(([s]) => s);
    expect(orphans).toEqual([]);
  });
});
