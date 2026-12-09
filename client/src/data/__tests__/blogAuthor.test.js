import { describe, it, expect } from 'vitest';
import { blogAuthor, AUTHOR } from '../blogPosts.js';
import { FOUNDER } from '../pageReviews.js';
import { articleGraphJsonLd } from '../../utils/seo.js';

// Audit B-2: one founder entity across blog + marketing bylines; other authors stay themselves.
describe('blogAuthor', () => {
  it('maps both stored spellings of the founder to the ONE founder Person', () => {
    expect(blogAuthor('Shubham N Datarkar')).toBe(AUTHOR);
    expect(blogAuthor('Shubham Datarkar')).toBe(AUTHOR);
    expect(AUTHOR.name).toBe(FOUNDER.name);
    expect(AUTHOR.id).toBe('https://meeticulous.com/sndatarkar#person');
    expect(AUTHOR.sameAs).toEqual(FOUNDER.sameAs);
  });

  it('keeps any other author truthful: own name, no borrowed link or sameAs', () => {
    expect(blogAuthor('Aastha Nikhare')).toEqual({ name: 'Aastha Nikhare' });
    expect(blogAuthor('')).toBeNull();
  });

  it('BlogPosting author points at the founder #person @id', () => {
    const g = articleGraphJsonLd({ url: 'https://meeticulous.com/blog/x', headline: 'X', author: blogAuthor('Shubham N Datarkar') })['@graph'];
    const post = g.find((n) => n['@type'] === 'BlogPosting');
    expect(post.author).toEqual({ '@id': 'https://meeticulous.com/sndatarkar#person' });
    expect(g.find((n) => n['@type'] === 'Person').name).toBe('Shubham Datarkar');
  });

  it('a non-founder Person gets its own page-scoped @id, no founder sameAs', () => {
    const g = articleGraphJsonLd({ url: 'https://meeticulous.com/blog/y', headline: 'Y', author: blogAuthor('Guest Writer') })['@graph'];
    const person = g.find((n) => n['@type'] === 'Person');
    expect(person['@id']).toBe('https://meeticulous.com/blog/y#author');
    expect(person.sameAs).toBeUndefined();
  });
});
