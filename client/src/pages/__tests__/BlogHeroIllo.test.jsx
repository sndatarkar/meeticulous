import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { heroIllo } from '../BlogPost';
import { BLOG_POSTS } from '../../data/blogPosts';

const PUBLIC = join(__dirname, '..', '..', '..', 'public');
const SRC = readFileSync(join(__dirname, '..', 'BlogPost.jsx'), 'utf8');
const mapped = [...SRC.slice(SRC.indexOf('const HERO_ILLO'), SRC.indexOf('};', SRC.indexOf('const HERO_ILLO')))
  .matchAll(/'([a-z0-9-]+)':/g)].map((m) => m[1]);

describe('heroIllo', () => {
  it('maps a known slug to its illustration and anything else to availability', () => {
    expect(heroIllo('how-to-get-clients')).toBe('/brand/ds/04-illustrations/mt-illo-group-light.svg');
    expect(heroIllo('no-such-post')).toBe('/brand/ds/04-illustrations/mt-illo-availability-light.svg');
  });

  it('points every mapped slug at a real post and a real illustration file', () => {
    expect(mapped.length).toBeGreaterThan(0);
    for (const slug of mapped) {
      expect(BLOG_POSTS.some((p) => p.slug === slug), slug).toBe(true);
      expect(existsSync(join(PUBLIC, heroIllo(slug))), heroIllo(slug)).toBe(true);
    }
  });
});
