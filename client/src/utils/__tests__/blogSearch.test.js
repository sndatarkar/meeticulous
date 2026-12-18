import { describe, it, expect } from 'vitest';
import { searchPosts } from '../blogSearch';
import { SEARCH_HINT, topicOf } from '../../data/blogIndex';

// Real titles and summaries, cut short.
const POSTS = [
  ['how-to-get-clients-as-a-consultant', 'How to Get Clients as a Consultant in India: 12 Ways', 'Find B2B leads and turn interest into paid bookings.'],
  ['how-to-start-online-yoga-classes', 'How to Start Yoga Classes Online in India: Batches & UPI', 'Price monthly batches and collect fees by UPI.'],
  ['seo-marketing-for-law-firms', 'SEO Marketing for Law Firms: 2026 Growth Playbook', 'Win with practice-area pages and local SEO.'],
  ['how-to-ask-clients-for-feedback', 'How to Get Feedback From Clients: Templates + Timing', 'When to ask, what to ask.'],
  ['how-to-ask-customers-for-reviews', 'How to Ask Customers for Reviews (Without Sounding Needy)', 'Sharing a Google review link.'],
  ['digital-products', 'Digital Products: Meaning, Types and Examples (India)', 'How GST treats them in India.'],
].map(([slug, title, excerpt]) => ({ slug, title, excerpt }));
const find = (q) => searchPosts(POSTS, q, (s) => topicOf(s).label);
const hits = (q) => find(q).hits.map((p) => p.slug);

describe('searchPosts', () => {
  it.each([
    ['lawyer', 'seo-marketing-for-law-firms'],
    ['Lawyers', 'seo-marketing-for-law-firms'],
    ['lawer', 'seo-marketing-for-law-firms'],
    ['classes yoga', 'how-to-start-online-yoga-classes'],
    ['how to start yoga', 'how-to-start-online-yoga-classes'],
    ['pricing', 'how-to-start-online-yoga-classes'],
    ['yo', 'how-to-start-online-yoga-classes'],
    ['tax', 'digital-products'],
    ['reviws', 'how-to-ask-customers-for-reviews'],
    ['google reviews', 'how-to-ask-customers-for-reviews'],
  ])('finds "%s"', (q, slug) => expect(hits(q)).toContain(slug));

  it('puts the closest guide first when no guide has every word', () => {
    const { hits: none, near } = find('get clients yoga');
    expect(none).toEqual([]);
    expect(near[0].slug).toBe('how-to-start-online-yoga-classes');
  });

  it('finds nothing for a subject no guide covers', () => {
    expect(find('doctor')).toEqual({ hits: [], near: [] });
    expect(find('salon')).toEqual({ hits: [], near: [] });
  });

  it('does not match a short word inside a longer one', () => {
    expect(hits('ca')).toEqual([]);
  });

  it('returns every guide for filler words alone', () => expect(hits('how to')).toHaveLength(POSTS.length));

  it('finds a guide for every word in the search hint', () => {
    SEARCH_HINT.replace('Try', '').split(/,| or /).forEach((w) => expect(hits(w)).not.toEqual([]));
  });
});
