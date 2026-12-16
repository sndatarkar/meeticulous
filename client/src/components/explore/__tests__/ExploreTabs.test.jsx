import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ExploreTabs from '../ExploreTabs';
import { readFilters } from '../../../utils/exploreUrl';

const filters = readFilters(new URLSearchParams('q=seo&city=Nagpur'));
const setup = props => render(<MemoryRouter><ExploreTabs filters={filters} {...props} /></MemoryRouter>);

describe('<ExploreTabs>', () => {
  it('links every open page in order and marks the one that is open', () => {
    setup({ type: 'courses', counts: { services: 2, hosts: 1, courses: 1, products: 0 } });
    const links = screen.getAllByRole('link');
    expect(links.map(link => link.getAttribute('href'))).toEqual(
      ['services', 'hosts', 'courses', 'products'].map(type => `/explore/${type}?q=seo&city=Nagpur`));
    expect(links.map(link => link.getAttribute('aria-current'))).toEqual([null, null, 'page', null]);
  });

  it('says how many matches each page has', () => {
    setup({ type: 'services', counts: { services: 2, hosts: 1, courses: 0, products: 3 } });
    expect(screen.getByRole('link', { name: 'Services, 2 matches' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Hosts, 1 match' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Courses, 0 matches' })).toBeTruthy();
  });

  it('shows no number for a page whose count is not known', () => {
    setup({ type: 'services', counts: { services: 2 } });
    expect(screen.getByRole('link', { name: 'Courses' }).textContent).toBe('Courses');
  });

  it('on the start page: plain links, none marked open', () => {
    setup({ type: null, filters: {} });
    expect(screen.getByRole('link', { name: 'Products' })).toHaveAttribute('href', '/explore/products');
    expect(document.querySelector('[aria-current]')).toBeNull();
  });
});
