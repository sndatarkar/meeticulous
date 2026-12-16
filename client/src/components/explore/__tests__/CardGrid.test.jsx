import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CardGrid, { LoadError } from '../CardGrid';
import { logExploreClick } from '../../../services/api';

vi.mock('../../../services/api', () => ({ logExploreClick: vi.fn() }));
beforeEach(() => vi.clearAllMocks());
const show = (type, item) => render(<MemoryRouter><CardGrid type={type} items={[item]} /></MemoryRouter>);
const base = { id: 'x', title: 'SEO basics', price: 499, currency: 'INR', hostName: 'Asha', hostUsername: 'asha', profession: 'Advocate' };

describe('<CardGrid>', () => {
  it('a course shows lessons and the crossed-out price, and logs no service click', () => {
    show('courses', { ...base, url: '/asha/courses/seo', lessonCount: 8, comparePrice: 999 });
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/asha/courses/seo');
    expect(screen.getByText('8 lessons')).toBeTruthy();
    expect(link.querySelector('s').textContent).toBe('₹999');
    expect(screen.getByText('Buy it')).toBeTruthy();
    expect(screen.getByText('Advocate')).toBeTruthy();
    expect(link.textContent).not.toMatch(/per session/);
    fireEvent.click(link);
    expect(logExploreClick).not.toHaveBeenCalled();
  });
  it('one lesson, and a course with none listed', () => {
    const { unmount } = show('courses', { ...base, lessonCount: 1 });
    expect(screen.getByText('1 lesson')).toBeTruthy();
    unmount();
    show('courses', { ...base, lessonCount: 0 });
    expect(screen.queryByText(/lesson/)).toBeNull();
    expect(document.querySelector('s')).toBeNull();
  });
  it('a product shows its type', () => {
    show('products', { ...base, price: 0, url: '/asha/products/seo', kindLabel: 'Template' });
    expect(screen.getByText('Template')).toBeTruthy();
    expect(screen.getByText('Free')).toBeTruthy();
    expect(screen.getByText('Get it')).toBeTruthy(); // nothing to buy
    expect(screen.getByText('Advocate')).toBeTruthy();
  });
  it('a service card still logs its click', () => {
    show('services', { ...base, slug: 'seo' });
    expect(screen.getByText('Schedule it')).toBeTruthy();
    fireEvent.click(screen.getByRole('link'));
    expect(logExploreClick).toHaveBeenCalledWith({ serviceId: 'x', rank: 1 });
  });
  it.each([[499, 'From ₹499'], [0, 'Free sessions'], [null, null]])('a host whose lowest price is %s reads "%s"', (fromPrice, text) => {
    show('hosts', { id: 'asha', hostName: 'Asha Rao', hostUsername: 'asha', profession: 'Advocate', city: 'Nagpur', serviceCount: 2, fromPrice, url: '/asha' });
    expect(screen.getByRole('link')).toHaveAttribute('href', '/asha');
    expect(screen.getByRole('heading', { name: 'Asha Rao' })).toBeTruthy();
    expect(screen.getByText('Advocate, Nagpur')).toBeTruthy();
    expect(screen.getByText('2 services')).toBeTruthy();
    expect(screen.getByText('See profile')).toBeTruthy();
    if (text) expect(screen.getByText(text)).toBeTruthy();
    else expect(document.body.textContent).not.toMatch(/From|Free/);
  });
  it('the load error names what is missing', () => {
    render(<LoadError type="courses" onRetry={() => {}} />);
    expect(screen.getByText('We couldn’t load the courses')).toBeTruthy();
    // The build looks for this mark, so a failed load is never saved as the page.
    expect(screen.getByRole('alert').hasAttribute('data-load-error')).toBe(true);
  });
});
