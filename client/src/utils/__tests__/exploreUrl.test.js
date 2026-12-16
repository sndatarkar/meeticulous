import { describe, it, expect } from 'vitest';
import { readFilters, exploreHref, hasSearch } from '../exploreUrl';

describe('exploreUrl', () => {
  it('ignores bad values instead of failing', () => {
    expect(readFilters(new URLSearchParams('page=999&price=abc&mode=hybrid&service=x')))
      .toEqual({ q: '', category: '', service: '', city: '', mode: '', price: '', page: 8 });
    expect(readFilters(new URLSearchParams('page=-3')).page).toBe(1);
  });

  it('reads every filter', () => {
    expect(readFilters(new URLSearchParams('q= yoga &category=yoga-teacher&service=session&city=Nagpur&mode=offline&price=free&page=2')))
      .toEqual({ q: 'yoga', category: 'yoga-teacher', service: 'session', city: 'Nagpur', mode: 'offline', price: 'free', page: 2 });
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
    expect(hasSearch(readFilters(new URLSearchParams('page=2')))).toBe(false);
    expect(hasSearch(readFilters(new URLSearchParams('mode=online')))).toBe(true);
  });
});
