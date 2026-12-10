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

  it('"A & B" → two Persons: founder entity + host co-author linked to her own page', () => {
    const both = blogAuthor('Shubham Datarkar & Aastha Nikhare');
    expect(both).toHaveLength(2);
    expect(both[0]).toBe(AUTHOR);
    expect(both[1]).toEqual({ id: 'https://meeticulous.com/aastha-nikhare#person', name: 'Aastha Nikhare', url: 'https://meeticulous.com/aastha-nikhare' });
  });

  it('co-authored BlogPosting author is an array of both Person refs, each with a Person node', () => {
    const g = articleGraphJsonLd({ url: 'https://meeticulous.com/blog/z', headline: 'Z', author: blogAuthor('Shubham Datarkar & Aastha Nikhare') })['@graph'];
    const post = g.find((n) => n['@type'] === 'BlogPosting');
    expect(post.author).toEqual([
      { '@id': 'https://meeticulous.com/sndatarkar#person' },
      { '@id': 'https://meeticulous.com/aastha-nikhare#person' },
    ]);
    const people = g.filter((n) => n['@type'] === 'Person');
    expect(people.map((p) => p.name)).toEqual(['Shubham Datarkar', 'Aastha Nikhare']);
    expect(people[1].url).toBe('https://meeticulous.com/aastha-nikhare');
    expect(people[1].sameAs).toBeUndefined();
  });
});
