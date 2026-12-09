import { describe, it, expect } from 'vitest';
import { spaceRobots } from '../communitySeo.js';

// Thin community spaces are noindex below 3 indexable threads (mirrors server spaceIndexable).
describe('spaceRobots', () => {
  it('noindex under 3 indexable threads, index at 3', () => {
    const t = (is_indexable) => ({ is_indexable });
    expect(spaceRobots([])).toBe('noindex,follow');
    expect(spaceRobots([t(true), t(true), t(false)])).toBe('noindex,follow');
    expect(spaceRobots([t(true), t(true), t(true)])).toBe('index,follow');
  });
});
