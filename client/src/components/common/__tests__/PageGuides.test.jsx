import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PageGuides from '../PageGuides';
import { PAGE_GUIDES } from '../../../data/pageGuides';

const at = (pathname) => render(<MemoryRouter><PageGuides pathname={pathname} /></MemoryRouter>);

describe('PageGuides', () => {
  it('links the mapped guides for a page, trailing slash tolerated', () => {
    at('/features/payments/');
    const links = within(screen.getByRole('list')).getAllByRole('link');
    // Feature pages cap the strip at 3 guides (see PageGuides.jsx).
    const expected = PAGE_GUIDES['/features/payments'].slice(0, 3);
    expect(links).toHaveLength(expected.length);
    expect(links[0].getAttribute('href')).toBe(expected[0].to || `/blog/${expected[0].slug}`);
  });
  it('feature pages also link the products, courses and memberships pages', () => {
    at('/features/payments');
    const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(expect.arrayContaining(['/features/digital-products', '/features/courses', '/features/memberships']));
  });
  it('renders nothing on unmapped routes', () => {
    const { container } = at('/pricing');
    expect(container.innerHTML).toBe('');
  });
});
