// Links to retired blog posts 301 to /blog: the reader loses the page they asked for and
// the live posts lose the link. 271 of these built up before this test (2026-12-17).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { PAGE_GUIDES } from '../pageGuides';
import { BLOG_POSTS } from '../blogPosts';
import { TEMPLATE_SECTIONS } from '../messageTemplates';
import { isRetiredPath } from '../retiredPosts';

const posts = new Set(BLOG_POSTS.map((p) => p.slug));
const anchors = new Set(TEMPLATE_SECTIONS.map((s) => s.id));
const liveBodies = BLOG_POSTS.filter((p) => !isRetiredPath(`/blog/${p.slug}`));

describe('internal links', () => {
  it('knows what is retired', () => {
    expect(isRetiredPath('/blog/topmate-commission')).toBe(true);
    expect(isRetiredPath('/blog/topmate-commission/#x')).toBe(true);
    expect(isRetiredPath('/blog/how-to-get-clients')).toBe(false);
    expect(isRetiredPath('/features/payments')).toBe(false);
  });

  it('page guides only point at live posts or other pages, never at themselves', () => {
    const bad = [];
    for (const [page, guides] of Object.entries(PAGE_GUIDES)) {
      for (const g of guides) {
        const to = g.to || `/blog/${g.slug}`;
        if (isRetiredPath(to) || to === page || (g.slug && !posts.has(g.slug))) bad.push(`${page} -> ${to}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('every /templates#section link has a section', () => {
    const src = JSON.stringify(PAGE_GUIDES) + JSON.stringify(liveBodies);
    const used = [...src.matchAll(/\/templates#([a-z-]+)/g)].map((m) => m[1]);
    expect(used.length).toBeGreaterThan(0);
    expect(used.filter((id) => !anchors.has(id))).toEqual([]);
  });

  it('live posts do not link to retired ones', () => {
    const bad = liveBodies.flatMap((p) => [...JSON.stringify(p.body).matchAll(/\]\((\/blog\/[^)\s]+)\)/g)]
      .filter((m) => isRetiredPath(m[1])).map((m) => `${p.slug} -> ${m[1]}`));
    expect(bad).toEqual([]);
  });

  it('no page or component hard-codes a link to a retired post', () => {
    const root = path.resolve(__dirname, '../..');
    const files = fs.readdirSync(root, { recursive: true }).map(String)
      .filter((f) => /\.jsx?$/.test(f) && !/__tests__|[\\/]tests[\\/]|blogPosts\.js$/.test(f));
    const bad = files.flatMap((f) => [...fs.readFileSync(path.join(root, f), 'utf8').matchAll(/["'`](\/blog\/[a-z0-9-]+)/g)]
      .filter((m) => isRetiredPath(m[1]))
      .map((m) => `${f} -> ${m[1]}`));
    expect(bad).toEqual([]);
  }, 30000); // reads every source file: slow on a busy machine
});
