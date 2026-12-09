import { describe, expect, test } from 'vitest';
import {
  cleanCode, progressOf, statusLine, shelfBadges, teamBadges, nextUp, sortShelf, earnActionOf,
  matchesFilter, storyLines, badgePath, guestLabel, CODE_CHARS,
} from '../pages/grow/badges/badgeModel';

const B = (o) => ({ id: o.slug, name: o.slug, earned: false, manual: false, warning: false, steps: [], earn_action: null, ...o });
const count = (current, target, met = false) => ({ kind: 'count', current, target, met, label: 'x' });

describe('badgeModel', () => {
  test('code alphabet matches the server (31, no look-alikes) and cleanCode drops the rest', () => {
    expect(CODE_CHARS).toHaveLength(31);
    expect(cleanCode('k7 mp-4x')).toBe('K7MP4X');
    expect(cleanCode('O0I1L')).toBe('');
  });

  test('progress: earned 100, count steps proportional, flags 0/100, unmet capped at 99', () => {
    expect(progressOf(B({ slug: 'a', earned: true }))).toBe(100);
    expect(progressOf(B({ slug: 'a', steps: [count(18, 100)] }))).toBe(18);
    expect(progressOf(B({ slug: 'a', steps: [count(18, 25), { kind: 'zero', met: true }] }))).toBe(86);
    expect(progressOf(B({ slug: 'a', steps: [count(100, 100)] }))).toBe(99);
    expect(progressOf(B({ slug: 'a', steps: [{ kind: 'flag', met: false }] }))).toBe(0);
  });

  test('status line: earned date, "N to go", action time, team', () => {
    expect(statusLine(B({ slug: 'a', earned: true, assigned_at: '2026-12-09T10:00:00Z' }))).toBe('Earned 9 Dec 2026');
    expect(statusLine(B({ slug: 'a', steps: [count(18, 100)] }))).toBe('82 to go');
    expect(statusLine(B({ slug: 'a', earn_action: 'business_email', steps: [{ kind: 'flag', met: false }] }))).toBe('About 1 minute');
    expect(statusLine(B({ slug: 'a', manual: true }))).toBe('Picked by the team');
  });

  test('shelf: no warning badge, team badges only once held', () => {
    const list = [
      B({ slug: 'needs-improvement', warning: true, earned: true }),
      B({ slug: 'top', manual: true }),
      B({ slug: 'top2', manual: true, earned: true }),
      B({ slug: 'auto' }),
    ];
    expect(shelfBadges(list).map((b) => b.slug)).toEqual(['top2', 'auto']);
    expect(teamBadges(list).map((b) => b.slug)).toEqual(['top']);
  });

  test('earn action only for unearned badges with a known key', () => {
    expect(earnActionOf(B({ slug: 'a', earn_action: 'go_pro' }))?.to).toBe('/dashboard/upgrade');
    expect(earnActionOf(B({ slug: 'a', earn_action: 'go_pro', earned: true }))).toBeNull();
    expect(earnActionOf(B({ slug: 'a', earn_action: 'nope' }))).toBeNull();
  });

  test('next up: inline quick win beats a closer badge', () => {
    const list = [
      B({ slug: 'close', earn_action: 'share_page', steps: [count(90, 100)] }),
      B({ slug: 'email', earn_action: 'business_email' }),
      B({ slug: 'time', steps: [count(300, 365)] }),
    ];
    expect(nextUp(list).slug).toBe('email');
    expect(nextUp([list[0], list[2]]).slug).toBe('close');
  });

  test('sort: earned (newest first), then closest', () => {
    const list = [
      B({ slug: 'far', steps: [count(1, 100)] }),
      B({ slug: 'old', earned: true, assigned_at: '2026-01-01' }),
      B({ slug: 'near', steps: [count(90, 100)] }),
      B({ slug: 'new', earned: true, assigned_at: '2026-12-01' }),
    ];
    expect(sortShelf(list).map((b) => b.slug)).toEqual(['new', 'old', 'near', 'far']);
  });

  test('filters', () => {
    const b = B({ slug: 'custom-domain-email', steps: [count(1, 2)] });
    expect(matchesFilter(b, 'Trust')).toBe(true);
    expect(matchesFilter(b, 'In progress')).toBe(true);
    expect(matchesFilter(b, 'Earned')).toBe(false);
  });

  test('story lines balance, short names stay one line', () => {
    expect(storyLines('Business Email Verified')).toEqual(['Business Email', 'Verified']);
    expect(storyLines('Five-Star Host')).toEqual(['Five-Star Host']);
  });

  test('paths and guest label', () => {
    expect(badgePath('reliable-host')).toBe('/dashboard/grow/badges/reliable-host');
    expect(guestLabel(B({ slug: 'custom-domain-email', name: 'Business Email Verified' }), 'ashaphysio.in'))
      .toBe('Business Email Verified · ashaphysio.in');
  });
});
