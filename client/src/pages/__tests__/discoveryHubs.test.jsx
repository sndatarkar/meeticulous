import { describe, test, expect, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Solutions from '../Solutions';
import Compare from '../Compare';
import BookASlothVsMeeticulous from '../compare/BookASlothVsMeeticulous';
import V2_LANDING from '../for/professionLandingV2Data';

afterEach(cleanup);

const renderAt = (Comp) => render(<MemoryRouter><Comp /></MemoryRouter>);

// The whole point of these hubs is de-orphaning: every /for/* and /compare/* landing
// page (both hide the global nav) must be reachable from a crawlable static link.
describe('<Solutions> hub', () => {
  test('links every profession landing page (/for/*)', () => {
    const { container } = renderAt(Solutions);
    // the shared template's pages, plus these four that have their own file
    [...Object.keys(V2_LANDING), 'lawyers', 'doctors', 'business-consultant', 'salon'].forEach((slug) => {
      expect(container.querySelector(`a[href="/for/${slug}"]`), `missing /for/${slug}`).toBeTruthy();
    });
  });

  test('has an h1 and cross-links to Compare', () => {
    const { container } = renderAt(Solutions);
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
    expect(container.querySelector('a[href="/compare"]')).toBeTruthy();
  });
});

describe('<Compare> hub', () => {
  test('links every competitor comparison page (/compare/*)', () => {
    const { container } = renderAt(Compare);
    ['/compare/calendly-alternative', '/compare/acuity-alternative', '/compare/setmore-alternative',
      '/compare/simplybook-alternative', '/compare/zoho-bookings-alternative', '/compare/topmate-alternative',
      '/compare/bookasloth-vs-meeticulous', '/compare/cal-com-alternative', '/compare/tidycal-alternative']
      .forEach((href) => expect(container.querySelector(`a[href="${href}"]`), `missing ${href}`).toBeTruthy());
  });

  test('has an h1 and cross-links to Solutions', () => {
    const { container } = renderAt(Compare);
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
    expect(container.querySelector('a[href="/solutions"]')).toBeTruthy();
  });
});

test('Book A Sloth comparison shows both plans and links back to the hub', () => {
  renderAt(BookASlothVsMeeticulous);
  expect(screen.getByRole('heading', { level: 1, name: 'Book A Sloth alternative for India' })).toBeTruthy();
  expect(screen.getByRole('cell', { name: /₹399.*₹3,599/ })).toBeTruthy();
  expect(screen.getByRole('cell', { name: /₹199.*₹1,199/ })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Compare', exact: true }).getAttribute('href')).toBe('/compare');
  const comparisons = within(screen.getByRole('region', { name: 'More comparisons' }));
  expect(comparisons.getByRole('link', { name: 'Meeticulous vs Setmore' }).getAttribute('href')).toBe('/compare/setmore-alternative');
  expect(comparisons.getByRole('link', { name: 'All booking tool comparisons' }).getAttribute('href')).toBe('/compare');
  expect(comparisons.queryByRole('link', { name: /meeticulous vs book a sloth/i })).toBeNull();
});

test('Book A Sloth pricing switches both plans to yearly billing', () => {
  renderAt(BookASlothVsMeeticulous);
  const pricing = within(screen.getByRole('region', { name: 'Compare the paid plans' }));
  const yearly = pricing.getByRole('button', { name: 'Yearly' });
  fireEvent.click(yearly);
  expect(yearly.getAttribute('aria-pressed')).toBe('true');
  expect(pricing.getByText('₹1,199')).toBeTruthy();
  expect(pricing.getByText('₹3,599')).toBeTruthy();
});
