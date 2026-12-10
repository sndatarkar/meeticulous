import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  professionGraphJsonLd, comparisonGraphJsonLd, glossaryTermJsonLd,
  definedTermSetJsonLd, faqJsonLd, toolAppJsonLd, marketingEntityJsonLd, ORG_SAME_AS,
} from '../seo';
import { reviewedOn, formatReviewDate, pageDate, REVIEWED } from '../../data/pageReviews';
import PAGE_DATES from '../../data/pageDates.json';
import { getHelpDoc } from '../../content/helpDocs';
import PageByline from '../../components/common/PageByline';

// Audit M-1: founder byline on marketing pages — schema half + visible half.
const PERSON_ID = 'https://meeticulous.com/sndatarkar#person';
const graphOf = (ld) => ld['@graph'];
const typed = (graph, t) => graph.filter((n) => n && n['@type'] === t);

const expectBylineGraph = (ld) => {
  const g = graphOf(ld);
  const [person] = typed(g, 'Person');
  expect(person).toMatchObject({ '@id': PERSON_ID, name: 'Shubham Datarkar', jobTitle: 'Founder' });
  expect(person.sameAs).toContain('https://linkedin.com/in/sndatarkar');
  const [page] = typed(g, 'WebPage');
  expect(page).toMatchObject({
    author: { '@id': PERSON_ID },
    reviewedBy: { '@id': PERSON_ID },
  });
  expect(page.dateModified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(page.lastReviewed).toBe(page.dateModified);
};

describe('founder byline JSON-LD', () => {
  it('profession / feature graph carries the byline', () => {
    expectBylineGraph(professionGraphJsonLd({ canonical: 'https://meeticulous.com/for/lawyers', name: 'x', faqs: [{ q: 'q', a: 'a' }] }));
  });

  it('comparison graph carries the byline', () => {
    expectBylineGraph(comparisonGraphJsonLd({ canonical: 'https://meeticulous.com/compare/calendly-alternative', name: 'x' }));
  });

  it('glossary term graph carries the byline', () => {
    expectBylineGraph(glossaryTermJsonLd({ slug: 'no-show', term: 'No-show', definition: 'd' }));
  });

  it('glossary index inlines the Person', () => {
    const ld = definedTermSetJsonLd({ name: 'g', terms: [] });
    expect(ld.author).toMatchObject({ '@type': 'Person', '@id': PERSON_ID });
    expect(ld.dateModified).toBe(reviewedOn('/glossary'));
  });

  it('faqJsonLd adds the byline only when asked (it is shared by unreviewed pages)', () => {
    expect(faqJsonLd({ faqs: [{ q: 'q', a: 'a' }] }).author).toBeUndefined();
    const ld = faqJsonLd({ faqs: [{ q: 'q', a: 'a' }], reviewedUrl: 'https://meeticulous.com/help' });
    expect(ld.author['@id']).toBe(PERSON_ID);
    expect(ld.dateModified).toBe(reviewedOn('/help'));
  });

  it('static marketing pages: canonical Organization (sameAs) + byline', () => {
    const ld = marketingEntityJsonLd('/pricing');
    expectBylineGraph(ld);
    const [org] = typed(graphOf(ld), 'Organization');
    expect(org).toMatchObject({ '@id': 'https://meeticulous.com/#organization', sameAs: ORG_SAME_AS });
    expect(typed(graphOf(ld), 'WebPage')[0]).toMatchObject({ '@id': 'https://meeticulous.com/pricing#webpage', url: 'https://meeticulous.com/pricing' });
    expect(typed(graphOf(marketingEntityJsonLd('/')), 'WebPage')[0].url).toBe('https://meeticulous.com/');
  });

  it('static marketing pages: byline:false is the Organization alone; date overrides', () => {
    expect(graphOf(marketingEntityJsonLd('/explore', { byline: false })).map((n) => n['@type'])).toEqual(['Organization']);
    expect(typed(graphOf(marketingEntityJsonLd('/changelog', { date: '2026-12-01' })), 'WebPage')[0].dateModified).toBe('2026-12-01');
  });

  it('leaves out-of-scope builders alone (tools)', () => {
    const ld = toolAppJsonLd({ canonical: 'https://meeticulous.com/tools/x', name: 'x' });
    expect(JSON.stringify(ld)).not.toContain(PERSON_ID);
  });
});

describe('review dates', () => {
  it('normalises full URLs and trailing slashes', () => {
    expect(reviewedOn('https://meeticulous.com/for/lawyers/')).toBe(reviewedOn('/for/lawyers'));
  });

  // Readiness 2026-12-10: dates come from the page's own git history, not one bulk date.
  it('uses the page source date: exact route, else its App.jsx pattern', () => {
    expect(reviewedOn('/for/lawyers')).toBe(PAGE_DATES['/for/lawyers']);
    expect(pageDate('/for/coaches')).toBe(PAGE_DATES['/for/:profession']);
    expect(pageDate('/glossary/no-show')).toBe(PAGE_DATES['/glossary/:slug']);
    for (const d of Object.values(PAGE_DATES)) expect(d).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('an explicit re-review later than the code date wins', () => {
    REVIEWED['/for/lawyers'] = '2099-01-01';
    try { expect(reviewedOn('/for/lawyers')).toBe('2099-01-01'); } finally { delete REVIEWED['/for/lawyers']; }
  });

  it('formats without locale so prerender and hydration agree', () => {
    expect(formatReviewDate('2026-12-09')).toBe('9 Dec 2026');
  });

  it('help docs expose their front-matter last_verified', () => {
    expect(getHelpDoc('becoming-a-host').lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('<PageByline />', () => {
  it('names the founder, links his profile, and shows a machine-readable date', () => {
    render(<MemoryRouter initialEntries={['/for/lawyers']}><PageByline /></MemoryRouter>);
    const iso = reviewedOn('/for/lawyers');
    expect(screen.getByText(/Reviewed by/).textContent.replace(/\s+/g, ' ')).toBe(`Reviewed by Shubham Datarkar, Founder · Updated ${formatReviewDate(iso)}`);
    expect(screen.getByRole('link', { name: 'Shubham Datarkar' }).getAttribute('href')).toBe('/sndatarkar');
    expect(document.querySelector('time').getAttribute('datetime')).toBe(iso);
  });
});

// Schema must match what a reader sees: a page file that emits the byline schema
// must also render <PageByline />, or Google sees an author the page never shows.
describe('every page emitting the byline schema renders it', () => {
  const pagesDir = join(dirname(fileURLToPath(import.meta.url)), '../../pages');
  const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(d, e.name)) : /\.jsx$/.test(e.name) ? [join(d, e.name)] : []);
  const EMITS = /marketingEntityJsonLd\((?![^)]*byline: false)|professionGraphJsonLd\(|comparisonGraphJsonLd\(|glossaryTermJsonLd\(|definedTermSetJsonLd\(|reviewedUrl:/;
  const files = walk(pagesDir).filter((f) => EMITS.test(readFileSync(f, 'utf8')));

  it('finds the marketing templates', () => {
    expect(files.length).toBeGreaterThanOrEqual(35);
  });

  it.each(files.map((f) => [f.slice(pagesDir.length + 1)]))('%s', (rel) => {
    expect(readFileSync(join(pagesDir, rel), 'utf8')).toMatch(/<PageByline\b/);
  });
});
