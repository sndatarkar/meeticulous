import { describe, it, expect } from 'vitest';
import { pluralize, titleCase, visitWord, leaderboardSeo } from './leaderboardSeo';

const board = (o = {}) => ({
  total: 7, updated_at: '2026-12-11T06:00:00Z',
  profession: { slug: 'physiotherapist', label: 'Physiotherapist' },
  city: { slug: 'nagpur', name: 'nagpur' },
  hosts: [{ name: 'Asha', rating: 4.9 }, { name: 'Ravi' }, { name: 'Meera' }],
  ...o,
});

describe('leaderboard naming', () => {
  it('pluralises professions people search for', () => {
    expect(pluralize('Physiotherapist')).toBe('Physiotherapists');
    expect(pluralize('Life Coach')).toBe('Life Coaches');
    expect(pluralize('Music Academy')).toBe('Music Academies');
    expect(pluralize('CAREER COUNSELLING')).toBe('Career Counselling Experts');
    expect(titleCase('AI engineer')).toBe('AI Engineer');
  });

  it('calls the visit what the customer calls it', () => {
    expect(visitWord('Dentist')).toBe('appointment');
    expect(visitWord('Gynecologist')).toBe('appointment');
    expect(visitWord('Physiotherapist')).toBe('session');
  });

  it('live hub says "Top"; maps to the weekly /lists slug', () => {
    const s = leaderboardSeo(board({ total: 12 }));
    expect(s.h1).toBe('Top Physiotherapists in Nagpur');
    expect(s.featured).toBe(false);
    expect(s.title).toBe('Top Physiotherapists in Nagpur: Live Leaderboard');
    expect(s.listSlug).toBe('best-physiotherapists-in-nagpur');
    expect(s.title.length).toBeLessThanOrEqual(60);
    expect(s.description.length).toBeLessThanOrEqual(160);
    expect(s.h2Top).toBe('Top 3 physiotherapists in Nagpur');
  });

  it('answers "who is the best" with the real #1', () => {
    const s = leaderboardSeo(board());
    expect(s.faqs[0].q).toBe('Who is the best physiotherapist in Nagpur?');
    expect(s.faqs[0].a).toMatch(/^Asha ranks #1 in Nagpur.*rated 4\.9/);
  });

  it('never says "top 1"', () => {
    const s = leaderboardSeo(board({ total: 1, hosts: [{ name: 'Asha' }] }));
    expect(s.h2Top).toBe('Top-ranked physiotherapist in Nagpur');
    expect(s.description).not.toMatch(/top 1 /i);
  });

  it('falls back to India / Professionals with no filter', () => {
    expect(leaderboardSeo(board({ profession: null, city: null, total: 10 })).h1).toBe('Top Professionals in India');
    expect(leaderboardSeo(board({ profession: null, city: null })).listSlug).toBe('best-professionals-in-india');
  });

  it('under ten ranked hosts the heading says "Featured", the title keeps "Top"', () => {
    const s = leaderboardSeo(board({ profession: null, city: null, total: 4 }));
    expect(s.featured).toBe(true);
    expect(s.h1).toBe('Featured professionals in India');
    expect(s.title).toBe('Top Professionals in India: Live Leaderboard | Meeticulous');
    expect(leaderboardSeo(null).featured).toBe(false); // loading: no claim either way
  });
});
