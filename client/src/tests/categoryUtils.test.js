import { describe, it, expect } from 'vitest';
import { getCategoryRules, groupCategories, categoryLabel } from '../utils/categoryUtils';

// Rules come from the plan's live limits.categories value (GET /host/categories
// returns it): 0 = locked, N = up to N, -1 = unlimited. No plan slugs.
describe('getCategoryRules', () => {
  it('-1 is unlimited', () => {
    expect(getCategoryRules(-1)).toEqual({ locked: false, max: Infinity });
  });
  it('a positive limit allows that many', () => {
    expect(getCategoryRules(1)).toEqual({ locked: false, max: 1 });
    expect(getCategoryRules(3)).toEqual({ locked: false, max: 3 });
  });
  it('0 is locked', () => {
    expect(getCategoryRules(0)).toEqual({ locked: true, max: 0 });
  });
  it('a missing limit is locked (fail closed; the server decides anyway)', () => {
    expect(getCategoryRules(undefined).locked).toBe(true);
  });
});

describe('groupCategories', () => {
  it('groups by group_label preserving first-seen order', () => {
    const list = [
      { slug: 'a', label: 'A', group_label: 'G1' },
      { slug: 'b', label: 'B', group_label: 'G2' },
      { slug: 'c', label: 'C', group_label: 'G1' },
    ];
    const groups = groupCategories(list);
    expect(groups.map((g) => g.group)).toEqual(['G1', 'G2']);
    expect(groups[0].items.map((i) => i.slug)).toEqual(['a', 'c']);
  });
});

describe('categoryLabel', () => {
  const list = [{ slug: 'career-coach', label: 'Career Coach' }];
  it('returns the label from the list when present', () => {
    expect(categoryLabel('career-coach', list)).toBe('Career Coach');
  });
  it('prettifies the slug when not in the list', () => {
    expect(categoryLabel('life-coach', list)).toBe('Life Coach');
  });
  it('returns empty string for a falsy slug', () => {
    expect(categoryLabel('', list)).toBe('');
  });
});
