import { describe, it, expect } from 'vitest';
import { readFilters, exploreHref, hasSearch, tabHref, chooseHref } from '../exploreUrl';

describe('exploreUrl', () => {
  it('ignores bad values instead of failing', () => {
    expect(readFilters(new URLSearchParams('page=999&price=abc&mode=hybrid&service=x')))
      .toEqual({ q: '', category: '', service: '', city: '', mode: '', price: '', kind: '', page: 8 });
    expect(readFilters(new URLSearchParams('page=-3')).page).toBe(1);
  });

  it('reads every filter', () => {
    expect(readFilters(new URLSearchParams('q= yoga &category=yoga-teacher&service=session&city=Nagpur&mode=offline&price=free&page=2')))
      .toEqual({ q: 'yoga', category: 'yoga-teacher', service: 'session', city: 'Nagpur', mode: 'offline', price: 'free', kind: '', page: 2 });
  });

  it('builds short addresses', () => {
    expect(exploreHref('services', { q: 'yoga', city: 'Nagpur', page: 1 })).toBe('/explore/services?q=yoga&city=Nagpur');
    expect(exploreHref('services', {})).toBe('/explore/services');
    expect(exploreHref('services', { q: 'yoga', page: 2 })).toBe('/explore/services?q=yoga&page=2');
  });

  it('keeps campaign tags and replaces the parameters it owns', () => {
    expect(exploreHref('services', { q: 'yoga' }, new URLSearchParams('utm_source=ig&q=old')))
      .toBe('/explore/services?q=yoga&utm_source=ig');
  });

  it('knows a search or filter from plain browsing', () => {
    expect(hasSearch(readFilters(new URLSearchParams('page=2')), 'services')).toBe(false);
    expect(hasSearch(readFilters(new URLSearchParams('mode=online')), 'services')).toBe(true);
  });

  it('a remembered city is a search on Services but not on Courses, which has no city', () => {
    const filters = readFilters(new URLSearchParams('city=Pune'));
    expect(hasSearch(filters, 'services')).toBe(true);
    expect(hasSearch(filters, 'courses')).toBe(false);
    expect(hasSearch({ ...filters, q: 'seo' }, 'courses')).toBe(true);
  });

  it('reads a product type and ignores an unknown one', () => {
    expect(readFilters(new URLSearchParams('kind=pdf')).kind).toBe('pdf');
    expect(readFilters(new URLSearchParams('kind=zine')).kind).toBe('');
  });

  it('a tab keeps words, profession and city, and drops filters that page lacks', () => {
    const filters = { q: 'seo', category: 'advocate', service: 'x', city: 'Nagpur', mode: 'online', price: 'free', kind: 'pdf', page: 3 };
    expect(tabHref('courses', filters)).toBe('/explore/courses?q=seo&category=advocate&city=Nagpur&price=free');
    expect(tabHref('products', filters)).toBe('/explore/products?q=seo&category=advocate&city=Nagpur&price=free&kind=pdf');
    expect(tabHref('hosts', filters)).toBe('/explore/hosts?q=seo&category=advocate&city=Nagpur&mode=online');
    expect(tabHref('services', filters, new URLSearchParams('utm_source=ig'))).toBe('/explore/services?q=seo&category=advocate&city=Nagpur&mode=online&price=free&utm_source=ig');
  });

  it('a search with no page yet stays on /explore, which chooses one', () => {
    expect(chooseHref({ q: 'react course' }, new URLSearchParams('utm_source=ig'))).toBe('/explore?q=react+course&utm_source=ig');
    expect(chooseHref({ q: 'seo', city: 'Pune' })).toBe('/explore?q=seo&city=Pune');
  });
});
