import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { blogImageProps } from '../blogImage';

describe('blogImageProps', () => {
  it('offers every width for art made by setBlogImage.js', () => {
    const p = blogImageProps('https://x/blog/a-1b2c3d4e-1600.webp', '100vw');
    expect(p.src).toBe('https://x/blog/a-1b2c3d4e-1600.webp');
    expect(p.srcSet).toContain('https://x/blog/a-1b2c3d4e-480.webp 480w');
    expect(p.srcSet).toContain('-1600.webp 1600w');
    expect(p.sizes).toBe('100vw');
  });

  it('leaves any other URL alone, since it has no smaller copies', () => {
    expect(blogImageProps('https://x/photo.jpg', '100vw')).toEqual({ src: 'https://x/photo.jpg' });
  });

  it('uses the same widths the upload script makes', () => {
    const list = (f) => readFileSync(resolve(process.cwd(), f), 'utf8').match(/const WIDTHS = (\[.*?\])/)[1];
    expect(list('src/utils/blogImage.js')).toBe(list('../server/scripts/setBlogImage.js'));
  });
});
